import React from "react";
import {
  TouchableOpacity,
  Text,
  StyleSheet,
  ActivityIndicator,
} from "react-native";
import { useTheme } from "../ThemeContext";

export default function AppButton({
  label,
  onPress,
  variant = "primary",
  disabled,
  loading,
  style,
}) {
  const { colors } = useTheme();

  const variantStyles = {
    primary: {
      container: { backgroundColor: colors.btnPrimary },
      text: { color: colors.textPrimary },
    },
    secondary: {
      container: {
        backgroundColor: colors.bgCard,
        borderWidth: 0.5,
        borderColor: colors.borderAccent,
      },
      text: { color: colors.accentPurple },
    },
    danger: {
      container: {
        backgroundColor: colors.dangerBg,
        borderWidth: 0.5,
        borderColor: colors.dangerBorder,
      },
      text: { color: colors.danger },
    },
  };

  const s = variantStyles[variant];

  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled || loading}
      activeOpacity={0.75}
      style={[styles.base, s.container, disabled && styles.disabled, style]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={s.text.color} />
      ) : (
        <Text style={[styles.label, s.text]}>{label}</Text>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  label: { fontSize: 13, fontWeight: "700", letterSpacing: 0.5 },
  disabled: { opacity: 0.6 },
});
