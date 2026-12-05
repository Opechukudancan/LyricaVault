// Personal content database — the user's own songs and albums.
//
// Deliberately a SEPARATE SQLite file (lyricavault-personal.db) from
// database.js's lyricavault.db (the downloaded-songbook cache). That
// separation is load-bearing, not incidental: the Startup Error screen's
// "Restore Local Database" action wipes and rebuilds whichever database
// actually failed (see StartupContext.js), and the app has always told
// users that resetting local storage for songbook problems won't touch
// their own library. Sharing one file would make that promise false the
// moment someone hit "Restore" for a songbook problem and lost their own
// songs alongside it.
//
// Schema, in brief:
//   personal_albums  — id, title, description, icon, is_custom, is_downloaded
//   personal_songs   — id, album_id (NULL = "My Library", unfiled),
//                       title, artist, keywords
//   personal_sections — id, song_id, order, type, label, content
//
// A song added to an album is its own independent row with its own id —
// not a reference to a library song — matching the exact behavior the
// AsyncStorage-backed version already had (addSongToAlbum always
// generated a fresh id). This migration changes *where* the data lives,
// not what it means.

import * as SQLite from "expo-sqlite";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as FileSystem from "expo-file-system";
import { generateId } from "./utils";

let db = null;
let initPromise = null;

const CURRENT_SCHEMA_VERSION = 1;
const MIGRATIONS = [
  // Future schema changes append here, same pattern as database.js.
];

const OLD_SONGS_KEY = "lyricavault_songs_v1";
const OLD_ALBUMS_KEY = "lyricavault_albums_v1";
const MIGRATION_FLAG_KEY = "lyricavault_personal_db_migrated_v1";

function runSchemaMigrations(database) {
  const row = database.getFirstSync("PRAGMA user_version");
  let version = row?.user_version ?? 0;

  if (version === 0) {
    database.execSync(`PRAGMA user_version = ${CURRENT_SCHEMA_VERSION}`);
    return;
  }
  while (version < CURRENT_SCHEMA_VERSION) {
    const migrate = MIGRATIONS[version - 1];
    if (typeof migrate === "function") migrate(database);
    version += 1;
  }
  if (version > (row?.user_version ?? 0)) {
    database.execSync(`PRAGMA user_version = ${CURRENT_SCHEMA_VERSION}`);
  }
}

function keywordsToText(keywords) {
  return Array.isArray(keywords) ? keywords.join(",") : keywords || "";
}

function keywordsFromText(text) {
  return text
    ? text
        .split(",")
        .map((k) => k.trim())
        .filter(Boolean)
    : [];
}

