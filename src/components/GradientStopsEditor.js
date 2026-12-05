import React, { useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { radius, spacing } from "../styles/theme";
import ColorSwatchPicker from "./ColorSwatchPicker";

const MAX_STOPS = 12;
const FALLBACK_NEW_COLOR = "#8a5cf6";

export default function GradientStopsEditor({ stops, onChange, colors }) {
  const [expandedIndex, setExpandedIndex] = useState(null);

  const updateStop = (index, hex) => {
    const next = [...stops];
    next[index] = hex;
    onChange(next);
  };

  const addStop = () => {
    if (stops.length >= MAX_STOPS) return;
    onChange([...stops, FALLBACK_NEW_COLOR]);
    setExpandedIndex(stops.length);
  };

  const removeStop = (index) => {
    if (stops.length <= 2) return;
    const next = stops.filter((_, i) => i !== index);
    onChange(next);
    if (expandedIndex === index) setExpandedIndex(null);
  };

  const moveStop = (index, direction) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= stops.length) return;
    const next = [...stops];
    [next[index], next[targetIndex]] = [next[targetIndex], next[index]];
    onChange(next);
    setExpandedIndex(targetIndex);
  };

  return (
    <View>
      {stops.map((hex, index) => (
        <View key={`${index}-${hex}`} style={styles.stopBlock}>
          <TouchableOpacity
            style={[
              styles.stopRow,
              {
                borderColor: colors.borderCard,
                backgroundColor: colors.bgCard,
              },
            ]}
            activeOpacity={0.7}
            onPress={() =>
              setExpandedIndex(expandedIndex === index ? null : index)
            }
            accessibilityRole="button"
            accessibilityLabel={`Edit color stop ${index + 1}`}
          >
            <View style={[styles.stopSwatch, { backgroundColor: hex }]} />
            <Text style={[styles.stopLabel, { color: colors.textPrimary }]}>
              Color Stop {index + 1}
            </Text>

            <View style={styles.stopActions}>
              <TouchableOpacity
                disabled={index === 0}
                onPress={() => moveStop(index, -1)}
                style={styles.iconBtn}
                accessibilityRole="button"
                accessibilityLabel="Move stop up"
              >
                <Text
                  style={[
                    styles.iconBtnText,
                    {
                      color: index === 0 ? colors.textFaint : colors.textMuted,
                    },
                  ]}
                >
                  ↑
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                disabled={index === stops.length - 1}
                onPress={() => moveStop(index, 1)}
                style={styles.iconBtn}
                accessibilityRole="button"
                accessibilityLabel="Move stop down"
              >
                <Text
                  style={[
                    styles.iconBtnText,
                    {
                      color:
                        index === stops.length - 1
                          ? colors.textFaint
                          : colors.textMuted,
                    },
                  ]}
                >
                  ↓
                </Text>
              </TouchableOpacity>
              {stops.length > 2 ? (
                <TouchableOpacity
                  onPress={() => removeStop(index)}
                  style={styles.iconBtn}
                  accessibilityRole="button"
                  accessibilityLabel="Remove stop"
                >
                  <Text style={[styles.iconBtnText, { color: colors.danger }]}>
                    ✕
                  </Text>
                </TouchableOpacity>
              ) : null}
            </View>
          </TouchableOpacity>

          {expandedIndex === index ? (
            <View style={styles.expandedPicker}>
              <ColorSwatchPicker
                value={hex}
                onChange={(c) => updateStop(index, c)}
                colors={colors}
              />
            </View>
          ) : null}
        </View>
      ))}

      {stops.length < MAX_STOPS ? (
        <TouchableOpacity
          style={[styles.addBtn, { borderColor: colors.accentPurple }]}
          onPress={addStop}
        >
          <Text style={[styles.addBtnText, { color: colors.accentPurple }]}>
            + Add Color Stop
          </Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  stopBlock: {
    marginBottom: spacing.sm,
  },
  stopRow: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: radius.md,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.sm,
    gap: spacing.sm,
  },
  stopSwatch: {
    width: 26,
    height: 26,
    borderRadius: radius.sm,
  },
  stopLabel: {
    flex: 1,
    fontSize: 13,
    fontWeight: "600",
  },
  stopActions: {
    flexDirection: "row",
    gap: 4,
  },
  iconBtn: {
    paddingHorizontal: 6,
    paddingVertical: 4,
  },
  iconBtnText: {
    fontSize: 16,
    fontWeight: "700",
  },
  expandedPicker: {
    marginTop: spacing.sm,
    paddingLeft: spacing.sm,
  },
  addBtn: {
    borderWidth: 1,
    borderStyle: "dashed",
    borderRadius: radius.md,
    paddingVertical: spacing.sm,
    alignItems: "center",
    marginTop: 4,
  },
  addBtnText: {
    fontSize: 13,
    fontWeight: "700",
  },
});
