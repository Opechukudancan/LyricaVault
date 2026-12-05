import React, { useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  Platform,
} from "react-native";
import { useTheme } from "../ThemeContext";
import { spacing, radius } from "../styles/theme";
import { formatRelativeTime } from "../utils/readingSession";
import { filterSongs } from "../utils";

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 5) return { text: "Good night", icon: "🌙" };
  if (hour < 12) return { text: "Good morning", icon: "🌅" };
  if (hour < 17) return { text: "Good afternoon", icon: "☀️" };
  if (hour < 21) return { text: "Good evening", icon: "🌆" };
  return { text: "Good night", icon: "🌙" };
}

// Soft, subtle elevation reused across every card on this screen —
// small enough to read as "premium" depth rather than a heavy drop
// shadow, and cheap enough to apply broadly without hurting scroll
// performance. Android uses `elevation`; iOS needs the shadow* props.
const cardShadow = Platform.select({
  ios: {
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 6,
  },
  android: { elevation: 3 },
  default: {},
});

// Pure presentational — every piece of data and every action is a prop.
// This screen doesn't read from any hook or context directly, so it can
// be wired to real data sources incrementally (App.js already does, but
// nothing here assumes that's the only place it could ever be mounted).
export default function HomeScreen({
  allSongs = [],
  userName = "",
  songbookPreviews = [],
  customAlbumPreviews = [],
  recentSongs = [],
  songsCount = 0,
  favouritesCount = 0,
  myAlbumsCount = 0,
  songbooksCount = 0,
  downloadsCount = 0,
  continueSession = null,
  onOpenSong,
  onContinueReading,
  onDismissContinueReading,
  onGoToLibrary,
  onGoToFavourites,
  onGoToAlbums,
  onGoToSongbooks,
  onGoToDownloads,
  onSeeAllSongbooks,
  onSeeAllAlbums,
}) {
  const { colors, isDark } = useTheme();
  const [query, setQuery] = useState("");

  const greeting = getGreeting();
  const hasContinueSession = !!continueSession;
  const hasRecent = recentSongs.length > 0;
  const hasSongbookPreviews = songbookPreviews.length > 0;
  const hasCustomAlbumPreviews = customAlbumPreviews.length > 0;

  const isSearching = query.trim().length > 0;
  // Same filterSongs() Library's own search uses (title/artist/keywords)
  // — one matching implementation, not a second one that could drift out
  // of sync with it. Capped at 20 so a broad query on a large library
  // doesn't render an enormous list on every keystroke.
  const searchResults = isSearching
    ? filterSongs(allSongs, query).slice(0, 20)
    : [];

  const sectionProgress = (() => {
    if (!continueSession) return null;
    const total = continueSession.song?.sections?.length;
    if (!total) return null;
    const current = Math.min((continueSession.sectionIndex ?? 0) + 1, total);
    return { current, total };
  })();

  return (
    <ScrollView
      style={{ backgroundColor: colors.bgBase }}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      {/* Greeting */}
      <View style={styles.greetingRow}>
        <Text style={styles.greetingIcon}>{greeting.icon}</Text>
        <View style={styles.greetingTextWrap}>
          <Text style={[styles.greeting, { color: colors.textPrimary }]}>
            {greeting.text}
            {userName ? `, ${userName}` : ""}
          </Text>
          <Text style={[styles.greetingSub, { color: colors.textMuted }]}>
            What will you sing today?
          </Text>
        </View>
      </View>

      {/* Live search — filters allSongs on every keystroke, same matching
          logic Library uses, so results here are never a surprise
          relative to what Library would show for the same query. */}
      <View
        style={[
          styles.searchBar,
          cardShadow,
          { backgroundColor: colors.bgCard, borderColor: colors.borderCard },
        ]}
      >
        <Text style={styles.searchIcon}>🔍</Text>
        <TextInput
          style={[styles.searchInput, { color: colors.textPrimary }]}
          placeholder="What would you like to sing today?"
          placeholderTextColor={colors.textMuted}
          value={query}
          onChangeText={setQuery}
          returnKeyType="search"
        />
        {isSearching && (
          <TouchableOpacity
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            onPress={() => setQuery("")}
          >
            <Text style={[styles.searchClear, { color: colors.textFaint }]}>
              ✕
            </Text>
          </TouchableOpacity>
        )}
      </View>

      {isSearching ? (
        <View style={styles.searchResults}>
          {searchResults.length === 0 ? (
            <Text style={[styles.noResults, { color: colors.textMuted }]}>
              No songs found for "{query.trim()}"
            </Text>
          ) : (
            searchResults.map((song) => (
              <TouchableOpacity
                key={song.id}
                style={[
                  styles.resultRow,
                  { borderBottomColor: colors.borderSubtle },
                ]}
                onPress={() => {
                  onOpenSong?.(song);
                  setQuery("");
                }}
                activeOpacity={0.7}
              >
                <View style={{ flex: 1 }}>
                  <Text
                    style={[styles.resultTitle, { color: colors.textPrimary }]}
                    numberOfLines={1}
                  >
                    {song.title}
                  </Text>
                  <Text
                    style={[styles.resultMeta, { color: colors.textFaint }]}
                    numberOfLines={1}
                  >
                    {song.albumTitle || song.artist || "My Library"}
                  </Text>
                </View>
              </TouchableOpacity>
            ))
          )}
        </View>
      ) : (
        <>
          {/* Continue Reading */}
          {hasContinueSession && (
            <TouchableOpacity
              style={[
                styles.continueCard,
                cardShadow,
                {
                  backgroundColor: colors.bgCard,
                  borderColor: colors.borderCard,
                },
              ]}
              onPress={onContinueReading}
              activeOpacity={0.85}
            >
              <View style={styles.continueTopRow}>
                <Text
                  style={[
                    styles.continueEyebrow,
                    { color: colors.accentPurple },
                  ]}
                >
                  Continue Reading
                </Text>
                <TouchableOpacity
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  onPress={onDismissContinueReading}
                >
                  <Text
                    style={[
                      styles.continueDismiss,
                      { color: colors.textFaint },
                    ]}
                  >
                    ✕
                  </Text>
                </TouchableOpacity>
              </View>
              <Text
                style={[styles.continueTitle, { color: colors.textPrimary }]}
                numberOfLines={1}
              >
                {continueSession.songTitle}
              </Text>
              <Text style={[styles.continueMeta, { color: colors.textMuted }]}>
                {continueSession.albumTitle || "My Library"}
                {continueSession.sectionLabel
                  ? ` • ${continueSession.sectionLabel}`
                  : ""}
                {" • "}
                {formatRelativeTime(continueSession.savedAt)}
              </Text>
              {sectionProgress && (
                <View style={styles.progressTrack}>
                  <View
                    style={[
                      styles.progressFill,
                      {
                        backgroundColor: colors.accentPurple,
                        width: `${Math.round(
                          (sectionProgress.current / sectionProgress.total) *
                            100,
                        )}%`,
                      },
                    ]}
                  />
                </View>
              )}
              <View style={styles.continueFooterRow}>
                {sectionProgress && (
                  <Text
                    style={[
                      styles.continueProgressLabel,
                      { color: colors.textFaint },
                    ]}
                  >
                    {sectionProgress.current} of {sectionProgress.total}{" "}
                    sections
                  </Text>
                )}
                <View style={styles.continueSpacer} />
                <View
                  style={[
                    styles.continuePill,
                    { backgroundColor: colors.btnPrimary },
                  ]}
                >
                  <Text
                    style={[
                      styles.continuePillText,
                      { color: colors.textPrimary },
                    ]}
                  >
                    Continue →
                  </Text>
                </View>
              </View>
            </TouchableOpacity>
          )}

          {/* Quick Access — one horizontally scrollable row rather than a
          fixed grid, so it scales cleanly from 3 cards to 5+ without
          ever needing to wrap or shrink card content awkwardly. */}
          <View style={styles.section}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.hScrollContent}
            >
              <QuickAccessCard
                icon="🎵"
                label="Library"
                count={songsCount}
                colors={colors}
                onPress={onGoToLibrary}
              />
              <QuickAccessCard
                icon="❤️"
                label="Favourites"
                count={favouritesCount}
                colors={colors}
                onPress={onGoToFavourites}
              />
              <QuickAccessCard
                icon="📚"
                label="My Albums"
                count={myAlbumsCount}
                colors={colors}
                onPress={onGoToAlbums}
              />
              <QuickAccessCard
                icon="📖"
                label="Songbooks"
                count={songbooksCount}
                colors={colors}
                onPress={onGoToSongbooks}
              />
              <QuickAccessCard
                icon="⬇️"
                label="Downloads"
                count={downloadsCount}
                colors={colors}
                onPress={onGoToDownloads}
              />
            </ScrollView>
          </View>

          {/* Recently Opened */}
          {hasRecent && (
            <View style={styles.section}>
              <Text
                style={[styles.sectionTitle, { color: colors.textSecondary }]}
              >
                Recently Opened
              </Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.hScrollContent}
              >
                {recentSongs.map((song) => (
                  <TouchableOpacity
                    key={song.id}
                    style={[
                      styles.recentCard,
                      cardShadow,
                      {
                        backgroundColor: colors.bgCard,
                        borderColor: colors.borderCard,
                      },
                    ]}
                    onPress={() => onOpenSong?.(song)}
                    activeOpacity={0.8}
                  >
                    <Text
                      style={[
                        styles.recentTitle,
                        { color: colors.textPrimary },
                      ]}
                      numberOfLines={2}
                    >
                      {song.title}
                    </Text>
                    <Text
                      style={[styles.recentMeta, { color: colors.textFaint }]}
                      numberOfLines={1}
                    >
                      {song.albumTitle || song.artist || "My Library"}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          )}

          {/* Songbooks preview */}
          {hasSongbookPreviews && (
            <HorizontalCardRow
              title="Songbooks"
              items={songbookPreviews}
              onSeeAll={onSeeAllSongbooks}
              onPressItem={onSeeAllSongbooks}
              colors={colors}
            />
          )}

          {hasCustomAlbumPreviews && (
            <HorizontalCardRow
              title="My Albums"
              items={customAlbumPreviews}
              onSeeAll={onSeeAllAlbums}
              onPressItem={onSeeAllAlbums}
              colors={colors}
            />
          )}
        </>
      )}
    </ScrollView>
  );
}

function HorizontalCardRow({ title, items, onSeeAll, onPressItem, colors }) {
  return (
    <View style={styles.section}>
      <View style={styles.sectionHeaderRow}>
        <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>
          {title}
        </Text>
        <TouchableOpacity onPress={onSeeAll}>
          <Text style={[styles.seeAll, { color: colors.accentPurple }]}>
            See all
          </Text>
        </TouchableOpacity>
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.hScrollContent}
      >
        {items.map((item) => (
          <TouchableOpacity
            key={item.id}
            style={[
              styles.songbookCard,
              cardShadow,
              // Downloaded songbooks carry their own cover_color from
              // Supabase; custom albums don't have a per-album color
              // concept, so they fall back to the theme's own accent
              // rather than a blank card background.
              { backgroundColor: item.color || colors.btnPrimary },
            ]}
            onPress={() => onPressItem(item)}
            activeOpacity={0.85}
          >
            <Text style={styles.songbookIcon}>{item.icon || "📖"}</Text>
            <Text
              style={[styles.songbookTitle, { color: "#ffffff" }]}
              numberOfLines={2}
            >
              {item.title}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );
}

function QuickAccessCard({ icon, label, count, colors, onPress }) {
  return (
    <TouchableOpacity
      style={[
        styles.quickCard,
        cardShadow,
        {
          backgroundColor: colors.bgCard,
          borderColor: colors.borderCard,
        },
      ]}
      onPress={onPress}
      activeOpacity={0.8}
    >
      <View
        style={[styles.quickIconBadge, { backgroundColor: colors.bgHover }]}
      >
        <Text style={styles.quickIcon}>{icon}</Text>
      </View>
      <Text style={[styles.quickCount, { color: colors.textPrimary }]}>
        {count}
      </Text>
      <Text style={[styles.quickLabel, { color: colors.textMuted }]}>
        {label}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: spacing.lg,
    paddingBottom: 48,
  },
  greetingRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: spacing.sm,
    marginBottom: spacing.lg,
  },
  greetingIcon: { fontSize: 30, marginRight: spacing.md },
  greetingTextWrap: { flex: 1 },
  greeting: {
    fontSize: 24,
    fontWeight: "800",
    letterSpacing: 0.2,
  },
  greetingSub: {
    fontSize: 14,
    marginTop: 2,
  },

  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingVertical: 14,
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.xl,
  },
  searchIcon: { fontSize: 15, marginRight: spacing.sm },
  searchInput: { fontSize: 14, flex: 1, padding: 0 },
  searchClear: { fontSize: 13, padding: 4, marginLeft: spacing.xs },

  searchResults: { marginBottom: spacing.lg },
  noResults: {
    fontSize: 13,
    textAlign: "center",
    paddingVertical: spacing.xl,
  },
  resultRow: {
    paddingVertical: spacing.md,
    borderBottomWidth: 0.5,
  },
  resultTitle: { fontSize: 14, fontWeight: "600" },
  resultMeta: { fontSize: 12, marginTop: 2 },

  continueCard: {
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: spacing.lg,
    marginBottom: spacing.xl,
  },
  continueTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 6,
  },
  continueEyebrow: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.6,
    textTransform: "uppercase",
  },
  continueDismiss: { fontSize: 13, padding: 2 },
  continueTitle: { fontSize: 17, fontWeight: "700" },
  continueMeta: { fontSize: 12, marginTop: 3 },
  progressTrack: {
    height: 4,
    borderRadius: 2,
    backgroundColor: "rgba(128,128,128,0.25)",
    marginTop: spacing.md,
    overflow: "hidden",
  },
  progressFill: { height: 4, borderRadius: 2 },
  continueFooterRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: spacing.md,
  },
  continueProgressLabel: { fontSize: 11 },
  continueSpacer: { flex: 1 },
  continuePill: {
    borderRadius: radius.pill,
    paddingVertical: 6,
    paddingHorizontal: 14,
  },
  continuePillText: { fontSize: 12, fontWeight: "700" },

  quickCard: {
    width: 96,
    borderWidth: 1,
    borderRadius: radius.lg,
    paddingVertical: spacing.md,
    alignItems: "center",
  },
  quickIconBadge: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },
  quickIcon: { fontSize: 17 },
  quickCount: { fontSize: 16, fontWeight: "800" },
  quickLabel: {
    fontSize: 11,
    marginTop: 2,
    textAlign: "center",
  },

  section: { marginBottom: spacing.xl },
  sectionHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing.sm,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: "700",
    marginBottom: spacing.sm,
  },
  seeAll: { fontSize: 13, fontWeight: "600" },
  hScrollContent: { paddingRight: spacing.lg, gap: spacing.md },

  recentCard: {
    width: 140,
    minHeight: 76,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing.md,
    justifyContent: "center",
  },
  recentTitle: { fontSize: 13, fontWeight: "700" },
  recentMeta: { fontSize: 11, marginTop: 4 },

  songbookCard: {
    width: 120,
    height: 120,
    borderRadius: radius.lg,
    padding: spacing.md,
    justifyContent: "space-between",
  },
  songbookIcon: { fontSize: 22 },
  songbookTitle: { fontSize: 13, fontWeight: "700" },
});
