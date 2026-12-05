import React, { useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  TextInput,
  Linking,
} from "react-native";
import { useTheme } from "../ThemeContext";
import { spacing, radius } from "../styles/theme";
import { AppButton, SectionPill } from "../components";

const LYRICS_SITES = [
  {
    id: "1",
    name: "AZLyrics",
    description: "Huge collection of English song lyrics",
    icon: "🎵",
    url: "https://www.azlyrics.com",
  },
  {
    id: "2",
    name: "Genius",
    description: "Lyrics with annotations and meanings",
    icon: "💡",
    url: "https://genius.com",
  },
  {
    id: "3",
    name: "Lyrics.com",
    description: "Large lyrics database",
    icon: "🎶",
    url: "https://www.lyrics.com",
  },
  {
    id: "4",
    name: "Hymnal.net",
    description: "Christian hymns and gospel songs",
    icon: "✝️",
    url: "https://www.hymnal.net",
  },
  {
    id: "5",
    name: "Chordie",
    description: "Songs with chords and lyrics",
    icon: "🎸",
    url: "https://www.chordie.com",
  },
  {
    id: "6",
    name: "SongLyrics",
    description: "Lyrics for all genres",
    icon: "🎼",
    url: "https://www.songlyrics.com",
  },
  {
    id: "7",
    name: "Google",
    description: "Search for any song lyrics",
    icon: "🔍",
    url: "https://www.google.com/search?q=song+lyrics",
  },
];

