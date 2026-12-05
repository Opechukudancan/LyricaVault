import * as SQLite from "expo-sqlite";
import * as FileSystem from "expo-file-system";
import { computeSongContentHash } from "./utils/songContentHash";

const DB_NAME = "lyricavault.db";
let db = null;

// ── Schema migrations ────────────────────────────────────────
//
// Bumping CURRENT_SCHEMA_VERSION and adding a new entry to MIGRATIONS is
// the only thing future schema changes should need. Every migration must
// be additive/non-destructive (ALTER TABLE ADD COLUMN, CREATE TABLE IF NOT
// EXISTS, CREATE INDEX IF NOT EXISTS, etc.) — never DROP or DELETE user
// data here. Migrations run in order, each exactly once, tracked via
// SQLite's built-in `PRAGMA user_version`.
const CURRENT_SCHEMA_VERSION = 2;

// MIGRATIONS[n] upgrades a database FROM version n TO version n+1.
// Version 1 is the baseline schema (already created by initDatabase's
// CREATE TABLE IF NOT EXISTS block below).
const MIGRATIONS = [
  // v1 → v2 (Phase 2.6 — incremental songbook updates): adds a per-song
  // content hash so an update can tell which songs actually changed
  // without rewriting the whole songbook, and a per-songbook storage
  // size so downloaded songbook cards can show it without a live scan.
  (database) => {
    database.execSync(`ALTER TABLE songs ADD COLUMN content_hash TEXT`);
    database.execSync(
      `ALTER TABLE songbooks ADD COLUMN storage_bytes INTEGER DEFAULT 0`,
    );
  },
];

function runMigrations(database) {
  const row = database.getFirstSync("PRAGMA user_version");
  let version = row?.user_version ?? 0;

  // Fresh install (tables just created) or an install that predates
  // version tracking — treat as already at baseline, nothing to migrate.
  if (version === 0) {
    database.execSync(`PRAGMA user_version = ${CURRENT_SCHEMA_VERSION}`);
    return { fromVersion: 0, toVersion: CURRENT_SCHEMA_VERSION, applied: 0 };
  }

  let applied = 0;
  while (version < CURRENT_SCHEMA_VERSION) {
    const migrate = MIGRATIONS[version - 1];
    if (typeof migrate === "function") {
      migrate(database);
      applied += 1;
    }
    version += 1;
  }

  if (applied > 0) {
    database.execSync(`PRAGMA user_version = ${CURRENT_SCHEMA_VERSION}`);
  }

  return { fromVersion: row?.user_version ?? 0, toVersion: version, applied };
}

// ── Open / initialise database ───────────────────────────────
export async function initDatabase() {
  if (db) return db;

  try {
    db = SQLite.openDatabaseSync(DB_NAME);

    db.execSync(`
      PRAGMA journal_mode = WAL;

      CREATE TABLE IF NOT EXISTS songbooks (
        id              TEXT PRIMARY KEY,
        name            TEXT NOT NULL,
        description     TEXT,
        language        TEXT,
        icon            TEXT,
        cover_image_url TEXT,
        cover_color     TEXT DEFAULT '#4a3db0',
        version         INTEGER DEFAULT 1,
        total_songs     INTEGER DEFAULT 0,
        storage_bytes   INTEGER DEFAULT 0,
        downloaded_at   TEXT,
        updated_at      TEXT
      );

      CREATE TABLE IF NOT EXISTS songs (
        id           TEXT PRIMARY KEY,
        songbook_id  TEXT NOT NULL,
        song_number  INTEGER,
        title        TEXT NOT NULL,
        artist       TEXT,
        keywords     TEXT,
        content_hash TEXT
      );

      CREATE TABLE IF NOT EXISTS lyrics_sections (
        id            TEXT PRIMARY KEY,
        song_id       TEXT NOT NULL,
        section_order INTEGER,
        section_type  TEXT,
        label         TEXT,
        content       TEXT
      );

      CREATE INDEX IF NOT EXISTS idx_songs_songbook
        ON songs(songbook_id);

      CREATE INDEX IF NOT EXISTS idx_sections_song
        ON lyrics_sections(song_id);

      CREATE INDEX IF NOT EXISTS idx_songs_title
        ON songs(title);
    `);
    // One-time cleanup: remove any orphaned songs/sections left behind
    // by earlier versions that didn't cascade-delete properly.
    // No-op if nothing is orphaned.
    db.execSync(`
      DELETE FROM lyrics_sections
        WHERE song_id NOT IN (SELECT id FROM songs);

      DELETE FROM songs
        WHERE songbook_id NOT IN (SELECT id FROM songbooks);
    `);

    const migrationResult = runMigrations(db);
    if (migrationResult.applied > 0) {
      console.log(
        `DB migrated: v${migrationResult.fromVersion} → v${migrationResult.toVersion}`,
      );
    }

    return db;
  } catch (err) {
    console.log("DB init error:", err);
    db = null;
    throw err;
  }
}

