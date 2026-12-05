import React, { useState, useRef, useEffect } from "react";
import { View, Text, TouchableOpacity, StyleSheet, Alert } from "react-native";
import { useTheme } from "../ThemeContext";
import { spacing, radius } from "../styles/theme";
import { updateSongbookIncremental } from "../syncService";

export default function UpdateBanner({
  updates,
  onDismiss,
  onUpdateComplete,
  onGoToStore,
}) {
  const { colors } = useTheme();
  const [updating, setUpdating] = useState(false);
  const [progress, setProgress] = useState(null); // {name, stage, percent, counts}
  const [failed, setFailed] = useState([]); // [{ id, name, songbook, error }]
  const mountedRef = useRef(true);

  useEffect(
    () => () => {
      mountedRef.current = false;
    },
    [],
  );

  if (!updates || updates.length === 0) {
    // Nothing pending — but if there's a leftover failure to retry, keep
    // showing that rather than disappearing on the person mid-recovery.
    if (failed.length === 0) return null;
  }

  const runUpdates = async (list) => {
    setUpdating(true);
    const stillFailed = [];

    for (const update of list) {
      setProgress({ name: update.name, stage: "Starting…", percent: 0 });

      const result = await updateSongbookIncremental(update.songbook, (p) => {
        if (mountedRef.current) {
          setProgress({ name: update.name, ...p });
        }
      });

      if (!mountedRef.current) return;

      if (result.success) {
        onUpdateComplete?.(update.id);
      } else {
        stillFailed.push({
          ...update,
          error: result.friendlyError || "Update failed. Please try again.",
        });
      }
    }

    if (!mountedRef.current) return;
    setFailed(stillFailed);
    setUpdating(false);
    setProgress(null);
  };

  const handleUpdateAll = () => {
    Alert.alert(
      "Update Songbooks",
      `Update ${updates.length} songbook${updates.length > 1 ? "s" : ""}? This may take a moment.`,
      [
        { text: "Later", style: "cancel" },
        { text: "Update Now", onPress: () => runUpdates(updates) },
      ],
    );
  };

  const handleRetryFailed = () => {
    const toRetry = failed;
    setFailed([]);
    runUpdates(toRetry);
  };

  const pendingCount = updates?.length || 0;

  return (
    <View
      style={[
        styles.banner,
        {
          backgroundColor: colors.bgHover,
          borderColor: updating
            ? colors.accentPurple
            : failed.length > 0
              ? colors.dangerBorder
              : colors.accentPurple,
        },
      ]}
    >
      {/* Icon + message */}
      <View style={styles.bannerLeft}>
        <Text style={styles.bannerIcon}>
          {updating ? "⬇️" : failed.length > 0 ? "⚠️" : "🔔"}
        </Text>
        <View style={{ flex: 1 }}>
          {updating && progress ? (
            <>
              <Text style={[styles.bannerTitle, { color: colors.textPrimary }]}>
                Updating {progress.name}…
              </Text>
              <Text
                style={[styles.bannerDesc, { color: colors.textMuted }]}
                numberOfLines={1}
              >
                {progress.stage}
                {progress.counts
                  ? ` — ${progress.counts.added} added, ${progress.counts.modified} changed, ${progress.counts.deleted} removed`
                  : ""}
              </Text>
              <View
                style={[styles.progressBar, { backgroundColor: colors.bgBase }]}
              >
                <View
                  style={[
                    styles.progressFill,
                    {
                      backgroundColor: colors.accentPurple,
                      width: `${progress.percent || 0}%`,
                    },
                  ]}
                />
              </View>
            </>
          ) : failed.length > 0 ? (
            <>
              <Text style={[styles.bannerTitle, { color: colors.textPrimary }]}>
                {failed.length} update{failed.length > 1 ? "s" : ""} failed
              </Text>
              <Text
                style={[styles.bannerDesc, { color: colors.textMuted }]}
                numberOfLines={1}
              >
                {failed.map((u) => u.name).join(", ")}
              </Text>
            </>
          ) : (
            <>
              <Text style={[styles.bannerTitle, { color: colors.textPrimary }]}>
                {pendingCount} Update{pendingCount > 1 ? "s" : ""} Available
              </Text>
              <Text
                style={[styles.bannerDesc, { color: colors.textMuted }]}
                numberOfLines={1}
              >
                {updates.map((u) => u.name).join(", ")}
              </Text>
            </>
          )}
        </View>
      </View>

      {/* Actions */}
      {!updating && (
        <View style={styles.bannerActions}>
          {failed.length > 0 ? (
            <TouchableOpacity
              style={[styles.updateBtn, { backgroundColor: colors.danger }]}
              onPress={handleRetryFailed}
            >
              <Text style={[styles.updateBtnText, { color: "#fff" }]}>
                ↻ Retry
              </Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={[styles.updateBtn, { backgroundColor: colors.btnPrimary }]}
              onPress={handleUpdateAll}
            >
              <Text
                style={[styles.updateBtnText, { color: colors.textPrimary }]}
              >
                Update
              </Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity
            style={styles.dismissBtn}
            onPress={() => {
              setFailed([]);
              onDismiss?.();
            }}
          >
            <Text style={[styles.dismissText, { color: colors.textMuted }]}>
              ✕
            </Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: "row",
    alignItems: "center",
    marginHorizontal: spacing.lg,
    marginTop: spacing.sm,
    marginBottom: spacing.xs,
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: spacing.md,
    gap: 10,
  },
  bannerLeft: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  bannerIcon: { fontSize: 22 },
  bannerTitle: { fontSize: 13, fontWeight: "700", marginBottom: 2 },
  bannerDesc: { fontSize: 11 },
  progressBar: {
    height: 4,
    borderRadius: 2,
    overflow: "hidden",
    marginTop: 6,
  },
  progressFill: { height: "100%", borderRadius: 2 },
  bannerActions: { flexDirection: "row", alignItems: "center", gap: 8 },
  updateBtn: {
    borderRadius: radius.sm,
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  updateBtnText: { fontSize: 12, fontWeight: "700" },
  dismissBtn: { padding: 4 },
  dismissText: { fontSize: 16 },
});
