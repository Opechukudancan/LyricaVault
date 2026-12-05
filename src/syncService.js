import { supabase } from "./supabase";
import {
  initDatabase,
  importSongbookJSON,
  deleteSongbook,
  isSongbookDownloaded,
  getSongbookById,
  getSongContentHashes,
  applySongbookDelta,
} from "./database";
import * as networkService from "./services/networkService";
import { friendlyErrorMessage } from "./utils/friendlyError";
import { computeSongContentHash } from "./utils/songContentHash";

// Remote fetches are batched at this size so incremental-update progress
// can report real, incremental steps instead of one long blocking call.
const DIFF_BATCH_SIZE = 25;

// ── Fetch all available songbooks from Supabase ──────────────
export async function fetchAvailableSongbooks() {
  try {
    console.log("Fetching songbooks from Supabase...");
    const { data, error } = await supabase
      .from("songbooks")
      .select("*")
      .order("name", { ascending: true });

    console.log("Supabase response:", JSON.stringify({ data, error }));

    if (error) throw error;
    return { success: true, data: data || [] };
  } catch (err) {
    console.log("Fetch error:", err.message);
    return {
      success: false,
      error: err.message,
      friendlyError: friendlyErrorMessage(
        err,
        "Couldn't load songbooks. Please try again.",
      ),
    };
  }
}

// export async function fetchAvailableSongbooks() {
//   try {
//     const { data, error } = await supabase
//       .from("songbooks")
//       .select("*")
//       .order("name", { ascending: true });

//     if (error) throw error;
//     return { success: true, data };
//   } catch (err) {
//     return { success: false, error: err.message };
//   }
// }

// ── Check if a songbook has an update available ──────────────
export async function checkForUpdate(songbookId) {
  try {
    // Get remote version
    const { data: remote, error } = await supabase
      .from("songbooks")
      .select("version, updated_at")
      .eq("id", songbookId)
      .single();

    if (error) throw error;

    // Get local version
    const local = await getSongbookById(songbookId);
    if (!local) return { hasUpdate: false };

    const hasUpdate = remote.version > local.version;
    return {
      hasUpdate,
      remoteVersion: remote.version,
      localVersion: local.version,
    };
  } catch (err) {
    return {
      hasUpdate: false,
      error: err.message,
      friendlyError: friendlyErrorMessage(
        err,
        "Couldn't check for updates right now.",
      ),
    };
  }
}

// ── Fetch just the remote song rows (no sections) for a songbook ──
// Cheap — used as step one of a diff, and by anything that only needs
// ids/metadata rather than full lyrics content.
async function fetchRemoteSongs(songbookId) {
  const { data, error } = await supabase
    .from("songs")
    .select("*")
    .eq("songbook_id", songbookId)
    .order("song_number", { ascending: true });
  if (error) throw error;
  return data || [];
}

// Fetches lyrics_sections for a batch of song ids at a time, reporting
// progress after each batch. This is the network-heavy part of a diff
// (full lyrics text for every song, since there's no per-song
// updated_at on the backend yet to narrow the fetch further — see the
// design note in songContentHash.js), so batching it is what makes the
// "Comparing songs…" progress step move instead of jumping straight
// from 0 to 100.
async function fetchSectionsBySong(songIds, onBatch) {
  const sectionsBySong = {};
  for (let i = 0; i < songIds.length; i += DIFF_BATCH_SIZE) {
    const batchIds = songIds.slice(i, i + DIFF_BATCH_SIZE);
    const { data: sections, error } = await supabase
      .from("lyrics_sections")
      .select("*")
      .in("song_id", batchIds)
      .order("section_order", { ascending: true });
    if (error) throw error;
    for (const section of sections || []) {
      if (!sectionsBySong[section.song_id]) {
        sectionsBySong[section.song_id] = [];
      }
      sectionsBySong[section.song_id].push(section);
    }
    onBatch?.(Math.min(i + DIFF_BATCH_SIZE, songIds.length), songIds.length);
  }
  return sectionsBySong;
}

