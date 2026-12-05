import React from "react";
import { TouchableOpacity, Text, StyleSheet } from "react-native";
import { useTheme } from "../ThemeContext";

export default function NavButton({ direction = "next", onPress, disabled }) {
  const { colors } = useTheme();
  const arrow = direction === "prev" ? "‹" : "›";
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled}
      activeOpacity={0.7}
      style={[
        styles.btn,
        {
          backgroundColor: colors.bgHover,
          borderColor: colors.borderAccent,
        },
        disabled && styles.disabled,
      ]}
    >
      <Text style={[styles.arrow, { color: colors.accentPurple }]}>
        {arrow}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  btn: {
    width: 54,
    height: 54,
    borderRadius: 10,
    borderWidth: 0.5,
    alignItems: "center",
    justifyContent: "center",
  },
  arrow: { fontSize: 32, lineHeight: 36 },
  disabled: { opacity: 0.3 },
});
