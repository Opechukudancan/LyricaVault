import React from "react";
import { TouchableOpacity, Text, StyleSheet } from "react-native";
import { colors } from "../styles/theme";

export default function NavButton({ direction = "next", onPress, disabled }) {
  const arrow = direction === "prev" ? "‹" : "›";
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled}
      activeOpacity={0.7}
      style={[styles.btn, disabled && styles.disabled]}
    >
      <Text style={styles.arrow}>{arrow}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  btn: {
    width: 54,
    height: 54,
    borderRadius: 10,
    backgroundColor: colors.bgHover,
    borderWidth: 0.5,
    borderColor: colors.borderAccent,
    alignItems: "center",
    justifyContent: "center",
  },
  arrow: {
    fontSize: 32,
    color: colors.accentPurple,
    lineHeight: 36,
  },
  disabled: { opacity: 0.3 },
});