// ── Update an already-downloaded songbook incrementally ───────
//
// Unlike downloadSongbook (a full replace, still used for first-time
// downloads), this only writes the songs that were actually added,
// modified, or removed upstream, identified by their stable `id`
// (song_id) and a content hash — see songContentHash.js for why a hash
// rather than a version column. The local SQLite write happens in one
// atomic transaction (database.applySongbookDelta): a failure partway
// through leaves the previous, fully-consistent local copy untouched,
// so this is always safe to retry from scratch.
//
// Forward-compatibility note: everything above the final
// applySongbookDelta() call is "how we currently discover what
// changed". When the planned Supabase admin system starts exposing
// real change tracking (e.g. a delta/changes endpoint or a per-song
// updated_at), only fetchRemoteSongs/fetchSectionsBySong need to change
// to consume it directly — the diff shape (added/modified/deletedIds)
// and the atomic apply step stay the same.
export async function updateSongbookIncremental(songbook, onProgress) {
  const network = await networkService.checkConnectivity();
  if (!network.online) {
    return {
      success: false,
      error: "offline",
      friendlyError: "You're offline. Connect to the internet and try again.",
    };
  }

  try {
    onProgress?.({ stage: "Checking for changes…", percent: 5 });

    await initDatabase();

    const [localHashes, remoteSongs] = await Promise.all([
      getSongContentHashes(songbook.id),
      fetchRemoteSongs(songbook.id),
    ]);
    const localIds = new Set(Object.keys(localHashes));
    const remoteIds = new Set(remoteSongs.map((s) => s.id));
    const deletedIds = [...localIds].filter((id) => !remoteIds.has(id));

    const allRemoteIds = remoteSongs.map((s) => s.id);
    const sectionsBySong = await fetchSectionsBySong(
      allRemoteIds,
      (done, total) => {
        onProgress?.({
          stage: `Comparing songs… (${done}/${total})`,
          percent: 10 + Math.round((done / Math.max(total, 1)) * 55),
        });
      },
    );

    const added = [];
    const modified = [];
    for (const song of remoteSongs) {
      const withSections = { ...song, sections: sectionsBySong[song.id] || [] };
      const hash = computeSongContentHash(withSections);
      if (!localIds.has(song.id)) {
        added.push(withSections);
      } else if (localHashes[song.id] !== hash) {
        modified.push(withSections);
      }
      // Hash matches → unchanged, skip entirely: no fetch beyond what
      // the diff itself needed, and no write to SQLite at all.
    }

    const changeCount = added.length + modified.length + deletedIds.length;

    onProgress?.({
      stage:
        changeCount === 0
          ? "Already up to date"
          : `Applying changes… (${added.length} added, ${modified.length} changed, ${deletedIds.length} removed)`,
      percent: 90,
      counts: {
        added: added.length,
        modified: modified.length,
        deleted: deletedIds.length,
      },
    });

    // Still worth doing even with zero song-level changes: keeps the
    // local version/metadata in sync so this songbook stops showing as
    // "update available" for a version bump that only touched, say, the
    // songbook's own description.
    await applySongbookDelta({
      songbookId: songbook.id,
      added,
      modified,
      deletedIds,
      remoteSongbook: songbook,
    });

    onProgress?.({ stage: "Done!", percent: 100 });
    return {
      success: true,
      added: added.length,
      modified: modified.length,
      deleted: deletedIds.length,
    };
  } catch (err) {
    return {
      success: false,
      error: err.message,
      friendlyError: friendlyErrorMessage(
        err,
        "Couldn't update this songbook. Please try again.",
      ),
    };
  }
}

