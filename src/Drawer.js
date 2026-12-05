import React, { useRef, useEffect, useMemo } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Animated,
  TouchableWithoutFeedback,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "./ThemeContext";
import { Logo } from "./components";

const DRAWER_MIN_WIDTH = 190;
const DRAWER_MAX_WIDTH = 280;
const MENU_ITEMS = [
  { key: "home", label: "Home", icon: "🏠" },
  { key: "library", label: "Library", icon: "🎵" },
  { key: "albums", label: "My Albums", icon: "📚" },
  { key: "store", label: "Songbooks", icon: "🏪" },
  { key: "favourites", label: "Favourites", icon: "❤️" },
  { key: "browse", label: "Browse", icon: "🌐" },
  { key: "settings", label: "Settings", icon: "⚙️" },
];

export default function Drawer({ visible, activeTab, onNavigate, onClose }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const drawerWidth = useMemo(() => {
    const longestLabelLength = Math.max(
      ...MENU_ITEMS.map((item) => item.label.length),
    );
    const contentWidth = 86 + longestLabelLength * 8;
    return Math.min(DRAWER_MAX_WIDTH, Math.max(DRAWER_MIN_WIDTH, contentWidth));
  }, []);
  const slideAnim = useRef(new Animated.Value(-drawerWidth)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      Animated.parallel([
        Animated.timing(slideAnim, {
          toValue: 0,
          duration: 250,
          useNativeDriver: true,
        }),
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 250,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(slideAnim, {
          toValue: -drawerWidth,
          duration: 200,
          useNativeDriver: true,
        }),
        Animated.timing(fadeAnim, {
          toValue: 0,
          duration: 200,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [visible, drawerWidth]);

  if (!visible) return null;

  return (
    <View style={styles.overlay}>
      {/* Backdrop */}
      <TouchableWithoutFeedback onPress={onClose}>
        <Animated.View style={[styles.backdrop, { opacity: fadeAnim }]} />
      </TouchableWithoutFeedback>

      {/* Drawer panel */}
      <Animated.View
        style={[
          styles.drawer,
          {
            backgroundColor: colors.bgSurface,
            width: drawerWidth,
            transform: [{ translateX: slideAnim }],
          },
        ]}
      >
        {/* Header — logo + tagline, tappable straight to Home */}
        <TouchableOpacity
          style={[
            styles.drawerHeader,
            {
              borderBottomColor: colors.borderSubtle,
              // Status bar height varies a lot by device (notches,
              // punch-hole cameras, etc.) — a fixed paddingTop pushed the
              // title under the status bar on some phones and left an
              // oversized gap on others. insets.top is the actual value
              // for this device.
              paddingTop: insets.top + 24,
            },
          ]}
          onPress={() => {
            onNavigate("home");
            onClose();
          }}
          activeOpacity={0.75}
        >
          <Logo variant="lockup" size={Math.min(drawerWidth - 48, 180)} />
          <Text style={[styles.drawerSub, { color: colors.textMuted }]}>
            Your digital hymn companion.
          </Text>
        </TouchableOpacity>

        {/* Menu items */}
        <View style={styles.menuItems}>
          {MENU_ITEMS.map((item) => {
            const isActive = activeTab === item.key;
            return (
              <TouchableOpacity
                key={item.key}
                style={[
                  styles.menuItem,
                  {
                    backgroundColor: isActive ? colors.bgHover : "transparent",
                    borderLeftColor: isActive
                      ? colors.accentPurple
                      : "transparent",
                  },
                ]}
                onPress={() => {
                  onNavigate(item.key);
                  onClose();
                }}
                activeOpacity={0.7}
              >
                <Text style={styles.menuIcon}>{item.icon}</Text>
                <Text
                  style={[
                    styles.menuLabel,
                    {
                      color: isActive
                        ? colors.accentPurple
                        : colors.textPrimary,
                      fontWeight: isActive ? "700" : "400",
                    },
                  ]}
                >
                  {item.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Footer */}
        <View
          style={[
            styles.drawerFooter,
            {
              borderTopColor: colors.borderSubtle,
              // This is the one that was actually sitting behind the
              // Android 3-button nav bar in the screenshot — no bottom
              // inset was applied here at all before.
              paddingBottom: insets.bottom + 24,
            },
          ]}
        >
          <Text style={[styles.footerText, { color: colors.textFaint }]}>
            Version 1.0.0
          </Text>
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 1000,
    flexDirection: "row",
  },
  backdrop: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0,0,0,0.6)",
  },
  drawer: {
    height: "100%",
    elevation: 16,
    shadowColor: "#000",
    shadowOffset: { width: 4, height: 0 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    borderTopRightRadius: 20,
    borderBottomRightRadius: 20,
  },
  drawerHeader: {
    padding: 24,
    borderBottomWidth: 0.5,
    marginBottom: 8,
  },
  drawerSub: {
    fontSize: 11,
    letterSpacing: 1.2,
    textTransform: "uppercase",
    marginTop: 8,
  },
  menuItems: { flex: 1 },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderLeftWidth: 3,
    gap: 16,
  },
  menuIcon: { fontSize: 22 },
  menuLabel: { fontSize: 16 },
  drawerFooter: {
    padding: 24,
    borderTopWidth: 0.5,
  },
  footerText: { fontSize: 12 },
});
