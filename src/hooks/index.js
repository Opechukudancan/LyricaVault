import { useState, useEffect, useCallback, useRef } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { SAMPLE_SONGS } from "../constants";
import { generateId } from "../utils";
import { supabase } from "../supabase";
import {
  initPersonalDatabase,
  getPersonalLibrarySongs,
  savePersonalSong,
  deletePersonalSong,
} from "../personalDatabase";

export function useSongs() {
  const [songs, setSongs] = useState([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        await initPersonalDatabase();
        const rows = await getPersonalLibrarySongs();
        if (rows.length === 0) {
          // Genuinely fresh install (migration found nothing, and
          // nothing's been created since) — seed with the sample songs,
          // same as the AsyncStorage-backed version always did, so a
          // first launch doesn't show an empty Library.
          for (const song of SAMPLE_SONGS) {
            await savePersonalSong(song, null);
          }
          setSongs(SAMPLE_SONGS);
        } else {
          setSongs(rows);
        }
      } catch (err) {
        console.log("Personal library load error:", err.message);
        setSongs([]);
      }
      setLoaded(true);
    })();
  }, []);

  // Local state stays the source of truth for rendering — every mutation
  // below updates it immediately (so the UI never waits on SQLite), and
  // persists in the background the same "fire and forget, log on
  // failure" way the AsyncStorage version did.
  const saveSong = useCallback((song) => {
    setSongs((prev) => {
      const exists = prev.find((s) => s.id === song.id);
      return exists
        ? prev.map((s) => (s.id === song.id ? song : s))
        : [...prev, song];
    });
    savePersonalSong(song, null).catch((err) =>
      console.log("Save song error:", err.message),
    );
  }, []);

  const deleteSong = useCallback((id) => {
    setSongs((prev) => prev.filter((s) => s.id !== id));
    deletePersonalSong(id).catch((err) =>
      console.log("Delete song error:", err.message),
    );
  }, []);

  // App.js destructures `reload` from this hook (after moving songs between
  // albums, and after bulk delete/move) — it just wasn't being returned.
  // Re-reads the Library straight from SQLite, the source of truth.
  // Deliberately does NOT re-seed SAMPLE_SONGS the way the first load
  // does: an empty Library here means the person emptied it, not that
  // this is a fresh install.
  const reload = useCallback(async () => {
    try {
      await initPersonalDatabase();
      setSongs(await getPersonalLibrarySongs());
    } catch (err) {
      console.log("Personal library reload error:", err.message);
    }
  }, []);

  return { songs, saveSong, deleteSong, loaded, reload };
}

export function useToast(durationMs = 2500) {
  const [toast, setToast] = useState(null);
  const timer = useRef(null);

  const showToast = useCallback(
    (msg, type = "success") => {
      if (timer.current) clearTimeout(timer.current);
      setToast({ msg, type });
      timer.current = setTimeout(() => setToast(null), durationMs);
    },
    [durationMs],
  );

  useEffect(() => () => clearTimeout(timer.current), []);

  return { toast, showToast };
}

export function useLyricsBrowse() {
  const [browseInput, setBrowseInput] = useState("");
  const [browseResult, setBrowseResult] = useState(null);
  const [browseLoading, setBrowseLoading] = useState(false);

  const fetchLyrics = useCallback(
    async (onError) => {
      if (!browseInput.trim()) return;
      setBrowseLoading(true);
      setBrowseResult(null);

      try {
        const { data, error: invokeError } = await supabase.functions.invoke(
          "extract-lyrics",
          { body: { input: browseInput } },
        );

        if (invokeError) {
          throw new Error(invokeError.message || "Request failed");
        }

        if (data?.error) {
          // Server-side failure (missing config, bad key, rate limit, etc.)
          // relayed by the Edge Function.
          throw new Error(data.error.message || "Request failed");
        }

        if (data.stop_reason === "max_tokens") {
          onError(
            "This song's lyrics were too long to extract in one go. Try pasting a shorter excerpt.",
            "danger",
          );
          setBrowseLoading(false);
          return;
        }

        const raw = data.content?.map((b) => b.text || "").join("") || "";
        const clean = raw.replace(/```json|```/g, "").trim();

        if (!clean) {
          throw new Error("The AI didn't return any lyrics. Please try again.");
        }

        let parsed;
        try {
          parsed = JSON.parse(clean);
        } catch {
          throw new Error(
            "Couldn't understand the extracted lyrics. Please try again or paste a shorter excerpt.",
          );
        }

        if (parsed.error) {
          onError(parsed.error, "danger");
        } else if (!parsed.sections?.length) {
          onError("No lyric sections were found in that text.", "danger");
        } else {
          setBrowseResult({
            ...parsed,
            id: generateId(),
            sections: parsed.sections.map((s, i) => ({ ...s, id: `br-${i}` })),
          });
        }
      } catch (err) {
        onError(
          err.message || "Something went wrong. Please try again.",
          "danger",
        );
      }

      setBrowseLoading(false);
    },
    [browseInput],
  );

  const clearBrowse = useCallback(() => {
    setBrowseResult(null);
    setBrowseInput("");
  }, []);

  return {
    browseInput,
    setBrowseInput,
    browseResult,
    setBrowseResult,
    browseLoading,
    fetchLyrics,
    clearBrowse,
  };
}
const FAVOURITES_KEY = "lyricavault_favourites_v1";

