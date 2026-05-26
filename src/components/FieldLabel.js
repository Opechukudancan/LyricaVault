import React from "react";
import { Text, StyleSheet } from "react-native";
import { colors } from "../styles/theme";

export default function FieldLabel({ children }) {
  return <Text style={styles.label}>{children}</Text>;
}

const styles = StyleSheet.create({
  label: {
    fontSize: 11,
    color: colors.textMuted,
    letterSpacing: 1,
    textTransform: "uppercase",
    marginBottom: 4,
    fontWeight: "600",
  },
});
