import AsyncStorage from "@react-native-async-storage/async-storage";

export const READING_APPEARANCE_STORAGE_KEY =
  "lyricavault_reading_appearance_v1";

export const READING_THEMES = {
  default: {
    id: "default",
    label: "Default (Original)",
    icon: "✨",
    backgroundColor: null,
    textColor: null,
    fontFamily: "Default",
    fontWeight: "normal",
  },
  sepia: {
    id: "sepia",
    label: "Sepia",
    icon: "📜",
    gradientColors: ["#f5e6c8", "#e8c9a0"],
    gradientAngle: 135,
    textColor: "#4a3117",
    fontFamily: "Merriweather",
    fontWeight: "normal",
  },
  twilight: {
    id: "twilight",
    label: "Twilight",
    icon: "🌆",
    gradientColors: ["#1c1533", "#3d2a63"],
    gradientAngle: 135,
    textColor: "#e9e0ff",
    fontFamily: "Lato",
    fontWeight: "normal",
  },
  forest: {
    id: "forest",
    label: "Forest",
    icon: "🌲",
    gradientColors: ["#0f2818", "#1f4a2e"],
    gradientAngle: 135,
    textColor: "#f2e9c9",
    fontFamily: "Open Sans",
    fontWeight: "normal",
  },
  ocean: {
    id: "ocean",
    label: "Ocean",
    icon: "🌊",
    gradientColors: ["#082030", "#0f4a63"],
    gradientAngle: 135,
    textColor: "#e8f6f6",
    fontFamily: "Noto Sans",
    fontWeight: "light",
  },
  ivory: {
    id: "ivory",
    label: "Ivory",
    icon: "🕊️",
    gradientColors: ["#faf6ec", "#efe4cd"],
    gradientAngle: 135,
    textColor: "#2b2419",
    fontFamily: "Merriweather",
    fontWeight: "normal",
  },
  stage: {
    id: "stage",
    label: "Stage",
    icon: "🎤",
    gradientColors: ["#000000", "#1c1c2e"],
    gradientAngle: 180,
    textColor: "#fdfdfd",
    fontFamily: "Open Sans",
    fontWeight: "bold",
  },
  highContrast: {
    id: "highContrast",
    label: "High Contrast",
    icon: "👁",
    // Kept as a flat solid color deliberately — this is the
    // accessibility-focused theme, and a gradient risks the text
    // crossing into a lower-contrast region at some point on screen.
    backgroundColor: "#000000",
    textColor: "#f5ff00",
    fontFamily: "Roboto",
    fontWeight: "bold",
  },
};

export const FONT_FAMILIES = [
  { id: "Default", label: "Default", preview: "AaBbCc" },
  { id: "Roboto", label: "Roboto", preview: "AaBbCc" },
  { id: "Open Sans", label: "Open Sans", preview: "AaBbCc" },
  { id: "Lato", label: "Lato", preview: "AaBbCc" },
  { id: "Merriweather", label: "Merriweather", preview: "AaBbCc" },
  { id: "Noto Sans", label: "Noto Sans", preview: "AaBbCc" },
  { id: "Noto Serif", label: "Noto Serif", preview: "AaBbCc" },
  { id: "Monospace", label: "Monospace", preview: "AaBbCc" },
];

export const FONT_WEIGHTS = [
  { id: "light", label: "Light" },
  { id: "normal", label: "Normal" },
  { id: "medium", label: "Medium" },
  { id: "bold", label: "Bold" },
];

export const IMAGE_FITS = [
  { id: "cover", label: "Fill" },
  { id: "contain", label: "Fit" },
  { id: "stretch", label: "Stretch" },
  { id: "repeat", label: "Tile" },
  { id: "center", label: "Center" },
];

export const READING_MODES = [
  { id: "preset", label: "Preset Themes", icon: "🎨" },
  { id: "custom", label: "Custom Colors", icon: "🖌️" },
  { id: "image", label: "Background Image", icon: "🖼️" },
];

export const SWATCH_COLORS = [
  "#000000",
  "#1a1a1a",
  "#2b2419",
  "#4a3117",
  "#5c2f12",
  "#1c1533",
  "#15311f",
  "#0c2c3e",
  "#0a0a0a",
  "#3a1450",
  "#ffffff",
  "#faf6ec",
  "#f2e3c4",
  "#f5ff00",
  "#e9e0ff",
  "#f2e9c9",
  "#e8f6f6",
  "#ffd8a8",
  "#ffb3c6",
  "#b8f2c9",
  "#a0d8ff",
  "#d4a5ff",
  "#ff8787",
  "#ffa94d",
  "#69db7c",
  "#4dabf7",
  "#845ef7",
  "#f783ac",
  "#495057",
  "#adb5bd",
];

