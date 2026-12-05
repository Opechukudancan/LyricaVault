import React, { useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Platform,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTheme } from "../ThemeContext";
import { spacing, radius } from "../styles/theme";
import { describeCriticalError } from "../startup/errorCatalog";

// Shown only for a genuinely critical startup failure (see CRITICAL_TASKS
// in StartupManager.js — today, the songbook cache database or the
// personal-content database). Everything else the Startup Manager checks
// fails quietly and lets the app carry on with one less nicety; this is
// the one case severe enough to stop and offer recovery instead.
//
// What's shown, and which actions are offered, both come from
// errorCatalog.js rather than being hardcoded here — this screen only
// knows how to *render* a description and a set of actions, never what
// the raw exception said. Extending to a new critical task later is
// purely an errorCatalog.js change.
export default function StartupErrorScreen({
  error,
  onRetry,
  onRestoreDatabase,
  onContinueOffline,
  onExit,
}) {
  const { colors } = useTheme();
  const [detailsExpanded, setDetailsExpanded] = useState(false);
  const [restoring, setRestoring] = useState(false);

  const info = describeCriticalError(error);
  if (!info) return null;

  const handleRestoreDatabase = () => {
    if (restoring) return;
    // Wording comes from errorCatalog.js (info.restoreWarning), not
    // hardcoded here — the songbook cache reset is harmless (it's just
    // re-downloadable content) while the personal database reset is
    // genuinely destructive, and those two need honestly different
    // language rather than one generic reassurance stretched to cover
    // both.
    Alert.alert("Restore Local Database?", info.restoreWarning, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Restore",
        style: "destructive",
        onPress: async () => {
          setRestoring(true);
          try {
            await onRestoreDatabase?.();
          } finally {
            setRestoring(false);
          }
        },
      },
    ]);
  };

  const canExit = Platform.OS === "android" && !!onExit;

  return (
    <SafeAreaView
      style={[styles.safe, { backgroundColor: colors.bgBase }]}
      edges={["top", "bottom"]}
    >
      <View style={styles.content}>
        <Text style={styles.icon}>🔧</Text>
        <Text style={[styles.title, { color: colors.textPrimary }]}>
          {info.title}
        </Text>
        <Text style={[styles.body, { color: colors.textMuted }]}>
          {info.message}
        </Text>

        {/* Technical details — collapsed by default. Never shown as the
            primary message; this is strictly the "for the curious /
            for support" layer. */}
        <TouchableOpacity
          style={styles.detailsToggle}
          onPress={() => setDetailsExpanded((v) => !v)}
          accessibilityLabel="Toggle technical details"
        >
          <Text style={[styles.detailsToggleText, { color: colors.textFaint }]}>
            {detailsExpanded ? "Hide" : "Show"} technical details{" "}
            {detailsExpanded ? "▲" : "▼"}
          </Text>
        </TouchableOpacity>

        {detailsExpanded && (
          <View
            style={[
              styles.errorBox,
              {
                backgroundColor: colors.bgCard,
                borderColor: colors.borderCard,
              },
            ]}
          >
            <Text style={[styles.errorLabel, { color: colors.textFaint }]}>
              {info.task}
            </Text>
            <Text
              style={[styles.errorText, { color: colors.textSecondary }]}
              numberOfLines={6}
            >
              {info.technicalDetails}
            </Text>
          </View>
        )}

        {/* Recovery actions — Retry is always offered; the rest only
            appear when errorCatalog.js says they're actually meaningful
            for this specific failure. */}
        <TouchableOpacity
          style={[styles.primaryBtn, { backgroundColor: colors.btnPrimary }]}
          onPress={onRetry}
        >
          <Text style={[styles.primaryText, { color: colors.textPrimary }]}>
            Try Again
          </Text>
        </TouchableOpacity>

        {info.canRestoreDatabase && onRestoreDatabase && (
          <TouchableOpacity
            style={[styles.secondaryBtn, { borderColor: colors.borderCard }]}
            onPress={handleRestoreDatabase}
            disabled={restoring}
          >
            <Text
              style={[styles.secondaryText, { color: colors.textSecondary }]}
            >
              {restoring ? "Restoring…" : "Restore Local Database"}
            </Text>
          </TouchableOpacity>
        )}

        {info.safeToContinueOffline && onContinueOffline && (
          <TouchableOpacity style={styles.textBtn} onPress={onContinueOffline}>
            <Text style={[styles.textBtnText, { color: colors.textMuted }]}>
              {info.continueLabel || "Continue Anyway"}
            </Text>
          </TouchableOpacity>
        )}

        {canExit && (
          <TouchableOpacity style={styles.textBtn} onPress={onExit}>
            <Text style={[styles.textBtnText, { color: colors.textFaint }]}>
              Exit App
            </Text>
          </TouchableOpacity>
        )}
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
  title: { fontSize: 20, fontWeight: "800", textAlign: "center" },
  body: {
    fontSize: 14,
    textAlign: "center",
    lineHeight: 21,
    marginTop: spacing.sm,
  },
  detailsToggle: { marginTop: spacing.lg, padding: spacing.sm },
  detailsToggleText: { fontSize: 12, fontWeight: "600" },
  errorBox: {
    alignSelf: "stretch",
    marginBottom: spacing.sm,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  errorLabel: {
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.5,
    textTransform: "uppercase",
    marginBottom: 4,
  },
  errorText: { fontSize: 12, lineHeight: 17 },
  primaryBtn: {
    marginTop: spacing.xl,
    paddingVertical: 14,
    paddingHorizontal: spacing.xxl,
    borderRadius: radius.pill,
    minWidth: 220,
    alignItems: "center",
  },
  primaryText: { fontSize: 15, fontWeight: "700" },
  secondaryBtn: {
    marginTop: spacing.md,
    paddingVertical: 13,
    paddingHorizontal: spacing.xxl,
    borderRadius: radius.pill,
    borderWidth: 1,
    minWidth: 220,
    alignItems: "center",
  },
  secondaryText: { fontSize: 14, fontWeight: "600" },
  textBtn: { marginTop: spacing.md, padding: spacing.sm },
  textBtnText: { fontSize: 13, fontWeight: "600" },
});
