// Deterministic content hashing for songbook sync.
//
// Why this exists: the Supabase `songs`/`lyrics_sections` tables don't
// (yet) carry a per-song `updated_at` or version column — only the parent
// songbook has a `version`. Without a real change-log, the only reliable
// way to tell "this specific song changed" from "this song is untouched"
// is to hash its full content (metadata + ordered section text) and
// compare hashes by stable `song_id`.
//
// This hash is stored locally (songs.content_hash) at import/update time
// and recomputed from whatever the server returns when checking for
// updates. When the planned Supabase admin system starts publishing real
// per-song change tracking (an `updated_at` column, or a dedicated
// delta/changes endpoint), the diffing in syncService.js can switch to
// trusting that directly and this hash becomes a fallback rather than
// the only signal — nothing else about the sync/apply pipeline needs to
// change, since everything downstream keys off `song_id` either way.
//
// The hash itself doesn't need to be cryptographic — just cheap, stable,
// and collision-unlikely for the sizes of text involved here. FNV-1a is
// a small, fast, dependency-free choice that works well in JS numbers.
function fnv1a(str) {
  let hash = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  // Force unsigned + hex for a compact, stable string representation.
  return (hash >>> 0).toString(16);
}

// Builds the canonical string a song's hash is computed from. Order
// matters for correctness (two songs with the same sections in a
// different order ARE different), so sections are sorted by
// section_order before joining — never trust the order they arrived in.
function canonicalSongString(song) {
  const sections = (song.sections || [])
    .slice()
    .sort((a, b) => (a.section_order || 0) - (b.section_order || 0))
    .map((s) =>
      [
        s.section_order ?? "",
        s.section_type || "",
        s.label || "",
        s.content || "",
      ].join("\u0001"),
    )
    .join("\u0002");

  return [
    song.song_number ?? "",
    song.title || "",
    song.artist || "",
    song.keywords || "",
    sections,
  ].join("\u0003");
}

export function computeSongContentHash(song) {
  return fnv1a(canonicalSongString(song));
}

// Rough on-disk size estimate for a song's text content, in bytes.
// Used to build the "storage size" figure shown on downloaded songbook
// cards. This deliberately mirrors what recalculateSongbookStorage()
// computes from SQLite directly (SUM(LENGTH(...))) — this JS-side
// version exists only for use before anything has been written to the
// database yet (e.g. estimating a pending download's size).
export function estimateSongBytes(song) {
  const metaBytes =
    (song.title || "").length +
    (song.artist || "").length +
    (song.keywords || "").length;
  const sectionBytes = (song.sections || []).reduce(
    (sum, s) => sum + (s.label || "").length + (s.content || "").length,
    0,
  );
  return metaBytes + sectionBytes;
}

export function formatStorageSize(bytes) {
  if (!bytes || bytes <= 0) return "0 KB";
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb < 10 ? kb.toFixed(1) : Math.round(kb)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(1)} MB`;
}
