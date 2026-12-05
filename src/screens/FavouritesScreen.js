import React, { useState, useMemo } from "react";
import {
  View,
  Text,
  TextInput,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
} from "react-native";
import { useTheme } from "../ThemeContext";
import { spacing, radius } from "../styles/theme";
import { SectionPill } from "../components";
import { uniqueTypes } from "../utils";
import { searchSongs } from "../utils/librarySearch";

const SORT_OPTIONS = [
  { key: "recentlyAdded", label: "Recently Added" },
  { key: "az", label: "A–Z" },
  { key: "za", label: "Z–A" },
  { key: "recentlyOpened", label: "Recently Opened" },
];

function sortFavourites(list, sortKey) {
  const sorted = [...list];
  switch (sortKey) {
    case "az":
      return sorted.sort((a, b) =>
        (a.title || "").localeCompare(b.title || ""),
      );
    case "za":
      return sorted.sort((a, b) =>
        (b.title || "").localeCompare(a.title || ""),
      );
    case "recentlyOpened":
      return sorted.sort(
        (a, b) => (b.lastOpenedAt || 0) - (a.lastOpenedAt || 0),
      );
    case "recentlyAdded":
    default:
      return sorted.sort(
        (a, b) => (b.favouritedAt || 0) - (a.favouritedAt || 0),
      );
  }
}