export const DEFAULT_READING_APPEARANCE_SETTINGS = {
  mode: "preset",
  baseMode: "preset",
  theme: "default",
  fontFamily: "Default",
  fontWeight: "normal",
  fontSize: 20,
  customBackgroundType: "solid",
  customSolidColor: "#1c1533",
  customGradientColors: ["#1c1533", "#4a3db0"],
  customGradientAngle: 135,
  customTextColor: "#ffffff",
  backgroundImageUri: null,
  backgroundImageFit: "cover",
  backgroundOpacity: 1,
  backgroundBlur: 0,
  darkOverlay: 0,
};

function normalizeString(value, fallback) {
  return typeof value === "string" && value ? value : fallback;
}

function normalizeNumber(value, fallback, min, max) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}

function normalizeHex(value, fallback) {
  if (typeof value === "string" && /^#[0-9a-fA-F]{6}$/.test(value)) {
    return value;
  }
  return fallback;
}

function normalizeGradientColors(value, fallback) {
  if (!Array.isArray(value) || value.length < 2) return fallback;
  const cleaned = value
    .filter((c) => typeof c === "string" && /^#[0-9a-fA-F]{6}$/.test(c))
    .slice(0, 12);
  return cleaned.length >= 2 ? cleaned : fallback;
}

export function normalizeReadingAppearanceSettings(rawSettings) {
  const fallback = { ...DEFAULT_READING_APPEARANCE_SETTINGS };
  if (!rawSettings || typeof rawSettings !== "object") {
    return fallback;
  }

  const theme = READING_THEMES[rawSettings.theme]
    ? rawSettings.theme
    : fallback.theme;

  const mode = ["preset", "custom", "image"].includes(rawSettings.mode)
    ? rawSettings.mode
    : fallback.mode;

  const baseMode = ["preset", "custom"].includes(rawSettings.baseMode)
    ? rawSettings.baseMode
    : fallback.baseMode;

  return {
    mode,
    baseMode,
    theme,
    fontFamily: normalizeString(rawSettings.fontFamily, fallback.fontFamily),
    fontWeight: normalizeString(rawSettings.fontWeight, fallback.fontWeight),
    fontSize: normalizeNumber(rawSettings.fontSize, fallback.fontSize, 12, 36),
    customBackgroundType: ["solid", "gradient"].includes(
      rawSettings.customBackgroundType,
    )
      ? rawSettings.customBackgroundType
      : fallback.customBackgroundType,
    customSolidColor: normalizeHex(
      rawSettings.customSolidColor,
      fallback.customSolidColor,
    ),
    customGradientColors: normalizeGradientColors(
      rawSettings.customGradientColors,
      fallback.customGradientColors,
    ),
    customGradientAngle: normalizeNumber(
      rawSettings.customGradientAngle,
      fallback.customGradientAngle,
      0,
      359,
    ),
    customTextColor: normalizeHex(
      rawSettings.customTextColor,
      fallback.customTextColor,
    ),
    backgroundImageUri: normalizeString(
      rawSettings.backgroundImageUri,
      fallback.backgroundImageUri,
    ),
    backgroundImageFit: normalizeString(
      rawSettings.backgroundImageFit,
      fallback.backgroundImageFit,
    ),
    backgroundOpacity: normalizeNumber(
      rawSettings.backgroundOpacity,
      fallback.backgroundOpacity,
      0,
      1,
    ),
    backgroundBlur: normalizeNumber(
      rawSettings.backgroundBlur,
      fallback.backgroundBlur,
      0,
      20,
    ),
    darkOverlay: normalizeNumber(
      rawSettings.darkOverlay,
      fallback.darkOverlay,
      0,
      0.8,
    ),
  };
}

export function getThemeDefinition(themeId) {
  return READING_THEMES[themeId] || READING_THEMES.sepia;
}

export function applyThemeToSettings(settings, themeId) {
  const theme = getThemeDefinition(themeId);
  return {
    ...settings,
    theme: themeId,
    fontFamily: settings.fontFamily || theme.fontFamily,
    fontWeight: settings.fontWeight || theme.fontWeight,
  };
}

// --- Contrast checking (WCAG relative luminance) ---

export function hexToRgb(hex) {
  const clean = (hex || "#000000").replace("#", "");
  const bigint = parseInt(clean, 16);
  return {
    r: (bigint >> 16) & 255,
    g: (bigint >> 8) & 255,
    b: bigint & 255,
  };
}

function relativeLuminance({ r, g, b }) {
  const [R, G, B] = [r, g, b].map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * R + 0.7152 * G + 0.0722 * B;
}

export function getContrastRatio(hexA, hexB) {
  const lA = relativeLuminance(hexToRgb(hexA));
  const lB = relativeLuminance(hexToRgb(hexB));
  const lighter = Math.max(lA, lB);
  const darker = Math.min(lA, lB);
  return (lighter + 0.05) / (darker + 0.05);
}

export const MIN_READABLE_CONTRAST = 4.5;

export function isContrastReadable(textHex, backgroundHex) {
  return getContrastRatio(textHex, backgroundHex) >= MIN_READABLE_CONTRAST;
}

// Returns whichever of pure black/white contrasts best against the
// given background — used for the "auto-fix" contrast action.
export function getReadableTextColor(backgroundHex) {
  const whiteContrast = getContrastRatio("#ffffff", backgroundHex);
  const blackContrast = getContrastRatio("#000000", backgroundHex);
  return whiteContrast >= blackContrast ? "#ffffff" : "#000000";
}

// Average a gradient's stops into one representative color, for
// contrast-checking text against a gradient background.
export function averageGradientColor(colors) {
  if (!Array.isArray(colors) || colors.length === 0) return "#000000";
  const totals = colors.reduce(
    (acc, hex) => {
      const { r, g, b } = hexToRgb(hex);
      return { r: acc.r + r, g: acc.g + g, b: acc.b + b };
    },
    { r: 0, g: 0, b: 0 },
  );
  const n = colors.length;
  const toHex = (v) =>
    Math.round(v / n)
      .toString(16)
      .padStart(2, "0");
  return `#${toHex(totals.r)}${toHex(totals.g)}${toHex(totals.b)}`;
}

// Converts a 0-359 compass-style angle into expo-linear-gradient's
// fractional start/end coordinates.
export function angleToGradientPoints(angle) {
  const rad = (angle * Math.PI) / 180;
  const x = Math.sin(rad);
  const y = -Math.cos(rad);
  return {
    start: { x: 0.5 - x / 2, y: 0.5 + y / 2 },
    end: { x: 0.5 + x / 2, y: 0.5 - y / 2 },
  };
}

export function getResolvedReadingAppearance(settings, fallbackColors = {}) {
  const mode = settings?.mode || DEFAULT_READING_APPEARANCE_SETTINGS.mode;
  const activeBaseMode =
    mode === "image" ? settings?.baseMode || "preset" : mode;

  let kind = "solid";
  let backgroundColor = null;
  let gradientColors = null;
  let gradientAngle = settings?.customGradientAngle ?? 135;
  let textColor;
  let fontFamily;
  let fontWeight;

  if (activeBaseMode === "custom") {
    textColor = settings?.customTextColor || "#ffffff";
    fontFamily = settings?.fontFamily || "Default";
    fontWeight = settings?.fontWeight || "normal";
    if (settings?.customBackgroundType === "gradient") {
      kind = "gradient";
      gradientColors =
        settings?.customGradientColors?.length >= 2
          ? settings.customGradientColors
          : DEFAULT_READING_APPEARANCE_SETTINGS.customGradientColors;
    } else {
      backgroundColor = settings?.customSolidColor || "#1c1533";
    }
  } else {
    const themeKey = settings?.theme || "default";
    const theme = getThemeDefinition(themeKey);
    const isDefaultTheme = themeKey === "default";
    if (theme.gradientColors?.length >= 2) {
      kind = "gradient";
      gradientColors = theme.gradientColors;
      gradientAngle = theme.gradientAngle ?? 135;
    } else {
      backgroundColor = isDefaultTheme
        ? fallbackColors.bgBase || theme.backgroundColor
        : theme.backgroundColor;
    }
    textColor = isDefaultTheme
      ? fallbackColors.textPrimary || theme.textColor
      : theme.textColor;
    fontFamily = settings?.fontFamily || theme.fontFamily;
    fontWeight = settings?.fontWeight || theme.fontWeight;
  }

  return {
    kind,
    backgroundColor,
    gradientColors,
    gradientAngle,
    textColor,
    fontFamily: mapFontFamily(fontFamily),
    fontWeight: mapFontWeight(fontWeight),
    backgroundImageUri:
      mode === "image" ? settings?.backgroundImageUri || null : null,
    backgroundImageFit: settings?.backgroundImageFit || "cover",
    backgroundOpacity: settings?.backgroundOpacity ?? 1,
    backgroundBlur: settings?.backgroundBlur ?? 0,
    darkOverlay: settings?.darkOverlay ?? 0,
  };
}

function mapFontFamily(fontFamily) {
  switch (fontFamily) {
    case "Roboto":
      return "sans-serif";
    case "Open Sans":
      return "sans-serif";
    case "Lato":
      return "serif";
    case "Merriweather":
      return "serif";
    case "Noto Sans":
      return "sans-serif";
    case "Noto Serif":
      return "serif";
    case "Monospace":
      return "monospace";
    default:
      return undefined;
  }
}

function mapFontWeight(fontWeight) {
  switch (fontWeight) {
    case "light":
      return "300";
    case "medium":
      return "500";
    case "bold":
      return "700";
    default:
      return "400";
  }
}

export function hexToHsv(hex) {
  const { r, g, b } = hexToRgb(hex);
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === rn) h = 60 * (((gn - bn) / d) % 6);
    else if (max === gn) h = 60 * ((bn - rn) / d + 2);
    else h = 60 * ((rn - gn) / d + 4);
  }
  if (h < 0) h += 360;
  const s = max === 0 ? 0 : d / max;
  const v = max;
  return { h, s, v };
}

