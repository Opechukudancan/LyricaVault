import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { colors } from "../styles/theme";

export default function Toast({ toast }) {
  if (!toast) return null;
  const isDanger = toast.type === "danger";
  return (
    <View style={[styles.container, isDanger && styles.danger]}>
      <Text style={[styles.text, isDanger && styles.dangerText]}>
        {toast.msg}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: "absolute",
    top: 70,
    alignSelf: "center",
    backgroundColor: colors.bgHover,
    borderWidth: 0.5,
    borderColor: "#4a3db0",
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 22,
    zIndex: 999,
    elevation: 10,
  },
  danger: {
    borderColor: "#7a2020",
  },
  text: {
    color: colors.accentPurple,
    fontSize: 13,
  },
  dangerText: {
    color: "#f08080",
  },
});