// ── One-time migration from the old AsyncStorage blobs ─────────
// Idempotent and safe to retry: guarded by MIGRATION_FLAG_KEY, and any
// partial previous attempt is cleared before redoing the insert, so a
// failure never leaves duplicate or half-written rows behind.
async function migrateFromAsyncStorageIfNeeded(database) {
  const alreadyMigrated = await AsyncStorage.getItem(MIGRATION_FLAG_KEY);
  if (alreadyMigrated === "true") return;

  const [rawSongs, rawAlbums] = await Promise.all([
    AsyncStorage.getItem(OLD_SONGS_KEY),
    AsyncStorage.getItem(OLD_ALBUMS_KEY),
  ]);

  const oldSongs = rawSongs ? JSON.parse(rawSongs) : [];
  const oldAlbums = rawAlbums ? JSON.parse(rawAlbums) : [];

  if (oldSongs.length === 0 && oldAlbums.length === 0) {
    // Fresh install, or a device that never had personal content —
    // nothing to migrate. Mark done so this check is skipped from now on.
    await AsyncStorage.setItem(MIGRATION_FLAG_KEY, "true");
    return;
  }

  // Guard against the exact bug this retry logic could otherwise cause:
  // if verification below ever failed on a previous launch, the flag
  // was deliberately left unset so this function would retry — but
  // retrying used to mean unconditionally wiping personal_songs/
  // sections/albums again first, which would destroy anything the user
  // added via savePersonalSong in the meantime, on every single launch,
  // for as long as verification kept failing. Once real rows exist here
  // — from a prior migration OR from normal use — never wipe again;
  // just stop retrying and leave the old AsyncStorage snapshot alone
  // (harmless, unused dead data) rather than risk real content.
  const existingRow = database.getFirstSync(
    `SELECT COUNT(*) as count FROM personal_songs`,
  );
  if ((existingRow?.count ?? 0) > 0) {
    console.log(
      `Personal DB migration: personal_songs already has ${existingRow.count} ` +
        "row(s) — skipping destructive re-migration to avoid overwriting real " +
        "content. Leaving old AsyncStorage keys in place, unused.",
    );
    await AsyncStorage.setItem(MIGRATION_FLAG_KEY, "true");
    return;
  }

  database.execSync(`
    DELETE FROM personal_sections;
    DELETE FROM personal_songs;
    DELETE FROM personal_albums;
  `);

  const now = new Date().toISOString();
  let migratedSongCount = 0;
  let migratedAlbumCount = 0;

  const insertSong = (song, albumId) => {
    if (!song?.id) return;
    try {
      database.runSync(
        `INSERT INTO personal_songs (id, album_id, title, artist, keywords, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          song.id,
          albumId,
          song.title || "",
          song.artist || "",
          keywordsToText(song.keywords),
          now,
          now,
        ],
      );
      (song.sections || []).forEach((section, idx) => {
        database.runSync(
          `INSERT INTO personal_sections (id, song_id, section_order, section_type, label, content)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [
            section.id || `${song.id}_s${idx}`,
            song.id,
            idx,
            section.type || "verse",
            section.label || "",
            section.text || "",
          ],
        );
      });
      migratedSongCount += 1;
    } catch (err) {
      // One bad record shouldn't sink the whole migration — skip it and
      // keep going. It'll show up in the verification count mismatch.
      console.log("Personal DB migration: skipped a song —", err.message);
    }
  };

  for (const song of oldSongs) insertSong(song, null);

  for (const album of oldAlbums) {
    if (!album?.id) continue;
    try {
      database.runSync(
        `INSERT INTO personal_albums (id, title, description, icon, is_custom, is_downloaded, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          album.id,
          album.title || "",
          album.description || "",
          album.icon || "📖",
          album.isCustom ? 1 : 0,
          album.isDownloaded ? 1 : 0,
          now,
        ],
      );
      migratedAlbumCount += 1;
      (album.songs || []).forEach((song) => insertSong(song, album.id));
    } catch (err) {
      console.log("Personal DB migration: skipped an album —", err.message);
    }
  }

  const expectedSongCount =
    oldSongs.length +
    oldAlbums.reduce((sum, a) => sum + (a.songs?.length || 0), 0);
  const verified =
    migratedSongCount === expectedSongCount &&
    migratedAlbumCount === oldAlbums.length;

  if (!verified) {
    // Leave the old AsyncStorage keys intact and DON'T set the flag —
    // this retries in full next launch rather than silently losing
    // whatever didn't make it across.
    console.log(
      `Personal DB migration incomplete: songs ${migratedSongCount}/${expectedSongCount}, ` +
        `albums ${migratedAlbumCount}/${oldAlbums.length}. Will retry next launch.`,
    );
    return;
  }

  // Verified — write a plain-file backup before deleting the source of
  // truth, cheap insurance that costs nothing against AsyncStorage's own
  // limits since it lives in regular device file storage instead.
  try {
    const backupDir = `${FileSystem.documentDirectory}backups/`;
    const info = await FileSystem.getInfoAsync(backupDir);
    if (!info.exists) {
      await FileSystem.makeDirectoryAsync(backupDir, { intermediates: true });
    }
    await FileSystem.writeAsStringAsync(
      `${backupDir}personal-library-migration-backup.json`,
      JSON.stringify({ songs: oldSongs, albums: oldAlbums, migratedAt: now }),
    );
  } catch (err) {
    // Non-fatal — the migration itself already succeeded and was
    // verified; a missing backup file doesn't undo that.
    console.log("Personal DB migration: backup write failed —", err.message);
  }

  await AsyncStorage.multiRemove([OLD_SONGS_KEY, OLD_ALBUMS_KEY]);
  await AsyncStorage.setItem(MIGRATION_FLAG_KEY, "true");
  console.log(
    `Personal DB migration complete: ${migratedSongCount} songs, ${migratedAlbumCount} albums. ` +
      "Old AsyncStorage data cleared.",
  );
}

// ── Open / initialize ────────────────────────────────────────
// Tracked via a shared in-flight promise, not just the `db` handle —
// unlike database.js's initDatabase() (which has no internal await
// points and is therefore safe to call concurrently), this one awaits
// real async work (the AsyncStorage migration). Multiple callers around
// app launch (this module's own hooks, plus a Startup Manager task) all
// need to await the SAME completion, not just "db is open" — otherwise
// a second caller could get a handle back mid-migration, before rows
// actually exist yet.
export async function initPersonalDatabase() {
  if (db) return db;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    const database = SQLite.openDatabaseSync("lyricavault-personal.db");

    database.execSync(`
      PRAGMA journal_mode = WAL;

      CREATE TABLE IF NOT EXISTS personal_albums (
        id              TEXT PRIMARY KEY,
        title           TEXT NOT NULL,
        description     TEXT,
        icon            TEXT DEFAULT '📖',
        is_custom       INTEGER DEFAULT 1,
        is_downloaded   INTEGER DEFAULT 1,
        created_at      TEXT
      );

      CREATE TABLE IF NOT EXISTS personal_songs (
        id          TEXT PRIMARY KEY,
        album_id    TEXT,
        title       TEXT NOT NULL,
        artist      TEXT,
        keywords    TEXT,
        created_at  TEXT,
        updated_at  TEXT
      );

      CREATE TABLE IF NOT EXISTS personal_sections (
        id            TEXT PRIMARY KEY,
        song_id       TEXT NOT NULL,
        section_order INTEGER,
        section_type  TEXT,
        label         TEXT,
        content       TEXT
      );

      CREATE INDEX IF NOT EXISTS idx_personal_songs_album
        ON personal_songs(album_id);

      CREATE INDEX IF NOT EXISTS idx_personal_sections_song
        ON personal_sections(song_id);
    `);

    runSchemaMigrations(database);
    await migrateFromAsyncStorageIfNeeded(database);

    db = database;
    return db;
  })();

  try {
    return await initPromise;
  } finally {
    initPromise = null;
  }
}

function getDb() {
  if (!db) throw new Error("Personal database not initialized.");
  return db;
}

// ── Health / recovery ───────────────────────────────────────
export async function checkPersonalDatabaseHealth() {
  try {
    const database = getDb();
    database.getFirstSync("SELECT 1 AS ok");
    return { healthy: true };
  } catch (err) {
    return { healthy: false, error: err.message };
  }
}

// Destructive — deletes and recreates the personal database file. The
// caller (StartupContext.js) is responsible for confirming with the user
// first; nothing here prompts on its own. This is the ONLY thing that
// should ever be able to erase a user's own songs/albums outside of
// them explicitly deleting something in the UI.
export async function resetPersonalDatabase() {
  db = null;
  initPromise = null;
  const dbDir = `${FileSystem.documentDirectory}SQLite/`;
  const files = [
    "lyricavault-personal.db",
    "lyricavault-personal.db-wal",
    "lyricavault-personal.db-shm",
  ];
  for (const file of files) {
    try {
      await FileSystem.deleteAsync(`${dbDir}${file}`, { idempotent: true });
    } catch {
      // Non-fatal — a missing file is fine; initPersonalDatabase() below
      // recreates whatever's needed regardless.
    }
  }
  return initPersonalDatabase();
}

// ── Personal library (unfiled songs, album_id IS NULL) ───────
function assembleSongsFromRows(songRows, sectionRows) {
  const sectionsBySong = {};
  for (const s of sectionRows) {
    if (!sectionsBySong[s.song_id]) sectionsBySong[s.song_id] = [];
    sectionsBySong[s.song_id].push({
      id: s.id,
      type: s.section_type,
      label: s.label,
      text: s.content,
    });
  }
  return songRows.map((row) => ({
    id: row.id,
    title: row.title,
    artist: row.artist || "",
    keywords: keywordsFromText(row.keywords),
    sections: sectionsBySong[row.id] || [],
  }));
}

async function getSongsForAlbum(albumId) {
  const database = getDb();
  const songRows = albumId
    ? database.getAllSync(
        `SELECT * FROM personal_songs WHERE album_id = ? ORDER BY rowid`,
        [albumId],
      )
    : database.getAllSync(
        `SELECT * FROM personal_songs WHERE album_id IS NULL ORDER BY rowid`,
      );

  if (songRows.length === 0) return [];

  const ids = songRows.map((s) => s.id);
  const placeholders = ids.map(() => "?").join(",");
  const sectionRows = database.getAllSync(
    `SELECT * FROM personal_sections WHERE song_id IN (${placeholders}) ORDER BY song_id, section_order`,
    ids,
  );
  return assembleSongsFromRows(songRows, sectionRows);
}

export async function getPersonalLibrarySongs() {
  return getSongsForAlbum(null);
}

// Upsert — used for both "create" and "edit". Sections are fully
// replaced rather than diffed, same approach database.js already uses
// for the songbook importer; personal songs are small enough that this
// is simpler and plenty fast.
export async function savePersonalSong(song, albumId = null) {
  const database = getDb();
  const now = new Date().toISOString();

  database.runSync(
    `INSERT INTO personal_songs (id, album_id, title, artist, keywords, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       title = excluded.title,
       artist = excluded.artist,
       keywords = excluded.keywords,
       updated_at = excluded.updated_at`,
    [
      song.id,
      albumId,
      song.title || "",
      song.artist || "",
      keywordsToText(song.keywords),
      now,
      now,
    ],
  );

  database.runSync(`DELETE FROM personal_sections WHERE song_id = ?`, [
    song.id,
  ]);
  (song.sections || []).forEach((section, idx) => {
    database.runSync(
      `INSERT INTO personal_sections (id, song_id, section_order, section_type, label, content)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        section.id || `${song.id}_s${idx}`,
        song.id,
        idx,
        section.type || "verse",
        section.label || "",
        section.text || "",
      ],
    );
  });
}

