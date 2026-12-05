import React, { useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Alert,
  TextInput,
  Modal,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "../ThemeContext";
import { spacing, radius } from "../styles/theme";

export default function AlbumsScreen({
  myAlbums,
  onCreateAlbum,
  onDeleteAlbum,
  onOpenAlbum,
  onGoToStore,
}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [showCreate, setShowCreate] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newIcon, setNewIcon] = useState("📖");

  const handleCreate = () => {
    if (!newTitle.trim()) {
      Alert.alert("Missing title", "Please enter an album title.");
      return;
    }
    onCreateAlbum(newTitle.trim(), newDesc.trim(), newIcon);
    setNewTitle("");
    setNewDesc("");
    setNewIcon("📖");
    setShowCreate(false);
  };

  const confirmDelete = (album) => {
    Alert.alert(
      "Delete Album",
      `Delete "${album.title}"? All songs inside will be removed.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => onDeleteAlbum(album.id),
        },
      ],
    );
  };

  const ICONS = ["📖", "🎵", "🎶", "✝️", "🙏", "🎼", "🎤", "⭐", "❤️", "🌟"];

  return (
    <View style={[styles.container, { backgroundColor: colors.bgBase }]}>
      <ScrollView contentContainerStyle={styles.content}>
        <TouchableOpacity
          style={[
            styles.createBtn,
            {
              backgroundColor: colors.bgCard,
              borderColor: colors.borderAccent,
            },
          ]}
          onPress={() => setShowCreate(true)}
        >
          <Text style={[styles.createBtnText, { color: colors.accentPurple }]}>
            ＋ Create New Album
          </Text>
        </TouchableOpacity>

        {myAlbums.length === 0 && (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyIcon}>📭</Text>
            <Text style={[styles.emptyTitle, { color: colors.textSecondary }]}>
              No albums yet
            </Text>
            <Text style={[styles.emptyDesc, { color: colors.textMuted }]}>
              Create your own, or browse the{" "}
              <Text
                style={[styles.emptyLink, { color: colors.accentPurple }]}
                onPress={onGoToStore}
              >
                Songbook Store
              </Text>{" "}
              for pre-built collections.
            </Text>
          </View>
        )}

        {myAlbums.map((album) => (
          <TouchableOpacity
            key={album.id}
            style={[
              styles.albumCard,
              {
                backgroundColor: colors.bgCard,
                borderColor: colors.borderCard,
              },
            ]}
            onPress={() => onOpenAlbum(album)}
            activeOpacity={0.8}
          >
            <View style={styles.albumCardLeft}>
              <Text style={styles.albumIcon}>{album.icon}</Text>
              <View style={{ flex: 1 }}>
                <Text
                  style={[
                    styles.albumTitle,
                    { color: colors.accentPurpleBright },
                  ]}
                >
                  {album.title}
                </Text>
                <Text
                  style={[styles.albumDesc, { color: colors.textSecondary }]}
                  numberOfLines={1}
                >
                  {album.description || "No description"}
                </Text>
                <Text style={[styles.albumCount, { color: colors.textFaint }]}>
                  {album.songs.length} songs
                </Text>
              </View>
            </View>
            <TouchableOpacity
              onPress={() => confirmDelete(album)}
              style={[styles.deleteBtn, { backgroundColor: colors.dangerBg }]}
            >
              <Text style={styles.deleteBtnText}>🗑️</Text>
            </TouchableOpacity>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* ── Create Album Modal ── */}
      <Modal
        visible={showCreate}
        transparent
        animationType="slide"
        statusBarTranslucent
        onRequestClose={() => setShowCreate(false)}
      >
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
          <ScrollView
            contentContainerStyle={styles.modalScrollContent}
            keyboardShouldPersistTaps="handled"
          >
            <View
              style={[
                styles.modalBox,
                {
                  backgroundColor: colors.bgSurface,
                  paddingBottom: 40 + insets.bottom,
                  paddingLeft: spacing.xl + insets.left,
                  paddingRight: spacing.xl + insets.right,
                },
              ]}
            >
              <Text
                style={[
                  styles.modalTitle,
                  { color: colors.accentPurpleBright },
                ]}
              >
                Create New Album
              </Text>

              <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>
                Choose an Icon
              </Text>
              <View style={styles.iconPicker}>
                {ICONS.map((ic) => (
                  <TouchableOpacity
                    key={ic}
                    style={[
                      styles.iconBtn,
                      {
                        borderColor:
                          newIcon === ic
                            ? colors.accentPurple
                            : colors.borderCard,
                        backgroundColor:
                          newIcon === ic ? colors.bgHover : colors.bgCard,
                      },
                    ]}
                    onPress={() => setNewIcon(ic)}
                  >
                    <Text style={styles.iconBtnText}>{ic}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>
                Album Title
              </Text>
              <TextInput
                style={[
                  styles.input,
                  {
                    backgroundColor: colors.bgCard,
                    borderColor: colors.borderCard,
                    color: colors.textPrimary,
                  },
                ]}
                value={newTitle}
                onChangeText={setNewTitle}
                placeholder="e.g. Sunday Service Songs"
                placeholderTextColor={colors.textMuted}
              />

              <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>
                Description (optional)
              </Text>
              <TextInput
                style={[
                  styles.input,
                  {
                    backgroundColor: colors.bgCard,
                    borderColor: colors.borderCard,
                    color: colors.textPrimary,
                  },
                ]}
                value={newDesc}
                onChangeText={setNewDesc}
                placeholder="e.g. Songs we sing every Sunday"
                placeholderTextColor={colors.textMuted}
              />

              <View style={styles.modalActions}>
                <TouchableOpacity
                  style={[
                    styles.modalCancelBtn,
                    {
                      backgroundColor: colors.bgCard,
                      borderColor: colors.borderAccent,
                    },
                  ]}
                  onPress={() => setShowCreate(false)}
                >
                  <Text
                    style={[
                      styles.modalCancelText,
                      { color: colors.accentPurple },
                    ]}
                  >
                    Cancel
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.modalCreateBtn,
                    { backgroundColor: colors.btnPrimary },
                  ]}
                  onPress={handleCreate}
                >
                  <Text
                    style={[
                      styles.modalCreateText,
                      { color: colors.textPrimary },
                    ]}
                  >
                    Create
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: spacing.lg, paddingTop: spacing.lg },
  createBtn: {
    borderWidth: 1,
    borderStyle: "dashed",
    borderRadius: radius.lg,
    padding: spacing.lg,
    alignItems: "center",
    marginBottom: spacing.md,
  },
  createBtnText: { fontSize: 14, fontWeight: "700" },
  emptyBox: { alignItems: "center", paddingVertical: 40 },
  emptyIcon: { fontSize: 48, marginBottom: 12 },
  emptyTitle: { fontSize: 16, fontWeight: "700", marginBottom: 6 },
  emptyDesc: { fontSize: 13, textAlign: "center", lineHeight: 20 },
  emptyLink: { fontWeight: "700", textDecorationLine: "underline" },
  albumCard: {
    borderWidth: 0.5,
    borderRadius: radius.lg,
    padding: spacing.lg,
    marginBottom: spacing.sm,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  albumCardLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    gap: 12,
  },
  albumIcon: { fontSize: 36 },
  albumTitle: { fontSize: 15, fontWeight: "700", marginBottom: 2 },
  albumDesc: { fontSize: 12, marginBottom: 4 },
  albumCount: { fontSize: 11 },
  deleteBtn: {
    width: 36,
    height: 36,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  deleteBtnText: { fontSize: 16 },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.7)",
    justifyContent: "flex-end",
  },
  modalBox: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: spacing.xl,
    paddingBottom: 40,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "700",
    marginBottom: spacing.lg,
    textAlign: "center",
  },
  fieldLabel: {
    fontSize: 11,
    fontWeight: "600",
    letterSpacing: 1,
    textTransform: "uppercase",
    marginBottom: 6,
  },
  iconPicker: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: spacing.lg,
  },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: 10,
    borderWidth: 0.5,
    alignItems: "center",
    justifyContent: "center",
  },
  iconBtnText: { fontSize: 22 },
  input: {
    borderWidth: 0.5,
    borderRadius: radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    marginBottom: spacing.md,
  },
  modalActions: { flexDirection: "row", gap: 8, marginTop: spacing.sm },
  modalCancelBtn: {
    flex: 1,
    borderWidth: 0.5,
    borderRadius: radius.sm,
    paddingVertical: 12,
    alignItems: "center",
  },
  modalCancelText: { fontWeight: "700" },
  modalCreateBtn: {
    flex: 2,
    borderRadius: radius.sm,
    paddingVertical: 12,
    alignItems: "center",
  },
  modalCreateText: { fontWeight: "700" },
  modalScrollContent: {
    flexGrow: 1,
    justifyContent: "flex-end",
  },
});
