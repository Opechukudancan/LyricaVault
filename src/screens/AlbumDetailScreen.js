import React from "react";
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  Alert,
} from "react-native";
import { useTheme } from "../ThemeContext";
import { spacing, radius } from "../styles/theme";
import { SectionPill } from "../components";
import { uniqueTypes } from "../utils";

export default function AlbumDetailScreen({
  album,
  onOpenSong,
  onEditSong,
  onDeleteSong,
  onAddSong,
}) {
  const { colors } = useTheme();

  // Same A-Z ordering/numbering as the Library screen — independent of
  // any song_number carried over from a downloaded songbook.
  const sortedSongs = [...album.songs].sort((a, b) =>
    (a.title || "").localeCompare(b.title || "", undefined, {
      sensitivity: "base",
    }),
  );

  return (
    <View style={[styles.container, { backgroundColor: colors.bgBase }]}>
      {/* Album header */}
      <View
        style={[
          styles.albumHeader,
          {
            backgroundColor: colors.bgSurface,
            borderBottomColor: colors.borderCard,
          },
        ]}
      >
        <Text style={styles.albumIcon}>{album.icon}</Text>
        <View style={{ flex: 1 }}>
          <Text
            style={[styles.albumTitle, { color: colors.accentPurpleBright }]}
          >
            {album.title}
          </Text>
          <Text style={[styles.albumDesc, { color: colors.textSecondary }]}>
            {album.description || "No description"}
          </Text>
          <Text style={[styles.albumCount, { color: colors.textFaint }]}>
            {album.songs.length} songs
          </Text>
        </View>
      </View>

      {/* Add song button */}
      <TouchableOpacity
        style={[
          styles.addBtn,
          {
            backgroundColor: colors.bgCard,
            borderColor: colors.borderAccent,
          },
        ]}
        onPress={onAddSong}
      >
        <Text style={[styles.addBtnText, { color: colors.accentPurple }]}>
          ＋ Add Song to Album
        </Text>
      </TouchableOpacity>

      {/* Songs list */}
      <FlatList
        data={sortedSongs}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Text style={styles.emptyIcon}>🎵</Text>
            <Text style={[styles.emptyTitle, { color: colors.textSecondary }]}>
              No songs yet
            </Text>
            <Text style={[styles.emptyDesc, { color: colors.textMuted }]}>
              Tap "Add Song to Album" to get started.
            </Text>
          </View>
        }
        renderItem={({ item, index }) => (
          <SongRow
            song={item}
            number={index + 1}
            colors={colors}
            onOpen={() => onOpenSong(item)}
            onEdit={() => onEditSong(album.id, item)}
            onDelete={() => {
              Alert.alert(
                "Remove Song",
                `Remove "${item.title}" from this album?`,
                [
                  { text: "Cancel", style: "cancel" },
                  {
                    text: "Remove",
                    style: "destructive",
                    onPress: () => onDeleteSong(album.id, item.id),
                  },
                ],
              );
            }}
          />
        )}
      />
    </View>
  );
}

function SongRow({ song, number, colors, onOpen, onEdit, onDelete }) {
  const types = uniqueTypes(song.sections);
  return (
    <TouchableOpacity
      style={[
        styles.songCard,
        {
          backgroundColor: colors.bgCard,
          borderColor: colors.borderCard,
        },
      ]}
      onPress={onOpen}
      activeOpacity={0.8}
    >
      <View style={styles.songCardLeft}>
        <View style={[styles.numBox, { backgroundColor: colors.bgHover }]}>
          <Text style={[styles.numText, { color: colors.accentPurple }]}>
            {number}
          </Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text
            style={[styles.songTitle, { color: colors.accentPurpleBright }]}
            numberOfLines={1}
          >
            {song.title}
          </Text>
          <Text style={[styles.songArtist, { color: colors.textSecondary }]}>
            {song.artist || "Unknown Artist"}
          </Text>
          <View style={styles.badges}>
            {types.map((s) => (
              <SectionPill key={s.type} type={s.type} label={s.type} />
            ))}
            <Text style={[styles.sectionCount, { color: colors.textFaint }]}>
              {song.sections.length} sections
            </Text>
          </View>
        </View>
      </View>
      <View style={styles.actions}>
        <TouchableOpacity
          onPress={onEdit}
          style={[styles.iconBtn, { backgroundColor: colors.bgHover }]}
        >
          <Text style={styles.iconBtnText}>✏️</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={onDelete}
          style={[styles.iconBtn, { backgroundColor: colors.dangerBg }]}
        >
          <Text style={styles.iconBtnText}>🗑️</Text>
        </TouchableOpacity>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  albumHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: spacing.lg,
    borderBottomWidth: 0.5,
  },
  albumIcon: { fontSize: 44 },
  albumTitle: { fontSize: 16, fontWeight: "700", marginBottom: 2 },
  albumDesc: { fontSize: 12, marginBottom: 4 },
  albumCount: { fontSize: 11 },
  addBtn: {
    margin: spacing.lg,
    marginBottom: spacing.sm,
    borderWidth: 1,
    borderStyle: "dashed",
    borderRadius: radius.lg,
    padding: spacing.md,
    alignItems: "center",
  },
  addBtnText: { fontSize: 14, fontWeight: "700" },
  list: { padding: spacing.lg, paddingTop: spacing.sm },
  emptyBox: { alignItems: "center", paddingVertical: 40 },
  emptyIcon: { fontSize: 48, marginBottom: 12 },
  emptyTitle: { fontSize: 16, fontWeight: "700", marginBottom: 6 },
  emptyDesc: { fontSize: 13, textAlign: "center", lineHeight: 20 },
  songCard: {
    borderWidth: 0.5,
    borderRadius: radius.lg,
    padding: spacing.lg,
    marginBottom: spacing.sm,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  songCardLeft: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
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
  songTitle: { fontSize: 15, fontWeight: "700", marginBottom: 2 },
  songArtist: { fontSize: 12, marginBottom: spacing.sm },
  badges: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 4,
  },
  sectionCount: { fontSize: 11, marginLeft: 4 },
  actions: { flexDirection: "row", gap: 6, marginLeft: 8 },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  iconBtnText: { fontSize: 16 },
});