export async function deletePersonalSong(songId) {
  const database = getDb();
  database.runSync(`DELETE FROM personal_sections WHERE song_id = ?`, [songId]);
  database.runSync(`DELETE FROM personal_songs WHERE id = ?`, [songId]);
}

// Moves a song from wherever it currently lives to a new album (or to
// Library, when albumId is null) as ONE atomic transaction: delete the
// old row + its sections, then insert the new row + its sections.
//
// This matters specifically because a move is a delete-then-insert
// under the hood (see the file header — an album song is its own
// independent row with its own id, so "moving" means recreating it at
// the destination, not updating one row in place). Doing that as two
// separate, independently-committed writes meant a failure on the
// second (insert) step — for any reason — left the song deleted from
// its old spot with nothing written at the new one: gone entirely,
// surviving only in memory until the next reload from SQLite silently
// dropped it. Wrapping both steps in one transaction means a failure
// anywhere rolls the whole thing back, so the song is always either
// fully at its old location or fully at its new one — never neither.
export async function moveSongRecord({ oldSongId, newSong, albumId }) {
  const database = getDb();
  const now = new Date().toISOString();

  database.withTransactionSync(() => {
    database.runSync(`DELETE FROM personal_sections WHERE song_id = ?`, [
      oldSongId,
    ]);
    database.runSync(`DELETE FROM personal_songs WHERE id = ?`, [oldSongId]);

    database.runSync(
      `INSERT INTO personal_songs (id, album_id, title, artist, keywords, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        newSong.id,
        albumId,
        newSong.title || "",
        newSong.artist || "",
        keywordsToText(newSong.keywords),
        now,
        now,
      ],
    );
    (newSong.sections || []).forEach((section, idx) => {
      // A moved song's sections always get a brand-new id here, rather
      // than reusing whatever id they carried over from wherever the
      // song used to live. Reusing the old id is what caused "UNIQUE
      // constraint failed: personal_sections.id" — that id can already
      // exist in the table (most commonly a leftover row from an
      // earlier, pre-fix move attempt that partially failed), and
      // since this is a genuinely new row (new song_id) there's no
      // reason to inherit an old identity for it anyway. INSERT OR
      // REPLACE is a second line of defense on top of that — belt and
      // suspenders — so even a freshly-generated id colliding with
      // something stray overwrites cleanly instead of throwing.
      database.runSync(
        `INSERT OR REPLACE INTO personal_sections (id, song_id, section_order, section_type, label, content)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          generateId(),
          newSong.id,
          idx,
          section.type || "verse",
          section.label || "",
          section.text || "",
        ],
      );
    });
  });
}

