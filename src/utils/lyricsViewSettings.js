import AsyncStorage from "@react-native-async-storage/async-storage";

export const LYRICS_VIEW_SETTINGS_STORAGE_KEY =
  "lyricavault_lyrics_view_settings_v1";

export const DEFAULT_LYRICS_VIEW_SETTINGS = {
  keepScreenAwake: false,
  fullScreen: false,
  showVerseLabels: false,
  highlightChorus: false,
};

function normalizeBoolean(value, fallback) {
  return typeof value === "boolean" ? value : fallback;
}

export function normalizeLyricsViewSettings(rawSettings) {
  const fallback = { ...DEFAULT_LYRICS_VIEW_SETTINGS };
  if (!rawSettings || typeof rawSettings !== "object") {
    return fallback;
  }

  return {
    keepScreenAwake: normalizeBoolean(
      rawSettings.keepScreenAwake,
      fallback.keepScreenAwake,
    ),
    fullScreen: normalizeBoolean(rawSettings.fullScreen, fallback.fullScreen),
    showVerseLabels: normalizeBoolean(
      rawSettings.showVerseLabels,
      fallback.showVerseLabels,
    ),
    highlightChorus: normalizeBoolean(
      rawSettings.highlightChorus,
      fallback.highlightChorus,
    ),
  };
}

export function resetLyricsViewSettings() {
  return { ...DEFAULT_LYRICS_VIEW_SETTINGS };
}

export async function loadLyricsViewSettings() {
  try {
    const raw = await AsyncStorage.getItem(LYRICS_VIEW_SETTINGS_STORAGE_KEY);
    if (!raw) {
      return { ...DEFAULT_LYRICS_VIEW_SETTINGS };
    }
    return normalizeLyricsViewSettings(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_LYRICS_VIEW_SETTINGS };
  }
}

export async function saveLyricsViewSettings(settings) {
  const normalized = normalizeLyricsViewSettings(settings);
  await AsyncStorage.setItem(
    LYRICS_VIEW_SETTINGS_STORAGE_KEY,
    JSON.stringify(normalized),
  );
  return normalized;
}
