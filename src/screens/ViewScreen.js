import React, { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
} from "react-native";
import { colors, spacing, radius } from "../styles/theme";
import { SectionPill, NavButton } from "../components";

export default function ViewScreen({ song }) {
  const [current, setCurrent] = useState(0);
  const [fontSize, setFontSize] = useState(17);
  const scrollRef = useRef(null);

  useEffect(() => {
    setCurrent(0);
  }, [song?.id]);

  useEffect(() => {
    scrollRef.current?.scrollTo?.({ x: current * 110, animated: true });
  }, [current]);

  const increaseFontSize = () => setFontSize((f) => Math.min(f + 2, 36));
  const decreaseFontSize = () => setFontSize((f) => Math.max(f - 2, 12));
  const resetFontSize = () => setFontSize(17);

  if (!song) {
    return (
      <View style={styles.empty}>
        <Text style={styles.emptyText}>
          Select a song from the Library tab.
        </Text>
      </View>
    );
  }

  const section = song.sections[current];
  const total = song.sections.length;

  return (
    <View style={styles.container}>
      {/* Song title and artist */}
      <View style={styles.header}>
        <Text style={styles.songTitle} numberOfLines={1}>
          {song.title}
        </Text>
        <Text style={styles.songArtist}>{song.artist}</Text>
      </View>

      {/* Lyrics display */}
      <ScrollView
        style={styles.sectionScroll}
        contentContainerStyle={styles.sectionContent}
        showsVerticalScrollIndicator={false}
      >
        {section && (
          <View style={styles.sectionCard}>
            {/* Section label and counter */}
            <View style={styles.sectionMeta}>
              <SectionPill type={section.type} label={section.label} />
              <Text style={styles.counter}>
                {current + 1} / {total}
              </Text>
            </View>

            {/* Font size controls */}
            <View style={styles.fontControls}>
              <TouchableOpacity
                onPress={decreaseFontSize}
                disabled={fontSize <= 12}
                style={styles.fontBtn}
              >
                <Text style={styles.fontBtnText}>A−</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={resetFontSize}
                style={styles.fontBtnMiddle}
              >
                <Text style={styles.fontSizeLabel}>{fontSize}px</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={increaseFontSize}
                disabled={fontSize >= 36}
                style={styles.fontBtn}
              >
                <Text style={styles.fontBtnText}>A+</Text>
              </TouchableOpacity>
            </View>

            {/* Lyrics text */}
            <Text
              style={[styles.lyrics, { fontSize, lineHeight: fontSize * 1.8 }]}
            >
              {section.text}
            </Text>
          </View>
        )}

        {/* Prev / Next buttons */}
        <View style={styles.navRow}>
          <NavButton
            direction="prev"
            onPress={() => setCurrent((c) => c - 1)}
            disabled={current === 0}
          />
          <NavButton
            direction="next"
            onPress={() => setCurrent((c) => c + 1)}
            disabled={current === total - 1}
          />
        </View>
      </ScrollView>

      {/* Horizontal scroll pill bar */}
      <View style={styles.pillBar}>
        <ScrollView
          ref={scrollRef}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.pillContent}
        >
          {song.sections.map((s, i) => (
            <TouchableOpacity
              key={i}
              onPress={() => setCurrent(i)}
              style={[styles.scrollPill, getPillStyle(s.type, i === current)]}
            >
              <Text
                style={[
                  styles.pillText,
                  getPillTextStyle(s.type, i === current),
                ]}
              >
                {s.label}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>
    </View>
  );
}

function getPillStyle(type, active) {
  if (!active)
    return { backgroundColor: colors.bgCard, borderColor: colors.borderCard };
  const p = colors.activePill[type] || colors.activePill.verse;
  return { backgroundColor: p.bg, borderColor: p.border };
}

function getPillTextStyle(type, active) {
  if (!active) return { color: colors.textMuted };
  const p = colors.activePill[type] || colors.activePill.verse;
  return { color: p.text };
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bgBase },
  empty: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.bgBase,
  },
  emptyText: { color: colors.textMuted, fontSize: 14 },
  header: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
    borderBottomWidth: 0.5,
    borderBottomColor: colors.borderSubtle,
  },
  songTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: colors.accentPurpleBright,
  },
  songArtist: {
    fontSize: 12,
    color: colors.textMuted,
    marginTop: 2,
  },
  sectionScroll: { flex: 1 },
  sectionContent: { padding: spacing.xl, paddingBottom: 40 },
  sectionCard: {
    backgroundColor: colors.bgSurface,
    borderRadius: radius.xl,
    borderWidth: 0.5,
    borderColor: colors.borderCard,
    padding: spacing.xl,
    marginBottom: spacing.lg,
    minHeight: 160,
  },
  sectionMeta: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: spacing.sm,
    gap: 10,
  },
  counter: { fontSize: 11, color: colors.textFaint },
  fontControls: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    marginBottom: 12,
    gap: 6,
  },
  fontBtn: {
    backgroundColor: "#1e1b2e",
    borderWidth: 0.5,
    borderColor: "#3a3060",
    borderRadius: 8,
    paddingVertical: 5,
    paddingHorizontal: 10,
  },
  fontBtnMiddle: {
    backgroundColor: "#13111e",
    borderWidth: 0.5,
    borderColor: "#2a2540",
    borderRadius: 8,
    paddingVertical: 5,
    paddingHorizontal: 10,
  },
  fontBtnText: {
    color: "#9d8ff0",
    fontSize: 13,
    fontWeight: "700",
  },
  fontSizeLabel: {
    color: "#5a5370",
    fontSize: 11,
    fontWeight: "600",
  },
  lyrics: {
    color: "#d8d0f0",
  },
  navRow: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 20,
    marginBottom: spacing.md,
  },
  pillBar: {
    borderTopWidth: 0.5,
    borderTopColor: colors.borderSubtle,
    backgroundColor: colors.bgBase,
    paddingVertical: 10,
  },
  pillContent: { paddingHorizontal: spacing.lg, gap: 8 },
  scrollPill: {
    borderRadius: 999,
    borderWidth: 1,
    paddingVertical: 7,
    paddingHorizontal: 14,
  },
  pillText: {
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 0.6,
    textTransform: "uppercase",
  },
});
