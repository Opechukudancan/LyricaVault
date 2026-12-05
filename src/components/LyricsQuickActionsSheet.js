import React, { useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { radius, spacing } from "../styles/theme";

const ACTIONS = [
  { key: "copySection", icon: "📋", label: "Copy Current Section" },
  { key: "copySong", icon: "📄", label: "Copy Entire Song" },
  { key: "preview", icon: "👁️", label: "Preview Full Song" },
  { key: "share", icon: "📤", label: "Share Song" },
];

export default function LyricsQuickActionsSheet({
  visible,
  onClose,
  colors,
  song,
  isFavourite,
  onToggleFavourite,
  onCopySection,
  onCopySong,
  onPreviewSong,
  onShareSong,
  settings,
  onToggleSetting,
  onResetAppearance,
  onOpenSettings,
}) {
  const [confirmVisible, setConfirmVisible] = useState(false);
  const insets = useSafeAreaInsets();

  if (!visible) return null;

  return (
    <Modal
      transparent
      visible={visible}
      animationType="slide"
      onRequestClose={onClose}
    >
      <Pressable style={styles.overlay} onPress={onClose}>
        <Pressable
          style={[
            styles.sheet,
            {
              backgroundColor: colors.bgSurface,
              paddingBottom: spacing.xl + insets.bottom,
              paddingLeft: spacing.lg + insets.left,
              paddingRight: spacing.lg + insets.right,
            },
          ]}
          onPress={(event) => event.stopPropagation()}
        >
          <View style={styles.handleWrap}>
            <View style={styles.handle} />
          </View>

          <Text style={[styles.title, { color: colors.textPrimary }]}>
            Quick Actions
          </Text>

          <ScrollView
            showsVerticalScrollIndicator={false}
            style={styles.content}
            keyboardShouldPersistTaps="handled"
            nestedScrollEnabled
          >
            <View style={styles.sectionBlock}>
              <Text style={[styles.sectionTitle, { color: colors.textMuted }]}>
                Actions
              </Text>
              {ACTIONS.map((action) => (
                <TouchableOpacity
                  key={action.key}
                  accessibilityRole="button"
                  accessibilityLabel={action.label}
                  style={[
                    styles.actionRow,
                    { borderBottomColor: colors.borderSubtle },
                  ]}
                  onPress={() => {
                    if (action.key === "copySection") onCopySection();
                    if (action.key === "copySong") onCopySong();
                    if (action.key === "preview") onPreviewSong();
                    if (action.key === "share") onShareSong();
                    onClose();
                  }}
                >
                  <Text style={styles.actionIcon}>{action.icon}</Text>
                  <Text
                    style={[styles.actionLabel, { color: colors.textPrimary }]}
                  >
                    {action.label}
                  </Text>
                </TouchableOpacity>
              ))}

              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel={
                  isFavourite(song?.id)
                    ? "Remove from Favorites"
                    : "Add to Favorites"
                }
                style={[
                  styles.actionRow,
                  { borderBottomColor: colors.borderSubtle },
                ]}
                onPress={() => {
                  onToggleFavourite(song);
                }}
              >
                <Text style={styles.actionIcon}>
                  {isFavourite(song?.id) ? "💔" : "❤️"}
                </Text>
                <Text
                  style={[styles.actionLabel, { color: colors.textPrimary }]}
                >
                  {isFavourite(song?.id)
                    ? "Remove from Favorites"
                    : "Add to Favorites"}
                </Text>
              </TouchableOpacity>
            </View>

            <View style={styles.sectionBlock}>
              <Text style={[styles.sectionTitle, { color: colors.textMuted }]}>
                Display
              </Text>
              <View style={styles.settingRow}>
                <View style={styles.settingTextWrap}>
                  <Text
                    style={[styles.settingLabel, { color: colors.textPrimary }]}
                  >
                    Keep Screen Awake
                  </Text>
                  <Text
                    style={[styles.settingHint, { color: colors.textMuted }]}
                  >
                    Prevent the screen from sleeping while lyrics are open.
                  </Text>
                </View>
                <Switch
                  value={settings.keepScreenAwake}
                  onValueChange={(value) =>
                    onToggleSetting("keepScreenAwake", value)
                  }
                  thumbColor={colors.bgSurface}
                  trackColor={{
                    false: colors.borderCard,
                    true: colors.accentPurple,
                  }}
                />
              </View>
              <View style={styles.settingRow}>
                <View style={styles.settingTextWrap}>
                  <Text
                    style={[styles.settingLabel, { color: colors.textPrimary }]}
                  >
                    Full Screen
                  </Text>
                  <Text
                    style={[styles.settingHint, { color: colors.textMuted }]}
                  >
                    Hide the controls and maximize the reading area.
                  </Text>
                </View>
                <Switch
                  value={settings.fullScreen}
                  onValueChange={(value) =>
                    onToggleSetting("fullScreen", value)
                  }
                  thumbColor={colors.bgSurface}
                  trackColor={{
                    false: colors.borderCard,
                    true: colors.accentPurple,
                  }}
                />
              </View>
              <View style={styles.settingRow}>
                <View style={styles.settingTextWrap}>
                  <Text
                    style={[styles.settingLabel, { color: colors.textPrimary }]}
                  >
                    Show Verse Labels
                  </Text>
                  <Text
                    style={[styles.settingHint, { color: colors.textMuted }]}
                  >
                    Show headings like Verse 1 and Chorus.
                  </Text>
                </View>
                <Switch
                  value={settings.showVerseLabels}
                  onValueChange={(value) =>
                    onToggleSetting("showVerseLabels", value)
                  }
                  thumbColor={colors.bgSurface}
                  trackColor={{
                    false: colors.borderCard,
                    true: colors.accentPurple,
                  }}
                />
              </View>
              <View style={styles.settingRow}>
                <View style={styles.settingTextWrap}>
                  <Text
                    style={[styles.settingLabel, { color: colors.textPrimary }]}
                  >
                    Highlight Chorus
                  </Text>
                  <Text
                    style={[styles.settingHint, { color: colors.textMuted }]}
                  >
                    Use a contrasting style for chorus sections.
                  </Text>
                </View>
                <Switch
                  value={settings.highlightChorus}
                  onValueChange={(value) =>
                    onToggleSetting("highlightChorus", value)
                  }
                  thumbColor={colors.bgSurface}
                  trackColor={{
                    false: colors.borderCard,
                    true: colors.accentPurple,
                  }}
                />
              </View>

              {onOpenSettings && (
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel="More settings"
                  style={[
                    styles.moreSettingsRow,
                    { borderTopColor: colors.borderSubtle },
                  ]}
                  onPress={() => {
                    onClose();
                    onOpenSettings();
                  }}
                >
                  <View style={styles.settingTextWrap}>
                    <Text
                      style={[
                        styles.settingLabel,
                        { color: colors.textPrimary },
                      ]}
                    >
                      More Settings
                    </Text>
                    <Text
                      style={[styles.settingHint, { color: colors.textMuted }]}
                    >
                      Reading themes, fonts, backgrounds, and more.
                    </Text>
                  </View>
                  <Text
                    style={[
                      styles.moreSettingsChevron,
                      { color: colors.textMuted },
                    ]}
                  >
                    ›
                  </Text>
                </TouchableOpacity>
              )}
            </View>

            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Reset appearance"
              style={[styles.resetButton, { borderColor: colors.borderAccent }]}
              onPress={() => setConfirmVisible(true)}
            >
              <Text
                style={[styles.resetButtonText, { color: colors.accentPurple }]}
              >
                ↺ Reset Appearance
              </Text>
            </TouchableOpacity>
          </ScrollView>

          {confirmVisible ? (
            <View style={styles.confirmOverlay}>
              <View
                style={[
                  styles.confirmCard,
                  { backgroundColor: colors.bgSurface },
                ]}
              >
                <Text
                  style={[styles.confirmTitle, { color: colors.textPrimary }]}
                >
                  Reset all Lyrics View display settings to their default
                  values?
                </Text>
                <View style={styles.confirmActions}>
                  <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel="Cancel reset"
                    style={[
                      styles.confirmButton,
                      { borderColor: colors.borderCard },
                    ]}
                    onPress={() => setConfirmVisible(false)}
                  >
                    <Text
                      style={[
                        styles.confirmButtonText,
                        { color: colors.textMuted },
                      ]}
                    >
                      Cancel
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel="Confirm reset"
                    style={[
                      styles.confirmButtonPrimary,
                      { backgroundColor: colors.accentPurple },
                    ]}
                    onPress={() => {
                      setConfirmVisible(false);
                      onResetAppearance();
                      onClose();
                    }}
                  >
                    <Text
                      style={[
                        styles.confirmButtonTextPrimary,
                        { color: colors.bgSurface },
                      ]}
                    >
                      Reset
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          ) : null}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(4, 8, 20, 0.45)",
  },
  sheet: {
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xl,
    maxHeight: "82%",
  },
  handleWrap: {
    alignSelf: "center",
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.xl,
  },
  handle: {
    width: 44,
    height: 5,
    borderRadius: 999,
    backgroundColor: "rgba(128,128,128,0.35)",
  },
  title: {
    fontSize: 18,
    fontWeight: "700",
    marginBottom: spacing.md,
  },
  content: {
    flexGrow: 0,
  },
  sectionBlock: {
    marginBottom: spacing.lg,
  },
  sectionTitle: {
    fontSize: 12,
    textTransform: "uppercase",
    fontWeight: "700",
    letterSpacing: 1,
    marginBottom: spacing.sm,
  },
  actionRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: spacing.md,
    borderBottomWidth: 0.5,
  },
  actionIcon: {
    fontSize: 18,
    marginRight: spacing.sm,
  },
  actionLabel: {
    fontSize: 15,
    fontWeight: "600",
  },
  settingRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: spacing.sm,
  },
  settingTextWrap: {
    flex: 1,
    paddingRight: spacing.md,
  },
  settingLabel: {
    fontSize: 15,
    fontWeight: "600",
  },
  settingHint: {
    fontSize: 12,
    marginTop: 2,
  },
  moreSettingsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: spacing.md,
    marginTop: spacing.xs,
    borderTopWidth: 0.5,
  },
  moreSettingsChevron: {
    fontSize: 22,
    fontWeight: "600",
  },
  resetButton: {
    borderWidth: 1,
    borderRadius: radius.lg,
    paddingVertical: spacing.sm,
    alignItems: "center",
    justifyContent: "center",
    marginTop: spacing.sm,
  },
  resetButtonText: {
    fontSize: 14,
    fontWeight: "700",
  },
  confirmOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(4, 8, 20, 0.55)",
    justifyContent: "center",
    alignItems: "center",
    padding: spacing.lg,
  },
  confirmCard: {
    width: "100%",
    borderRadius: radius.xl,
    padding: spacing.lg,
  },
  confirmTitle: {
    fontSize: 15,
    fontWeight: "700",
    marginBottom: spacing.md,
  },
  confirmActions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 8,
  },
  confirmButton: {
    borderWidth: 1,
    borderRadius: radius.lg,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  confirmButtonPrimary: {
    borderRadius: radius.lg,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  confirmButtonText: {
    fontSize: 14,
    fontWeight: "700",
  },
  confirmButtonTextPrimary: {
    fontSize: 14,
    fontWeight: "700",
  },
});
