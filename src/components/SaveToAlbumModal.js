import React, { useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { radius, spacing } from "../styles/theme";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const ICONS = ["📖", "🎵", "🎶", "✝️", "🙏", "🎼", "🎤", "⭐", "❤️", "🌟"];

export default function SaveToAlbumModal({
  visible,
  colors,
  albums,
  lastDestination,
  onSaveWithoutAlbum,
  onSaveToAlbum,
  onCreateAlbumAndSave,
  onClose,
  title = "Where would you like to save this song?",
  subtitle = "Choose a destination below.",
  currentLabel = "Last used",
}) {
  const insets = useSafeAreaInsets();
  const [creating, setCreating] = useState(false);
  const [newAlbumName, setNewAlbumName] = useState("");
  const [newIcon, setNewIcon] = useState("📖");
  const [createError, setCreateError] = useState(null);

  const handleCreate = () => {
    const name = newAlbumName.trim();
    if (!name) {
      setCreateError("Album name can't be empty.");
      return;
    }
    const isDuplicate = albums.some(
      (a) => a.title.trim().toLowerCase() === name.toLowerCase(),
    );
    if (isDuplicate) {
      setCreateError("An album with this name already exists.");
      return;
    }
    setCreateError(null);
    onCreateAlbumAndSave(name, newIcon);
    setNewAlbumName("");
    setNewIcon("📖");
    setCreating(false);
  };

  const isLibraryLast = lastDestination?.type === "library";
  const lastAlbumId =
    lastDestination?.type === "album" ? lastDestination.albumId : null;

  return (
    <Modal
      transparent
      visible={visible}
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <Pressable style={styles.overlay} onPress={onClose}>
          <Pressable
            style={[
              styles.sheet,
              {
                backgroundColor: colors.bgSurface,
                paddingBottom: spacing.xl + insets.bottom,
                paddingLeft: spacing.lg + insets.left,
                paddingRight: spacing.lg + insets.right,
              },
            ]}
            onPress={(e) => e.stopPropagation()}
          >
            <View style={styles.handle} />
            <Text style={[styles.title, { color: colors.textPrimary }]}>
              {title}
            </Text>
            <Text style={[styles.subtitle, { color: colors.textMuted }]}>
              {subtitle}
            </Text>

            {creating ? (
              <View>
                <Text
                  style={[styles.iconPickerLabel, { color: colors.textMuted }]}
                >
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
                      accessibilityRole="button"
                      accessibilityLabel={`Choose icon ${ic}`}
                    >
                      <Text style={styles.iconBtnText}>{ic}</Text>
                    </TouchableOpacity>
                  ))}
                </View>

                <View style={styles.createRow}>
                  <TextInput
                    value={newAlbumName}
                    onChangeText={(text) => {
                      setNewAlbumName(text);
                      if (createError) setCreateError(null);
                    }}
                    placeholder="New album name"
                    placeholderTextColor={colors.textFaint}
                    autoFocus
                    style={[
                      styles.createInput,
                      {
                        color: colors.textPrimary,
                        borderColor: createError
                          ? colors.danger
                          : colors.borderCard,
                        backgroundColor: colors.bgCard,
                      },
                    ]}
                  />
                  <TouchableOpacity
                    style={[
                      styles.createBtn,
                      { backgroundColor: colors.accentPurple },
                    ]}
                    onPress={handleCreate}
                  >
                    <Text
                      style={[
                        styles.createBtnText,
                        { color: colors.bgSurface },
                      ]}
                    >
                      Create
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.createCancelBtn}
                    onPress={() => {
                      setCreating(false);
                      setNewAlbumName("");
                      setNewIcon("📖");
                      setCreateError(null);
                    }}
                  >
                    <Text
                      style={[
                        styles.createCancelText,
                        { color: colors.textMuted },
                      ]}
                    >
                      ✕
                    </Text>
                  </TouchableOpacity>
                </View>
                {createError ? (
                  <Text
                    style={[styles.createErrorText, { color: colors.danger }]}
                  >
                    {createError}
                  </Text>
                ) : null}
              </View>
            ) : (
              <TouchableOpacity
                style={[
                  styles.newAlbumBtn,
                  { borderColor: colors.accentPurple },
                ]}
                onPress={() => setCreating(true)}
                accessibilityRole="button"
                accessibilityLabel="Create new album"
              >
                <Text
                  style={[
                    styles.newAlbumBtnText,
                    { color: colors.accentPurple },
                  ]}
                >
                  + Create New Album
                </Text>
              </TouchableOpacity>
            )}

            <ScrollView style={styles.albumList}>
              <TouchableOpacity
                style={[
                  styles.albumRow,
                  {
                    borderColor: isLibraryLast
                      ? colors.accentPurple
                      : colors.borderCard,
                  },
                ]}
                onPress={onSaveWithoutAlbum}
              >
                <Text style={styles.albumIcon}>🎵</Text>
                <Text style={[styles.albumName, { color: colors.textPrimary }]}>
                  Library (Default)
                </Text>
                {isLibraryLast ? (
                  <Text
                    style={[
                      styles.lastUsedBadge,
                      { color: colors.accentPurple },
                    ]}
                  >
                    {currentLabel}
                  </Text>
                ) : null}
              </TouchableOpacity>

              {albums.length > 0 ? (
                <>
                  <Text
                    style={[styles.sectionLabel, { color: colors.textMuted }]}
                  >
                    Or Choose an Album
                  </Text>
                  {albums.map((album) => {
                    const isLast = album.id === lastAlbumId;
                    return (
                      <TouchableOpacity
                        key={album.id}
                        style={[
                          styles.albumRow,
                          {
                            borderColor: isLast
                              ? colors.accentPurple
                              : colors.borderCard,
                          },
                        ]}
                        onPress={() => onSaveToAlbum(album.id)}
                      >
                        <Text style={styles.albumIcon}>
                          {album.icon || "📖"}
                        </Text>
                        <Text
                          style={[
                            styles.albumName,
                            { color: colors.textPrimary },
                          ]}
                        >
                          {album.title}
                        </Text>
                        {isLast ? (
                          <Text
                            style={[
                              styles.lastUsedBadge,
                              { color: colors.accentPurple },
                            ]}
                          >
                            {currentLabel}
                          </Text>
                        ) : (
                          <Text
                            style={[
                              styles.albumCount,
                              { color: colors.textMuted },
                            ]}
                          >
                            {album.songs?.length || 0} songs
                          </Text>
                        )}
                      </TouchableOpacity>
                    );
                  })}
                </>
              ) : null}
            </ScrollView>

            <TouchableOpacity
              style={[styles.cancelBtn, { borderColor: colors.borderCard }]}
              onPress={onClose}
            >
              <Text style={[styles.cancelBtnText, { color: colors.textMuted }]}>
                Cancel
              </Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(4, 8, 20, 0.45)",
  },
  sheet: {
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xl,
    maxHeight: "80%",
  },
  handle: {
    width: 44,
    height: 5,
    borderRadius: 999,
    backgroundColor: "rgba(128,128,128,0.35)",
    alignSelf: "center",
    marginBottom: spacing.sm,
  },
  title: {
    fontSize: 18,
    fontWeight: "700",
  },
  subtitle: {
    fontSize: 13,
    marginBottom: spacing.md,
    marginTop: 2,
  },
  newAlbumBtn: {
    borderWidth: 1,
    borderStyle: "dashed",
    borderRadius: radius.lg,
    paddingVertical: spacing.sm,
    alignItems: "center",
    marginBottom: spacing.md,
  },
  newAlbumBtnText: {
    fontSize: 14,
    fontWeight: "700",
  },
  iconPickerLabel: {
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
    marginBottom: spacing.md,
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
  createRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: spacing.sm,
  },
  createInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    fontSize: 14,
  },
  createBtn: {
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  createBtnText: {
    fontSize: 13,
    fontWeight: "700",
  },
  createCancelBtn: {
    padding: 6,
  },
  createCancelText: {
    fontSize: 16,
    fontWeight: "700",
  },
  createErrorText: {
    fontSize: 12,
    fontWeight: "600",
    marginBottom: spacing.md,
    marginTop: -4,
  },
  sectionLabel: {
    fontSize: 11,
    textTransform: "uppercase",
    fontWeight: "700",
    letterSpacing: 0.6,
    marginBottom: spacing.sm,
    marginTop: 4,
  },
  albumList: {
    maxHeight: 320,
  },
  albumRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: 1.5,
    borderRadius: radius.lg,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    marginBottom: 8,
  },
  albumIcon: {
    fontSize: 18,
  },
  albumName: {
    flex: 1,
    fontSize: 14,
    fontWeight: "600",
  },
  albumCount: {
    fontSize: 11,
  },
  lastUsedBadge: {
    fontSize: 10,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  cancelBtn: {
    borderWidth: 1,
    borderRadius: radius.lg,
    paddingVertical: spacing.sm,
    alignItems: "center",
    marginTop: spacing.sm,
  },
  cancelBtnText: {
    fontSize: 14,
    fontWeight: "700",
  },
});
