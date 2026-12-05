// Reading-session persistence for the "Restore Previous Session" feature.
//
// This is deliberately just a thin AsyncStorage wrapper with no React in
// it — App.js owns *when* to save (on backgrounding, via AppState) and
// *when* to show the restore prompt; this file only owns the storage
// shape and the on/off preference.
//
// Session shape (kept flat and small — it's read on every launch):
//   {
//     songId, songTitle,
//     albumId, albumTitle,        // "songbook" the song was opened from
//     sectionIndex, sectionLabel, // which section (verse/chorus/...) was active
//     scrollOffset,                // vertical scroll within that section, best-effort
//     readingMode,                 // 'normal' | 'immersive' — descriptive only;
//                                   // actual appearance/settings are already
//                                   // restored globally via useReadingAppearance
//                                   // and lyricsViewSettings, so there's nothing
//                                   // extra to re-apply here.
//     savedAt,                     // epoch ms
//   }

import AsyncStorage from "@react-native-async-storage/async-storage";

const SESSION_KEY = "lyricavault_reading_session_v1";
const ENABLED_KEY = "lyricavault_restore_session_enabled_v1";

// ── Feature toggle (Settings) ─────────────────────────────────
export async function isRestoreSessionEnabled() {
  try {
    const raw = await AsyncStorage.getItem(ENABLED_KEY);
    return raw === null ? true : raw === "true"; // default: on
  } catch {
    return true;
  }
}

export async function setRestoreSessionEnabled(enabled) {
  try {
    await AsyncStorage.setItem(ENABLED_KEY, enabled ? "true" : "false");
    if (!enabled) {
      // Turning the feature off should also forget whatever was saved,
      // rather than leaving a stale session that reappears if it's ever
      // re-enabled.
      await clearReadingSession();
    }
  } catch {
    // Non-fatal.
  }
}

// ── Session read/write ─────────────────────────────────────────
export async function saveReadingSession(session) {
  if (!session?.songId) return;
  try {
    const enabled = await isRestoreSessionEnabled();
    if (!enabled) return;
    await AsyncStorage.setItem(
      SESSION_KEY,
      JSON.stringify({ ...session, savedAt: Date.now() }),
    );
  } catch {
    // Non-fatal — worst case the user just starts at Library next launch.
  }
}

export async function loadReadingSession() {
  try {
    const raw = await AsyncStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export async function clearReadingSession() {
  try {
    await AsyncStorage.removeItem(SESSION_KEY);
  } catch {
    // Non-fatal.
  }
}

// ── Display helper ───────────────────────────────────────────
// "2 hours ago", "Yesterday", "3 days ago", etc. Deliberately coarse —
// this is a glanceable card, not a precise timestamp.
export function formatRelativeTime(timestamp) {
  if (!timestamp) return "";
  const diffMs = Date.now() - timestamp;
  const minute = 60 * 1000;
  const hour = 60 * minute;
  const day = 24 * hour;

  if (diffMs < minute) return "Just now";
  if (diffMs < hour) {
    const mins = Math.floor(diffMs / minute);
    return `${mins} minute${mins === 1 ? "" : "s"} ago`;
  }
  if (diffMs < day) {
    const hrs = Math.floor(diffMs / hour);
    return `${hrs} hour${hrs === 1 ? "" : "s"} ago`;
  }
  if (diffMs < 2 * day) return "Yesterday";
  if (diffMs < 7 * day) {
    const days = Math.floor(diffMs / day);
    return `${days} days ago`;
  }
  const date = new Date(timestamp);
  return date.toLocaleDateString();
}
