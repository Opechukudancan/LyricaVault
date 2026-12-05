import React, { createContext, useContext, useState, useEffect } from "react";
import { useColorScheme } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { THEME_FAMILIES } from "./styles/theme";

const ThemeContext = createContext();
const STORAGE_KEY = "lyricavault_theme_v2";

export function ThemeProvider({ children }) {
  const [familyId, setFamilyId] = useState("midnight"); // default to Midnight family
  const [colorMode, setColorMode] = useState("system"); // 'dark' | 'light' | 'system'
  const systemScheme = useColorScheme();

  // Load saved preferences
  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (raw) {
          const { fid, mode } = JSON.parse(raw);
          if (fid) setFamilyId(fid);
          if (mode) setColorMode(mode);
        }
      } catch {}
    })();
  }, []);

  // Save preferences
  useEffect(() => {
    AsyncStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ fid: familyId, mode: colorMode }),
    ).catch(() => {});
  }, [familyId, colorMode]);

  // Resolve which variant to use
  const resolvedMode =
    colorMode === "system"
      ? systemScheme === "light"
        ? "light"
        : "dark"
      : colorMode;

  const family =
    THEME_FAMILIES.find((f) => f.id === familyId) || THEME_FAMILIES[0];
  const colors = family[resolvedMode];
  const isDark = resolvedMode === "dark";

  const selectFamily = (id) => setFamilyId(id);
  const selectMode = (mode) => setColorMode(mode);

  return (
    <ThemeContext.Provider
      value={{
        colors,
        familyId,
        colorMode,
        resolvedMode,
        isDark,
        selectFamily,
        selectMode,
        themes: THEME_FAMILIES,
        // legacy support
        themeMode: colorMode,
        setThemeMode: setColorMode,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
