import React, { useRef } from "react";
import { PanResponder, StyleSheet, Text, View } from "react-native";

const SIZE = 130;
const RADIUS = SIZE / 2;
const HANDLE_SIZE = 20;
const TRACK_RADIUS = RADIUS - HANDLE_SIZE / 2 - 4;

function computeAngle(x, y) {
  const dx = x - RADIUS;
  const dy = y - RADIUS;
  // 0 deg = pointing up, clockwise positive — matches CSS gradient angle convention.
  let deg = (Math.atan2(dx, -dy) * 180) / Math.PI;
  if (deg < 0) deg += 360;
  return Math.round(deg);
}

export default function GradientDirectionWheel({ angle, onChange, colors }) {
  const responder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (evt) => {
        const { locationX, locationY } = evt.nativeEvent;
        onChange(computeAngle(locationX, locationY));
      },
      onPanResponderMove: (evt) => {
        const { locationX, locationY } = evt.nativeEvent;
        onChange(computeAngle(locationX, locationY));
      },
    }),
  ).current;

  const rad = (angle * Math.PI) / 180;
  const handleX = RADIUS + Math.sin(rad) * TRACK_RADIUS - HANDLE_SIZE / 2;
  const handleY = RADIUS - Math.cos(rad) * TRACK_RADIUS - HANDLE_SIZE / 2;

  return (
    <View style={styles.row}>
      <View
        style={[
          styles.wheel,
          { borderColor: colors.borderCard, backgroundColor: colors.bgCard },
        ]}
        {...responder.panHandlers}
      >
        <View
          style={[styles.centerDot, { backgroundColor: colors.textFaint }]}
        />
        <View
          style={[
            styles.handle,
            {
              left: handleX,
              top: handleY,
              backgroundColor: colors.accentPurple,
              borderColor: colors.bgSurface,
            },
          ]}
        />
      </View>
      <View style={styles.angleTextWrap}>
        <Text style={[styles.angleLabel, { color: colors.textMuted }]}>
          Current Angle
        </Text>
        <Text style={[styles.angleValue, { color: colors.textPrimary }]}>
          {angle}°
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 20,
  },
  wheel: {
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
    borderWidth: 2,
  },
  centerDot: {
    position: "absolute",
    left: RADIUS - 3,
    top: RADIUS - 3,
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  handle: {
    position: "absolute",
    width: HANDLE_SIZE,
    height: HANDLE_SIZE,
    borderRadius: HANDLE_SIZE / 2,
    borderWidth: 3,
  },
  angleTextWrap: {
    alignItems: "flex-start",
  },
  angleLabel: {
    fontSize: 12,
    marginBottom: 4,
  },
  angleValue: {
    fontSize: 22,
    fontWeight: "700",
  },
});
