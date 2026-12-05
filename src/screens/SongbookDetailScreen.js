import React, { useState, useEffect, useCallback, useRef } from "react";
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  TextInput,
  Animated,
  Easing,
} from "react-native";
import { useTheme } from "../ThemeContext";
import { spacing, radius } from "../styles/theme";
import { getSongsBySongbook, getFullSong, searchSongs } from "../database";
import { SkeletonList, SongRowSkeleton } from "../components/Shimmer";

// Below this, a search is fast enough that showing/hiding a loading
// indicator would just be a flicker — local SQLite lookups on a
// downloaded songbook typically resolve well under this. Only searches
// that actually take a moment get any visual indicator at all.
const SEARCH_INDICATOR_DELAY_MS = 150;

export default function SongbookDetailScreen({ songbook, onOpenSong }) {
  const { colors } = useTheme();
  const [songs, setSongs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  // Only flips true if a search is still running after
  // SEARCH_INDICATOR_DELAY_MS — see the constant above.
  const [showSearchIndicator, setShowSearchIndicator] = useState(false);

  // ── Load songs ─────────────────────────────────────────────
  const loadSongs = useCallback(async () => {
    setLoading(true);
    const data = await getSongsBySongbook(songbook.id);
    setSongs(data);
    setLoading(false);
  }, [songbook.id]);

  useEffect(() => {
    loadSongs();
  }, [loadSongs]);

  // ── Search ─────────────────────────────────────────────────
  useEffect(() => {
    if (!search.trim()) {
      loadSongs();
      return;
    }
    let cancelled = false;
    let indicatorTimer = null;

    const debounceTimer = setTimeout(async () => {
      // The indicator timer starts here, not when the user typed — it's
      // timing the query itself, not the debounce wait. Most local
      // searches resolve well inside SEARCH_INDICATOR_DELAY_MS and the
      // results just appear with no loading UI at all.
      indicatorTimer = setTimeout(() => {
        if (!cancelled) setShowSearchIndicator(true);
      }, SEARCH_INDICATOR_DELAY_MS);

      const results = await searchSongs(search);
      if (cancelled) return;
      clearTimeout(indicatorTimer);
      // Filter to this songbook only
      setSongs(results.filter((s) => s.songbook_id === songbook.id));
      setShowSearchIndicator(false);
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(indicatorTimer);
      clearTimeout(debounceTimer);
      setShowSearchIndicator(false);
    };
  }, [search]);

  // ── Open song ──────────────────────────────────────────────
  const handleOpenSong = async (song) => {
    const fullSong = await getFullSong(song.id);
    if (fullSong) onOpenSong(fullSong);
  };

  // ── Render ─────────────────────────────────────────────────
  if (loading) {
    return (
      <View style={[styles.container, { backgroundColor: colors.bgBase }]}>
        <View
          style={[
            styles.sbHeader,
            { backgroundColor: songbook.cover_color || colors.btnPrimary },
          ]}
        >
          <Text style={styles.sbIcon}>{songbook.icon || "📖"}</Text>
          <View style={{ flex: 1 }}>
            <Text style={styles.sbName} numberOfLines={1}>
              {songbook.name}
            </Text>
          </View>
        </View>
        <View style={styles.list}>
          <SkeletonList Item={SongRowSkeleton} count={6} />
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.bgBase }]}>
      {/* ── Songbook header ── */}
      <View
        style={[
          styles.sbHeader,
          {
            backgroundColor: songbook.cover_color || colors.btnPrimary,
          },
        ]}
      >
        <Text style={styles.sbIcon}>{songbook.icon || "📖"}</Text>
        <View style={{ flex: 1 }}>
          <Text style={styles.sbName} numberOfLines={1}>
            {songbook.name}
          </Text>
          <Text style={styles.sbMeta}>
            {songs.length} songs
            {songbook.language ? `  •  ${songbook.language}` : ""}
          </Text>
        </View>
      </View>

      {/* ── Search bar ── */}
      <View
        style={[styles.searchRow, { borderBottomColor: colors.borderSubtle }]}
      >
        <TextInput
          style={[
            styles.search,
            {
              backgroundColor: colors.bgCard,
              borderColor: colors.borderCard,
              color: colors.textPrimary,
            },
          ]}
          placeholder="Search songs…"
          placeholderTextColor={colors.textMuted}
          value={search}
          onChangeText={setSearch}
        />
        {showSearchIndicator && <SearchPulse color={colors.accentPurple} />}
      </View>

      {/* ── Songs list ── */}
      <FlatList
        data={songs}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Text style={styles.emptyIcon}>🎵</Text>
            <Text style={[styles.emptyTitle, { color: colors.textSecondary }]}>
              {search ? "No songs found" : "No songs in this songbook"}
            </Text>
          </View>
        }
        renderItem={({ item }) => (
          <TouchableOpacity
            style={[
              styles.songRow,
              {
                backgroundColor: colors.bgCard,
                borderColor: colors.borderCard,
              },
            ]}
            onPress={() => handleOpenSong(item)}
            activeOpacity={0.8}
          >
            {/* Song number */}
            {item.song_number ? (
              <View
                style={[styles.numBox, { backgroundColor: colors.bgHover }]}
              >
                <Text style={[styles.numText, { color: colors.accentPurple }]}>
                  {item.song_number}
                </Text>
              </View>
            ) : null}

            {/* Song info */}
            <View style={{ flex: 1 }}>
              <Text
                style={[styles.songTitle, { color: colors.textPrimary }]}
                numberOfLines={1}
              >
                {item.title}
              </Text>
              {item.artist ? (
                <Text
                  style={[styles.songArtist, { color: colors.textMuted }]}
                  numberOfLines={1}
                >
                  {item.artist}
                </Text>
              ) : null}
              {item.keywords ? (
                <View style={styles.kwRow}>
                  {item.keywords
                    .split(",")
                    .slice(0, 3)
                    .map((k, i) => (
                      <View
                        key={i}
                        style={[
                          styles.kwTag,
                          { backgroundColor: colors.bgSurface },
                        ]}
                      >
                        <Text
                          style={[styles.kwText, { color: colors.textFaint }]}
                        >
                          #{k.trim()}
                        </Text>
                      </View>
                    ))}
                </View>
              ) : null}
            </View>

            {/* Arrow */}
            <Text style={[styles.arrow, { color: colors.borderAccent }]}>
              ›
            </Text>
          </TouchableOpacity>
        )}
      />
    </View>
  );
}

