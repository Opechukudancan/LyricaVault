import React from "react";
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Linking,
} from "react-native";
import { useTheme } from "../ThemeContext";
import { spacing, radius } from "../styles/theme";
import { getFallbackStoreUrl } from "../services/appUpdateService";

// Shown when a newer version exists but the installed version is still
// above the app's minimum-supported version — a nudge, not a gate. The
// user can dismiss it and keep using the app immediately.
export default function AppUpdateDialog({ update, onUpdateNow, onLater }) {
  const { colors } = useTheme();
  if (!update) return null;

  const handleUpdateNow = () => {
    const url = update.downloadUrl || getFallbackStoreUrl();
    if (url) Linking.openURL(url).catch(() => {});
    onUpdateNow?.();
  };

  return (
    <Modal transparent animationType="fade" visible onRequestClose={onLater}>
      <View style={styles.overlay}>
        <View
          style={[
            styles.card,
            { backgroundColor: colors.bgCard, borderColor: colors.borderCard },
          ]}
        >
          <Text style={styles.icon}>✨</Text>
          <Text style={[styles.title, { color: colors.textPrimary }]}>
            Update Available
          </Text>
          <Text style={[styles.body, { color: colors.textMuted }]}>
            LyricaVault {update.latestVersion} is ready — you're on{" "}
            {update.installedVersion}.
          </Text>

          {Array.isArray(update.highlights) && update.highlights.length > 0 && (
            <View style={styles.highlights}>
              {update.highlights.slice(0, 4).map((h, i) => (
                <Text
                  key={i}
                  style={[
                    styles.highlightItem,
                    { color: colors.textSecondary },
                  ]}
                >
                  • {h}
                </Text>
              ))}
            </View>
          )}

          {update.downloadSizeMb != null && (
            <Text style={[styles.meta, { color: colors.textFaint }]}>
              ~{update.downloadSizeMb} MB
            </Text>
          )}

          <View style={styles.actions}>
            <TouchableOpacity style={styles.laterBtn} onPress={onLater}>
              <Text style={[styles.laterText, { color: colors.textMuted }]}>
                Later
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.updateBtn, { backgroundColor: colors.btnPrimary }]}
              onPress={handleUpdateNow}
            >
              <Text style={[styles.updateText, { color: colors.textPrimary }]}>
                Update Now
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.55)",
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.xl,
  },
  card: {
    width: "100%",
    maxWidth: 360,
    borderRadius: radius.xl,
    borderWidth: 1,
    padding: spacing.xl,
    alignItems: "center",
  },
  icon: { fontSize: 32, marginBottom: spacing.sm },
  title: { fontSize: 18, fontWeight: "800", marginBottom: spacing.xs },
  body: { fontSize: 13, textAlign: "center", lineHeight: 19 },
  highlights: { alignSelf: "stretch", marginTop: spacing.md, gap: 4 },
  highlightItem: { fontSize: 12, lineHeight: 17 },
  meta: { fontSize: 11, marginTop: spacing.sm },
  actions: {
    flexDirection: "row",
    gap: spacing.sm,
    marginTop: spacing.lg,
    alignSelf: "stretch",
  },
  laterBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: radius.md,
    alignItems: "center",
  },
  laterText: { fontSize: 14, fontWeight: "600" },
  updateBtn: {
    flex: 1.4,
    paddingVertical: 12,
    borderRadius: radius.md,
    alignItems: "center",
  },
  updateText: { fontSize: 14, fontWeight: "700" },
});
