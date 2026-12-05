import React from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Linking,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTheme } from "../ThemeContext";
import { spacing, radius } from "../styles/theme";
import { getFallbackStoreUrl } from "../services/appUpdateService";

// Replaces the entire app (not a modal over it) when the installed
// version has fallen below the minimum supported version. No dismiss, no
// "Later" — a single Update action is the only way forward.
export default function MandatoryUpdateScreen({ update }) {
  const { colors, isDark } = useTheme();

  const handleUpdate = () => {
    const url = update?.downloadUrl || getFallbackStoreUrl();
    if (url) Linking.openURL(url).catch(() => {});
  };

  return (
    <SafeAreaView
      style={[styles.safe, { backgroundColor: colors.bgBase }]}
      edges={["top", "bottom"]}
    >
      <View style={styles.content}>
        <Text style={styles.icon}>🔒</Text>
        <Text style={[styles.title, { color: colors.textPrimary }]}>
          Update Required
        </Text>
        <Text style={[styles.body, { color: colors.textMuted }]}>
          {update?.forceMessage ||
            "This version of LyricaVault is no longer supported. Please update to continue."}
        </Text>

        <View
          style={[
            styles.versionRow,
            { backgroundColor: colors.bgCard, borderColor: colors.borderCard },
          ]}
        >
          <Text style={[styles.versionLabel, { color: colors.textFaint }]}>
            Installed
          </Text>
          <Text style={[styles.versionValue, { color: colors.textSecondary }]}>
            {update?.installedVersion}
          </Text>
          <Text
            style={[
              styles.versionLabel,
              { color: colors.textFaint, marginTop: 8 },
            ]}
          >
            Required
          </Text>
          <Text style={[styles.versionValue, { color: colors.accentPurple }]}>
            {update?.minimumVersion}+
          </Text>
        </View>

        {update?.maintenanceMessage ? (
          <Text style={[styles.maintenance, { color: colors.textFaint }]}>
            {update.maintenanceMessage}
          </Text>
        ) : null}

        <TouchableOpacity
          style={[styles.updateBtn, { backgroundColor: colors.btnPrimary }]}
          onPress={handleUpdate}
        >
          <Text style={[styles.updateText, { color: colors.textPrimary }]}>
            Update
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.xxl,
  },
  icon: { fontSize: 40, marginBottom: spacing.md },
  title: { fontSize: 22, fontWeight: "800", marginBottom: spacing.sm },
  body: { fontSize: 14, textAlign: "center", lineHeight: 21 },
  versionRow: {
    marginTop: spacing.xl,
    borderWidth: 1,
    borderRadius: radius.lg,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.xl,
    alignItems: "center",
  },
  versionLabel: { fontSize: 10, fontWeight: "700", letterSpacing: 0.5 },
  versionValue: { fontSize: 16, fontWeight: "700", marginTop: 2 },
  maintenance: {
    fontSize: 12,
    textAlign: "center",
    marginTop: spacing.lg,
    fontStyle: "italic",
  },
  updateBtn: {
    marginTop: spacing.xxl,
    paddingVertical: 14,
    paddingHorizontal: spacing.xxl,
    borderRadius: radius.pill,
    minWidth: 200,
    alignItems: "center",
  },
  updateText: { fontSize: 15, fontWeight: "700" },
});
