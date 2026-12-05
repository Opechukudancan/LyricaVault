import { useEffect, useMemo, useRef } from "react";
import { Animated, Easing } from "react-native";

export function useTransitionAnimation({
  enabled = true,
  effect = "default",
  triggerKey,
  direction = "next",
  duration = 300,
}) {
  const animatedValue = useRef(new Animated.Value(1)).current;
  const initialRender = useRef(true);

  useEffect(() => {
    if (!enabled) {
      animatedValue.setValue(1);
      initialRender.current = false;
      return;
    }

    if (initialRender.current) {
      initialRender.current = false;
      animatedValue.setValue(1);
      return;
    }

    if (effect === "default" || effect === "none") {
      animatedValue.setValue(1);
      return;
    }

    animatedValue.setValue(0);
    Animated.timing(animatedValue, {
      toValue: 1,
      duration,
      easing: Easing.inOut(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [animatedValue, duration, effect, enabled, triggerKey]);

  return useMemo(() => {
    const baseStyle = { opacity: animatedValue };
    let transform = [];

    switch (effect) {
      case "fade":
        baseStyle.opacity = animatedValue;
        break;
      case "slide":
        transform = [
          {
            translateX: animatedValue.interpolate({
              inputRange: [0, 1],
              outputRange: [direction === "next" ? 24 : -24, 0],
            }),
          },
        ];
        break;
      case "box":
        transform = [
          {
            scale: animatedValue.interpolate({
              inputRange: [0, 1],
              outputRange: [0.95, 1],
            }),
          },
        ];
        break;
      case "zoom":
        transform = [
          {
            scale: animatedValue.interpolate({
              inputRange: [0, 1],
              outputRange: [0.88, 1],
            }),
          },
        ];
        break;
      case "flip":
        transform = [
          {
            rotateY: animatedValue.interpolate({
              inputRange: [0, 1],
              outputRange: ["90deg", "0deg"],
            }),
          },
        ];
        break;
      case "scale":
        transform = [
          {
            scale: animatedValue.interpolate({
              inputRange: [0, 1],
              outputRange: [0.96, 1],
            }),
          },
        ];
        break;
      case "cube":
        transform = [
          {
            translateX: animatedValue.interpolate({
              inputRange: [0, 1],
              outputRange: [direction === "next" ? 18 : -18, 0],
            }),
          },
          {
            rotateY: animatedValue.interpolate({
              inputRange: [0, 1],
              outputRange: [direction === "next" ? "-20deg" : "20deg", "0deg"],
            }),
          },
        ];
        break;
      case "accordion":
        transform = [
          {
            scaleY: animatedValue.interpolate({
              inputRange: [0, 1],
              outputRange: [0.92, 1],
            }),
          },
        ];
        break;
      default:
        baseStyle.opacity = 1;
        break;
    }

    return {
      animatedStyle: [baseStyle, { transform }],
    };
  }, [animatedValue, direction, effect]);
}
