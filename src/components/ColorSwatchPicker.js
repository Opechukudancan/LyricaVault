import React, { useEffect, useRef, useState } from "react";
import {
  PanResponder,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { radius, spacing } from "../styles/theme";
import {
  addRecentColor,
  hexToHsv,
  hsvToHex,
  loadRecentColors,
} from "../utils/readingAppearanceSettings";

const HEX_PATTERN = /^#[0-9a-fA-F]{6}$/;
const BOX_SIZE = 200;
const HUE_BAR_HEIGHT = 22;
const HANDLE_SIZE = 18;

export default function ColorSwatchPicker({ value, onChange, colors }) {
  const initial = hexToHsv(value || "#000000");
  const [hue, setHue] = useState(initial.h);
  const [sat, setSat] = useState(initial.s);
  const [val, setVal] = useState(initial.v);
  const [draftHex, setDraftHex] = useState(value || "#000000");
  const [recentColors, setRecentColors] = useState([]);
  const lastEmittedRef = useRef(value);

  useEffect(() => {
    loadRecentColors().then(setRecentColors);
  }, []);

  const rememberRecentColor = (hex) => {
    addRecentColor(hex).then(setRecentColors);
  };

  // Resync from external changes (e.g. the contrast "Auto-fix" button, or
  // switching which gradient stop is being edited) without fighting our
  // own drag-driven updates.
  useEffect(() => {
    if (value && value !== lastEmittedRef.current) {
      const hsv = hexToHsv(value);
      setHue(hsv.h);
      setSat(hsv.s);
      setVal(hsv.v);
      setDraftHex(value);
      lastEmittedRef.current = value;
    }
  }, [value]);

  const commitHsv = (h, s, v) => {
    const hex = hsvToHex(h, s, v);
    setDraftHex(hex);
    lastEmittedRef.current = hex;
    onChange(hex);
  };

  const updateFromSvTouch = (evt) => {
    const x = Math.min(Math.max(evt.nativeEvent.locationX, 0), BOX_SIZE);
    const y = Math.min(Math.max(evt.nativeEvent.locationY, 0), BOX_SIZE);
    const s = x / BOX_SIZE;
    const v = 1 - y / BOX_SIZE;
    setSat(s);
    setVal(v);
    commitHsv(hue, s, v);
  };

  const updateFromHueTouch = (evt) => {
    const x = Math.min(Math.max(evt.nativeEvent.locationX, 0), BOX_SIZE);
    const h = (x / BOX_SIZE) * 359;
    setHue(h);
    commitHsv(h, sat, val);
  };

  const svResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: updateFromSvTouch,
      onPanResponderMove: updateFromSvTouch,
      onPanResponderRelease: () => rememberRecentColor(lastEmittedRef.current),
    }),
  ).current;

  const hueResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: updateFromHueTouch,
      onPanResponderMove: updateFromHueTouch,
      onPanResponderRelease: () => rememberRecentColor(lastEmittedRef.current),
    }),
  ).current;

  const commitHex = (text) => {
    setDraftHex(text);
    const withHash = text.startsWith("#") ? text : `#${text}`;
    if (HEX_PATTERN.test(withHash)) {
      const hsv = hexToHsv(withHash);
      setHue(hsv.h);
      setSat(hsv.s);
      setVal(hsv.v);
      lastEmittedRef.current = withHash.toLowerCase();
      onChange(withHash.toLowerCase());
      rememberRecentColor(withHash.toLowerCase());
    }
  };

  const pureHueHex = hsvToHex(hue, 1, 1);

  return (
    <View>
      {/* Saturation / Value square */}
      <View
        style={[styles.svBox, { borderColor: colors.borderCard }]}
        {...svResponder.panHandlers}
      >
        <LinearGradient
          colors={["#ffffff", pureHueHex]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={styles.svGradientLayer}
        >
          <LinearGradient
            colors={["#00000000", "#000000"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 0, y: 1 }}
            style={styles.svGradientLayer}
          />
        </LinearGradient>
        <View
          pointerEvents="none"
          style={[
            styles.svHandle,
            {
              left: sat * BOX_SIZE - HANDLE_SIZE / 2,
              top: (1 - val) * BOX_SIZE - HANDLE_SIZE / 2,
              backgroundColor: hsvToHex(hue, sat, val),
            },
          ]}
        />
      </View>

      {/* Hue bar */}
      <View style={styles.hueBar} {...hueResponder.panHandlers}>
        <LinearGradient
          colors={[
            "#ff0000",
            "#ffff00",
            "#00ff00",
            "#00ffff",
            "#0000ff",
            "#ff00ff",
            "#ff0000",
          ]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={styles.hueGradient}
        />
        <View
          pointerEvents="none"
          style={[styles.hueHandle, { left: (hue / 359) * BOX_SIZE - 3 }]}
        />
      </View>

      {/* Recently used colors */}
      {recentColors.length > 0 ? (
        <>
          <Text style={[styles.recentLabel, { color: colors.textMuted }]}>
            Recent
          </Text>
          <View style={styles.swatchGrid}>
            {recentColors.map((hex) => (
              <TouchableOpacity
                key={hex}
                accessibilityRole="button"
                accessibilityLabel={`Choose color ${hex}`}
                style={[
                  styles.swatch,
                  {
                    backgroundColor: hex,
                    borderColor:
                      value?.toLowerCase() === hex.toLowerCase()
                        ? colors.accentPurple
                        : colors.borderCard,
                    borderWidth:
                      value?.toLowerCase() === hex.toLowerCase() ? 3 : 1,
                  },
                ]}
                onPress={() => {
                  const hsv = hexToHsv(hex);
                  setHue(hsv.h);
                  setSat(hsv.s);
                  setVal(hsv.v);
                  setDraftHex(hex);
                  lastEmittedRef.current = hex;
                  onChange(hex);
                  rememberRecentColor(hex);
                }}
              />
            ))}
          </View>
        </>
      ) : null}

      {/* Hex input */}
      <View style={styles.hexRow}>
        <View
          style={[
            styles.hexPreview,
            {
              backgroundColor: HEX_PATTERN.test(draftHex)
                ? draftHex
                : "#000000",
              borderColor: colors.borderCard,
            },
          ]}
        />
        <TextInput
          value={draftHex}
          onChangeText={commitHex}
          placeholder="#RRGGBB"
          placeholderTextColor={colors.textFaint}
          autoCapitalize="none"
          autoCorrect={false}
          maxLength={7}
          style={[
            styles.hexInput,
            {
              color: colors.textPrimary,
              borderColor: colors.borderCard,
              backgroundColor: colors.bgCard,
            },
          ]}
        />
      </View>
      {!HEX_PATTERN.test(draftHex) ? (
        <Text style={[styles.hexHint, { color: colors.textMuted }]}>
          Enter a valid hex color, e.g. #4a3db0
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  svBox: {
    width: BOX_SIZE,
    height: BOX_SIZE,
    borderRadius: radius.md,
    borderWidth: 1,
    overflow: "hidden",
    marginBottom: spacing.sm,
    alignSelf: "center",
  },
  svGradientLayer: {
    width: BOX_SIZE,
    height: BOX_SIZE,
  },
  svHandle: {
    position: "absolute",
    width: HANDLE_SIZE,
    height: HANDLE_SIZE,
    borderRadius: HANDLE_SIZE / 2,
    borderWidth: 3,
    borderColor: "#ffffff",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.4,
    shadowRadius: 2,
    elevation: 3,
  },
  hueBar: {
    width: BOX_SIZE,
    height: HUE_BAR_HEIGHT,
    borderRadius: HUE_BAR_HEIGHT / 2,
    overflow: "hidden",
    marginBottom: spacing.md,
    alignSelf: "center",
  },
  hueGradient: {
    width: BOX_SIZE,
    height: HUE_BAR_HEIGHT,
    borderRadius: HUE_BAR_HEIGHT / 2,
  },
  hueHandle: {
    position: "absolute",
    top: -2,
    bottom: -2,
    width: 6,
    borderRadius: 3,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "rgba(0,0,0,0.35)",
  },
  recentLabel: {
    fontSize: 11,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.6,
    marginBottom: 6,
  },
  swatchGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: spacing.sm,
  },
  swatch: {
    width: 26,
    height: 26,
    borderRadius: radius.md,
  },
  hexRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  hexPreview: {
    width: 36,
    height: 36,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  hexInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    fontSize: 14,
  },
  hexHint: {
    fontSize: 11,
    marginTop: 4,
  },
});
