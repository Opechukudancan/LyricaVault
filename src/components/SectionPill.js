import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { colors } from "../styles/theme";

export default function SectionPill({ type, label }) {
  const c = colors[type] || colors.verse;
  return (
    <View
      style={[styles.pill, { backgroundColor: c.bg, borderColor: c.border }]}
    >
      <Text style={[styles.text, { color: c.text }]}>{label || type}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    borderRadius: 999,
    paddingVertical: 3,
    paddingHorizontal: 12,
    borderWidth: 0.5,
    alignSelf: "flex-start",
  },
  text: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.8,
    textTransform: "uppercase",
  },
});
