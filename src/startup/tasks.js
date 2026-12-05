import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  initDatabase,
  checkDatabaseHealth,
  getDownloadedSongbooks,
  getAllSongsLite,
} from "../database";
import { supabase } from "../supabase";
import * as fileService from "../services/fileService";
import * as searchService from "../services/searchService";
import * as networkService from "../services/networkService";
import * as appUpdateService from "../services/appUpdateService";
import { loadTransitionSettings } from "../utils/transitionManager";
import { loadReadingAppearanceSettings } from "../utils/readingAppearanceSettings";
import {
  loadReadingSession,
  isRestoreSessionEnabled,
} from "../utils/readingSession";
import { isOnboardingCompleted } from "../utils/onboarding";
import { getUserName } from "../utils/userProfile";
import { initPersonalDatabase } from "../personalDatabase";

// ── Storage keys this app already uses elsewhere ─────────────
// (kept here, not re-exported, purely so this file can verify/report on
// them without importing every context/hook it doesn't otherwise need)
const THEME_KEY = "lyricavault_theme_v2";
const FAVOURITES_KEY = "lyricavault_favourites_v1";
const FIRST_LAUNCH_KEY = "lyricavault_has_launched_v1";

// Preference slots the app doesn't have dedicated features for yet
// (bookmarks, recently-viewed songs, last-opened songbook). Reserved here
// so a future feature can start reading/writing them immediately, and so
// startup always reports a consistent shape even before they exist.
const BOOKMARKS_KEY = "lyricavault_bookmarks_v1";
const RECENT_SONGS_KEY = "lyricavault_recent_songs_v1";
const LAST_SONGBOOK_KEY = "lyricavault_last_songbook_v1";

