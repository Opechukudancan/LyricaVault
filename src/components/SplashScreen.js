import React, { useEffect, useRef } from "react";
import { Animated, Easing, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Svg, { Circle } from "react-native-svg";
import Logo, { BRAND } from "./Logo";

// Background gradients are deliberately built from the same brand hues
// as the logo mark itself (see BRAND in Logo.js) rather than an
// unrelated palette — the idea is that the whole screen reads as an
// extension of the mark's own gradient, not a backdrop it happens to
// sit on.
const DARK_GRADIENT = ["#0b0b12", "#161225"];
const LIGHT_GRADIENT = ["#fdfcff", "#efe9ff"];

const LOGO_SIZE = 190;
const DIAL_RADIUS = LOGO_SIZE * 0.56;

// Pure presentation — this component knows nothing about app readiness or
// initialization (see StartupManager/StartupContext for that). It always
// plays the same choreography on mount and stays on screen for exactly as
// long as its parent renders it.
//
// Timeline (matches the design spec exactly, steps 1–7; step 8 — the
// fade into Library — is owned by SplashTransition.js, not here). The
// vault-dial ring (see RotatingDial below) spins continuously underneath
// all of this, independent of the step timing:
//   0-300ms    Background fades in from black to the theme gradient
//   300-600ms  Logo rotates + scales + fades into view
//   600-900ms  Soft glow appears behind the logo
//   900-1100ms Logo settles with a small bounce
//   1100-1400ms "LyricaVault" fades in below the logo
//   1400-1700ms Tagline fades in below the name
//   1700-1900ms A light sweep travels across the logo, left to right
export default function SplashScreen({ isDark }) {
  const bgOverlay = useRef(new Animated.Value(1)).current;
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const logoRotate = useRef(new Animated.Value(-18)).current;
  const logoScale = useRef(new Animated.Value(0.85)).current;
  const glowOpacity = useRef(new Animated.Value(0)).current;
  const titleOpacity = useRef(new Animated.Value(0)).current;
  const titleTranslateY = useRef(new Animated.Value(10)).current;
  const taglineOpacity = useRef(new Animated.Value(0)).current;
  const taglineTranslateY = useRef(new Animated.Value(8)).current;
  const sweepProgress = useRef(new Animated.Value(0)).current;
  const dialRotate = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const sequence = Animated.sequence([
      // Step 1 — background fade in (0-500ms)
      Animated.timing(bgOverlay, {
        toValue: 0,
        duration: 500,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      }),

      // Step 2 — logo rotates slightly into view (500-1000ms)
      Animated.parallel([
        Animated.timing(logoOpacity, {
          toValue: 1,
          duration: 500,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(logoRotate, {
          toValue: 0,
          duration: 500,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(logoScale, {
          toValue: 1,
          duration: 500,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]),

      // Step 3 — soft glow appears behind the logo (1000-1500ms)
      Animated.timing(glowOpacity, {
        toValue: 1,
        duration: 500,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      }),

      // Step 4 — logo settles with a small bounce (1500-1700ms)
      Animated.sequence([
        Animated.timing(logoScale, {
          toValue: 1.06,
          duration: 100,
          easing: Easing.out(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(logoScale, {
          toValue: 1,
          duration: 100,
          easing: Easing.out(Easing.ease),
          useNativeDriver: true,
        }),
      ]),

      // Step 5 — "LyricaVault" fades in below the logo (1700-2700ms)
      Animated.parallel([
        Animated.timing(titleOpacity, {
          toValue: 1,
          duration: 500,
          easing: Easing.out(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(titleTranslateY, {
          toValue: 0,
          duration: 500,
          easing: Easing.out(Easing.ease),
          useNativeDriver: true,
        }),
      ]),

      // Step 6 — tagline fades in below the name (2700-3700ms)
      Animated.parallel([
        Animated.timing(taglineOpacity, {
          toValue: 1,
          duration: 500,
          easing: Easing.out(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(taglineTranslateY, {
          toValue: 0,
          duration: 500,
          easing: Easing.out(Easing.ease),
          useNativeDriver: true,
        }),
      ]),

      // Step 7 — light sweep travels across the logo (3700-4000ms)
      Animated.timing(sweepProgress, {
        toValue: 1,
        duration: 300,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    ]);

    sequence.start();

    // The vault-dial ring turns slowly and continuously for as long as
    // Splash is on screen — a quiet "unlocking" cue that ties the
    // animation back to the logo's own dial motif, independent of the
    // one-shot entrance sequence above.
    const dialLoop = Animated.loop(
      Animated.timing(dialRotate, {
        toValue: 1,
        duration: 16000,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );
    dialLoop.start();

    return () => {
      sequence.stop();
      dialLoop.stop();
    };
  }, []);

  const gradientColors = isDark ? DARK_GRADIENT : LIGHT_GRADIENT;
  const palette = isDark ? BRAND.dark : BRAND.light;
  const textColor = palette.wordmark;

  const sweepTranslateX = sweepProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [-LOGO_SIZE, LOGO_SIZE],
  });
  const dialSpin = dialRotate.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", "360deg"],
  });

  return (
    <LinearGradient
      colors={gradientColors}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.container}
    >
      <View style={styles.logoWrap}>
        {/* Soft glow — layered translucent circles rather than a real
            blur, per the "no heavy 3D/blur libraries" constraint. */}
        <Animated.View
          pointerEvents="none"
          style={[styles.glow, { opacity: glowOpacity }]}
        >
          <View
            style={[
              styles.glowRing,
              styles.glowOuter,
              { backgroundColor: palette.ring },
            ]}
          />
          <View
            style={[
              styles.glowRing,
              styles.glowInner,
              { backgroundColor: palette.ring },
            ]}
          />
        </Animated.View>

        {/* Vault-dial ring — spins continuously behind the mark. Kept as
            its own layer (rather than the mark's built-in static ring,
            which is suppressed here via showRing={false}) specifically
            so it can rotate independently of the mark's entrance
            animation. */}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.dialWrap,
            { opacity: glowOpacity, transform: [{ rotate: dialSpin }] },
          ]}
        >
          <Svg width={DIAL_RADIUS * 2} height={DIAL_RADIUS * 2}>
            <Circle
              cx={DIAL_RADIUS}
              cy={DIAL_RADIUS}
              r={DIAL_RADIUS - 2}
              fill="none"
              stroke={palette.ring}
              strokeOpacity={0.35}
              strokeWidth={2}
              strokeDasharray="2 13"
            />
          </Svg>
        </Animated.View>

        <Animated.View
          style={{
            opacity: logoOpacity,
            transform: [
              { scale: logoScale },
              {
                rotate: logoRotate.interpolate({
                  inputRange: [-18, 0],
                  outputRange: ["-18deg", "0deg"],
                }),
              },
            ],
          }}
        >
          <View style={styles.logoClip}>
            <Logo variant="mark" size={LOGO_SIZE} showRing={false} />
            {/* Light sweep */}
            <Animated.View
              pointerEvents="none"
              style={[
                styles.sweepWrap,
                {
                  transform: [
                    { translateX: sweepTranslateX },
                    { rotate: "20deg" },
                  ],
                },
              ]}
            >
              <LinearGradient
                colors={[
                  "transparent",
                  "rgba(255,255,255,0.65)",
                  "transparent",
                ]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.sweepBar}
              />
            </Animated.View>
          </View>
        </Animated.View>

        <Animated.Text
          style={[
            styles.appName,
            {
              opacity: titleOpacity,
              transform: [{ translateY: titleTranslateY }],
            },
          ]}
        >
          <Text style={{ color: textColor }}>Lyrica</Text>
          <Text style={{ color: palette.accentWord }}>Vault</Text>
        </Animated.Text>

        {/* Divider — short rules flanking a music-note mark, between the
            wordmark and tagline. Using ♪ rather than the Unicode treble
            clef (𝄞): the clef glyph isn't reliably present in every
            Android system font and can render as a blank box on some
            devices, where ♪ has near-universal font support. */}
        <Animated.View
          style={[
            styles.dividerRow,
            {
              opacity: taglineOpacity,
              transform: [{ translateY: taglineTranslateY }],
            },
          ]}
        >
          <View
            style={[styles.dividerLine, { backgroundColor: palette.ring }]}
          />
          <Text style={[styles.dividerNote, { color: palette.accentWord }]}>
            ♪
          </Text>
          <View
            style={[styles.dividerLine, { backgroundColor: palette.ring }]}
          />
        </Animated.View>

        <Animated.Text
          style={[
            styles.tagline,
            {
              color: textColor,
              opacity: Animated.multiply(taglineOpacity, 0.72),
              transform: [{ translateY: taglineTranslateY }],
            },
          ]}
        >
          Your digital hymn companion.
        </Animated.Text>
      </View>

      {/* Step 1 overlay — sits on top of everything, fades from opaque
          black to fully transparent, revealing the gradient (and the
          rest of the entrance animation happening underneath it). */}
      <Animated.View
        pointerEvents="none"
        style={[styles.blackOverlay, { opacity: bgOverlay }]}
      />
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  blackOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "#000000",
  },
  logoWrap: {
    alignItems: "center",
  },
  glow: {
    position: "absolute",
    // Anchored on the mark's own vertical center (logoClip is the first
    // flow child of logoWrap, starting at y=0) rather than a magic
    // offset tuned for the old irregular artwork — the new mark is a
    // plain square, so its true center is just half its size.
    top: LOGO_SIZE / 2,
    alignSelf: "center",
    alignItems: "center",
    justifyContent: "center",
  },
  glowRing: {
    position: "absolute",
    borderRadius: 999,
    opacity: 0.12,
  },
  glowOuter: {
    width: LOGO_SIZE * 2.1,
    height: LOGO_SIZE * 2.1,
    opacity: 0.1,
  },
  glowInner: {
    width: LOGO_SIZE * 1.4,
    height: LOGO_SIZE * 1.4,
    opacity: 0.14,
  },
  dialWrap: {
    position: "absolute",
    // Matches the glow's own vertical center (see the `glow` style) —
    // top-edge offset by one full radius so the ring's midpoint lands
    // on the same point.
    top: LOGO_SIZE / 2 - DIAL_RADIUS,
    alignSelf: "center",
  },
  logoClip: {
    width: LOGO_SIZE,
    height: LOGO_SIZE,
    overflow: "hidden",
    marginBottom: 20,
  },
  sweepWrap: {
    position: "absolute",
    top: -LOGO_SIZE * 0.5,
    left: LOGO_SIZE * 0.5 - 20,
    width: 40,
    height: LOGO_SIZE * 2,
  },
  sweepBar: {
    flex: 1,
  },
  appName: {
    fontSize: 28,
    fontWeight: "800",
    letterSpacing: 0.6,
    marginBottom: 10,
  },
  dividerRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 10,
  },
  dividerLine: {
    width: 28,
    height: 1,
    opacity: 0.4,
  },
  dividerNote: {
    fontSize: 14,
    marginHorizontal: 8,
    opacity: 0.85,
  },
  tagline: {
    fontSize: 14,
    fontWeight: "500",
    fontStyle: "italic",
    letterSpacing: 0.4,
  },
});
