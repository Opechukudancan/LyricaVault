// Ranked multi-field search for the Library screen.
//
// Deliberately separate from filterSongs() in src/utils/index.js — that
// one is a simple title/artist/keyword filter used elsewhere (e.g.
// Home's inline search) where a quick, cheap match is all that's needed.
// This one does meaningfully more: it scans full lyrics text, ranks
// matches by which field they came from, and returns enough metadata
// (which field matched, a highlighted snippet for lyrics matches) for
// the result cards to show *why* a song showed up, not just that it did.

export const MatchField = {
  NUMBER: "number",
  EXACT_TITLE: "exact_title",
  TITLE: "title",
  AUTHOR: "author",
  TAG: "tag",
  LYRICS: "lyrics",
  SONGBOOK: "songbook",
};

// Ranking order per the spec — index doubles as sort priority. Dialing
// a number is the most deliberate, unambiguous kind of search someone
// can do here (there's only ever one song at a given library number),
// so it outranks even an exact title match.
const RANK_ORDER = [
  MatchField.NUMBER,
  MatchField.EXACT_TITLE,
  MatchField.TITLE,
  MatchField.AUTHOR,
  MatchField.TAG,
  MatchField.LYRICS,
  MatchField.SONGBOOK,
];

// Only the non-title matches get a visible "matched in ___" label — an
// exact or partial title match is already obvious from the title itself
// being shown prominently, so labeling it would just be noise.
const MATCH_LABELS = {
  [MatchField.AUTHOR]: "Matched in author",
  [MatchField.TAG]: "Matched in tags",
  [MatchField.LYRICS]: "Matched in lyrics",
  [MatchField.SONGBOOK]: "Matched in songbook",
};

function normalize(str) {
  return (str || "").toString().toLowerCase();
}

function songbookName(song) {
  return song.albumTitle || song.songbookName || "";
}

// Finds the first lyrics section containing the query and returns a
// short surrounding excerpt plus where the match sits within it, so the
// result card can render the matched portion highlighted.
function findLyricsSnippet(song, q) {
  for (const section of song.sections || []) {
    const text = section.text || "";
    const idx = normalize(text).indexOf(q);
    if (idx === -1) continue;

    const CONTEXT_BEFORE = 20;
    const CONTEXT_AFTER = 40;
    const start = Math.max(0, idx - CONTEXT_BEFORE);
    const end = Math.min(text.length, idx + q.length + CONTEXT_AFTER);

    const prefix = start > 0 ? "…" : "";
    const suffix = end < text.length ? "…" : "";
    const raw = text.slice(start, end).replace(/\s+/g, " ").trim();

    return {
      text: prefix + raw + suffix,
      matchStart: idx - start + prefix.length,
      matchLength: q.length,
    };
  }
  return null;
}

// Returns ranked results: [{ song, matchField, matchLabel, snippet }].
// snippet is only present for lyrics matches — everything else is
// obvious enough from the field itself (author/tag/songbook name is
// already shown as secondary info on the card).
export function searchSongs(songs, query, limit = 50) {
  const q = normalize(query).trim();
  if (!q) return [];

  const isNumericQuery = /^\d+$/.test(q);
  const results = [];

  for (const song of songs) {
    const title = normalize(song.title);
    const author = normalize(song.artist);
    const tags = (song.keywords || []).map(normalize);
    const book = normalize(songbookName(song));

    let matchField = null;
    let matchLabel = null;
    let snippet = null;

    if (isNumericQuery && song.libraryNumber === Number(q)) {
      matchField = MatchField.NUMBER;
      matchLabel = `Song #${song.libraryNumber}`;
    } else if (title === q) {
      matchField = MatchField.EXACT_TITLE;
    } else if (title.includes(q)) {
      matchField = MatchField.TITLE;
    } else if (author.includes(q)) {
      matchField = MatchField.AUTHOR;
    } else if (tags.some((t) => t.includes(q))) {
      matchField = MatchField.TAG;
    } else {
      const lyricsMatch = findLyricsSnippet(song, q);
      if (lyricsMatch) {
        matchField = MatchField.LYRICS;
        snippet = lyricsMatch;
      } else if (book.includes(q)) {
        matchField = MatchField.SONGBOOK;
      }
    }

    if (matchField) {
      results.push({
        song,
        matchField,
        matchLabel: matchLabel || MATCH_LABELS[matchField] || null,
        snippet,
      });
    }
  }

  results.sort((a, b) => {
    const rankDiff =
      RANK_ORDER.indexOf(a.matchField) - RANK_ORDER.indexOf(b.matchField);
    if (rankDiff !== 0) return rankDiff;
    return (a.song.title || "").localeCompare(b.song.title || "");
  });

  return results.slice(0, limit);
}
