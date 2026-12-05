import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import {
  GestureDetector,
  Gesture,
  GestureHandlerRootView,
  ScrollView,
} from "react-native-gesture-handler";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { spacing, radius } from "../styles/theme";
import {
  buildExportFileName,
  buildExportHtml,
  buildFullSongPreview,
  buildShareText,
} from "../utils/songExport";

export default function SongPreviewModal({
  visible,
  song,
  showVerseLabels,
  onClose,
  colors,
}) {
  const insets = useSafeAreaInsets();
  const [exporting, setExporting] = useState(false);

  // Pinch-to-scale the preview text. Clamped to the same 12–36 range the
  // app's main reading-appearance fontSize setting uses elsewhere, so
  // pinching here can't produce a size the rest of the app wouldn't
  // otherwise allow. Ephemeral to this modal — it resets on reopen rather
  // than persisting to the shared reading-appearance settings, since this
  // is a quick preview, not the main reading screen.
  const fontSize = useSharedValue(16);
  const savedFontSize = useSharedValue(16);

  const pinchGesture = Gesture.Pinch()
    .onBegin(() => {
      console.log("PINCH: onBegin fired");
    })
    .onUpdate((e) => {
      console.log("PINCH: onUpdate, scale =", e.scale);
      const next = savedFontSize.value * e.scale;
      fontSize.value = Math.min(36, Math.max(12, next));
    })
    .onEnd(() => {
      console.log("PINCH: onEnd fired");
      savedFontSize.value = fontSize.value;
    });

  const animatedTextStyle = useAnimatedStyle(() => ({
    fontSize: fontSize.value,
    lineHeight: fontSize.value * 1.5,
  }));

  if (!song) return null;

  const previewText = buildFullSongPreview(song, showVerseLabels);

  const handleExportPdf = async () => {
    if (!song || exporting) return;

    setExporting(true);
    try {
      const { printToFileAsync } = await import("expo-print");
      const Sharing = await import("expo-sharing");
      // Deliberately the older string-based API (expo-file-system/legacy),
      // not the newer File/Paths class API used elsewhere in the app
      // (e.g. useReadingAppearance.js). That class API is built on Expo's
      // newer "Shared Object" native bridge and only became stable in
      // SDK 54 — young enough, and different enough under the hood, to
      // be the most likely place for an obscure native-bridge error to
      // show up. This rename step has no real need for the newer API's
      // features, so it uses the plain, years-battle-tested one instead.
      const FileSystem = await import("expo-file-system/legacy");

      const html = buildExportHtml(song, showVerseLabels);
      const { uri } = await printToFileAsync({ html, base64: false });

      // expo-print always names the output with a random UUID, so rename
      // it to something meaningful before sharing/saving it.
      const baseName = buildExportFileName(song.title);
      let destUri = `${FileSystem.cacheDirectory}${baseName}`;
      let attempt = 1;
      while ((await FileSystem.getInfoAsync(destUri)).exists) {
        const dedupedName = baseName.replace(/\.pdf$/, ` (${attempt}).pdf`);
        destUri = `${FileSystem.cacheDirectory}${dedupedName}`;
        attempt += 1;
      }
      await FileSystem.moveAsync({ from: uri, to: destUri });

      const canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        await Sharing.shareAsync(destUri, {
          mimeType: "application/pdf",
          dialogTitle: `${song.title} — LyricaVault`,
          UTI: "com.adobe.pdf",
        });
      } else {
        Alert.alert(
          "Export complete",
          "The PDF was created, but sharing isn't available on this device.",
        );
      }
    } catch (err) {
      console.error("PDF export failed:", err);
      Alert.alert(
        "Export failed",
        "Could not export this song as a PDF right now.",
      );
    } finally {
      setExporting(false);
    }
  };

  const handleShare = async () => {
    if (!song) return;
    const message = buildShareText(song);
    try {
      await Share.share({ message, title: song.title });
    } catch {
      // User cancelled or share failed silently — nothing to surface here.
    }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      {/* Modal renders its content in a separate native view hierarchy
          (its own window), outside the GestureHandlerRootView wrapping
          the rest of the app in App.js — so gesture-handler needs its
          own root here too, or every gesture inside this modal silently
          does nothing. This is documented directly in gesture-handler's
          own docs under its Modal caveat. */}
      <GestureHandlerRootView style={{ flex: 1 }}>
        <View
          style={[styles.previewContainer, { backgroundColor: colors.bgBase }]}
        >
          <View
            style={[
              styles.previewHeader,
              {
                borderBottomColor: colors.borderSubtle,
                paddingTop: insets.top + spacing.sm,
                paddingLeft: spacing.lg + insets.left,
                paddingRight: spacing.lg + insets.right,
              },
            ]}
          >
            <Text style={[styles.previewTitle, { color: colors.textPrimary }]}>
              {song.title}
            </Text>
            <View style={styles.previewActions}>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Export as PDF"
                disabled={exporting}
                style={[
                  styles.previewExportBtn,
                  {
                    backgroundColor: colors.accentPurple,
                    opacity: exporting ? 0.7 : 1,
                  },
                ]}
                onPress={handleExportPdf}
              >
                {exporting ? (
                  <ActivityIndicator size="small" color={colors.bgSurface} />
                ) : (
                  <Text
                    style={[
                      styles.previewExportText,
                      { color: colors.bgSurface },
                    ]}
                  >
                    ⬇ Export
                  </Text>
                )}
              </TouchableOpacity>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Share song"
                style={[
                  styles.previewShareBtn,
                  { borderColor: colors.borderCard },
                ]}
                onPress={handleShare}
              >
                <Text
                  style={[
                    styles.previewShareText,
                    { color: colors.textPrimary },
                  ]}
                >
                  📤
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Close preview"
                style={[
                  styles.previewCloseBtn,
                  { borderColor: colors.borderCard },
                ]}
                onPress={onClose}
              >
                <Text
                  style={[
                    styles.previewCloseText,
                    { color: colors.textPrimary },
                  ]}
                >
                  Close
                </Text>
              </TouchableOpacity>
            </View>
          </View>
          <GestureDetector gesture={pinchGesture}>
            <ScrollView
              style={styles.previewScroll}
              contentContainerStyle={[
                styles.previewContent,
                {
                  paddingBottom: spacing.xl + insets.bottom,
                  paddingLeft: spacing.lg + insets.left,
                  paddingRight: spacing.lg + insets.right,
                },
              ]}
            >
              <Animated.Text
                style={[
                  styles.previewBody,
                  { color: colors.textPrimary },
                  animatedTextStyle,
                ]}
              >
                {previewText}
              </Animated.Text>
            </ScrollView>
          </GestureDetector>
        </View>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  previewContainer: {
    flex: 1,
  },
  previewHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: 0.5,
  },
  previewTitle: {
    fontSize: 16,
    fontWeight: "700",
    flex: 1,
    marginRight: spacing.sm,
  },
  previewActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  previewExportBtn: {
    borderRadius: radius.lg,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    minWidth: 84,
    alignItems: "center",
    justifyContent: "center",
  },
  previewExportText: {
    fontSize: 14,
    fontWeight: "700",
  },
  previewCloseBtn: {
    borderWidth: 1,
    borderRadius: radius.lg,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  previewShareBtn: {
    borderWidth: 1,
    borderRadius: radius.lg,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    alignItems: "center",
    justifyContent: "center",
  },
  previewShareText: {
    fontSize: 16,
  },
  previewCloseText: {
    fontSize: 14,
    fontWeight: "700",
  },
  previewScroll: {
    flex: 1,
  },
  previewContent: {
    padding: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  previewBody: {
    fontSize: 16,
    lineHeight: 24,
  },
});