function getDb() {
  if (!db)
    throw new Error("Database not initialized. Call initDatabase() first.");
  return db;
}

// ── Reset (recovery action) ─────────────────────────────────
// Used by the Startup Error screen's "Restore Local Database" action.
// Deliberately destructive and last-resort: closes and deletes the
// database file entirely, then recreates it fresh via initDatabase().
// This loses downloaded songbook content (songs/lyrics/sections) — but
// NOT the personal library, favourites, albums, or any settings, all of
// which live in AsyncStorage, untouched by this. The caller is
// responsible for confirming with the user before calling this; nothing
// here prompts on its own.
export async function resetDatabase() {
  if (db) {
    try {
      db.closeSync();
    } catch {
      // Best-effort — if the database is corrupted enough that even
      // closing it throws, proceed to delete anyway.
    }
    db = null;
  }

  try {
    await SQLite.deleteDatabaseAsync(DB_NAME);
  } catch {
    // Non-fatal — e.g. no file existed yet. The goal is "end up with a
    // working database", not "guarantee a prior file was removed".
  }

  // expo-sqlite's deleteDatabaseAsync doesn't reliably clean up the WAL
  // journal-mode sidecar files (-wal, -shm) — a stale one left over from
  // a corrupted database can resurrect the same problem on next open, so
  // remove them directly as a best-effort extra step.
  try {
    const base = `${FileSystem.documentDirectory}SQLite/${DB_NAME}`;
    await FileSystem.deleteAsync(`${base}-wal`, { idempotent: true });
    await FileSystem.deleteAsync(`${base}-shm`, { idempotent: true });
  } catch {
    // Non-fatal.
  }

  return initDatabase();
}

// ── Health check ─────────────────────────────────────────────
// Lightweight, side-effect-free sanity check — not a full integrity scan.
// Confirms the connection is alive and the expected tables exist.
export async function checkDatabaseHealth() {
  try {
    const database = getDb();
    database.getFirstSync("SELECT 1 AS ok");
    const tables = database.getAllSync(
      `SELECT name FROM sqlite_master WHERE type='table'`,
    );
    const tableNames = tables.map((t) => t.name);
    const requiredTables = ["songbooks", "songs", "lyrics_sections"];
    const missing = requiredTables.filter((t) => !tableNames.includes(t));
    return { healthy: missing.length === 0, missingTables: missing };
  } catch (err) {
    return { healthy: false, error: err.message };
  }
}

// ── Songbooks ────────────────────────────────────────────────

export async function getDownloadedSongbooks() {
  const database = getDb();
  return database.getAllSync("SELECT * FROM songbooks ORDER BY name ASC");
}

export async function getSongbookById(id) {
  const database = getDb();
  return database.getFirstSync("SELECT * FROM songbooks WHERE id = ?", [id]);
}

export async function saveSongbook(songbook) {
  const database = getDb();
  database.runSync(
    `INSERT OR REPLACE INTO songbooks
      (id, name, description, language, icon,
       cover_image_url, cover_color, version,
       total_songs, downloaded_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      songbook.id,
      songbook.name,
      songbook.description || "",
      songbook.language || "",
      songbook.icon || "📖",
      songbook.cover_image_url || null,
      songbook.cover_color || "#4a3db0",
      songbook.version || 1,
      songbook.total_songs || 0,
      new Date().toISOString(),
      songbook.updated_at || new Date().toISOString(),
    ],
  );
}

export async function deleteSongbook(id) {
  const database = getDb();
  database.withTransactionSync(() => {
    // Delete sections first, then songs, then the songbook itself —
    // no FK cascade is configured, so this must be done explicitly.
    database.runSync(
      `DELETE FROM lyrics_sections
       WHERE song_id IN (
         SELECT id FROM songs WHERE songbook_id = ?
       )`,
      [id],
    );
    database.runSync("DELETE FROM songs WHERE songbook_id = ?", [id]);
    database.runSync("DELETE FROM songbooks WHERE id = ?", [id]);
  });
}

export async function isSongbookDownloaded(id) {
  const database = getDb();
  const row = database.getFirstSync("SELECT id FROM songbooks WHERE id = ?", [
    id,
  ]);
  return !!row;
}

// ── Songs ────────────────────────────────────────────────────

export async function getSongsBySongbook(songbookId) {
  const database = getDb();
  return database.getAllSync(
    `SELECT * FROM songs
     WHERE songbook_id = ?
     ORDER BY song_number ASC, title ASC`,
    [songbookId],
  );
}

export async function getSongById(id) {
  const database = getDb();
  return database.getFirstSync("SELECT * FROM songs WHERE id = ?", [id]);
}

// Minimal columns only (no sections join) — used to seed the in-memory
// search index quickly at startup without pulling full lyrics for every
// cached song.
export async function getAllSongsLite() {
  const database = getDb();
  return database.getAllSync(
    `SELECT id, title, artist, keywords, songbook_id FROM songs`,
  );
}

export async function searchSongs(query) {
  const database = getDb();
  const q = `%${query}%`;
  return database.getAllSync(
    `SELECT s.*, sb.name as songbook_name, sb.icon as songbook_icon
     FROM songs s
     JOIN songbooks sb ON s.songbook_id = sb.id
     WHERE s.title LIKE ?
        OR s.keywords LIKE ?
        OR s.artist LIKE ?
     ORDER BY s.title ASC
     LIMIT 50`,
    [q, q, q],
  );
}

export async function saveSong(song) {
  const database = getDb();
  database.runSync(
    `INSERT OR REPLACE INTO songs
      (id, songbook_id, song_number, title, artist, keywords)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [
      song.id,
      song.songbook_id,
      song.song_number || 0,
      song.title,
      song.artist || "",
      song.keywords || "",
    ],
  );
}