// One-time, in-memory shape migration for anyone with the old format
// already on disk (full song objects, duplicating title/artist/lyrics
// instead of just referencing a song by id). Relative order is
// preserved: the old array's insertion order (oldest → newest, since
// toggleFavourite always appended) becomes increasing addedAt
// timestamps, so a "Recently Added" sort reconstructs the same order it
// always implicitly had.
function normalizeFavourites(raw) {
  if (!Array.isArray(raw)) return [];
  const base = Date.now();
  return raw
    .map((entry, index) => {
      if (entry && typeof entry === "object" && "songId" in entry) {
        return entry; // already the new {songId, addedAt} shape
      }
      // Old format: entry IS the full song object — keep only its id.
      const songId = entry?.id;
      if (!songId) return null;
      return { songId, addedAt: base - (raw.length - index) * 1000 };
    })
    .filter(Boolean);
}

export function useFavourites() {
  const [favourites, setFavourites] = useState([]); // [{songId, addedAt}]
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(FAVOURITES_KEY);
        const parsed = raw ? JSON.parse(raw) : [];
        setFavourites(normalizeFavourites(parsed));
      } catch {
        setFavourites([]);
      }
      setLoaded(true);
    })();
  }, []);

  useEffect(() => {
    if (!loaded) return;
    // Also covers persisting the migrated shape back to disk the first
    // time an old-format install loads — this effect fires as soon as
    // `loaded` flips true with the already-normalized array.
    AsyncStorage.setItem(FAVOURITES_KEY, JSON.stringify(favourites)).catch(
      () => {},
    );
  }, [favourites, loaded]);

  // Still takes the full song object (not just an id) — every existing
  // call site already has the song in hand when toggling, and this way
  // nothing calling toggleFavourite(song) needed to change. Only
  // {songId, addedAt} ever gets stored, though.
  const toggleFavourite = useCallback((song) => {
    setFavourites((prev) => {
      const exists = prev.find((f) => f.songId === song.id);
      return exists
        ? prev.filter((f) => f.songId !== song.id)
        : [...prev, { songId: song.id, addedAt: Date.now() }];
    });
  }, []);

  const isFavourite = useCallback(
    (songId) => favourites.some((f) => f.songId === songId),
    [favourites],
  );

  return { favourites, toggleFavourite, isFavourite, loaded };
}
export function useSQLiteSongs() {
  const [sqliteSongs, setSqliteSongs] = useState([]);
  const [sqliteAlbums, setSqliteAlbums] = useState([]);
  const [sqliteLoaded, setSqliteLoaded] = useState(false);

  const loadSQLiteSongs = useCallback(async () => {
    try {
      const db = await import("../database");
      await db.initDatabase();

      const songbooks = await db.getDownloadedSongbooks();
      const allSongs = [];
      const albums = [];

      for (const sb of songbooks) {
        albums.push({
          id: sb.id,
          title: sb.name,
          icon: sb.icon || "📖",
          color: sb.cover_color || "#4a3db0",
        });

        const songs = await db.getSongsBySongbook(sb.id);
        for (const song of songs) {
          const sections = await db.getSectionsBySong(song.id);
          allSongs.push({
            id: song.id,
            title: song.title,
            artist: song.artist || sb.name,
            keywords: song.keywords
              ? song.keywords.split(",").map((k) => k.trim())
              : [],
            albumTitle: sb.name,
            albumId: sb.id,
            albumIcon: sb.icon,
            songNumber: song.song_number,
            isFromStore: true,
            sections: sections.map((s) => ({
              id: s.id,
              type: s.section_type,
              label: s.label,
              text: s.content,
            })),
          });
        }
      }

      setSqliteSongs(allSongs);
      setSqliteAlbums(albums);
      console.log(
        "SQLite loaded:",
        songbooks.length,
        "songbooks,",
        allSongs.length,
        "songs",
      );
    } catch (e) {
      console.log("SQLite load error:", e);
    }
    setSqliteLoaded(true);
  }, []);

  useEffect(() => {
    loadSQLiteSongs();
  }, []);

  return {
    sqliteSongs,
    sqliteAlbums,
    sqliteLoaded,
    reloadSQLiteSongs: loadSQLiteSongs,
  };
}