export function hsvToHex(h, s, v) {
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;
  let r = 0;
  let g = 0;
  let b = 0;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  const toHex = (n) =>
    Math.round((n + m) * 255)
      .toString(16)
      .padStart(2, "0");
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

// --- Saved custom gradients ("My Gradients") ---

export const SAVED_GRADIENTS_STORAGE_KEY = "lyricavault_saved_gradients_v1";

export async function loadSavedGradients() {
  try {
    const raw = await AsyncStorage.getItem(SAVED_GRADIENTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function persistSavedGradients(list) {
  try {
    await AsyncStorage.setItem(
      SAVED_GRADIENTS_STORAGE_KEY,
      JSON.stringify(list),
    );
  } catch {
    // Non-critical — saved gradients staying unpersisted for this
    // session isn't worth surfacing an error to the user.
  }
}

export function createSavedGradient(colors, angle, name) {
  return {
    id: `grad_${Date.now()}_${Math.round(Math.random() * 1e6)}`,
    name: name?.trim() || "My Gradient",
    colors,
    angle,
  };
}

// --- Recently used colors ---

export const RECENT_COLORS_STORAGE_KEY = "lyricavault_recent_colors_v1";
const MAX_RECENT_COLORS = 16;

export async function loadRecentColors() {
  try {
    const raw = await AsyncStorage.getItem(RECENT_COLORS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function addRecentColor(hex) {
  if (!hex || !/^#[0-9a-fA-F]{6}$/.test(hex)) {
    return loadRecentColors();
  }
  const current = await loadRecentColors();
  const next = [
    hex.toLowerCase(),
    ...current.filter((c) => c.toLowerCase() !== hex.toLowerCase()),
  ].slice(0, MAX_RECENT_COLORS);
  try {
    await AsyncStorage.setItem(RECENT_COLORS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Non-critical if this doesn't persist this one time.
  }
  return next;
}

export async function loadReadingAppearanceSettings() {
  try {
    const raw = await AsyncStorage.getItem(READING_APPEARANCE_STORAGE_KEY);
    if (!raw) {
      return { ...DEFAULT_READING_APPEARANCE_SETTINGS };
    }
    return normalizeReadingAppearanceSettings(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_READING_APPEARANCE_SETTINGS };
  }
}

export async function saveReadingAppearanceSettings(settings) {
  const normalized = normalizeReadingAppearanceSettings(settings);
  await AsyncStorage.setItem(
    READING_APPEARANCE_STORAGE_KEY,
    JSON.stringify(normalized),
  );
  return normalized;
}
