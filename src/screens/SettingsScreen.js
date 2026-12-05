import React, { useEffect, useState } from "react";
import {
  Animated,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Switch,
} from "react-native";
import { useTheme } from "../ThemeContext";
import { useTransitionSettings } from "../TransitionContext";
import { useTransitionAnimation } from "../hooks/useTransitionAnimation";
import {
  TRANSITION_EFFECTS,
  TRANSITION_SPEEDS,
  getTransitionDuration,
} from "../utils/transitionManager";
import { spacing, radius } from "../styles/theme";
import { useReadingAppearance } from "../hooks/useReadingAppearance";
import ReadingAppearancePanel from "../components/ReadingAppearancePanel";
import { Logo } from "../components";
import {
  isRestoreSessionEnabled,
  setRestoreSessionEnabled,
} from "../utils/readingSession";

const MODES = [
  { id: "system", label: "Auto", icon: "📱", desc: "Follows phone settings" },
  { id: "light", label: "Light", icon: "☀️", desc: "Light background" },
  { id: "dark", label: "Dark", icon: "🌙", desc: "Dark background" },
];

export default function SettingsScreen({
  showToast,
  userName = "",
  onChangeUserName,
}) {
  const { colors, familyId, colorMode, selectFamily, selectMode, themes } =
    useTheme();
  const { transitionSettings, updateTransitionSettings } =
    useTransitionSettings();
  const {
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
  } = useReadingAppearance(showToast);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [lyricsOpen, setLyricsOpen] = useState(false);
  const [themesOpen, setThemesOpen] = useState(false);
  const [previewTarget, setPreviewTarget] = useState("lyrics");
  const [previewKey, setPreviewKey] = useState(0);
  const [restoreSessionOn, setRestoreSessionOn] = useState(true);

  // Local, immediately-responsive copy of the name field — synced FROM
  // the userName prop (so it reflects whatever was loaded at startup or
  // changed elsewhere), but only pushed back up to App.js (which
  // persists it) once editing finishes, not on every keystroke.
  const [nameInput, setNameInput] = useState(userName);
  // Whether the text box itself is showing. Once a name is saved, this
  // collapses to a read-only label + "Edit" link rather than leaving an
  // always-editable input sitting on screen — the box only reappears
  // when there's no name yet, or the user explicitly asks to change it.
  const [isEditingName, setIsEditingName] = useState(!userName);

  useEffect(() => {
    setNameInput(userName);
    setIsEditingName(!userName);
  }, [userName]);

  const commitNameChange = () => {
    const trimmed = nameInput.trim();
    if (trimmed !== userName) {
      onChangeUserName?.(trimmed);
    }
    // Only collapse to the read-only label if there's actually a name to
    // show — clearing the field and submitting should leave the box
    // open, not collapse into a blank label.
    setIsEditingName(!trimmed);
  };

  useEffect(() => {
    isRestoreSessionEnabled().then(setRestoreSessionOn);
  }, []);

  const handleToggleRestoreSession = (value) => {
    setRestoreSessionOn(value);
    setRestoreSessionEnabled(value).catch(() => {});
  };

  const previewEffect =
    previewTarget === "library"
      ? transitionSettings?.libraryEffect || "default"
      : transitionSettings?.lyricsEffect || "default";
  const previewSpeed = transitionSettings?.transitionSpeed || "normal";

  useEffect(() => {
    setPreviewKey((key) => key + 1);
  }, [previewEffect, previewSpeed]);

  const { animatedStyle: previewAnimatedStyle } = useTransitionAnimation({
    enabled: previewEffect !== "default" && previewEffect !== "none",
    effect: previewEffect,
    triggerKey: previewKey,
    direction: "next",
    duration: getTransitionDuration(previewSpeed),
  });

  const renderTransitionSection = (
    title,
    selectedEffect,
    isOpen,
    setOpen,
    onSelect,
  ) => {
    const activeEffect =
      TRANSITION_EFFECTS.find((effect) => effect.id === selectedEffect) ||
      TRANSITION_EFFECTS[0];
    const previewKeyName =
      title === "Library Navigation" ? "library" : "lyrics";

    const selectEffect = (effectId) => {
      setPreviewTarget(previewKeyName);
      onSelect(effectId);
    };

    return (
      <View style={styles.transitionSection}>
        <TouchableOpacity
          style={styles.sectionToggle}
          onPress={() => {
            setPreviewTarget(previewKeyName);
            setOpen(!isOpen);
          }}
          activeOpacity={0.8}
        >
          <View>
            <Text style={[styles.optionLabel, { color: colors.textMuted }]}>
              {title}
            </Text>
            <Text style={[styles.currentValue, { color: colors.textPrimary }]}>
              {activeEffect.label}
            </Text>
          </View>
          <Text
            style={[styles.toggleIcon, { color: colors.accentPurpleBright }]}
          >
            {isOpen ? "−" : "+"}
          </Text>
        </TouchableOpacity>

        {isOpen && (
          <View style={styles.optionList}>
            {TRANSITION_EFFECTS.map((effect) => {
              const active = selectedEffect === effect.id;
              return (
                <TouchableOpacity
                  key={effect.id}
                  style={[
                    styles.optionRow,
                    {
                      backgroundColor: active ? colors.bgHover : "transparent",
                      borderColor: active
                        ? colors.accentPurpleBright
                        : colors.borderCard,
                    },
                  ]}
                  onPress={() => selectEffect(effect.id)}
                  activeOpacity={0.8}
                >
                  <View style={{ flex: 1 }}>
                    <Text
                      style={[
                        styles.optionTitle,
                        { color: colors.textPrimary },
                      ]}
                    >
                      {effect.label}
                    </Text>
                    <Text
                      style={[styles.optionDesc, { color: colors.textMuted }]}
                    >
                      {effect.description}
                    </Text>
                  </View>
                  {active && (
                    <Text
                      style={[
                        styles.check,
                        { color: colors.accentPurpleBright },
                      ]}
                    >
                      ✓
                    </Text>
                  )}
                </TouchableOpacity>
              );
            })}
          </View>
        )}
      </View>
    );
  };

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.bgBase }]}
      contentContainerStyle={styles.content}
    >
      {/* ── Profile ── */}
      <Text style={[styles.sectionTitle, { color: colors.textMuted }]}>
        Profile
      </Text>
      <View
        style={[
          styles.infoCard,
          { backgroundColor: colors.bgCard, borderColor: colors.borderCard },
        ]}
      >
        <View style={styles.settingTextWrap}>
          <Text style={[styles.settingLabel, { color: colors.textPrimary }]}>
            Your Name
          </Text>
          <Text style={[styles.settingHint, { color: colors.textMuted }]}>
            Used to personalize your greeting on the Home screen.
          </Text>

          {isEditingName ? (
            <TextInput
              style={[
                styles.nameInput,
                {
                  color: colors.textPrimary,
                  borderColor: colors.borderCard,
                  backgroundColor: colors.bgSurface,
                },
              ]}
              value={nameInput}
              onChangeText={setNameInput}
              onEndEditing={commitNameChange}
              onSubmitEditing={commitNameChange}
              placeholder="Enter your name"
              placeholderTextColor={colors.textFaint}
              maxLength={40}
              returnKeyType="done"
              autoFocus={!!userName}
            />
          ) : (
            <View style={styles.nameDisplayRow}>
              <Text
                style={[styles.nameDisplayText, { color: colors.textPrimary }]}
                numberOfLines={1}
              >
                {userName}
              </Text>
              <TouchableOpacity
                onPress={() => setIsEditingName(true)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Text
                  style={[styles.nameEditLink, { color: colors.accentPurple }]}
                >
                  Edit
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </View>

      {/* ── Color Mode ── */}
      <Text
        style={[
          styles.sectionTitle,
          { color: colors.textMuted, marginTop: spacing.xl },
        ]}
      >
        Color Mode
      </Text>

      <View
        style={[
          styles.modeRow,
          {
            backgroundColor: colors.bgCard,
            borderColor: colors.borderCard,
          },
        ]}
      >
        {MODES.map((mode) => {
          const isActive = colorMode === mode.id;
          return (
            <TouchableOpacity
              key={mode.id}
              style={[
                styles.modeBtn,
                {
                  backgroundColor: isActive ? colors.btnPrimary : "transparent",
                  borderRadius: radius.sm,
                },
              ]}
              onPress={() => selectMode(mode.id)}
            >
              <Text style={styles.modeIcon}>{mode.icon}</Text>
              <Text
                style={[
                  styles.modeLabel,
                  {
                    color: isActive ? colors.textPrimary : colors.textMuted,
                    fontWeight: isActive ? "700" : "400",
                  },
                ]}
              >
                {mode.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* ── Theme Family ── */}
      <Text
        style={[
          styles.sectionTitle,
          { color: colors.textMuted, marginTop: spacing.xl },
        ]}
      >
        Theme
      </Text>

      <View
        style={[
          styles.themeCompactCard,
          {
            backgroundColor: colors.bgCard,
            borderColor: colors.borderCard,
          },
        ]}
      >
        {(() => {
          const activeTheme =
            themes.find((theme) => familyId === theme.id) || themes[0];
          const darkVar = activeTheme?.dark;
          const lightVar = activeTheme?.light;

          return (
            <View>
              <TouchableOpacity
                style={styles.themeCompactRow}
                onPress={() => setThemesOpen(!themesOpen)}
                activeOpacity={0.8}
              >
                <View style={styles.themeCompactInfo}>
                  <Text style={styles.themeIcon}>{activeTheme?.icon}</Text>
                  <View style={{ flex: 1 }}>
                    <Text
                      style={[styles.themeName, { color: colors.textPrimary }]}
                    >
                      {activeTheme?.name}
                    </Text>
                    <Text
                      style={[styles.themeHint, { color: colors.textMuted }]}
                    >
                      Tap to open themes
                    </Text>
                  </View>
                </View>

                <View style={styles.themeCompactSwatches}>
                  <View
                    style={[
                      styles.swatchBox,
                      {
                        backgroundColor: darkVar?.bgBase,
                        borderColor: darkVar?.borderCard,
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.swatchAccent,
                        { backgroundColor: darkVar?.accentPurpleBright },
                      ]}
                    />
                    <View
                      style={[
                        styles.swatchBtn,
                        { backgroundColor: darkVar?.btnPrimary },
                      ]}
                    />
                  </View>
                  <View
                    style={[
                      styles.swatchBox,
                      {
                        backgroundColor: lightVar?.bgBase,
                        borderColor: lightVar?.borderCard,
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.swatchAccent,
                        { backgroundColor: lightVar?.accentPurpleBright },
                      ]}
                    />
                    <View
                      style={[
                        styles.swatchBtn,
                        { backgroundColor: lightVar?.btnPrimary },
                      ]}
                    />
                  </View>
                </View>
              </TouchableOpacity>

              {themesOpen && (
                <View style={styles.themeOptionsList}>
                  {themes.map((theme) => {
                    const isActive = familyId === theme.id;
                    return (
                      <TouchableOpacity
                        key={theme.id}
                        style={[
                          styles.themeOptionRow,
                          {
                            backgroundColor: isActive
                              ? colors.bgHover
                              : "transparent",
                            borderColor: isActive
                              ? colors.accentPurpleBright
                              : colors.borderCard,
                          },
                        ]}
                        onPress={() => {
                          selectFamily(theme.id);
                          setThemesOpen(false);
                        }}
                        activeOpacity={0.8}
                      >
                        <Text style={styles.themeOptionIcon}>{theme.icon}</Text>
                        <View style={styles.themeOptionContent}>
                          <Text
                            style={[
                              styles.themeOptionName,
                              { color: colors.textPrimary },
                            ]}
                          >
                            {theme.name}
                          </Text>
                          <View style={styles.themeOptionSwatches}>
                            <View
                              style={[
                                styles.swatchBox,
                                {
                                  backgroundColor: theme.dark?.bgBase,
                                  borderColor: theme.dark?.borderCard,
                                },
                              ]}
                            >
                              <View
                                style={[
                                  styles.swatchAccent,
                                  {
                                    backgroundColor:
                                      theme.dark?.accentPurpleBright,
                                  },
                                ]}
                              />
                              <View
                                style={[
                                  styles.swatchBtn,
                                  { backgroundColor: theme.dark?.btnPrimary },
                                ]}
                              />
                            </View>
                            <View
                              style={[
                                styles.swatchBox,
                                {
                                  backgroundColor: theme.light?.bgBase,
                                  borderColor: theme.light?.borderCard,
                                },
                              ]}
                            >
                              <View
                                style={[
                                  styles.swatchAccent,
                                  {
                                    backgroundColor:
                                      theme.light?.accentPurpleBright,
                                  },
                                ]}
                              />
                              <View
                                style={[
                                  styles.swatchBtn,
                                  { backgroundColor: theme.light?.btnPrimary },
                                ]}
                              />
                            </View>
                          </View>
                        </View>
                        {isActive && (
                          <Text
                            style={[
                              styles.check,
                              { color: colors.accentPurpleBright },
                            ]}
                          >
                            ✓
                          </Text>
                        )}
                      </TouchableOpacity>
                    );
                  })}
                </View>
              )}
            </View>
          );
        })()}
      </View>

      {/* ── Lyrics View Settings ── */}
      <Text
        style={[
          styles.sectionTitle,
          { color: colors.textMuted, marginTop: spacing.xl },
        ]}
      >
        Lyrics View Settings
      </Text>

      <View
        style={[
          styles.transitionCard,
          {
            backgroundColor: colors.bgCard,
            borderColor: colors.borderCard,
          },
        ]}
      >
        <Text style={[styles.transitionIntro, { color: colors.textMuted }]}>
          Choose how the background and text look while reading lyrics. Changes
          apply the next time you open a song.
        </Text>

        {readingAppearanceReady ? (
          <ReadingAppearancePanel
            colors={colors}
            settings={readingAppearance}
            onUpdateSetting={handleUpdateReadingSetting}
            onSelectBackgroundImage={handleSelectBackgroundImage}
            onRemoveBackgroundImage={handleRemoveBackgroundImage}
            onApplyTheme={handleApplyTheme}
            onSelectMode={handleSelectAppearanceMode}
            savedGradients={savedGradients}
            onSaveCurrentGradient={handleSaveCurrentGradient}
            onApplySavedGradient={handleApplySavedGradient}
            onDeleteSavedGradient={handleDeleteSavedGradient}
            onRenameSavedGradient={handleRenameSavedGradient}
          />
        ) : null}

        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Reset reading appearance"
          style={[
            styles.resetAppearanceButton,
            { borderColor: colors.borderAccent, marginTop: spacing.md },
          ]}
          onPress={handleResetReadingAppearance}
        >
          <Text
            style={[
              styles.resetAppearanceButtonText,
              { color: colors.accentPurple },
            ]}
          >
            ↺ Reset Reading Appearance
          </Text>
        </TouchableOpacity>
      </View>

      {/* ── Transitions ── */}
      <Text
        style={[
          styles.sectionTitle,
          { color: colors.textMuted, marginTop: spacing.xl },
        ]}
      >
        Transitions
      </Text>

      <View
        style={[
          styles.transitionCard,
          {
            backgroundColor: colors.bgCard,
            borderColor: colors.borderCard,
          },
        ]}
      >
        <Text style={[styles.transitionIntro, { color: colors.textMuted }]}>
          Choose a separate motion for Library navigation and Lyrics view.
        </Text>

        {renderTransitionSection(
          "Library Navigation",
          transitionSettings?.libraryEffect || "default",
          libraryOpen,
          setLibraryOpen,
          (value) => updateTransitionSettings({ libraryEffect: value }),
        )}

        {renderTransitionSection(
          "Lyrics View",
          transitionSettings?.lyricsEffect || "default",
          lyricsOpen,
          setLyricsOpen,
          (value) => updateTransitionSettings({ lyricsEffect: value }),
        )}

        <View
          style={[
            styles.divider,
            { backgroundColor: colors.borderCard, marginVertical: spacing.lg },
          ]}
        />

        <Text style={[styles.optionLabel, { color: colors.textMuted }]}>
          Transition Speed
        </Text>
        <View style={styles.speedRow}>
          {TRANSITION_SPEEDS.map((speed) => {
            const active = previewSpeed === speed.id;
            return (
              <TouchableOpacity
                key={speed.id}
                style={[
                  styles.speedOption,
                  {
                    backgroundColor: active ? colors.bgHover : colors.bgCard,
                    borderColor: active
                      ? colors.accentPurpleBright
                      : colors.borderCard,
                  },
                ]}
                onPress={() =>
                  updateTransitionSettings({ transitionSpeed: speed.id })
                }
                activeOpacity={0.8}
              >
                <Text
                  style={{
                    color: active ? colors.textPrimary : colors.textMuted,
                    fontWeight: active ? "700" : "500",
                  }}
                >
                  {speed.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={styles.previewBlock}>
          <Text style={[styles.optionLabel, { color: colors.textMuted }]}>
            Preview
          </Text>
          <View
            style={[
              styles.previewCard,
              {
                backgroundColor: colors.bgSurface,
                borderColor: colors.borderCard,
              },
            ]}
          >
            <Animated.View
              style={[styles.previewContent, previewAnimatedStyle]}
            >
              <Text
                style={[styles.previewTitle, { color: colors.textPrimary }]}
              >
                Amazing Grace
              </Text>
              <Text style={[styles.previewText, { color: colors.textMuted }]}>
                Verse 1{"\n"}Amazing grace! How sweet the sound...
              </Text>
            </Animated.View>
          </View>
        </View>
      </View>

      {/* ── Reading Session ── */}
      <Text
        style={[
          styles.sectionTitle,
          { color: colors.textMuted, marginTop: spacing.xl },
        ]}
      >
        Reading Session
      </Text>
      <View
        style={[
          styles.infoCard,
          {
            backgroundColor: colors.bgCard,
            borderColor: colors.borderCard,
          },
        ]}
      >
        <View style={styles.settingRow}>
          <View style={styles.settingTextWrap}>
            <Text style={[styles.settingLabel, { color: colors.textPrimary }]}>
              Restore Previous Session
            </Text>
            <Text style={[styles.settingHint, { color: colors.textMuted }]}>
              Show a Continue Reading card on launch if you were reading a song
              when you last closed the app.
            </Text>
          </View>
          <Switch
            value={restoreSessionOn}
            onValueChange={handleToggleRestoreSession}
            thumbColor={colors.bgSurface}
            trackColor={{
              false: colors.borderCard,
              true: colors.accentPurple,
            }}
          />
        </View>
      </View>

      {/* ── About ── */}
      <Text
        style={[
          styles.sectionTitle,
          { color: colors.textMuted, marginTop: spacing.xl },
        ]}
      >
        About
      </Text>
      <View style={styles.logoWrap}>
        <Logo variant="lockup" size={200} />
      </View>
      <View
        style={[
          styles.infoCard,
          {
            backgroundColor: colors.bgCard,
            borderColor: colors.borderCard,
          },
        ]}
      >
        <View style={styles.infoRow}>
          <Text style={[styles.infoLabel, { color: colors.textMuted }]}>
            App
          </Text>
          <Text style={[styles.infoValue, { color: colors.textPrimary }]}>
            LyricaVault
          </Text>
        </View>
        <View
          style={[styles.divider, { backgroundColor: colors.borderCard }]}
        />
        <View style={styles.infoRow}>
          <Text style={[styles.infoLabel, { color: colors.textMuted }]}>
            Version
          </Text>
          <Text style={[styles.infoValue, { color: colors.textPrimary }]}>
            1.0.0
          </Text>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: spacing.lg, paddingBottom: 40 },

  sectionTitle: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1.2,
    textTransform: "uppercase",
    marginBottom: spacing.sm,
  },
  logoWrap: {
    alignItems: "center",
    paddingVertical: spacing.lg,
  },

  settingRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.md,
  },
  settingTextWrap: { flex: 1 },
  settingLabel: { fontSize: 14, fontWeight: "600", marginBottom: 2 },
  settingHint: { fontSize: 12, lineHeight: 17 },
  nameInput: {
    marginTop: spacing.sm,
    borderWidth: 1,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    fontSize: 14,
  },
  nameDisplayRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: spacing.sm,
  },
  nameDisplayText: { fontSize: 15, fontWeight: "600", flex: 1 },
  nameEditLink: { fontSize: 13, fontWeight: "700", marginLeft: spacing.md },

  // Color mode toggle
  modeRow: {
    flexDirection: "row",
    borderWidth: 0.5,
    borderRadius: radius.lg,
    padding: 4,
    gap: 4,
  },
  modeBtn: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 10,
    gap: 4,
  },
  modeIcon: { fontSize: 20 },
  modeLabel: { fontSize: 12 },

  // Theme rows
  themeCompactCard: {
    borderRadius: radius.lg,
    borderWidth: 0.5,
    padding: spacing.md,
  },
  themeCompactRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    minHeight: 56,
    paddingVertical: 4,
  },
  themeCompactInfo: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    gap: 10,
  },
  themeCompactSwatches: {
    flexDirection: "row",
    gap: 6,
  },
  themeOptionsList: {
    marginTop: spacing.sm,
    gap: spacing.xs,
  },
  themeOptionRow: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: radius.md,
    borderWidth: 0.5,
    paddingVertical: 10,
    paddingHorizontal: 14,
    gap: 10,
    minHeight: 58,
  },
  themeOptionContent: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  themeOptionIcon: { fontSize: 18 },
  themeOptionName: { fontSize: 13, fontWeight: "600" },
  themeOptionSwatches: {
    flexDirection: "row",
    gap: 6,
  },
  themeIcon: { fontSize: 28 },
  themeName: { fontSize: 15, fontWeight: "700" },
  themeHint: { fontSize: 11, marginTop: 2 },

  swatchRow: { flexDirection: "row", gap: 10 },
  swatch: { alignItems: "center", gap: 4 },
  swatchLabel: { fontSize: 10, letterSpacing: 0.5 },
  swatchBox: {
    width: 36,
    height: 28,
    borderRadius: 7,
    borderWidth: 0.5,
    padding: 4,
    gap: 3,
    justifyContent: "center",
  },
  swatchAccent: {
    height: 5,
    borderRadius: 2,
    width: "60%",
  },
  swatchBtn: {
    height: 5,
    borderRadius: 2,
    width: "40%",
  },
  swatchAccent: { height: 6, borderRadius: 3, width: "60%" },
  swatchBtn: { height: 8, borderRadius: 4, width: "40%" },
  swatchText: { height: 4, borderRadius: 2, width: "80%" },

  check: { fontSize: 20, fontWeight: "700" },

  transitionCard: {
    borderRadius: radius.lg,
    borderWidth: 0.5,
    padding: spacing.lg,
  },
  transitionIntro: { fontSize: 13, lineHeight: 18, marginBottom: spacing.sm },
  resetAppearanceButton: {
    borderWidth: 1,
    borderRadius: radius.lg,
    paddingVertical: spacing.sm,
    alignItems: "center",
  },
  resetAppearanceButtonText: {
    fontSize: 13,
    fontWeight: "700",
  },
  optionLabel: {
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1.1,
    textTransform: "uppercase",
    marginTop: spacing.sm,
    marginBottom: spacing.xs,
  },
  optionRow: {
    borderRadius: radius.md,
    borderWidth: 0.5,
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginBottom: spacing.xs,
  },
  speedRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 10,
    marginBottom: spacing.sm,
  },
  speedOption: {
    flex: 1,
    borderRadius: radius.md,
    borderWidth: 0.5,
    paddingVertical: 10,
    alignItems: "center",
  },
  previewBlock: {
    marginTop: spacing.lg,
  },
  previewCard: {
    borderRadius: radius.lg,
    borderWidth: 0.5,
    padding: spacing.lg,
  },
  previewContent: {
    gap: 10,
  },
  previewTitle: {
    fontSize: 14,
    fontWeight: "700",
    marginBottom: spacing.xs,
  },
  previewText: {
    fontSize: 12,
    lineHeight: 18,
  },
  optionTitle: { fontSize: 13, fontWeight: "600" },
  optionDesc: { fontSize: 11, marginTop: 2, lineHeight: 15 },

  // Info
  infoCard: {
    borderRadius: radius.lg,
    borderWidth: 0.5,
    padding: spacing.lg,
  },
  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 8,
  },
  infoLabel: { fontSize: 13 },
  infoValue: { fontSize: 13, fontWeight: "600" },
  divider: { height: 0.5, marginVertical: 2 },
});