// ── Lyrics Sections ──────────────────────────────────────────

export async function getSectionsBySong(songId) {
  const database = getDb();
  return database.getAllSync(
    `SELECT * FROM lyrics_sections
     WHERE song_id = ?
     ORDER BY section_order ASC`,
    [songId],
  );
}

export async function saveSection(section) {
  const database = getDb();
  database.runSync(
    `INSERT OR REPLACE INTO lyrics_sections
      (id, song_id, section_order, section_type, label, content)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [
      section.id,
      section.song_id,
      section.section_order || 0,
      section.section_type || "verse",
      section.label || "Verse",
      section.content || "",
    ],
  );
}

// ── Bulk import ───────────────────────────────────────────────

export async function importSongbookJSON(data) {
  const database = getDb();
  const songbookId = data.songbook.id;

  // Clear existing songs + sections for this songbook first, so that
  // songs removed upstream (e.g. during an update) don't linger on-device.
  database.withTransactionSync(() => {
    database.runSync(
      `DELETE FROM lyrics_sections
       WHERE song_id IN (
         SELECT id FROM songs WHERE songbook_id = ?
       )`,
      [songbookId],
    );
    database.runSync("DELETE FROM songs WHERE songbook_id = ?", [songbookId]);
  });

  // Save songbook
  await saveSongbook(data.songbook);

  // Save all songs and sections
  database.withTransactionSync(() => {
    for (const song of data.songs || []) {
      database.runSync(
        `INSERT OR REPLACE INTO songs
          (id, songbook_id, song_number, title, artist, keywords, content_hash)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          song.id,
          data.songbook.id,
          song.song_number || 0,
          song.title || "",
          song.artist || "",
          song.keywords || "",
          computeSongContentHash(song),
        ],
      );

      for (const section of song.sections || []) {
        database.runSync(
          `INSERT OR REPLACE INTO lyrics_sections
            (id, song_id, section_order, section_type, label, content)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [
            section.id,
            song.id,
            section.section_order || 0,
            section.section_type || "verse",
            section.label || "Verse",
            section.content || "",
          ],
        );
      }
    }
  });

  // Update total songs count + on-disk size estimate
  database.runSync(
    `UPDATE songbooks
     SET total_songs = (
       SELECT COUNT(*) FROM songs WHERE songbook_id = ?
     )
     WHERE id = ?`,
    [data.songbook.id, data.songbook.id],
  );
  await recalculateSongbookStorage(data.songbook.id);
}

// ── Incremental update support (Phase 2.6) ─────────────────────
//
// Everything below supports updating an already-downloaded songbook by
// touching only the songs that actually changed, rather than deleting
// and re-importing the whole thing (that's still what importSongbookJSON
// above does, and it's kept exactly as-is for first-time downloads).

// Cheap id → content_hash map for a downloaded songbook, used by
// syncService to diff against freshly-fetched remote content.
export async function getSongContentHashes(songbookId) {
  const database = getDb();
  const rows = database.getAllSync(
    `SELECT id, content_hash FROM songs WHERE songbook_id = ?`,
    [songbookId],
  );
  const map = {};
  for (const row of rows) map[row.id] = row.content_hash;
  return map;
}

// Recomputes and persists a songbook's on-disk text size directly from
// SQLite (sum of song metadata + section content lengths). Cheap single
// aggregate query — safe to call after any write that changes content.
export async function recalculateSongbookStorage(songbookId) {
  const database = getDb();
  const row = database.getFirstSync(
    `SELECT
       (SELECT COALESCE(SUM(
          LENGTH(title) + LENGTH(COALESCE(artist,'')) + LENGTH(COALESCE(keywords,''))
        ), 0) FROM songs WHERE songbook_id = ?)
       +
       (SELECT COALESCE(SUM(
          LENGTH(COALESCE(label,'')) + LENGTH(COALESCE(content,''))
        ), 0) FROM lyrics_sections WHERE song_id IN (
          SELECT id FROM songs WHERE songbook_id = ?
        ))
       AS total_bytes`,
    [songbookId, songbookId],
  );
  const bytes = row?.total_bytes || 0;
  database.runSync(`UPDATE songbooks SET storage_bytes = ? WHERE id = ?`, [
    bytes,
    songbookId,
  ]);
  return bytes;
}

// Applies a precomputed delta (added/modified songs with full content,
// plus deleted song ids) to a downloaded songbook in a single atomic
// transaction. If anything in here throws, expo-sqlite rolls the whole
// transaction back — nothing is left half-applied, and the songbook's
// `version` (bumped as the last statement) only advances on success.
//
// `added` and `modified` are both arrays of full song objects (same
// shape as importSongbookJSON's `data.songs` — {id, song_number, title,
// artist, keywords, sections: [...]}). `deletedIds` is an array of
// song ids no longer present remotely. `remoteSongbook` supplies the
// songbook's own current row (name/description/version/etc.) so its
// metadata — not just its song list — stays in sync too.
export async function applySongbookDelta({
  songbookId,
  added = [],
  modified = [],
  deletedIds = [],
  remoteSongbook,
}) {
  const database = getDb();

  database.withTransactionSync(() => {
    // Deleted songs: remove sections first (no FK cascade configured),
    // then the song rows themselves.
    for (const id of deletedIds) {
      database.runSync(`DELETE FROM lyrics_sections WHERE song_id = ?`, [id]);
      database.runSync(`DELETE FROM songs WHERE id = ?`, [id]);
    }

    // Added + modified songs: replace the song row and its sections.
    // A plain DELETE-then-INSERT of that song's sections (rather than
    // trying to diff individual sections) keeps this simple and correct
    // — sections are cheap and small compared to re-touching every song
    // in the songbook, which is the actual thing this is avoiding.
    for (const song of [...added, ...modified]) {
      database.runSync(
        `INSERT OR REPLACE INTO songs
          (id, songbook_id, song_number, title, artist, keywords, content_hash)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          song.id,
          songbookId,
          song.song_number || 0,
          song.title || "",
          song.artist || "",
          song.keywords || "",
          computeSongContentHash(song),
        ],
      );
      database.runSync(`DELETE FROM lyrics_sections WHERE song_id = ?`, [
        song.id,
      ]);
      for (const section of song.sections || []) {
        database.runSync(
          `INSERT OR REPLACE INTO lyrics_sections
            (id, song_id, section_order, section_type, label, content)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [
            section.id,
            song.id,
            section.section_order || 0,
            section.section_type || "verse",
            section.label || "Verse",
            section.content || "",
          ],
        );
      }
    }

    // Refresh the songbook's own row last — total_songs is recomputed
    // from the table we just finished writing, and version (along with
    // any other metadata the admin system changed) only moves forward
    // once everything above has succeeded in this same transaction
    // (that's the "update only after success" guarantee). downloaded_at
    // is deliberately left untouched — it's the original download date,
    // not a "last updated" timestamp.
    const sb = remoteSongbook || {};
    database.runSync(
      `UPDATE songbooks
       SET name             = COALESCE(?, name),
           description      = COALESCE(?, description),
           language         = COALESCE(?, language),
           icon             = COALESCE(?, icon),
           cover_image_url  = COALESCE(?, cover_image_url),
           cover_color      = COALESCE(?, cover_color),
           version          = COALESCE(?, version),
           total_songs      = (SELECT COUNT(*) FROM songs WHERE songbook_id = ?),
           updated_at       = ?
       WHERE id = ?`,
      [
        sb.name ?? null,
        sb.description ?? null,
        sb.language ?? null,
        sb.icon ?? null,
        sb.cover_image_url ?? null,
        sb.cover_color ?? null,
        sb.version ?? null,
        songbookId,
        new Date().toISOString(),
        songbookId,
      ],
    );
  });

  // Storage size is a plain read-aggregate over the now-committed data,
  // not part of the correctness-critical transaction above.
  await recalculateSongbookStorage(songbookId);
}

// ── Get full song with sections ───────────────────────────────

export async function getFullSong(songId) {
  const song = await getSongById(songId);
  if (!song) return null;

  const sections = await getSectionsBySong(songId);

  return {
    ...song,
    keywords: song.keywords ? song.keywords.split(",") : [],
    sections: sections.map((s) => ({
      id: s.id,
      type: s.section_type,
      label: s.label,
      text: s.content,
    })),
  };
}