export default function BrowseScreen({
  browseInput,
  setBrowseInput,
  browseResult,
  browseLoading,
  onFetch,
  onImport,
  onEditFirst,
}) {
  const { colors } = useTheme();
  const [step, setStep] = useState("sites");

  const openSite = (url) => {
    Linking.openURL(url).catch(() => {
      alert("Could not open the website. Please try again.");
    });
  };

  const handleCopied = () => setStep("paste");
  const handleBack = () => {
    setStep("sites");
    setBrowseInput("");
  };

  // ── STEP 1: Sites list ──
  if (step === "sites") {
    return (
      <ScrollView
        style={[styles.container, { backgroundColor: colors.bgBase }]}
        contentContainerStyle={styles.content}
      >
        <View
          style={[
            styles.infoBox,
            {
              backgroundColor: colors.bgSurface,
              borderColor: colors.borderCard,
            },
          ]}
        >
          <Text
            style={[styles.infoTitle, { color: colors.accentPurpleBright }]}
          >
            📋 How to get lyrics
          </Text>
          <Text style={[styles.infoStep, { color: colors.textSecondary }]}>
            1️⃣ Tap a website below to open it
          </Text>
          <Text style={[styles.infoStep, { color: colors.textSecondary }]}>
            2️⃣ Search and find your song
          </Text>
          <Text style={[styles.infoStep, { color: colors.textSecondary }]}>
            3️⃣ Select and copy the lyrics
          </Text>
          <Text style={[styles.infoStep, { color: colors.textSecondary }]}>
            4️⃣ Come back and tap the button below
          </Text>
        </View>

        <Text style={[styles.sectionTitle, { color: colors.textMuted }]}>
          Recommended Lyrics Websites
        </Text>

        {LYRICS_SITES.map((site) => (
          <TouchableOpacity
            key={site.id}
            style={[
              styles.siteCard,
              {
                backgroundColor: colors.bgCard,
                borderColor: colors.borderCard,
              },
            ]}
            onPress={() => openSite(site.url)}
            activeOpacity={0.8}
          >
            <Text style={styles.siteIcon}>{site.icon}</Text>
            <View style={{ flex: 1 }}>
              <Text
                style={[styles.siteName, { color: colors.accentPurpleBright }]}
              >
                {site.name}
              </Text>
              <Text style={[styles.siteDesc, { color: colors.textSecondary }]}>
                {site.description}
              </Text>
            </View>
            <Text style={[styles.siteArrow, { color: colors.textMuted }]}>
              →
            </Text>
          </TouchableOpacity>
        ))}

        <TouchableOpacity
          style={[styles.copiedBtn, { backgroundColor: colors.btnPrimary }]}
          onPress={handleCopied}
        >
          <Text style={[styles.copiedBtnText, { color: colors.textPrimary }]}>
            ✅ I Have Copied the Lyrics
          </Text>
        </TouchableOpacity>
      </ScrollView>
    );
  }

  // ── STEP 2: Paste and extract ──
  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.bgBase }]}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      <TouchableOpacity onPress={handleBack} style={styles.backBtn}>
        <Text style={[styles.backBtnText, { color: colors.accentPurple }]}>
          ← Back to websites
        </Text>
      </TouchableOpacity>

      <View
        style={[
          styles.infoBox,
          {
            backgroundColor: colors.bgSurface,
            borderColor: colors.borderCard,
          },
        ]}
      >
        <Text style={[styles.infoTitle, { color: colors.accentPurpleBright }]}>
          📋 Paste your lyrics below
        </Text>
        <Text style={[styles.infoStep, { color: colors.textSecondary }]}>
          Paste the lyrics you copied and tap Extract. AI will automatically
          split them into verses, choruses and bridges.
        </Text>
      </View>

      <Text style={[styles.sectionTitle, { color: colors.textMuted }]}>
        Paste Lyrics Here
      </Text>

      <TextInput
        style={[
          styles.input,
          styles.textarea,
          {
            backgroundColor: colors.bgCard,
            borderColor: colors.borderCard,
            color: colors.textPrimary,
          },
        ]}
        value={browseInput}
        onChangeText={setBrowseInput}
        placeholder="Paste your copied lyrics here…"
        placeholderTextColor={colors.textMuted}
        multiline
        numberOfLines={10}
        textAlignVertical="top"
      />

      <AppButton
        label={
          browseLoading
            ? "Extracting lyrics…"
            : "✨  Extract & Structure Lyrics"
        }
        onPress={onFetch}
        loading={browseLoading}
        disabled={!browseInput.trim()}
        style={styles.extractBtn}
      />

      {/* Result preview */}
      {browseResult && (
        <View
          style={[
            styles.resultCard,
            {
              backgroundColor: colors.bgSurface,
              borderColor: "#2d5e3d",
            },
          ]}
        >
          <Text style={[styles.resultTitle, { color: colors.accentGreen }]}>
            {browseResult.title}
          </Text>
          <Text style={[styles.resultArtist, { color: colors.textMuted }]}>
            {browseResult.artist}
          </Text>
          <View style={styles.badges}>
            {browseResult.sections.map((s, i) => (
              <SectionPill key={i} type={s.type} label={s.label} />
            ))}
          </View>
          {browseResult.sections[0] && (
            <View
              style={[styles.previewBox, { backgroundColor: colors.bgCard }]}
            >
              <Text style={[styles.previewLabel, { color: colors.textMuted }]}>
                Preview — {browseResult.sections[0].label}
              </Text>
              <Text
                style={[styles.previewText, { color: colors.textSecondary }]}
                numberOfLines={4}
              >
                {browseResult.sections[0].text}
              </Text>
            </View>
          )}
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

      <View style={[styles.tipBox, { backgroundColor: colors.bgSurface }]}>
        <Text style={[styles.tipText, { color: colors.textFaint }]}>
          💡 Tip — Include the song title and artist name at the top of the
          pasted text for best results.
        </Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: spacing.lg, paddingBottom: 40 },
  infoBox: {
    borderRadius: radius.lg,
    padding: spacing.lg,
    marginBottom: spacing.lg,
    borderWidth: 0.5,
  },
  infoTitle: { fontSize: 15, fontWeight: "700", marginBottom: spacing.sm },
  infoStep: { fontSize: 13, marginBottom: 6, lineHeight: 20 },
  sectionTitle: {
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 1,
    textTransform: "uppercase",
    marginBottom: spacing.sm,
  },
  siteCard: {
    borderWidth: 0.5,
    borderRadius: radius.lg,
    padding: spacing.lg,
    marginBottom: spacing.sm,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  siteIcon: { fontSize: 28 },
  siteName: { fontSize: 14, fontWeight: "700", marginBottom: 2 },
  siteDesc: { fontSize: 12 },
  siteArrow: { fontSize: 18 },
  copiedBtn: {
    borderRadius: radius.lg,
    padding: spacing.lg,
    alignItems: "center",
    marginTop: spacing.lg,
  },
  copiedBtnText: { fontSize: 15, fontWeight: "700" },
  backBtn: { marginBottom: spacing.lg },
  backBtnText: { fontSize: 13, fontWeight: "600" },
  input: {
    borderWidth: 0.5,
    borderRadius: radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    marginBottom: 10,
  },
  textarea: { minHeight: 180, paddingTop: 10 },
  extractBtn: { width: "100%", marginBottom: spacing.lg },
  resultCard: {
    borderWidth: 0.5,
    borderRadius: radius.lg,
    padding: spacing.lg,
    marginBottom: spacing.lg,
  },
  resultTitle: { fontSize: 16, fontWeight: "700", marginBottom: 2 },
  resultArtist: { fontSize: 12, marginBottom: 12 },
  badges: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginBottom: 12 },
  previewBox: { borderRadius: radius.sm, padding: 12, marginBottom: 12 },
  previewLabel: { fontSize: 11, marginBottom: 6, fontWeight: "600" },
  previewText: { fontSize: 13, lineHeight: 20 },
  resultActions: { flexDirection: "row", gap: 8 },
  tipBox: { borderRadius: radius.md, padding: 12 },
  tipText: { fontSize: 12, lineHeight: 18 },
});
