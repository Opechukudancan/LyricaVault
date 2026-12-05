import { useEffect, useState } from "react";
import { Alert } from "react-native";
import {
  DEFAULT_READING_APPEARANCE_SETTINGS,
  createSavedGradient,
  getThemeDefinition,
  loadReadingAppearanceSettings,
  loadSavedGradients,
  persistSavedGradients,
  saveReadingAppearanceSettings,
} from "../utils/readingAppearanceSettings";

// Shared reading-appearance state + editing logic.
// ViewScreen only needs the read side (readingAppearance, ready flag) to
// resolve what to render. Settings owns the full editing UI and uses
// everything else this hook exposes.
export function useReadingAppearance(showToast) {
  const [readingAppearance, setReadingAppearance] = useState(
    DEFAULT_READING_APPEARANCE_SETTINGS,
  );
  const [readingAppearanceReady, setReadingAppearanceReady] = useState(false);
  const [savedGradients, setSavedGradients] = useState([]);

  useEffect(() => {
    let active = true;
    (async () => {
      const loaded = await loadReadingAppearanceSettings();
      const gradients = await loadSavedGradients();
      if (!active) return;
      setReadingAppearance(loaded);
      setSavedGradients(gradients);
      setReadingAppearanceReady(true);
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!readingAppearanceReady) return;
    saveReadingAppearanceSettings(readingAppearance).catch(() => {});
  }, [readingAppearance, readingAppearanceReady]);

  const handleUpdateReadingSetting = (key, value) => {
    setReadingAppearance((prev) => ({ ...prev, [key]: value }));
  };

  const handleSelectAppearanceMode = (mode) => {
    setReadingAppearance((prev) => ({
      ...prev,
      mode,
      baseMode: mode === "image" ? prev.baseMode : mode,
    }));
  };

  const handleApplyTheme = (themeId) => {
    const theme = getThemeDefinition(themeId);
    setReadingAppearance((prev) => ({
      ...prev,
      mode: "preset",
      baseMode: "preset",
      theme: themeId,
      fontFamily: theme.fontFamily,
      fontWeight: theme.fontWeight,
    }));
  };

  const handleSelectBackgroundImage = async () => {
    try {
      const { getDocumentAsync } = await import("expo-document-picker");
      const result = await getDocumentAsync({
        type: ["image/jpeg", "image/png", "image/webp"],
        copyToCacheDirectory: true,
        multiple: false,
        base64: false,
      });
      if (result.canceled) return;

      const asset = result.assets?.[0];
      const pickedUri = asset?.uri;
      const mimeType = asset?.mimeType || "";
      const name = asset?.name || "";
      const extension = (name.split(".").pop() || "").toLowerCase();
      const supported =
        ["jpg", "jpeg", "png", "webp"].includes(extension) ||
        ["image/jpeg", "image/png", "image/webp"].includes(mimeType);

      if (!supported) {
        Alert.alert(
          "Unsupported file",
          "Please choose a JPG, PNG, or WEBP image.",
        );
        return;
      }
      if (!pickedUri) return;

      // Some file-manager providers return content:// URIs that
      // React Native's Image can't reliably load, even when the picker
      // claims to have cached a copy. Take an explicit, app-owned copy
      // so the stored URI is always a plain local file we control.
      //
      // Deliberately the older string-based expo-file-system/legacy API,
      // not the newer File/Paths class API this used to call — that
      // class API is built on Expo's newer "Shared Object" native
      // bridge (stable only since SDK 54) and turned out to be the
      // cause of an unrelated PDF-export bug on at least one real
      // device: the copy call resolved successfully, but the resulting
      // file wasn't actually valid for Image to load. The legacy API
      // has been stable for years and doesn't share that bridge.
      const FileSystem = await import("expo-file-system/legacy");
      const safeExt = ["jpg", "jpeg", "png", "webp"].includes(extension)
        ? extension
        : "jpg";
      const localName = `background-${Date.now()}.${safeExt}`;
      const destUri = `${FileSystem.documentDirectory}${localName}`;
      await FileSystem.copyAsync({ from: pickedUri, to: destUri });

      const previousUri = readingAppearance.backgroundImageUri;
      setReadingAppearance((prev) => ({
        ...prev,
        backgroundImageUri: destUri,
        mode: "image",
      }));
      if (previousUri && previousUri.includes("background-")) {
        FileSystem.deleteAsync(previousUri, { idempotent: true }).catch(
          () => {},
        );
      }
      showToast?.("Background image applied.");
    } catch (err) {
      console.error("Background image selection failed:", err);
      Alert.alert(
        "Unavailable",
        "Image selection is not available on this device.",
      );
    }
  };

  const handleRemoveBackgroundImage = () => {
    const previousUri = readingAppearance.backgroundImageUri;
    setReadingAppearance((prev) => ({
      ...prev,
      backgroundImageUri: null,
      mode: prev.baseMode,
    }));
    if (previousUri && previousUri.includes("background-")) {
      import("expo-file-system/legacy")
        .then((FileSystem) =>
          FileSystem.deleteAsync(previousUri, { idempotent: true }),
        )
        .catch(() => {});
    }
  };

  const handleSaveCurrentGradient = (name) => {
    if (
      !readingAppearance.customGradientColors ||
      readingAppearance.customGradientColors.length < 2
    ) {
      return;
    }
    const gradient = createSavedGradient(
      readingAppearance.customGradientColors,
      readingAppearance.customGradientAngle,
      name,
    );
    setSavedGradients((prev) => {
      const next = [...prev, gradient];
      persistSavedGradients(next).catch(() => {});
      return next;
    });
    showToast?.("Gradient saved.");
  };

  const handleApplySavedGradient = (gradient) => {
    setReadingAppearance((prev) => ({
      ...prev,
      mode: "custom",
      baseMode: "custom",
      customBackgroundType: "gradient",
      customGradientColors: gradient.colors,
      customGradientAngle: gradient.angle,
    }));
  };

  const handleDeleteSavedGradient = (id) => {
    setSavedGradients((prev) => {
      const next = prev.filter((g) => g.id !== id);
      persistSavedGradients(next).catch(() => {});
      return next;
    });
  };

  const handleRenameSavedGradient = (id, name) => {
    setSavedGradients((prev) => {
      const next = prev.map((g) =>
        g.id === id ? { ...g, name: name?.trim() || g.name } : g,
      );
      persistSavedGradients(next).catch(() => {});
      return next;
    });
  };

  const handleResetReadingAppearance = async () => {
    const defaults = { ...DEFAULT_READING_APPEARANCE_SETTINGS };
    setReadingAppearance(defaults);
    await saveReadingAppearanceSettings(defaults).catch(() => {});
    showToast?.("Reading appearance reset to default.");
  };

  return {
    readingAppearance,
    readingAppearanceReady,
    savedGradients,
    handleUpdateReadingSetting,
    handleSelectAppearanceMode,
    handleApplyTheme,
    handleSelectBackgroundImage,
    handleRemoveBackgroundImage,
    handleSaveCurrentGradient,
    handleApplySavedGradient,
    handleDeleteSavedGradient,
    handleRenameSavedGradient,
    handleResetReadingAppearance,
  };
}
