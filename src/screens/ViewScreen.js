import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  Animated,
  Clipboard,
  Image,
  PanResponder,
  ScrollView,
  Share,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useTheme } from "../ThemeContext";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { useTransitionSettings } from "../TransitionContext";
import { useTransitionAnimation } from "../hooks/useTransitionAnimation";
import LyricsQuickActionsSheet from "../components/LyricsQuickActionsSheet";
import { getTransitionDuration } from "../utils/transitionManager";
import {
  DEFAULT_LYRICS_VIEW_SETTINGS,
  loadLyricsViewSettings,
  resetLyricsViewSettings,
  saveLyricsViewSettings,
} from "../utils/lyricsViewSettings";
import {
  angleToGradientPoints,
  getResolvedReadingAppearance,
} from "../utils/readingAppearanceSettings";
import { useReadingAppearance } from "../hooks/useReadingAppearance";
import SongPreviewModal from "../components/SongPreviewModal";
import {
  buildSectionText,
  buildSongText,
  buildShareText,
} from "../utils/songExport";
import { spacing, radius } from "../styles/theme";

const SWIPE_THRESHOLD = 50;

export default function ViewScreen({
  song,
  isFavourite,
  onToggleFavourite,
  showToast,
  onReadingStateChange,
  initialSectionIndex,
  initialScrollOffset,
  onRestoreApplied,
  onOpenSettings,
}) {
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const { transitionSettings } = useTransitionSettings();
  const [current, setCurrent] = useState(0);
  const [transitionDirection, setTransitionDirection] = useState("next");
  const [menuVisible, setMenuVisible] = useState(false);
  const [settings, setSettings] = useState(DEFAULT_LYRICS_VIEW_SETTINGS);
  const [settingsReady, setSettingsReady] = useState(false);
  const [showControls, setShowControls] = useState(true);
  const [previewVisible, setPreviewVisible] = useState(false);
  const {
    readingAppearance,
    readingAppearanceReady,
    handleUpdateReadingSetting,
  } = useReadingAppearance();
  // Font size lives in the same persisted reading-appearance settings as
  // theme/background — see readingAppearanceSettings.js — so A+/A-
  // changes here survive an app restart the same way theme changes do,
  // instead of resetting to the default every time this screen mounts.
  const fontSize = readingAppearance.fontSize;
  const scrollRef = useRef(null);
  const contentScrollRef = useRef(null);
  const lastScrollReportRef = useRef(0);

  const shouldAnimateLyrics = Boolean(
    transitionSettings?.lyricsEffect &&
    transitionSettings.lyricsEffect !== "default" &&
    transitionSettings.lyricsEffect !== "none",
  );
  const { animatedStyle } = useTransitionAnimation({
    enabled: shouldAnimateLyrics,
    effect: transitionSettings?.lyricsEffect || "default",
    triggerKey: current,
    direction: transitionDirection,
    duration: getTransitionDuration(
      transitionSettings?.transitionSpeed || "normal",
    ),
  });

  useEffect(() => {
    let active = true;
    (async () => {
      const loaded = await loadLyricsViewSettings();
      if (!active) return;
      setSettings(loaded);
      setSettingsReady(true);
      setShowControls(!loaded.fullScreen);
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!settingsReady) return;
    saveLyricsViewSettings(settings).catch(() => {});
  }, [settings, settingsReady]);

  useEffect(() => {
    if (!settings.fullScreen) {
      setShowControls(true);
      return;
    }
    if (!showControls) return;
    const timer = setTimeout(() => setShowControls(false), 2600);
    return () => clearTimeout(timer);
  }, [settings.fullScreen, showControls]);

  useEffect(() => {
    // "Restore Previous Session" (Phase 1.4): when App.js hands down
    // restore hints for this exact song (set once, only by the
    // "Continue Reading" flow), start on that section instead of the
    // first one. Any other way of opening a song — Library, Browse,
    // Albums — never passes these props, so this only ever fires for a
    // genuine restore.
    const sectionCount = song?.sections?.length || 0;
    const startIndex =
      typeof initialSectionIndex === "number" && sectionCount > 0
        ? Math.max(0, Math.min(initialSectionIndex, sectionCount - 1))
        : 0;
    setCurrent(startIndex);

    if (typeof initialScrollOffset === "number" && initialScrollOffset > 0) {
      // Give the section content a frame to lay out before jumping the
      // scroll position — best-effort, not animated, so it reads as
      // "already there" rather than a visible scroll-into-place.
      requestAnimationFrame(() => {
        contentScrollRef.current?.scrollTo?.({
          x: 0,
          y: initialScrollOffset,
          animated: false,
        });
      });
    }

    if (
      typeof initialSectionIndex === "number" ||
      typeof initialScrollOffset === "number"
    ) {
      onRestoreApplied?.();
    }
  }, [song?.id]);

  useEffect(() => {
    scrollRef.current?.scrollTo?.({ x: current * 110, animated: true });
  }, [current]);

  // Reports the live reading position up to App.js (a ref update, not a
  // save — App.js only persists this to disk when the app actually
  // backgrounds). Keeps the section label alongside the index so the
  // Continue Reading card can show it without re-deriving anything.
  useEffect(() => {
    if (!song?.id) return;
    onReadingStateChange?.({
      sectionIndex: current,
      sectionLabel: song.sections?.[current]?.label || null,
      sectionPreview: song.sections?.[current]?.text || null,
    });
  }, [current, song?.id]);

  const handleContentScroll = (e) => {
    const y = e.nativeEvent.contentOffset.y;
    const now = Date.now();
    // Throttled — this only ever feeds a ref App.js reads at background
    // time, so there's no need to report every frame of a fast scroll.
    if (now - lastScrollReportRef.current < 400) return;
    lastScrollReportRef.current = now;
    onReadingStateChange?.({ scrollOffset: y });
  };

  const goNext = () => {
    if (!song?.sections?.length) return;
    setTransitionDirection("next");
    setCurrent((c) => {
      if (c < song.sections.length - 1) {
        return c + 1;
      }
      return c;
    });
  };

  const goPrev = () => {
    setTransitionDirection("prev");
    setCurrent((c) => {
      if (c > 0) {
        return c - 1;
      }
      return c;
    });
  };

  const keepAwakeActiveRef = useRef(false);

  useEffect(() => {
    if (!settingsReady) return undefined;

    let cancelled = false;
    (async () => {
      try {
        const KeepAwake = await import("expo-keep-awake");
        if (cancelled) return;
        if (settings.keepScreenAwake) {
          await KeepAwake.activateKeepAwakeAsync("lyricavault-view-screen");
          keepAwakeActiveRef.current = true;
        } else if (keepAwakeActiveRef.current) {
          KeepAwake.deactivateKeepAwake("lyricavault-view-screen");
          keepAwakeActiveRef.current = false;
        }
      } catch {
        // Keep-awake isn't critical to reading lyrics — fail silently.
      }
    })();

    return () => {
      cancelled = true;
      if (keepAwakeActiveRef.current) {
        import("expo-keep-awake")
          .then((KeepAwake) => {
            KeepAwake.deactivateKeepAwake("lyricavault-view-screen");
            keepAwakeActiveRef.current = false;
          })
          .catch(() => {});
      }
    };
  }, [settings.keepScreenAwake, settingsReady]);

  const handleToggleSetting = (key, value) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
  };

  const handleCopySection = () => {
    if (!section) return;
    Clipboard.setString(buildSectionText(section));
    showToast?.("Lyrics section copied to clipboard.");
  };

  const handleCopySong = () => {
    if (!song) return;
    Clipboard.setString(buildSongText(song));
    showToast?.("Entire song copied to clipboard.");
  };

  const handlePreviewSong = () => {
    setPreviewVisible(true);
  };

  const handleShareSong = async () => {
    if (!song) return;
    const payload = buildShareText(song);
    await Share.share({
      message: payload || song.title,
      title: song.title,
    });
  };

  const handleResetAppearance = async () => {
    const defaults = resetLyricsViewSettings();
    setSettings(defaults);
    setShowControls(true);
    setMenuVisible(false);
    await saveLyricsViewSettings(defaults).catch(() => {});
    showToast?.("Display settings reset successfully.");
  };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (_, gs) =>
        Math.abs(gs.dx) > 10 && Math.abs(gs.dx) > Math.abs(gs.dy),
      onPanResponderRelease: (_, gs) => {
        if (gs.dx < -SWIPE_THRESHOLD) goNext();
        else if (gs.dx > SWIPE_THRESHOLD) goPrev();
      },
    }),
  ).current;

  if (!song) {
    return (
      <View style={[styles.empty, { backgroundColor: colors.bgBase }]}>
        <Text style={[styles.emptyText, { color: colors.textMuted }]}>
          Select a song from the Library tab.
        </Text>
      </View>
    );
  }

  const section = song.sections?.[current];
  const total = song.sections?.length || 0;
  const cardPopStyle = isDark
    ? {
        // Black shadows barely register on dark backgrounds, so use a
        // tinted glow instead, plus a faint edge since Android can't
        // colorize its elevation shadow.
        shadowColor: colors.accentPurple,
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.6,
        shadowRadius: 24,
        elevation: 18,
        borderWidth: 1,
        borderColor: "rgba(255,255,255,0.08)",
      }
    : {
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 14 },
        shadowOpacity: 0.5,
        shadowRadius: 26,
        elevation: 20,
      };

  const appearance = useMemo(
    () => getResolvedReadingAppearance(readingAppearance, colors),
    [colors, readingAppearance],
  );

  const CardBackground = appearance.kind === "gradient" ? LinearGradient : View;
  const cardBackgroundProps =
    appearance.kind === "gradient"
      ? (() => {
          const points = angleToGradientPoints(appearance.gradientAngle);
          return {
            colors: appearance.gradientColors,
            start: points.start,
            end: points.end,
          };
        })()
      : {};
  const fav = isFavourite(song.id);
  const sectionAccent =
    section?.type && colors[section.type] ? colors[section.type] : null;
  const shouldShowControls = !settings.fullScreen || showControls;
  const sectionLabelText =
    section && settings.showVerseLabels
      ? `${section.label} • ${current + 1} of ${total}`
      : section
        ? `${current + 1} of ${total}`
        : null;

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: appearance.backgroundColor },
      ]}
    >
      <StatusBar hidden={settings.fullScreen} />

      {shouldShowControls && (
        <View
          style={[
            styles.topBar,
            {
              borderBottomColor: colors.borderSubtle,
              backgroundColor: appearance.backgroundColor,
            },
          ]}
        >
          <View style={styles.topBarInner}>
            <Text
              style={[
                styles.songTitle,
                {
                  color: appearance.textColor,
                  fontFamily: appearance.fontFamily,
                  fontWeight: appearance.fontWeight,
                },
              ]}
              numberOfLines={1}
            >
              {song.title}
            </Text>
            <View style={styles.topBarActions}>
              <TouchableOpacity
                onPress={() =>
                  handleUpdateReadingSetting(
                    "fontSize",
                    Math.max(fontSize - 2, 12),
                  )
                }
                style={styles.topBtn}
                accessibilityRole="button"
                accessibilityLabel="Decrease font size"
              >
                <Text
                  style={[styles.topBtnText, { color: colors.accentPurple }]}
                >
                  A−
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() =>
                  handleUpdateReadingSetting(
                    "fontSize",
                    Math.min(fontSize + 2, 36),
                  )
                }
                style={styles.topBtn}
                accessibilityRole="button"
                accessibilityLabel="Increase font size"
              >
                <Text
                  style={[styles.topBtnText, { color: colors.accentPurple }]}
                >
                  A+
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setMenuVisible(true)}
                style={styles.topBtn}
                accessibilityRole="button"
                accessibilityLabel="Open quick actions"
              >
                <Text
                  style={[styles.topBtnText, { color: colors.accentPurple }]}
                >
                  ⋯
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => onToggleFavourite(song)}
                style={styles.topBtn}
                accessibilityRole="button"
                accessibilityLabel={
                  fav ? "Remove from favorites" : "Add to favorites"
                }
              >
                <Text style={styles.favIcon}>{fav ? "❤️" : "🤍"}</Text>
              </TouchableOpacity>
            </View>
          </View>
          {sectionLabelText ? (
            <Text
              style={[
                styles.sectionLabel,
                {
                  color: appearance.textColor,
                  opacity: 0.8,
                  fontFamily: appearance.fontFamily,
                  fontWeight: appearance.fontWeight,
                },
              ]}
            >
              {sectionLabelText}
            </Text>
          ) : null}
        </View>
      )}

      <View style={styles.cardWrapper} {...panResponder.panHandlers}>
        {settings.fullScreen && !showControls ? (
          <TouchableOpacity
            style={styles.fullScreenTapZone}
            activeOpacity={1}
            onPress={() => setShowControls(true)}
          />
        ) : null}

        <TouchableOpacity
          style={styles.tapZoneLeft}
          onPress={goPrev}
          activeOpacity={1}
        />

        <Animated.View
          style={[
            styles.lyricsCardShadow,
            cardPopStyle,
            {
              backgroundColor:
                appearance.kind === "gradient"
                  ? appearance.gradientColors[0]
                  : appearance.backgroundColor,
            },
          ]}
        >
          <CardBackground
            {...cardBackgroundProps}
            style={[
              styles.lyricsCard,
              appearance.kind === "solid"
                ? { backgroundColor: appearance.backgroundColor }
                : null,
            ]}
          >
            {appearance.backgroundImageUri ? (
              <>
                <Image
                  source={{ uri: appearance.backgroundImageUri }}
                  resizeMode={appearance.backgroundImageFit}
                  style={[
                    StyleSheet.absoluteFillObject,
                    { opacity: appearance.backgroundOpacity },
                  ]}
                  blurRadius={appearance.backgroundBlur}
                  onLoad={() =>
                    console.log(
                      "[bg-image] loaded OK:",
                      appearance.backgroundImageUri,
                    )
                  }
                  onError={(e) =>
                    console.log(
                      "[bg-image] FAILED to load:",
                      appearance.backgroundImageUri,
                      JSON.stringify(e.nativeEvent),
                    )
                  }
                />
                <View
                  style={[
                    StyleSheet.absoluteFillObject,
                    {
                      backgroundColor: `rgba(0,0,0,${appearance.darkOverlay})`,
                    },
                  ]}
                />
              </>
            ) : null}
            <ScrollView
              ref={contentScrollRef}
              onScroll={handleContentScroll}
              scrollEventThrottle={400}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.lyricsScroll}
            >
              {section && (
                <Animated.View style={animatedStyle}>
                  <View
                    style={[
                      styles.lyricsContent,
                      settings.highlightChorus &&
                        section.type === "chorus" && {
                          backgroundColor: colors.chorus?.bg || colors.bgCard,
                          borderColor:
                            colors.chorus?.border || colors.borderCard,
                          borderWidth: 1,
                          borderRadius: radius.lg,
                          padding: spacing.md,
                        },
                    ]}
                  >
                    {settings.showVerseLabels && section.label ? (
                      <Text
                        style={[
                          styles.sectionHeading,
                          {
                            color: appearance.textColor,
                            fontFamily: appearance.fontFamily,
                            fontWeight: appearance.fontWeight,
                          },
                        ]}
                      >
                        {section.label}
                      </Text>
                    ) : null}
                    <Text
                      style={[
                        styles.lyrics,
                        {
                          fontSize,
                          lineHeight: fontSize * 1.7,
                          color: appearance.textColor,
                          fontFamily: appearance.fontFamily,
                          fontWeight: appearance.fontWeight,
                        },
                      ]}
                    >
                      {section.text}
                    </Text>
                  </View>
                </Animated.View>
              )}
            </ScrollView>
          </CardBackground>
        </Animated.View>

        <TouchableOpacity
          style={styles.tapZoneRight}
          onPress={goNext}
          activeOpacity={1}
        />
      </View>

      {shouldShowControls && (
        <View
          style={[
            styles.pillBar,
            {
              borderTopColor: colors.borderSubtle,
              backgroundColor: appearance.backgroundColor,
            },
          ]}
        >
          <ScrollView
            ref={scrollRef}
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.pillContent}
          >
            {song.sections.map((s, i) => {
              const isActive = i === current;
              const activeColor =
                colors.activePill[s.type] || colors.activePill.verse;
              return (
                <TouchableOpacity
                  key={i}
                  onPress={() => setCurrent(i)}
                  style={[
                    styles.pill,
                    {
                      backgroundColor: isActive
                        ? activeColor.bg
                        : colors.bgCard,
                      borderColor: isActive
                        ? activeColor.border
                        : colors.borderCard,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.pillText,
                      {
                        color: isActive ? activeColor.text : colors.textMuted,
                      },
                    ]}
                  >
                    {s.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>
      )}

      <LyricsQuickActionsSheet
        visible={menuVisible}
        onClose={() => setMenuVisible(false)}
        colors={colors}
        song={song}
        isFavourite={isFavourite}
        onToggleFavourite={onToggleFavourite}
        onCopySection={handleCopySection}
        onCopySong={handleCopySong}
        onPreviewSong={handlePreviewSong}
        onShareSong={handleShareSong}
        settings={settings}
        onToggleSetting={handleToggleSetting}
        onResetAppearance={handleResetAppearance}
        onOpenSettings={onOpenSettings}
      />

      <SongPreviewModal
        visible={previewVisible}
        song={song}
        showVerseLabels={settings.showVerseLabels}
        onClose={() => setPreviewVisible(false)}
        colors={colors}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  empty: { flex: 1, alignItems: "center", justifyContent: "center" },
  emptyText: { fontSize: 14 },

  topBar: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderBottomWidth: 0.5,
  },
  topBarInner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 4,
  },
  songTitle: { fontSize: 15, fontWeight: "700", flex: 1, marginRight: 8 },
  topBarActions: { flexDirection: "row", alignItems: "center", gap: 4 },
  topBtn: { padding: 6 },
  topBtnText: { fontSize: 13, fontWeight: "700" },
  favIcon: { fontSize: 20 },
  sectionLabel: { fontSize: 12 },

  cardWrapper: {
    flex: 1,
    position: "relative",
    marginHorizontal: 2,
    marginVertical: 6,
  },
  fullScreenTapZone: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 20,
    elevation: 999,
  },

  tapZoneLeft: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: 0,
    width: "50%",
    zIndex: 10,
  },

  tapZoneRight: {
    position: "absolute",
    top: 0,
    bottom: 0,
    right: 0,
    width: "50%",
    zIndex: 10,
  },

  lyricsCardShadow: {
    flex: 1,
    borderRadius: radius.xl,
  },
  lyricsCard: {
    flex: 1,
    borderRadius: radius.xl,
    overflow: "hidden",
  },
  lyricsScroll: {
    flexGrow: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 20,
    paddingHorizontal: spacing.lg,
  },
  lyricsContent: {
    alignItems: "center",
    width: "100%",
  },
  sectionHeading: {
    fontSize: 14,
    fontWeight: "700",
    marginBottom: spacing.sm,
    textTransform: "uppercase",
    letterSpacing: 0.6,
  },
  lyrics: {
    textAlign: "center",
    fontWeight: "500",
  },

  pillBar: { borderTopWidth: 0.5, paddingVertical: 10 },
  pillContent: { paddingHorizontal: spacing.lg, gap: 8 },
  pill: {
    borderRadius: 999,
    borderWidth: 1,
    paddingVertical: 7,
    paddingHorizontal: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  pillText: {
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 0.6,
    textTransform: "uppercase",
  },
});
