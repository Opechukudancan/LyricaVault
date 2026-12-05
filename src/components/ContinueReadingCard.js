import React, { useEffect, useRef } from "react";
import {
  Animated,
  Text,
  TouchableOpacity,
  StyleSheet,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTheme } from "../ThemeContext";
import { spacing, radius } from "../styles/theme";
import { formatRelativeTime } from "../utils/readingSession";

// Shown once, right after the splash screen, only when a valid saved
// reading session exists. Not a modal over the Library — it fully
// replaces the screen briefly, the same way SplashScreen and
// MandatoryUpdateScreen do, so there's no flash of Library underneath
// before the user has chosen.
export default function ContinueReadingCard({
  session,
  onContinue,
  onGoToLibrary,
  onDismiss,
}) {
  const { colors } = useTheme();
  const fade = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(12)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fade, {
        toValue: 1,
        duration: 220,
        useNativeDriver: true,
      }),
      Animated.spring(translateY, {
        toValue: 0,
        useNativeDriver: true,
        friction: 9,
        tension: 60,
      }),
    ]).start();
  }, []);

  // Fades the card out, then runs the actual action — keeps every exit
  // path (continue, go to library, dismiss) feeling like one consistent,
  // smooth transition rather than an abrupt cut.
  const animateOutThen = (action) => {
    Animated.timing(fade, {
      toValue: 0,
      duration: 160,
      useNativeDriver: true,
    }).start(() => action?.());
  };

  if (!session) return null;

  const preview = session.sectionPreview
    ? session.sectionPreview.split("\n").slice(0, 2).join("\n")
    : null;

  return (
    <SafeAreaView
      style={[styles.safe, { backgroundColor: colors.bgBase }]}
      edges={["top", "bottom"]}
    >
      <Animated.View
        style={[styles.content, { opacity: fade, transform: [{ translateY }] }]}
      >
        <View
          style={[
            styles.card,
            { backgroundColor: colors.bgCard, borderColor: colors.borderCard },
          ]}
        >
          <TouchableOpacity
            style={styles.dismissBtn}
            onPress={() => animateOutThen(onDismiss)}
            accessibilityLabel="Dismiss"
          >
            <Text style={[styles.dismissText, { color: colors.textFaint }]}>
              ✕
            </Text>
          </TouchableOpacity>

          <Text style={styles.icon}>📖</Text>
          <Text style={[styles.eyebrow, { color: colors.textFaint }]}>
            Continue where you left off
          </Text>
          <Text
            style={[styles.title, { color: colors.textPrimary }]}
            numberOfLines={2}
          >
            {session.songTitle}
          </Text>
          <Text style={[styles.subtitle, { color: colors.textMuted }]}>
            {session.albumTitle || "My Library"}
            {session.sectionLabel ? ` • ${session.sectionLabel}` : ""}
          </Text>
          <Text style={[styles.time, { color: colors.textFaint }]}>
            {formatRelativeTime(session.savedAt)}
          </Text>

          {preview ? (
            <View
              style={[
                styles.previewBox,
                {
                  borderColor: colors.borderSubtle,
                  backgroundColor: colors.bgHover,
                },
              ]}
            >
              <Text
                style={[styles.previewText, { color: colors.textSecondary }]}
                numberOfLines={2}
              >
                {preview}
              </Text>
            </View>
          ) : null}

          <View style={styles.actions}>
            <TouchableOpacity
              style={styles.libraryBtn}
              onPress={() => animateOutThen(onGoToLibrary)}
            >
              <Text style={[styles.libraryText, { color: colors.textMuted }]}>
                Go to Library
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.continueBtn,
                { backgroundColor: colors.btnPrimary },
              ]}
              onPress={() => animateOutThen(onContinue)}
            >
              <Text
                style={[styles.continueText, { color: colors.textPrimary }]}
              >
                Continue Reading
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Animated.View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.xl,
  },
  card: {
    width: "100%",
    maxWidth: 380,
    borderRadius: radius.xl,
    borderWidth: 1,
    padding: spacing.xl,
    alignItems: "center",
  },
  dismissBtn: {
    position: "absolute",
    top: spacing.sm,
    right: spacing.sm,
    padding: spacing.sm,
  },
  dismissText: { fontSize: 14 },
  icon: { fontSize: 30, marginBottom: spacing.sm },
  eyebrow: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.5,
    textTransform: "uppercase",
    marginBottom: spacing.xs,
  },
  title: { fontSize: 19, fontWeight: "800", textAlign: "center" },
  subtitle: { fontSize: 13, marginTop: 4, textAlign: "center" },
  time: { fontSize: 11, marginTop: 6 },
  previewBox: {
    alignSelf: "stretch",
    marginTop: spacing.lg,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  previewText: { fontSize: 12, lineHeight: 18, fontStyle: "italic" },
  actions: {
    flexDirection: "row",
    gap: spacing.sm,
    marginTop: spacing.xl,
    alignSelf: "stretch",
  },
  libraryBtn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: radius.md,
    alignItems: "center",
  },
  libraryText: { fontSize: 13, fontWeight: "600" },
  continueBtn: {
    flex: 1.5,
    paddingVertical: 13,
    borderRadius: radius.md,
    alignItems: "center",
  },
  continueText: { fontSize: 14, fontWeight: "700" },
});
