// Recently-opened song tracking for the Home screen.
//
// The storage key here was already reserved back in Phase 1.2's startup
// preferences restore (RECENT_SONGS_KEY, loaded at launch so it's ready
// before Library/Home render) — but nothing ever actually wrote to it.
// This is that other half: App.js calls recordOpenedSong() every time a
// song is opened, and this file owns the read/write/dedup shape so that
// logic doesn't get duplicated wherever "open a song" happens.
//
// Deliberately stores small entries — {id, openedAt} — not full song
// objects. Songs can be edited or deleted after being opened; resolving
// an id against the current song list at render time (see App.js) means
// a stale/deleted song simply drops out of the list instead of showing
// outdated content.

import AsyncStorage from "@react-native-async-storage/async-storage";

const RECENT_SONGS_KEY = "lyricavault_recent_songs_v1";
const MAX_RECENT = 15;

export async function loadRecentSongEntries() {
  try {
    const raw = await AsyncStorage.getItem(RECENT_SONGS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function persist(entries) {
  try {
    await AsyncStorage.setItem(RECENT_SONGS_KEY, JSON.stringify(entries));
  } catch {
    // Non-fatal — worst case Recently Opened is missing an entry or two
    // until the next successful write.
  }
}

// Moves songId to the front (or inserts it), dedups, caps the list, and
// persists — returns the new list so the caller can update its own state
// in the same tick rather than waiting on a re-read.
export async function recordOpenedSong(songId, existingEntries) {
  if (!songId) return existingEntries || [];
  const current = existingEntries ?? (await loadRecentSongEntries());
  const withoutThisSong = current.filter((e) => e.id !== songId);
  const updated = [
    { id: songId, openedAt: Date.now() },
    ...withoutThisSong,
  ].slice(0, MAX_RECENT);
  persist(updated).catch(() => {});
  return updated;
}
