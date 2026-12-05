import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  Alert,
  Image,
  RefreshControl,
} from "react-native";
import { Toast } from "../components/Toast";
import { useTheme } from "../ThemeContext";
import { spacing, radius } from "../styles/theme";
import {
  fetchAvailableSongbooks,
  downloadSongbook,
  updateSongbookIncremental,
  removeSongbook,
  checkForUpdate,
} from "../syncService";
import { isSongbookDownloaded, getDownloadedSongbooks } from "../database";
import { formatStorageSize } from "../utils/songContentHash";
import { SkeletonList, SongbookCardSkeleton } from "../components/Shimmer";

export default function SongbookStoreScreen({
  onOpenSongbook,
  onDownloadComplete,
  initialFilter = "all",
}) {
  const { colors } = useTheme();
  const [songbooks, setSongbooks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  // { id: { mode: 'download' | 'update', stage, percent, counts?, error? } }
  // `error` staying set (rather than the entry being removed) is what
  // drives the inline "failed — Retry" state on a card.
  const [progressById, setProgressById] = useState({});
  const [downloaded, setDownloaded] = useState({}); // { id: true/false }
  const [updates, setUpdates] = useState({}); // { id: true/false }
  // "all" | "downloaded" — starts from whatever the caller asked for
  // (e.g. Home's Downloads quick-access card passes "downloaded"), but
  // stays a normal toggle from here on so this is never a dead end.
  const [filter, setFilter] = useState(
    initialFilter === "downloaded" ? "downloaded" : "all",
  );

  // ── Load songbooks ─────────────────────────────────────────
  const loadSongbooks = useCallback(async () => {
    setError(null);
    setLoading(true);
    // Always load downloaded songbooks from SQLite first
    const localBooks = await getDownloadedSongbooks();
    // Try to fetch from Supabase
    const timeoutPromise = new Promise((_, reject) =>
      setTimeout(
        () =>
          reject(
            new Error("Request timed out. Check your internet connection."),
          ),
        15000,
      ),
    );
    const result = await Promise.race([
      fetchAvailableSongbooks(),
      timeoutPromise.catch((err) => ({ success: false, error: err.message })),
    ]);
    if (!result.success) {
      // Offline — show only downloaded songbooks
      if (localBooks.length > 0) {
        setSongbooks(localBooks);
        const dlStatus = {};
        for (const sb of localBooks) {
          dlStatus[sb.id] = true;
        }
        setDownloaded(dlStatus);
        setLoading(false);
        setRefreshing(false);
        Toast?.("Showing downloaded songbooks (offline)");
        return;
      }
      setError(
        "No internet connection. Download songbooks when online to use them offline.",
      );
      setLoading(false);
      setRefreshing(false);
      return;
    }

    // Online — merge Supabase list with local download status
    const remoteSongbooks = result.data || [];

    // Add any locally downloaded books not in remote list
    const remoteIds = new Set(remoteSongbooks.map((s) => s.id));
    const localOnly = localBooks.filter((s) => !remoteIds.has(s.id));
    const allSongbooks = [...remoteSongbooks, ...localOnly];
    setSongbooks(allSongbooks);

    // Check download + update status
    const dlStatus = {};
    const upStatus = {};
    for (const sb of allSongbooks) {
      dlStatus[sb.id] = await isSongbookDownloaded(sb.id);
      if (dlStatus[sb.id]) {
        const upd = await checkForUpdate(sb.id);
        upStatus[sb.id] = upd.hasUpdate;
      }
    }
    setDownloaded(dlStatus);
    setUpdates(upStatus);
    setLoading(false);
    setRefreshing(false);
  }, []);

  useEffect(() => {
    loadSongbooks();
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
    loadSongbooks();
  };

  const setProgressFor = (id, patch) => {
    setProgressById((prev) => ({
      ...prev,
      [id]: patch === null ? undefined : { ...prev[id], ...patch },
    }));
  };

  const clearProgressFor = (id) => {
    setProgressById((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  };

  // ── Download (first time — full fetch) ────────────────────────
  const handleDownload = async (songbook) => {
    setProgressById((prev) => ({
      ...prev,
      [songbook.id]: { mode: "download", stage: "Starting…", percent: 0 },
    }));

    const result = await downloadSongbook(songbook, (progress) => {
      setProgressFor(songbook.id, { mode: "download", ...progress });
    });

    if (result.success) {
      clearProgressFor(songbook.id);
      setDownloaded((prev) => ({ ...prev, [songbook.id]: true }));
      setUpdates((prev) => ({ ...prev, [songbook.id]: false }));
      onDownloadComplete?.();
    } else {
      // Leave the entry in place with `error` set so the card can offer
      // an inline Retry instead of just a one-shot alert.
      setProgressFor(songbook.id, {
        mode: "download",
        error: result.friendlyError || "Please try again.",
      });
    }
  };

  // ── Update (already downloaded — incremental) ─────────────────
  const handleUpdate = async (songbook) => {
    setProgressById((prev) => ({
      ...prev,
      [songbook.id]: {
        mode: "update",
        stage: "Checking for changes…",
        percent: 0,
      },
    }));

    const result = await updateSongbookIncremental(songbook, (progress) => {
      setProgressFor(songbook.id, { mode: "update", ...progress });
    });

    if (result.success) {
      clearProgressFor(songbook.id);
      setUpdates((prev) => ({ ...prev, [songbook.id]: false }));
      onDownloadComplete?.();
    } else {
      setProgressFor(songbook.id, {
        mode: "update",
        error: result.friendlyError || "Please try again.",
      });
    }
  };

  const handleRetry = (songbook) => {
    const mode = progressById[songbook.id]?.mode;
    if (mode === "update") handleUpdate(songbook);
    else handleDownload(songbook);
  };

  // ── Remove ─────────────────────────────────────────────────
  const handleRemove = (songbook) => {
    Alert.alert(
      "Remove Songbook",
      `Remove "${songbook.name}" from your device? You can download it again later.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Remove",
          style: "destructive",
          onPress: async () => {
            await removeSongbook(songbook.id);
            setDownloaded((prev) => ({ ...prev, [songbook.id]: false }));
            setUpdates((prev) => ({ ...prev, [songbook.id]: false }));
          },
        },
      ],
    );
  };

  const downloadedCount = songbooks.filter((sb) => downloaded[sb.id]).length;
  const visibleSongbooks =
    filter === "downloaded"
      ? songbooks.filter((sb) => downloaded[sb.id])
      : songbooks;

  // ── Render ─────────────────────────────────────────────────
  if (loading) {
    return (
      <View style={[styles.container, { backgroundColor: colors.bgBase }]}>
        <View style={styles.list}>
          <SkeletonList Item={SongbookCardSkeleton} count={3} />
        </View>
      </View>
    );
  }

  if (error) {
    return (
      <View style={[styles.center, { backgroundColor: colors.bgBase }]}>
        <Text style={styles.errorIcon}>📡</Text>
        <Text style={[styles.errorTitle, { color: colors.textPrimary }]}>
          No Connection
        </Text>
        <Text style={[styles.errorDesc, { color: colors.textMuted }]}>
          {error}
        </Text>
        <TouchableOpacity
          style={[styles.retryBtn, { backgroundColor: colors.btnPrimary }]}
          onPress={() => {
            setLoading(true);
            loadSongbooks();
          }}
        >
          <Text style={[styles.retryBtnText, { color: colors.textPrimary }]}>
            Try Again
          </Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.bgBase }]}>
      <FlatList
        data={visibleSongbooks}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.accentPurple}
          />
        }
        ListHeaderComponent={
          <View style={styles.header}>
            <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>
              📚 Songbook Store
            </Text>
            <Text style={[styles.headerDesc, { color: colors.textMuted }]}>
              Download songbooks to use them offline. Pull down to refresh.
            </Text>

            <View
              style={[styles.filterRow, { backgroundColor: colors.bgCard }]}
            >
              <TouchableOpacity
                style={[
                  styles.filterPill,
                  filter === "all" && { backgroundColor: colors.btnPrimary },
                ]}
                onPress={() => setFilter("all")}
              >
                <Text
                  style={[
                    styles.filterPillText,
                    {
                      color:
                        filter === "all"
                          ? colors.textPrimary
                          : colors.textMuted,
                    },
                  ]}
                >
                  All ({songbooks.length})
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.filterPill,
                  filter === "downloaded" && {
                    backgroundColor: colors.btnPrimary,
                  },
                ]}
                onPress={() => setFilter("downloaded")}
              >
                <Text
                  style={[
                    styles.filterPillText,
                    {
                      color:
                        filter === "downloaded"
                          ? colors.textPrimary
                          : colors.textMuted,
                    },
                  ]}
                >
                  Downloaded ({downloadedCount})
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        }
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Text style={styles.emptyIcon}>
              {filter === "downloaded" ? "⬇️" : "📭"}
            </Text>
            <Text style={[styles.emptyTitle, { color: colors.textSecondary }]}>
              {filter === "downloaded"
                ? "No downloads yet"
                : "No songbooks available"}
            </Text>
            <Text style={[styles.emptyDesc, { color: colors.textMuted }]}>
              {filter === "downloaded"
                ? "Switch to All and download a songbook to use it offline."
                : "Pull down to refresh or check back later."}
            </Text>
          </View>
        }
        renderItem={({ item }) => (
          <SongbookCard
            songbook={item}
            colors={colors}
            isDownloaded={downloaded[item.id]}
            hasUpdate={updates[item.id]}
            progress={progressById[item.id]}
            onDownload={() => handleDownload(item)}
            onUpdate={() => handleUpdate(item)}
            onRetry={() => handleRetry(item)}
            onRemove={() => handleRemove(item)}
            onOpen={() => onOpenSongbook(item)}
          />
        )}
      />
    </View>
  );
}

// ── SongbookCard ──────────────────────────────────────────────
function SongbookCard({
  songbook,
  colors,
  isDownloaded,
  hasUpdate,
  progress,
  onDownload,
  onUpdate,
  onRetry,
  onRemove,
  onOpen,
}) {
  const isBusy = !!progress && !progress.error;
  const isFailed = !!progress?.error;

  return (
    <TouchableOpacity
      style={[
        styles.card,
        {
          backgroundColor: colors.bgCard,
          borderColor: isDownloaded ? colors.accentPurple : colors.borderCard,
          borderWidth: isDownloaded ? 1 : 0.5,
        },
      ]}
      onPress={isDownloaded && !isBusy && !isFailed ? onOpen : undefined}
      activeOpacity={isDownloaded ? 0.8 : 1}
    >
      {/* Cover image or colored banner */}
      <View
        style={[
          styles.cover,
          {
            backgroundColor: songbook.cover_color || colors.btnPrimary,
          },
        ]}
      >
        {songbook.cover_image_url ? (
          <Image
            source={{ uri: songbook.cover_image_url }}
            style={styles.coverImage}
            resizeMode="cover"
          />
        ) : (
          <>
            <Text style={styles.coverIcon}>{songbook.icon || "📖"}</Text>
            <Text style={styles.coverTitle} numberOfLines={2}>
              {songbook.name}
            </Text>
          </>
        )}
        {isDownloaded && (
          <View style={styles.downloadedBadge}>
            <Text style={styles.downloadedBadgeText}>✓ Saved</Text>
          </View>
        )}
        {hasUpdate && !isBusy && (
          <View
            style={[
              styles.updateBadge,
              { backgroundColor: colors.accentOrange },
            ]}
          >
            <Text style={styles.updateBadgeText}>Update</Text>
          </View>
        )}
      </View>

      {/* Info */}
      <View style={styles.info}>
        <Text
          style={[styles.name, { color: colors.textPrimary }]}
          numberOfLines={1}
        >
          {songbook.name}
        </Text>
        {songbook.description ? (
          <Text
            style={[styles.desc, { color: colors.textSecondary }]}
            numberOfLines={2}
          >
            {songbook.description}
          </Text>
        ) : null}

        <View style={styles.metaRow}>
          {songbook.language ? (
            <View
              style={[styles.langPill, { backgroundColor: colors.bgHover }]}
            >
              <Text style={[styles.langText, { color: colors.textMuted }]}>
                🌍 {songbook.language}
              </Text>
            </View>
          ) : null}
          <Text style={[styles.songCount, { color: colors.textFaint }]}>
            {songbook.total_songs || 0} songs
          </Text>
          {isDownloaded ? (
            <>
              <Text style={[styles.metaDot, { color: colors.textFaint }]}>
                •
              </Text>
              <Text style={[styles.songCount, { color: colors.textFaint }]}>
                v{songbook.version || 1}
              </Text>
              <Text style={[styles.metaDot, { color: colors.textFaint }]}>
                •
              </Text>
              <Text style={[styles.songCount, { color: colors.textFaint }]}>
                {formatStorageSize(songbook.storage_bytes)}
              </Text>
            </>
          ) : null}
        </View>

        {/* Progress while downloading/updating */}
        {isBusy && (
          <View style={styles.progressBox}>
            <Text
              style={[styles.progressStage, { color: colors.accentPurple }]}
            >
              {progress.stage}
            </Text>
            <View
              style={[styles.progressBar, { backgroundColor: colors.bgHover }]}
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
            {progress.counts ? (
              <View style={styles.countsRow}>
                <CountPill
                  label="added"
                  value={progress.counts.added}
                  color={colors.accentGreen}
                />
                <CountPill
                  label="changed"
                  value={progress.counts.modified}
                  color={colors.accentOrange}
                />
                <CountPill
                  label="removed"
                  value={progress.counts.deleted}
                  color={colors.danger}
                />
              </View>
            ) : null}
          </View>
        )}

        {/* Failed state — inline retry, no dead-end alert */}
        {isFailed && (
          <View
            style={[
              styles.failedBox,
              {
                backgroundColor: colors.dangerBg,
                borderColor: colors.dangerBorder,
              },
            ]}
          >
            <Text style={[styles.failedText, { color: colors.danger }]}>
              {progress.error}
            </Text>
            <TouchableOpacity
              style={[styles.retryChip, { backgroundColor: colors.btnPrimary }]}
              onPress={onRetry}
            >
              <Text
                style={[styles.retryChipText, { color: colors.textPrimary }]}
              >
                ↻ Retry
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Action buttons */}
        {!isBusy && !isFailed && (
          <View style={styles.actions}>
            {isDownloaded ? (
              <>
                <TouchableOpacity
                  style={[
                    styles.actionBtn,
                    { backgroundColor: colors.btnPrimary },
                  ]}
                  onPress={onOpen}
                >
                  <Text
                    style={[
                      styles.actionBtnText,
                      { color: colors.textPrimary },
                    ]}
                  >
                    📖 Open
                  </Text>
                </TouchableOpacity>
                {hasUpdate && (
                  <TouchableOpacity
                    style={[
                      styles.actionBtn,
                      { backgroundColor: colors.accentOrange },
                    ]}
                    onPress={onUpdate}
                  >
                    <Text style={[styles.actionBtnText, { color: "#fff" }]}>
                      ↑ Update
                    </Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity
                  style={[
                    styles.actionBtnOutline,
                    {
                      borderColor: colors.dangerBorder,
                      backgroundColor: colors.dangerBg,
                    },
                  ]}
                  onPress={onRemove}
                >
                  <Text
                    style={[styles.actionBtnText, { color: colors.danger }]}
                  >
                    🗑 Remove
                  </Text>
                </TouchableOpacity>
              </>
            ) : (
              <TouchableOpacity
                style={[
                  styles.actionBtn,
                  { backgroundColor: colors.btnPrimary },
                ]}
                onPress={onDownload}
              >
                <Text
                  style={[styles.actionBtnText, { color: colors.textPrimary }]}
                >
                  ⬇ Download
                </Text>
              </TouchableOpacity>
            )}
          </View>
        )}
      </View>
    </TouchableOpacity>
  );
}

function CountPill({ label, value, color }) {
  if (!value) return null;
  return (
    <View style={[styles.countPill, { borderColor: color }]}>
      <Text style={[styles.countPillText, { color }]}>
        {value} {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.xl,
  },
  loadingText: { marginTop: 12, fontSize: 14 },
  errorIcon: { fontSize: 48, marginBottom: 12 },
  errorTitle: { fontSize: 18, fontWeight: "700", marginBottom: 6 },
  errorDesc: {
    fontSize: 14,
    textAlign: "center",
    lineHeight: 20,
    marginBottom: 20,
  },
  retryBtn: {
    borderRadius: radius.sm,
    paddingVertical: 10,
    paddingHorizontal: 24,
  },
  retryBtnText: { fontSize: 14, fontWeight: "700" },

  list: { padding: spacing.lg },
  header: { marginBottom: spacing.lg },
  headerTitle: { fontSize: 20, fontWeight: "700", marginBottom: 4 },
  headerDesc: { fontSize: 13, lineHeight: 20 },
  filterRow: {
    flexDirection: "row",
    marginTop: spacing.md,
    borderRadius: radius.md,
    padding: 4,
    gap: 4,
  },
  filterPill: {
    flex: 1,
    paddingVertical: 8,
    alignItems: "center",
    borderRadius: radius.sm,
  },
  filterPillText: { fontSize: 12, fontWeight: "700" },

  emptyBox: { alignItems: "center", paddingVertical: 40 },
  emptyIcon: { fontSize: 48, marginBottom: 12 },
  emptyTitle: { fontSize: 16, fontWeight: "700", marginBottom: 6 },
  emptyDesc: { fontSize: 13, textAlign: "center", lineHeight: 20 },

  card: {
    borderRadius: radius.lg,
    marginBottom: spacing.lg,
    overflow: "hidden",
  },

  // Cover
  cover: {
    height: 160,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  coverImage: { width: "100%", height: "100%" },
  coverIcon: { fontSize: 64 },
  coverTitle: {
    color: "rgba(255,255,255,0.9)",
    fontSize: 13,
    fontWeight: "700",
    marginTop: 8,
    textAlign: "center",
    paddingHorizontal: 16,
  },
  downloadedBadge: {
    position: "absolute",
    top: 10,
    right: 10,
    backgroundColor: "rgba(0,0,0,0.6)",
    borderRadius: 999,
    paddingVertical: 4,
    paddingHorizontal: 10,
  },
  downloadedBadgeText: { color: "#6edd8e", fontSize: 11, fontWeight: "700" },
  updateBadge: {
    position: "absolute",
    top: 10,
    left: 10,
    borderRadius: 999,
    paddingVertical: 4,
    paddingHorizontal: 10,
  },
  updateBadgeText: { color: "#fff", fontSize: 11, fontWeight: "700" },

  // Info
  info: { padding: spacing.lg },
  name: { fontSize: 17, fontWeight: "700", marginBottom: 4 },
  desc: { fontSize: 13, lineHeight: 18, marginBottom: 8 },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 12,
    flexWrap: "wrap",
  },
  langPill: { borderRadius: 999, paddingVertical: 3, paddingHorizontal: 10 },
  langText: { fontSize: 11, fontWeight: "600" },
  songCount: { fontSize: 11 },
  metaDot: { fontSize: 11 },

  // Progress
  progressBox: { marginBottom: 12 },
  progressStage: { fontSize: 12, marginBottom: 6, fontWeight: "600" },
  progressBar: { height: 6, borderRadius: 3, overflow: "hidden" },
  progressFill: { height: "100%", borderRadius: 3 },
  countsRow: { flexDirection: "row", gap: 6, marginTop: 8, flexWrap: "wrap" },
  countPill: {
    borderWidth: 1,
    borderRadius: 999,
    paddingVertical: 2,
    paddingHorizontal: 8,
  },
  countPillText: { fontSize: 10, fontWeight: "700" },

  // Failed state
  failedBox: {
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: 12,
    gap: 8,
  },
  failedText: { fontSize: 12, lineHeight: 17 },
  retryChip: {
    alignSelf: "flex-start",
    borderRadius: radius.sm,
    paddingVertical: 6,
    paddingHorizontal: 14,
  },
  retryChipText: { fontSize: 12, fontWeight: "700" },

  // Actions
  actions: { flexDirection: "row", gap: 8, flexWrap: "wrap" },
  actionBtn: {
    borderRadius: radius.sm,
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
  actionBtnOutline: {
    borderWidth: 0.5,
    borderRadius: radius.sm,
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
  actionBtnText: { fontSize: 13, fontWeight: "700" },
});