// ── Download a songbook JSON file from Supabase Storage ──────
export async function downloadSongbook(songbook, onProgress) {
  // Check connectivity first rather than letting a doomed fetch run to
  // its natural (slow, ugly) failure — this is exactly the case that was
  // surfacing "java.net.UnknownHostException: ... No address associated
  // with hostname" directly to the user.
  const network = await networkService.checkConnectivity();
  if (!network.online) {
    return {
      success: false,
      error: "offline",
      friendlyError: "You're offline. Connect to the internet and try again.",
    };
  }

  try {
    onProgress?.({ stage: "Connecting…", percent: 5 });

    // Make sure database is ready
    await initDatabase();

    // Try downloading JSON file from storage first
    const fileName = `${songbook.id}.json`;
    const { data: fileData, error: fileError } = await supabase.storage
      .from("songbook-files")
      .download(fileName);

    if (!fileError && fileData) {
      // File exists in storage — parse and import
      onProgress?.({ stage: "Downloading songbook…", percent: 40 });
      const text = await fileData.text();
      const json = JSON.parse(text);

      onProgress?.({ stage: "Saving to device…", percent: 70 });
      await importSongbookJSON({
        songbook: {
          ...songbook,
          id: songbook.id,
          name: songbook.name,
        },
        songs: json.songs || [],
      });

      onProgress?.({ stage: "Done!", percent: 100 });
      return { success: true };
    }

    // No JSON file — fetch songs directly from database
    onProgress?.({ stage: "Fetching songs…", percent: 20 });

    const { data: songs, error: songsError } = await supabase
      .from("songs")
      .select("*")
      .eq("songbook_id", songbook.id)
      .order("song_number", { ascending: true });

    if (songsError) throw songsError;

    onProgress?.({ stage: "Fetching lyrics…", percent: 40 });

    // Fetch sections for all songs
    const songIds = songs.map((s) => s.id);
    const { data: sections, error: sectionsError } = await supabase
      .from("lyrics_sections")
      .select("*")
      .in("song_id", songIds)
      .order("section_order", { ascending: true });

    if (sectionsError) throw sectionsError;

    onProgress?.({ stage: "Organising lyrics…", percent: 60 });

    // Group sections by song
    const sectionsBySong = {};
    for (const section of sections) {
      if (!sectionsBySong[section.song_id]) {
        sectionsBySong[section.song_id] = [];
      }
      sectionsBySong[section.song_id].push(section);
    }

    // Build songs with sections
    const songsWithSections = songs.map((song) => ({
      ...song,
      sections: sectionsBySong[song.id] || [],
    }));

    onProgress?.({ stage: "Saving to device…", percent: 80 });

    // Import into SQLite
    await importSongbookJSON({
      songbook: {
        ...songbook,
        id: songbook.id,
        name: songbook.name,
      },
      songs: songsWithSections,
    });

    onProgress?.({ stage: "Done!", percent: 100 });
    return { success: true };
  } catch (err) {
    return {
      success: false,
      error: err.message,
      friendlyError: friendlyErrorMessage(
        err,
        "Couldn't download this songbook. Please try again.",
      ),
    };
  }
}

// ── Remove a downloaded songbook ─────────────────────────────
export async function removeSongbook(songbookId) {
  try {
    await deleteSongbook(songbookId);
    return { success: true };
  } catch (err) {
    return {
      success: false,
      error: err.message,
      friendlyError: friendlyErrorMessage(
        err,
        "Couldn't remove this songbook. Please try again.",
      ),
    };
  }
}

// ── Upload a songbook JSON to Supabase Storage ───────────────
// (Admin use — call this to publish a songbook)
export async function uploadSongbookJSON(songbookId, jsonData) {
  try {
    const fileName = `${songbookId}.json`;
    const blob = new Blob([JSON.stringify(jsonData)], {
      type: "application/json",
    });

    const { error } = await supabase.storage
      .from("songbook-files")
      .upload(fileName, blob, { upsert: true });

    if (error) throw error;
    return { success: true };
  } catch (err) {
    return { success: false, error: err.message };
  }
}

// ── Generate a songbook JSON from Supabase ───────────────────
// (Helper to create the JSON file for a songbook)
export async function generateSongbookJSON(songbookId) {
  try {
    // Get songbook info
    const { data: songbook, error: sbError } = await supabase
      .from("songbooks")
      .select("*")
      .eq("id", songbookId)
      .single();

    if (sbError) throw sbError;

    // Get all songs
    const { data: songs, error: sError } = await supabase
      .from("songs")
      .select("*")
      .eq("songbook_id", songbookId)
      .order("song_number", { ascending: true });

    if (sError) throw sError;

    // Get all sections
    const songIds = songs.map((s) => s.id);
    const { data: sections, error: secError } = await supabase
      .from("lyrics_sections")
      .select("*")
      .in("song_id", songIds)
      .order("section_order", { ascending: true });

    if (secError) throw secError;

    // Group sections
    const sectionsBySong = {};
    for (const section of sections) {
      if (!sectionsBySong[section.song_id]) {
        sectionsBySong[section.song_id] = [];
      }
      sectionsBySong[section.song_id].push(section);
    }

    // Build final JSON
    const json = {
      songbook,
      version: songbook.version,
      generated_at: new Date().toISOString(),
      songs: songs.map((song) => ({
        ...song,
        sections: sectionsBySong[song.id] || [],
      })),
    };

    return { success: true, data: json };
  } catch (err) {
    return { success: false, error: err.message };
  }
}
