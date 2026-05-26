import React from "react";
import { View, Text, TextInput, ScrollView, StyleSheet } from "react-native";
import { colors, spacing, radius } from "../styles/theme";
import { AppButton, SectionPill } from "../components";

export default function BrowseScreen({
  browseInput,
  setBrowseInput,
  browseResult,
  browseLoading,
  onFetch,
  onImport,
  onEditFirst,
}) {
  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      <Text style={styles.hint}>
        Paste a lyrics URL or paste lyrics text below, then let AI extract and
        structure them for you.
      </Text>

      <TextInput
        style={[styles.input, styles.textarea]}
        value={browseInput}
        onChangeText={setBrowseInput}
        placeholder="Paste a URL or paste lyrics text directly…"
        placeholderTextColor={colors.textMuted}
        multiline
        numberOfLines={5}
        textAlignVertical="top"
      />

      <AppButton
        label={
          browseLoading ? "Extracting lyrics…" : "✨  Extract Lyrics with AI"
        }
        onPress={onFetch}
        loading={browseLoading}
        disabled={!browseInput.trim()}
        style={styles.fetchBtn}
      />

      {/* Result preview */}
      {browseResult && (
        <View style={styles.resultCard}>
          <Text style={styles.resultTitle}>{browseResult.title}</Text>
          <Text style={styles.resultArtist}>{browseResult.artist}</Text>
          <View style={styles.badges}>
            {browseResult.sections.map((s, i) => (
              <SectionPill key={i} type={s.type} label={s.label} />
            ))}
          </View>
          <View style={styles.resultActions}>
            <AppButton
              label="⬇  Save to Library"
              onPress={onImport}
              style={{ flex: 1 }}
            />
            <AppButton
              label="✏️  Edit First"
              onPress={onEditFirst}
              variant="secondary"
              style={{ flex: 1 }}
            />
          </View>
        </View>
      )}

      {/* Info tip */}
      <View style={styles.infoBox}>
        <Text style={styles.infoText}>
          ℹ️ For best results, paste lyrics text directly. AI will split them
          into verses, choruses and bridges automatically.
        </Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bgBase },
  content: { padding: spacing.lg },
  hint: {
    fontSize: 13,
    color: colors.textSecondary,
    marginBottom: spacing.md,
    lineHeight: 20,
  },
  input: {
    backgroundColor: colors.bgCard,
    borderWidth: 0.5,
    borderColor: colors.borderCard,
    borderRadius: radius.sm,
    color: colors.textPrimary,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    marginBottom: 10,
  },
  textarea: { minHeight: 110, paddingTop: 10 },
  fetchBtn: { width: "100%", marginBottom: spacing.lg },
  resultCard: {
    backgroundColor: colors.bgSurface,
    borderWidth: 0.5,
    borderColor: "#2d5e3d",
    borderRadius: radius.lg,
    padding: spacing.lg,
    marginBottom: spacing.lg,
  },
  resultTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: colors.accentGreen,
    marginBottom: 2,
  },
  resultArtist: {
    fontSize: 12,
    color: colors.textMuted,
    marginBottom: 12,
  },
  badges: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginBottom: 12,
  },
  resultActions: { flexDirection: "row", gap: 8 },
  infoBox: {
    backgroundColor: colors.bgSurface,
    borderRadius: radius.md,
    padding: 12,
    marginTop: spacing.sm,
  },
  infoText: {
    fontSize: 12,
    color: colors.textFaint,
    lineHeight: 18,
  },
});