// `favourites` here is already a list of resolved song objects (App.js
// resolves the {songId, addedAt} references against the live song list
// before this screen ever sees them — see favouriteSongsResolved), with
// `favouritedAt` and `lastOpenedAt` attached for sorting. This screen
// itself never touches the storage shape at all.
export default function FavouritesScreen({
  favourites,
  loaded,
  unavailableCount = 0,
  onOpen,
  onRemove,
}) {
  const { colors } = useTheme();
  const [query, setQuery] = useState("");
  const [sortKey, setSortKey] = useState("recentlyAdded");

  const hasFavourites = favourites.length > 0;
  const isSearching = query.trim().length > 0;

  // Same multi-field search Library uses (title, lyrics, tags, author,
  // songbook) — reused directly rather than a second implementation.
  // While actively searching, results are ordered by match relevance
  // (exact title first, etc.) rather than the Sort control, since
  // showing e.g. Z–A order for search results would fight the "most
  // likely intended song first" goal search relevance already serves.
  const searchResults = useMemo(
    () =>
      isSearching ? searchSongs(favourites, query).map((r) => r.song) : [],
    [isSearching, query, favourites],
  );

  const visibleList = isSearching
    ? searchResults
    : sortFavourites(favourites, sortKey);

  const confirmRemove = (song) => {
    Alert.alert("Remove Favourite", `Remove "${song.title}" from favourites?`, [
      { text: "Cancel", style: "cancel" },
      { text: "Remove", style: "destructive", onPress: () => onRemove(song) },
    ]);
  };

  if (!loaded) {
    return (
      <View
        style={[
          styles.container,
          styles.centerFill,
          { backgroundColor: colors.bgBase },
        ]}
      >
        <ActivityIndicator color={colors.accentPurple} />
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.bgBase }]}>
      {hasFavourites && (
        <>
          <View
            style={[
              styles.searchBar,
              {
                backgroundColor: colors.bgCard,
                borderColor: colors.borderCard,
              },
            ]}
          >
            <Text style={styles.searchIcon}>🔍</Text>
            <TextInput
              style={[styles.searchInput, { color: colors.textPrimary }]}
              placeholder="Search your favourites…"
              placeholderTextColor={colors.textMuted}
              value={query}
              onChangeText={setQuery}
              returnKeyType="search"
            />
            {isSearching && (
              <TouchableOpacity
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                onPress={() => setQuery("")}
              >
                <Text style={[styles.searchClear, { color: colors.textFaint }]}>
                  ✕
                </Text>
              </TouchableOpacity>
            )}
          </View>

          {!isSearching && (
            <View style={styles.sortRow}>
              {SORT_OPTIONS.map((opt) => (
                <TouchableOpacity
                  key={opt.key}
                  style={[
                    styles.sortPill,
                    {
                      backgroundColor:
                        sortKey === opt.key ? colors.btnPrimary : colors.bgCard,
                      borderColor:
                        sortKey === opt.key
                          ? colors.accentPurple
                          : colors.borderCard,
                    },
                  ]}
                  onPress={() => setSortKey(opt.key)}
                >
                  <Text
                    style={[
                      styles.sortPillText,
                      {
                        color:
                          sortKey === opt.key
                            ? colors.textPrimary
                            : colors.textMuted,
                      },
                    ]}
                  >
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          )}

          {unavailableCount > 0 && !isSearching && (
            <View
              style={[
                styles.unavailableBanner,
                {
                  backgroundColor: colors.bgCard,
                  borderColor: colors.borderCard,
                },
              ]}
            >
              <Text
                style={[styles.unavailableText, { color: colors.textMuted }]}
              >
                {unavailableCount === 1
                  ? "1 favourite is no longer available and has been hidden."
                  : `${unavailableCount} favourites are no longer available and have been hidden.`}
              </Text>
            </View>
          )}
        </>
      )}

      <FlatList
        data={visibleList}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          !hasFavourites ? (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyIcon}>🤍</Text>
              <Text
                style={[styles.emptyTitle, { color: colors.textSecondary }]}
              >
                No favourites yet
              </Text>
              <Text style={[styles.emptyDesc, { color: colors.textMuted }]}>
                Tap the ❤️ icon while viewing a song to add it here.
              </Text>
            </View>
          ) : (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyIcon}>🔍</Text>
              <Text
                style={[styles.emptyTitle, { color: colors.textSecondary }]}
              >
                No songs found
              </Text>
              <Text style={[styles.emptyDesc, { color: colors.textMuted }]}>
                Try another title, lyric, author, tag, or songbook.
              </Text>
              <TouchableOpacity
                style={styles.clearSearchBtn}
                onPress={() => setQuery("")}
              >
                <Text
                  style={[
                    styles.clearSearchText,
                    { color: colors.accentPurple },
                  ]}
                >
                  Clear search
                </Text>
              </TouchableOpacity>
            </View>
          )
        }
        renderItem={({ item }) => (
          <TouchableOpacity
            style={[
              styles.card,
              {
                backgroundColor: colors.bgCard,
                borderColor: colors.borderCard,
              },
            ]}
            onPress={() => onOpen(item)}
            activeOpacity={0.8}
          >
            <View style={{ flex: 1 }}>
              <Text
                style={[styles.title, { color: colors.accentPurpleBright }]}
                numberOfLines={1}
              >
                {item.title}
              </Text>
              <Text style={[styles.artist, { color: colors.textSecondary }]}>
                {item.artist || "Unknown Artist"}
              </Text>
              <View style={styles.badges}>
                {uniqueTypes(item.sections).map((s) => (
                  <SectionPill key={s.type} type={s.type} label={s.type} />
                ))}
              </View>
            </View>
            <TouchableOpacity
              onPress={() => confirmRemove(item)}
              style={styles.removeBtn}
            >
              <Text style={styles.removeIcon}>❤️</Text>
            </TouchableOpacity>
          </TouchableOpacity>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  centerFill: { alignItems: "center", justifyContent: "center" },
  list: { padding: spacing.lg, paddingTop: spacing.sm },

  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    marginHorizontal: spacing.lg,
    marginTop: spacing.md,
    height: 44,
    borderWidth: 0.5,
    borderRadius: radius.sm,
    paddingHorizontal: 14,
  },
  searchIcon: { fontSize: 14, marginRight: 8 },
  searchInput: { flex: 1, fontSize: 14, padding: 0, height: "100%" },
  searchClear: { fontSize: 13, padding: 4, marginLeft: 6 },

  sortRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginHorizontal: spacing.lg,
    marginTop: spacing.sm,
  },
  sortPill: {
    borderWidth: 0.5,
    borderRadius: radius.pill,
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  sortPillText: { fontSize: 11, fontWeight: "700" },

  unavailableBanner: {
    marginHorizontal: spacing.lg,
    marginTop: spacing.sm,
    borderWidth: 0.5,
    borderRadius: radius.sm,
    padding: spacing.sm,
  },
  unavailableText: { fontSize: 11, lineHeight: 16 },

  emptyBox: { alignItems: "center", paddingVertical: 60 },
  emptyIcon: { fontSize: 48, marginBottom: 12 },
  emptyTitle: { fontSize: 16, fontWeight: "700", marginBottom: 6 },
  emptyDesc: { fontSize: 13, textAlign: "center", lineHeight: 20 },
  clearSearchBtn: { marginTop: spacing.md, padding: spacing.sm },
  clearSearchText: { fontSize: 13, fontWeight: "700" },

  card: {
    borderWidth: 0.5,
    borderRadius: radius.lg,
    padding: spacing.lg,
    marginBottom: spacing.sm,
    flexDirection: "row",
    alignItems: "center",
  },
  title: { fontSize: 15, fontWeight: "700", marginBottom: 2 },
  artist: { fontSize: 12, marginBottom: spacing.sm },
  badges: { flexDirection: "row", flexWrap: "wrap", gap: 4 },
  removeBtn: { padding: 8 },
  removeIcon: { fontSize: 22 },
});
