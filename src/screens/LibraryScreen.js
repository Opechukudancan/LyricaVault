import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  Alert,
} from "react-native";
import { colors, spacing, radius } from "../styles/theme";
import { SectionPill } from "../components";
import { filterSongs, uniqueTypes } from "../utils";

export default function LibraryScreen({
  songs,
  onOpen,
  onEdit,
  onDelete,
  onNew,
}) {
  const [search, setSearch] = useState("");
  const filtered = filterSongs(songs, search);

  const confirmDelete = (song) => {
    Alert.alert(
      "Delete Song",
      `Delete "${song.title}"? This cannot be undone.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => onDelete(song.id),
        },
      ],
    );
  };

  return (
    <View style={styles.container}>
      <TextInput
        style={styles.search}
        placeholder="Search by title, artist or keyword…"
        placeholderTextColor={colors.textMuted}
        value={search}
        onChangeText={setSearch}
      />
      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <Text style={styles.empty}>
            No songs found. Tap New or Browse to add one.
          </Text>
        }
        renderItem={({ item }) => (
          <SongCard
            song={item}
            onOpen={() => onOpen(item)}
            onEdit={() => onEdit(item)}
            onDelete={() => confirmDelete(item)}
          />
        )}
      />
    </View>
  );
}

function SongCard({ song, onOpen, onEdit, onDelete }) {
  const types = uniqueTypes(song.sections);
  return (
    <TouchableOpacity style={styles.card} onPress={onOpen} activeOpacity={0.8}>
      <View style={styles.cardHeader}>
        <View style={{ flex: 1 }}>
          <Text style={styles.title} numberOfLines={1}>
            {song.title}
          </Text>
          <Text style={styles.artist}>{song.artist || "Unknown Artist"}</Text>
          <View style={styles.badges}>
            {types.map((s) => (
              <SectionPill key={s.type} type={s.type} label={s.type} />
            ))}
            <Text style={styles.count}>{song.sections.length} sections</Text>
          </View>
        </View>
        <View style={styles.actions}>
          <TouchableOpacity onPress={onEdit} style={styles.iconBtn}>
            <Text style={styles.iconBtnText}>✏️</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={onDelete}
            style={[styles.iconBtn, styles.iconBtnDanger]}
          >
            <Text style={styles.iconBtnText}>🗑️</Text>
          </TouchableOpacity>
        </View>
      </View>
      {song.keywords?.length > 0 && (
        <View style={styles.keywords}>
          {song.keywords.map((k) => (
            <View key={k} style={styles.kwTag}>
              <Text style={styles.kwText}>#{k}</Text>
            </View>
          ))}
        </View>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bgBase },
  search: {
    margin: spacing.lg,
    marginBottom: spacing.sm,
    backgroundColor: colors.bgCard,
    borderWidth: 0.5,
    borderColor: colors.borderCard,
    borderRadius: radius.sm,
    color: colors.textPrimary,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
  },
  list: { padding: spacing.lg, paddingTop: spacing.sm },
  empty: {
    color: colors.textMuted,
    textAlign: "center",
    marginTop: 40,
    fontSize: 14,
  },
  card: {
    backgroundColor: colors.bgCard,
    borderWidth: 0.5,
    borderColor: colors.borderCard,
    borderRadius: radius.lg,
    padding: spacing.lg,
    marginBottom: spacing.sm,
  },
  cardHeader: { flexDirection: "row", alignItems: "flex-start" },
  title: {
    fontSize: 15,
    fontWeight: "700",
    color: colors.accentPurpleBright,
    marginBottom: 2,
  },
  artist: {
    fontSize: 12,
    color: colors.textSecondary,
    marginBottom: spacing.sm,
  },
  badges: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 4,
  },
  count: { fontSize: 11, color: colors.textFaint, marginLeft: 4 },
  actions: { flexDirection: "row", gap: 6, marginLeft: 8 },
  iconBtn: {
    width: 36,
    height: 36,
    backgroundColor: colors.bgHover,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  iconBtnDanger: { backgroundColor: colors.dangerBg },
  iconBtnText: { fontSize: 16 },
  keywords: { flexDirection: "row", flexWrap: "wrap", gap: 4, marginTop: 8 },
  kwTag: {
    backgroundColor: colors.bgSurface,
    borderRadius: 999,
    paddingVertical: 2,
    paddingHorizontal: 8,
  },
  kwText: { fontSize: 10, color: colors.textFaint },
});
