import AsyncStorage from "@react-native-async-storage/async-storage";

export const TRANSITION_EFFECTS = [
  {
    id: "default",
    label: "Default",
    description: "Uses the app default motion",
  },
  { id: "fade", label: "Fade", description: "Soft fade between content" },
  { id: "slide", label: "Slide", description: "Slides horizontally" },
  { id: "box", label: "Box", description: "A subtle box-style zoom" },
  { id: "zoom", label: "Zoom", description: "A quick zoom-in transition" },
  { id: "flip", label: "Flip", description: "Flips the content plane" },
  { id: "scale", label: "Scale", description: "Scales down and back up" },
  { id: "cube", label: "Cube", description: "A cube-like swipe motion" },
  {
    id: "accordion",
    label: "Accordion",
    description: "Expands and collapses the content",
  },
  { id: "none", label: "None", description: "No custom animation" },
];

export const TRANSITION_SPEEDS = [
  { id: "slow", label: "Slow", duration: 560 },
  { id: "normal", label: "Normal", duration: 320 },
  { id: "fast", label: "Fast", duration: 200 },
];

const TRANSITION_SPEED_DURATION = {
  slow: 560,
  normal: 320,
  fast: 200,
};

export const DEFAULT_TRANSITION_SETTINGS = {
  libraryEffect: "default",
  lyricsEffect: "default",
  transitionSpeed: "normal",
};

export const TRANSITION_STORAGE_KEY = "lyricavault_transition_settings_v2";

const VALID_EFFECTS = new Set(TRANSITION_EFFECTS.map((effect) => effect.id));
const VALID_SPEEDS = new Set(TRANSITION_SPEEDS.map((speed) => speed.id));

function normalizeEffect(value, fallback) {
  if (VALID_EFFECTS.has(value)) {
    return value;
  }

  return VALID_EFFECTS.has(fallback) ? fallback : "default";
}

function normalizeSpeed(value, fallback) {
  if (VALID_SPEEDS.has(value)) {
    return value;
  }

  return VALID_SPEEDS.has(fallback) ? fallback : "normal";
}

export function normalizeTransitionSettings(rawSettings) {
  const fallback = { ...DEFAULT_TRANSITION_SETTINGS };
  if (!rawSettings || typeof rawSettings !== "object") {
    return fallback;
  }

  const legacyEffect =
    typeof rawSettings.effect === "string" ? rawSettings.effect : null;
  const libraryEffect = normalizeEffect(
    rawSettings.libraryEffect ?? legacyEffect,
    fallback.libraryEffect,
  );
  const lyricsEffect = normalizeEffect(
    rawSettings.lyricsEffect ?? legacyEffect,
    fallback.lyricsEffect,
  );
  const transitionSpeed = normalizeSpeed(
    rawSettings.transitionSpeed,
    fallback.transitionSpeed,
  );

  return { libraryEffect, lyricsEffect, transitionSpeed };
}

export function shouldApplyTransition(screenKey, transitionSettings) {
  const effect =
    screenKey === "lyrics"
      ? (transitionSettings?.lyricsEffect ?? transitionSettings?.effect)
      : (transitionSettings?.libraryEffect ?? transitionSettings?.effect);

  return Boolean(effect && effect !== "default" && effect !== "none");
}

export function getTransitionDuration(speed) {
  return TRANSITION_SPEED_DURATION[speed] ?? TRANSITION_SPEED_DURATION.normal;
}

export async function loadTransitionSettings() {
  try {
    const raw = await AsyncStorage.getItem(TRANSITION_STORAGE_KEY);
    if (!raw) {
      return { ...DEFAULT_TRANSITION_SETTINGS };
    }
    return normalizeTransitionSettings(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_TRANSITION_SETTINGS };
  }
}

export async function saveTransitionSettings(settings) {
  const normalized = normalizeTransitionSettings(settings);
  await AsyncStorage.setItem(
    TRANSITION_STORAGE_KEY,
    JSON.stringify(normalized),
  );
  return normalized;
}
