// In-memory search index for instant local search across cached songs.
//
// Not owned by any single screen. Startup seeds it with the SQLite
// songbook catalogue — the largest, slowest-to-scan dataset — so it's warm
// before the Library ever renders. Screens can feed in additional songs
// later (personal library, albums) via addToIndex, and everything stays
// queryable through search(). This is a plain module-level singleton, not
// a hook, since the index itself isn't UI state — it doesn't need to
// trigger re-renders when it changes.

let index = [];
let ready = false;

function normalize(str) {
  return (str || "").toString().toLowerCase();
}

function keywordsToString(keywords) {
  return Array.isArray(keywords) ? keywords.join(" ") : keywords || "";
}

function toEntry(song) {
  const kw = keywordsToString(song.keywords);
  return {
    id: song.id,
    haystack: normalize(`${song.title || ""} ${song.artist || ""} ${kw}`),
    ref: song,
  };
}

// Replaces the whole index. Use for the initial startup build.
export function buildIndex(songs = []) {
  index = songs.map(toEntry);
  ready = true;
  return index.length;
}

// Merges in songs without dropping what's already indexed. Use once other
// data sources (personal library, albums) finish loading after startup.
export function addToIndex(songs = []) {
  const existingIds = new Set(index.map((e) => e.id));
  for (const song of songs) {
    if (!existingIds.has(song.id)) {
      index.push(toEntry(song));
      existingIds.add(song.id);
    }
  }
  ready = true;
  return index.length;
}

export function search(query, limit = 50) {
  const q = normalize(query).trim();
  if (!q) return [];
  const results = [];
  for (const entry of index) {
    if (entry.haystack.includes(q)) {
      results.push(entry.ref);
      if (results.length >= limit) break;
    }
  }
  return results;
}

export function isReady() {
  return ready;
}

export function size() {
  return index.length;
}

export function reset() {
  index = [];
  ready = false;
}