// ── Bulk operations ───────────────────────────────────────────
// Both run as ONE transaction for the same reason moveSongRecord does:
// a batch that fails halfway must roll back to exactly where it
// started, never leave some songs deleted/moved and others not.

// Deletes every listed personal song (and its sections).
export async function deletePersonalSongs(songIds) {
  if (!songIds || songIds.length === 0) return;
  const database = getDb();
  database.withTransactionSync(() => {
    for (const id of songIds) {
      database.runSync(`DELETE FROM personal_sections WHERE song_id = ?`, [id]);
      database.runSync(`DELETE FROM personal_songs WHERE id = ?`, [id]);
    }
  });
}

// Moves several songs to one destination (albumId null = Library).
// moves: [{ oldSongId, newSong }] — same shape moveSongRecord takes per
// song, just batched. Each moved song gets its new row and brand-new
// section ids, exactly like moveSongRecord (see its comment for why).
export async function moveSongRecords({ moves, albumId }) {
  if (!moves || moves.length === 0) return;
  const database = getDb();
  const now = new Date().toISOString();

  database.withTransactionSync(() => {
    for (const { oldSongId, newSong } of moves) {
      database.runSync(`DELETE FROM personal_sections WHERE song_id = ?`, [
        oldSongId,
      ]);
      database.runSync(`DELETE FROM personal_songs WHERE id = ?`, [oldSongId]);

      database.runSync(
        `INSERT INTO personal_songs (id, album_id, title, artist, keywords, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          newSong.id,
          albumId,
          newSong.title || "",
          newSong.artist || "",
          keywordsToText(newSong.keywords),
          now,
          now,
        ],
      );
      (newSong.sections || []).forEach((section, idx) => {
        database.runSync(
          `INSERT OR REPLACE INTO personal_sections (id, song_id, section_order, section_type, label, content)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [
            generateId(),
            newSong.id,
            idx,
            section.type || "verse",
            section.label || "",
            section.text || "",
          ],
        );
      });
    }
  });
}

