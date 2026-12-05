import React, { useEffect, useRef } from "react";
import { Animated, Easing, StyleSheet, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useTheme } from "../ThemeContext";
import { radius } from "../styles/theme";

// ── Shimmer sweep ────────────────────────────────────────────
//
// Same technique as the splash screen's "light sweep" (see
// SplashScreen.js step 7): a translucent gradient bar translated across
// a clipped box with the native driver. Here it just loops instead of
// playing once, so skeleton content reads as "loading" rather than
// "static grey boxes" — without resorting to a circular spinner.
function ShimmerSweep({ width = 220 }) {
  const { colors, isDark } = useTheme();
  const sweep = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(sweep, {
          toValue: 1,
          duration: 1100,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.delay(250),
        Animated.timing(sweep, {
          toValue: 0,
          duration: 0,
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [sweep]);

  const translateX = sweep.interpolate({
    inputRange: [0, 1],
    outputRange: [-width, width],
  });

  const sweepColors = isDark
    ? ["transparent", "rgba(255,255,255,0.08)", "transparent"]
    : ["transparent", "rgba(255,255,255,0.55)", "transparent"];

  return (
    <Animated.View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { transform: [{ translateX }] }]}
    >
      <LinearGradient
        colors={sweepColors}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={{ width, height: "100%" }}
      />
    </Animated.View>
  );
}

// ── SkeletonBlock ─────────────────────────────────────────────
// A single rounded placeholder rect with the sweep clipped inside it.
// `width` accepts a number or a percentage string.
export function SkeletonBlock({ width = "100%", height = 14, style }) {
  const { colors } = useTheme();
  return (
    <View
      style={[
        styles.block,
        {
          width,
          height,
          backgroundColor: colors.bgHover,
          borderRadius: Math.min(height / 2, radius.sm),
          overflow: "hidden",
        },
        style,
      ]}
    >
      <ShimmerSweep width={160} />
    </View>
  );
}

// ── SongbookCardSkeleton ─────────────────────────────────────
// Mirrors the real SongbookCard's layout (cover + info block) so the
// Store list doesn't visibly reflow once real cards swap in.
export function SongbookCardSkeleton() {
  const { colors } = useTheme();
  return (
    <View
      style={[
        skStyles.card,
        { backgroundColor: colors.bgCard, borderColor: colors.borderCard },
      ]}
    >
      <View style={[skStyles.cover, { backgroundColor: colors.bgHover }]}>
        <ShimmerSweep width={200} />
      </View>
      <View style={skStyles.info}>
        <SkeletonBlock width="60%" height={16} style={{ marginBottom: 10 }} />
        <SkeletonBlock width="90%" height={11} style={{ marginBottom: 6 }} />
        <SkeletonBlock width="40%" height={11} style={{ marginBottom: 14 }} />
        <View style={{ flexDirection: "row", gap: 8 }}>
          <SkeletonBlock width={84} height={30} />
          <SkeletonBlock width={84} height={30} />
        </View>
      </View>
    </View>
  );
}

// ── SongRowSkeleton ────────────────────────────────────────────
// Mirrors SongbookDetailScreen's song row.
export function SongRowSkeleton() {
  const { colors } = useTheme();
  return (
    <View
      style={[
        skStyles.row,
        { backgroundColor: colors.bgCard, borderColor: colors.borderCard },
      ]}
    >
      <View style={[skStyles.numBox, { backgroundColor: colors.bgHover }]} />
      <View style={{ flex: 1 }}>
        <SkeletonBlock width="55%" height={13} style={{ marginBottom: 8 }} />
        <SkeletonBlock width="30%" height={10} />
      </View>
    </View>
  );
}

// Renders `count` skeleton cards/rows — convenience for list placeholders.
export function SkeletonList({ Item = SongbookCardSkeleton, count = 3 }) {
  return (
    <View>
      {Array.from({ length: count }).map((_, i) => (
        <Item key={i} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  block: { position: "relative" },
});

const skStyles = StyleSheet.create({
  card: {
    borderRadius: radius.lg,
    borderWidth: 0.5,
    marginBottom: 16,
    overflow: "hidden",
  },
  cover: { height: 160, overflow: "hidden" },
  info: { padding: 16 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 0.5,
    borderRadius: radius.lg,
    padding: 12,
    marginBottom: 8,
    gap: 12,
  },
  numBox: { width: 40, height: 40, borderRadius: 8 },
});
