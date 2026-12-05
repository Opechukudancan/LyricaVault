import React from "react";
import { Text, StyleSheet } from "react-native";
import { useTheme } from "../ThemeContext";

export default function FieldLabel({ children }) {
  const { colors } = useTheme();
  return (
    <Text style={[styles.label, { color: colors.textMuted }]}>{children}</Text>
  );
}

const styles = StyleSheet.create({
  label: {
    fontSize: 11,
    letterSpacing: 1,
    textTransform: "uppercase",
    marginBottom: 4,
    fontWeight: "600",
  },
});
