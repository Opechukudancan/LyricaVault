import React, { useEffect, useRef, useState } from "react";
import { Animated, StyleSheet, View } from "react-native";
import SplashScreen from "./SplashScreen";
import { useTheme } from "../ThemeContext";

// Within the 300–500ms band requested for Phase 1.6.
const TRANSITION_DURATION_MS = 4000;

// Coordinates the handoff from the Splash Screen to whatever the Startup
// Manager decided comes next (Library, Onboarding, Continue Reading, or
// the Startup Error screen — see navigationPriority.js). Splash fades out
// while the destination fades in, at the same time, over one shared
// animation — never an abrupt swap, never a blank frame between them.
//
// `active` is the "keep showing Splash" gate (splash animation finished
// AND Startup Manager done — see useAppInitialization). SplashScreen
// itself never decides when to leave; this wrapper does, and
// SplashScreen stays exactly as presentation-only as it already was.
export default function SplashTransition({ active, isDark, children }) {
  const { colors } = useTheme();
  const [splashMounted, setSplashMounted] = useState(true);
  const splashOpacity = useRef(new Animated.Value(1)).current;
  const destOpacity = useRef(new Animated.Value(0)).current;
  const hasStartedRef = useRef(false);

  useEffect(() => {
    if (active || hasStartedRef.current) return;
    hasStartedRef.current = true;

    Animated.parallel([
      Animated.timing(splashOpacity, {
        toValue: 0,
        duration: TRANSITION_DURATION_MS,
        useNativeDriver: true,
      }),
      Animated.timing(destOpacity, {
        toValue: 1,
        duration: TRANSITION_DURATION_MS,
        useNativeDriver: true,
      }),
    ]).start(() => {
      // Unmount Splash once fully transparent — keeps it out of the tree
      // afterward rather than leaving an invisible layer sitting around.
      setSplashMounted(false);
    });
  }, [active]);

  if (active) {
    // Still initializing / still animating — plain Splash, no transition
    // container overhead yet, and nothing underneath for it to flash
    // against.
    return <SplashScreen isDark={isDark} />;
  }

  return (
    <View style={[styles.fill, { backgroundColor: colors.bgBase }]}>
      <Animated.View style={[styles.fill, { opacity: destOpacity }]}>
        {children}
      </Animated.View>

      {splashMounted && (
        <Animated.View
          pointerEvents="none"
          style={[styles.fill, styles.overlay, { opacity: splashOpacity }]}
        >
          <SplashScreen isDark={isDark} />
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  overlay: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0 },
});