async function readJSON(key, fallback) {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

// ── Task: restore preferences ─────────────────────────────────
// Theme, transitions, reading appearance, and favourites each already own
// their loading/saving logic in their respective context/hook — this task
// doesn't replace that. It restores everything alongside them, in
// parallel, purely so the Startup Manager can (a) report success/failure
// per preference group and (b) gate the splash screen on real data being
// ready, not just "some context mounted".
export async function restorePreferencesTask() {
  const [
    theme,
    transitions,
    reading,
    favourites,
    bookmarks,
    recentSongs,
    lastSongbookId,
    readingSession,
    restoreSessionEnabled,
    onboardingCompleted,
    userName,
  ] = await Promise.all([
    readJSON(THEME_KEY, null),
    loadTransitionSettings().catch(() => null),
    loadReadingAppearanceSettings().catch(() => null),
    readJSON(FAVOURITES_KEY, []),
    readJSON(BOOKMARKS_KEY, []),
    readJSON(RECENT_SONGS_KEY, []),
    AsyncStorage.getItem(LAST_SONGBOOK_KEY).catch(() => null),
    loadReadingSession().catch(() => null),
    isRestoreSessionEnabled().catch(() => true),
    isOnboardingCompleted().catch(() => true),
    getUserName().catch(() => ""),
  ]);

  return {
    theme,
    transitions,
    reading,
    favourites,
    bookmarks,
    recentSongs,
    lastSongbookId,
    readingSession,
    restoreSessionEnabled,
    onboardingCompleted,
    userName,
  };
}

// ── Task: SQLite database + migrations ────────────────────────
export async function initDatabaseTask() {
  await initDatabase();
  return { ready: true };
}

// ── Task: personal database (own songs/albums) + one-time migration
// from the old AsyncStorage blobs ─────────────────────────────
// Separate database file, separate task, separate critical-failure
// entry from the songbook cache above — see personalDatabase.js for why
// that separation matters. Running this during startup (rather than
// waiting for useSongs/useAlbums to trigger it lazily on their own) means
// the one-time AsyncStorage migration is guaranteed to finish before
// Library ever tries to read from it.
export async function initPersonalDatabaseTask() {
  await initPersonalDatabase();
  return { ready: true };
}

// ── Task: Supabase client ─────────────────────────────────────
// The client is constructed at import time (src/supabase.js); this task
// just confirms it came up cleanly and restores any persisted session —
// it deliberately does NOT fetch songbooks or any table data.
export async function initSupabaseTask() {
  try {
    await supabase.auth.getSession();
    return { ready: true };
  } catch (err) {
    // Non-fatal — Browse/Store screens surface their own connection
    // errors when the user actually tries to use them.
    return { ready: false, error: err.message };
  }
}

// ── Task: verify cached songbooks ─────────────────────────────
// Depends on the database task, but calls initDatabase() itself too
// (idempotent — returns the already-open connection) so this task can run
// standalone if ever reordered.
export async function verifyCachedSongbooksTask() {
  await initDatabase();
  const songbooks = await getDownloadedSongbooks();
  return {
    count: songbooks.length,
    totalSongs: songbooks.reduce((sum, sb) => sum + (sb.total_songs || 0), 0),
    songbooks: songbooks.map((sb) => ({
      id: sb.id,
      name: sb.name,
      totalSongs: sb.total_songs,
    })),
  };
}

// ── Task: prepare search service ──────────────────────────────
// Seeds the in-memory search index with the cached songbook catalogue —
// the largest dataset and the one most worth having warm before Library
// renders. Personal-library/album songs get merged in later via
// searchService.addToIndex() once those finish loading.
export async function prepareSearchServiceTask() {
  await initDatabase();
  const songs = await getAllSongsLite();
  const count = searchService.buildIndex(songs);
  return { indexedCount: count };
}

// ── Task: essential services ──────────────────────────────────
// File Manager / Image Cache: make sure the directories other features
// (PDF export, background images) expect actually exist.
export async function initFileServiceTask() {
  return fileService.ensureDirectories();
}

// PDF Service: expo-print/expo-sharing are used lazily wherever export
// happens, so there's no persistent client to spin up — this task simply
// confirms the native modules are importable on this device/build.
export async function initPdfServiceTask() {
  try {
    await import("expo-print");
    await import("expo-sharing");
    return { ready: true };
  } catch (err) {
    return { ready: false, error: err.message };
  }
}

// Navigation: LyricaVault drives its own tab state rather than a
// react-navigation stack, so "initializing" it just means confirming the
// default route is resolvable. Kept as its own task so a future move to a
// real navigator has an obvious place to plug in.
export async function initNavigationTask() {
  return { ready: true, initialRoute: "library" };
}

// ── Task: first launch detection ──────────────────────────────
export async function detectFirstLaunchTask() {
  const hasLaunched = await AsyncStorage.getItem(FIRST_LAUNCH_KEY);
  const isFirstLaunch = !hasLaunched;
  if (isFirstLaunch) {
    await AsyncStorage.setItem(FIRST_LAUNCH_KEY, "true").catch(() => {});
  }
  return { isFirstLaunch };
}

// ── Task: network detection (non-blocking) ────────────────────
// Deliberately not awaited by the manager's critical batch — see
// StartupManager.js. Exposed here so it's still discoverable as one of
// the named startup tasks.
export function detectNetworkTask() {
  networkService.checkConnectivityInBackground();
  return networkService.getLastKnownStatus();
}

// ── Task: health checks ────────────────────────────────────────
// Calls initDatabase() defensively first (idempotent, cheap if already
// open) so this task never depends on task ordering elsewhere.
export async function healthChecksTask() {
  await initDatabase();
  const [database, storage] = await Promise.all([
    checkDatabaseHealth(),
    fileService.checkStorageHealth(),
  ]);
  return { database, storage };
}

// ── Task: app update check (background, not part of any awaited
// phase) ───────────────────────────────────────────────────────
// Skips itself entirely when offline, respects the 24h cache, and never
// throws — see src/services/appUpdateService.js for the detail. This is
// intentionally excluded from PHASE_1/PHASE_2 in StartupManager.js: it
// must never be able to delay the Library, even by a millisecond.
export async function checkAppUpdateTask() {
  return appUpdateService.checkForAppUpdate();
}
