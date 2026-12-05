import React, { useRef, useState, useEffect } from "react";
import {
  Animated,
  Text,
  TouchableOpacity,
  StyleSheet,
  View,
  useWindowDimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTheme } from "../ThemeContext";
import { spacing, radius } from "../styles/theme";

// Data-driven on purpose — adding a fifth page later is just adding an
// entry here. Nothing else in this file references page content by index.
const PAGES = [
  {
    key: "welcome",
    icon: "🎵",
    title: "Welcome to LyricaVault",
    body: "Your personal digital lyrics library for worship, music, and offline singing.",
  },
  {
    key: "discover",
    icon: "📚",
    title: "Thousands of Songs",
    body: "Browse, download, and organize songbooks for quick offline access wherever you are.",
  },
  {
    key: "personalize",
    icon: "🎨",
    title: "Make It Yours",
    body: "Customize reading themes, fonts, colors, backgrounds, and transitions for a comfortable reading experience.",
  },
  {
    key: "ready",
    icon: "✨",
    title: "You're All Set",
    body: "Search, save favorites, continue where you left off, and enjoy a personalized lyrics experience.",
  },
];

export default function OnboardingScreen({ onComplete }) {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const [index, setIndex] = useState(0);
  const scrollRef = useRef(null);
  const scrollX = useRef(new Animated.Value(0)).current;
  const screenFade = useRef(new Animated.Value(0)).current;

  const isLastPage = index === PAGES.length - 1;

  useEffect(() => {
    Animated.timing(screenFade, {
      toValue: 1,
      duration: 260,
      useNativeDriver: true,
    }).start();
  }, []);

  const goToPage = (nextIndex) => {
    const clamped = Math.max(0, Math.min(nextIndex, PAGES.length - 1));
    scrollRef.current?.scrollTo?.({ x: clamped * width, animated: true });
    setIndex(clamped);
  };

  const handleMomentumScrollEnd = (e) => {
    const newIndex = Math.round(e.nativeEvent.contentOffset.x / width);
    setIndex(Math.max(0, Math.min(newIndex, PAGES.length - 1)));
  };

  const finish = () => onComplete?.();

  return (
    <SafeAreaView
      style={[styles.safe, { backgroundColor: colors.bgBase }]}
      edges={["top", "bottom"]}
    >
      <Animated.View style={[styles.flex, { opacity: screenFade }]}>
        {/* Skip — hidden on the last page, "Get Started" already covers it */}
        <View style={styles.topRow}>
          {!isLastPage ? (
            <TouchableOpacity
              onPress={finish}
              style={styles.skipBtn}
              accessibilityLabel="Skip onboarding"
            >
              <Text style={[styles.skipText, { color: colors.textMuted }]}>
                Skip
              </Text>
            </TouchableOpacity>
          ) : (
            <View style={styles.skipBtn} />
          )}
        </View>

        <Animated.ScrollView
          ref={scrollRef}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onScroll={Animated.event(
            [{ nativeEvent: { contentOffset: { x: scrollX } } }],
            { useNativeDriver: false },
          )}
          scrollEventThrottle={16}
          onMomentumScrollEnd={handleMomentumScrollEnd}
          style={styles.flex}
        >
          {PAGES.map((page, i) => {
            const inputRange = [(i - 1) * width, i * width, (i + 1) * width];
            const opacity = scrollX.interpolate({
              inputRange,
              outputRange: [0.3, 1, 0.3],
              extrapolate: "clamp",
            });
            const scale = scrollX.interpolate({
              inputRange,
              outputRange: [0.92, 1, 0.92],
              extrapolate: "clamp",
            });
            const translateY = scrollX.interpolate({
              inputRange,
              outputRange: [16, 0, 16],
              extrapolate: "clamp",
            });

            return (
              <View key={page.key} style={[styles.page, { width }]}>
                <Animated.View
                  style={[
                    styles.pageContent,
                    { opacity, transform: [{ scale }, { translateY }] },
                  ]}
                >
                  <View
                    style={[
                      styles.iconBadge,
                      {
                        backgroundColor: colors.bgCard,
                        borderColor: colors.borderCard,
                      },
                    ]}
                  >
                    <Text style={styles.icon}>{page.icon}</Text>
                  </View>
                  <Text style={[styles.title, { color: colors.textPrimary }]}>
                    {page.title}
                  </Text>
                  <Text style={[styles.body, { color: colors.textMuted }]}>
                    {page.body}
                  </Text>
                </Animated.View>
              </View>
            );
          })}
        </Animated.ScrollView>

        {/* Page indicator */}
        <View style={styles.dots}>
          {PAGES.map((page, i) => {
            const inputRange = [(i - 1) * width, i * width, (i + 1) * width];
            const dotWidth = scrollX.interpolate({
              inputRange,
              outputRange: [6, 20, 6],
              extrapolate: "clamp",
            });
            const dotOpacity = scrollX.interpolate({
              inputRange,
              outputRange: [0.35, 1, 0.35],
              extrapolate: "clamp",
            });
            return (
              <Animated.View
                key={page.key}
                style={[
                  styles.dot,
                  {
                    width: dotWidth,
                    opacity: dotOpacity,
                    backgroundColor: colors.accentPurple,
                  },
                ]}
              />
            );
          })}
        </View>

        {/* Navigation */}
        <View style={styles.navRow}>
          {index > 0 ? (
            <TouchableOpacity
              onPress={() => goToPage(index - 1)}
              style={styles.backBtn}
              accessibilityLabel="Back"
            >
              <Text style={[styles.backText, { color: colors.textMuted }]}>
                Back
              </Text>
            </TouchableOpacity>
          ) : (
            <View style={styles.backBtn} />
          )}

          {isLastPage ? (
            <TouchableOpacity
              style={[
                styles.getStartedBtn,
                { backgroundColor: colors.btnPrimary },
              ]}
              onPress={finish}
              accessibilityLabel="Get Started"
            >
              <Text
                style={[styles.getStartedText, { color: colors.textPrimary }]}
              >
                Get Started
              </Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={[styles.nextBtn, { backgroundColor: colors.btnPrimary }]}
              onPress={() => goToPage(index + 1)}
              accessibilityLabel="Next"
            >
              <Text style={[styles.nextText, { color: colors.textPrimary }]}>
                Next
              </Text>
            </TouchableOpacity>
          )}
        </View>
      </Animated.View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  topRow: {
    flexDirection: "row",
    justifyContent: "flex-end",
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
  },
  skipBtn: { padding: spacing.sm, minWidth: 44, alignItems: "flex-end" },
  skipText: { fontSize: 14, fontWeight: "600" },

  page: { alignItems: "center", justifyContent: "center" },
  pageContent: {
    alignItems: "center",
    paddingHorizontal: spacing.xxl,
    maxWidth: 420,
  },
  iconBadge: {
    width: 96,
    height: 96,
    borderRadius: 48,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.xxl,
  },
  icon: { fontSize: 44 },
  title: {
    fontSize: 24,
    fontWeight: "800",
    textAlign: "center",
    marginBottom: spacing.md,
  },
  body: {
    fontSize: 15,
    lineHeight: 22,
    textAlign: "center",
  },

  dots: {
    flexDirection: "row",
    alignSelf: "center",
    gap: 6,
    marginBottom: spacing.xl,
  },
  dot: { height: 6, borderRadius: 3 },

  navRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.lg,
  },
  backBtn: { paddingVertical: 12, paddingHorizontal: spacing.md, minWidth: 64 },
  backText: { fontSize: 14, fontWeight: "600" },
  nextBtn: {
    paddingVertical: 13,
    paddingHorizontal: spacing.xxl,
    borderRadius: radius.pill,
  },
  nextText: { fontSize: 14, fontWeight: "700" },
  getStartedBtn: {
    flex: 1,
    marginLeft: spacing.xl,
    paddingVertical: 14,
    borderRadius: radius.pill,
    alignItems: "center",
  },
  getStartedText: { fontSize: 15, fontWeight: "700" },
});