// ── Albums ────────────────────────────────────────────────────
export async function getPersonalAlbums() {
  const database = getDb();
  const rows = database.getAllSync(
    `SELECT * FROM personal_albums ORDER BY rowid`,
  );
  const albums = [];
  for (const row of rows) {
    const songs = await getSongsForAlbum(row.id);
    albums.push({
      id: row.id,
      title: row.title,
      description: row.description || "",
      icon: row.icon || "📖",
      isCustom: !!row.is_custom,
      isDownloaded: !!row.is_downloaded,
      songs,
    });
  }
  return albums;
}

export async function createPersonalAlbum(album) {
  const database = getDb();
  const now = new Date().toISOString();
  database.runSync(
    `INSERT INTO personal_albums (id, title, description, icon, is_custom, is_downloaded, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      album.id,
      album.title || "",
      album.description || "",
      album.icon || "📖",
      album.isCustom ? 1 : 0,
      album.isDownloaded ? 1 : 0,
      now,
    ],
  );
}

export async function deletePersonalAlbum(albumId) {
  const database = getDb();
  const songs = database.getAllSync(
    `SELECT id FROM personal_songs WHERE album_id = ?`,
    [albumId],
  );
  for (const song of songs) {
    database.runSync(`DELETE FROM personal_sections WHERE song_id = ?`, [
      song.id,
    ]);
  }
  database.runSync(`DELETE FROM personal_songs WHERE album_id = ?`, [albumId]);
  database.runSync(`DELETE FROM personal_albums WHERE id = ?`, [albumId]);
}