// A small pulsing dot rather than a spinning circle — used only once a
// search has genuinely run long enough to be worth signalling (see
// SEARCH_INDICATOR_DELAY_MS above), so most searches never show this.
function SearchPulse({ color }) {
  const pulse = useRef(new Animated.Value(0.3)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 450,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0.3,
          duration: 450,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  return (
    <Animated.View
      style={[
        styles.searchPulseDot,
        { backgroundColor: color, opacity: pulse },
      ]}
    />
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },

  // Songbook header banner
  sbHeader: {
    flexDirection: "row",
    alignItems: "center",
    padding: spacing.lg,
    gap: 12,
  },
  sbIcon: { fontSize: 40 },
  sbName: { fontSize: 18, fontWeight: "700", color: "#fff", marginBottom: 2 },
  sbMeta: { fontSize: 12, color: "rgba(255,255,255,0.8)" },

  // Search
  searchRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderBottomWidth: 0.5,
  },
  search: {
    flex: 1,
    borderWidth: 0.5,
    borderRadius: radius.sm,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
  },
  searchPulseDot: {
    marginLeft: 12,
    width: 8,
    height: 8,
    borderRadius: 4,
  },

  // Songs list
  list: { padding: spacing.lg, paddingTop: spacing.sm },
  emptyBox: { alignItems: "center", paddingVertical: 40 },
  emptyIcon: { fontSize: 40, marginBottom: 10 },
  emptyTitle: { fontSize: 15, fontWeight: "700" },

  songRow: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 0.5,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginBottom: spacing.sm,
    gap: 12,
  },
  numBox: {
    width: 40,
    height: 40,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  numText: { fontSize: 13, fontWeight: "700" },
  songTitle: { fontSize: 14, fontWeight: "600", marginBottom: 2 },
  songArtist: { fontSize: 12, marginBottom: 4 },
  kwRow: { flexDirection: "row", flexWrap: "wrap", gap: 4 },
  kwTag: { borderRadius: 999, paddingVertical: 2, paddingHorizontal: 6 },
  kwText: { fontSize: 10 },
  arrow: { fontSize: 24, fontWeight: "300" },
});
