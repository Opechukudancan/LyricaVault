import React, { useMemo, useState } from "react";
import {
  Image,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Slider from "@react-native-community/slider";
import { radius, spacing } from "../styles/theme";
import {
  FONT_FAMILIES,
  FONT_WEIGHTS,
  IMAGE_FITS,
  READING_MODES,
  READING_THEMES,
  angleToGradientPoints,
  averageGradientColor,
  getReadableTextColor,
  getResolvedReadingAppearance,
  isContrastReadable,
} from "../utils/readingAppearanceSettings";
import ColorSwatchPicker from "./ColorSwatchPicker";
import GradientDirectionWheel from "./GradientDirectionWheel";
import GradientStopsEditor from "./GradientStopsEditor";

function getFileName(uri) {
  if (!uri) return "Selected image";
  const clean = uri.split("?")[0].split("/").pop() || "Selected image";
  return clean.length > 24 ? `${clean.slice(0, 21)}…` : clean;
}

export default function ReadingAppearancePanel({
  colors,
  settings,
  onUpdateSetting,
  onSelectBackgroundImage,
  onRemoveBackgroundImage,
  onApplyTheme,
  onSelectMode,
  savedGradients,
  onSaveCurrentGradient,
  onApplySavedGradient,
  onDeleteSavedGradient,
  onRenameSavedGradient,
}) {
  const appearance = useMemo(
    () => getResolvedReadingAppearance(settings, colors),
    [colors, settings],
  );
  const [openSection, setOpenSection] = useState(null);
  const [saveNameDraft, setSaveNameDraft] = useState("");
  const [showSaveInput, setShowSaveInput] = useState(false);
  const [renamingId, setRenamingId] = useState(null);
  const [renameDraft, setRenameDraft] = useState("");

  const selectedTheme =
    READING_THEMES[settings.theme] || READING_THEMES.default;
  const selectedFont =
    FONT_FAMILIES.find((font) => font.id === settings.fontFamily) ||
    FONT_FAMILIES[0];
  const selectedWeight =
    FONT_WEIGHTS.find((weight) => weight.id === settings.fontWeight) ||
    FONT_WEIGHTS[1];
  const selectedFit =
    IMAGE_FITS.find((fit) => fit.id === settings.backgroundImageFit) ||
    IMAGE_FITS[0];

  const toggleSection = (section) => {
    setOpenSection((current) => (current === section ? null : section));
  };

  const handleThemeSelect = (themeId) => {
    onApplyTheme(themeId);
    setOpenSection(null);
  };

  const handleFontSelect = (fontId) => {
    onUpdateSetting("fontFamily", fontId);
    setOpenSection(null);
  };

  const handleWeightSelect = (weightId) => {
    onUpdateSetting("fontWeight", weightId);
    setOpenSection(null);
  };

  const handleFitSelect = (fitId) => {
    onUpdateSetting("backgroundImageFit", fitId);
    setOpenSection(null);
  };

  // --- Contrast check for Custom Colors text color ---
  const contrastBaseHex =
    settings.customBackgroundType === "gradient"
      ? averageGradientColor(settings.customGradientColors)
      : settings.customSolidColor;
  const textIsReadable = isContrastReadable(
    settings.customTextColor,
    contrastBaseHex,
  );

  const gradientPoints = angleToGradientPoints(appearance.gradientAngle);
  const PreviewBg = appearance.kind === "gradient" ? LinearGradient : View;
  const previewBgProps =
    appearance.kind === "gradient"
      ? {
          colors: appearance.gradientColors,
          start: gradientPoints.start,
          end: gradientPoints.end,
        }
      : { style: { backgroundColor: appearance.backgroundColor } };

  return (
    <View style={styles.container}>
      {/* Mode selector */}
      <View style={styles.modeRow}>
        {READING_MODES.map((mode) => {
          const active = settings.mode === mode.id;
          return (
            <TouchableOpacity
              key={mode.id}
              style={[
                styles.modeTab,
                {
                  backgroundColor: active ? colors.accentPurple : colors.bgCard,
                  borderColor: active ? colors.accentPurple : colors.borderCard,
                },
              ]}
              onPress={() => onSelectMode(mode.id)}
              accessibilityRole="button"
              accessibilityLabel={mode.label}
            >
              <Text style={styles.modeTabIcon}>{mode.icon}</Text>
              <Text
                style={[
                  styles.modeTabLabel,
                  { color: active ? colors.bgSurface : colors.textMuted },
                ]}
                numberOfLines={1}
              >
                {mode.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Live preview */}
      <View style={[styles.previewCard, { borderColor: colors.borderCard }]}>
        <PreviewBg
          {...previewBgProps}
          style={[styles.previewFill, previewBgProps.style]}
        >
          {settings.backgroundImageUri ? (
            <Image
              source={{ uri: settings.backgroundImageUri }}
              resizeMode={settings.backgroundImageFit}
              style={[
                StyleSheet.absoluteFillObject,
                { opacity: settings.backgroundOpacity },
              ]}
              blurRadius={settings.backgroundBlur}
            />
          ) : null}
          <View
            style={[
              StyleSheet.absoluteFillObject,
              { backgroundColor: `rgba(0,0,0,${settings.darkOverlay})` },
            ]}
          />

          <View style={styles.previewBody}>
            <Text
              style={[
                styles.previewTitle,
                {
                  color: appearance.textColor,
                  fontFamily: appearance.fontFamily,
                  fontWeight: appearance.fontWeight,
                },
              ]}
            >
              Amazing Grace
            </Text>
            <Text
              style={[
                styles.previewSubtitle,
                {
                  color: appearance.textColor,
                  fontFamily: appearance.fontFamily,
                  fontWeight: appearance.fontWeight,
                },
              ]}
            >
              Verse 1
            </Text>
            <Text
              style={[
                styles.previewText,
                {
                  color: appearance.textColor,
                  fontFamily: appearance.fontFamily,
                  fontWeight: appearance.fontWeight,
                },
              ]}
            >
              {
                "Amazing grace!\nHow sweet the sound\nThat saved a wretch like me."
              }
            </Text>
          </View>

          <View style={styles.previewToolbar}>
            <TouchableOpacity
              style={styles.toolbarButton}
              accessibilityRole="button"
              accessibilityLabel="Open font family selector"
              onPress={() => toggleSection("fontFamily")}
            >
              <Text style={[styles.toolbarLabel, { color: colors.textMuted }]}>
                Font
              </Text>
              <Text
                style={[styles.toolbarValue, { color: colors.textPrimary }]}
              >
                {selectedFont.label}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.toolbarButton}
              accessibilityRole="button"
              accessibilityLabel="Open font weight selector"
              onPress={() => toggleSection("fontWeight")}
            >
              <Text style={[styles.toolbarLabel, { color: colors.textMuted }]}>
                Weight
              </Text>
              <Text
                style={[styles.toolbarValue, { color: colors.textPrimary }]}
              >
                {selectedWeight.label}
              </Text>
            </TouchableOpacity>
          </View>

          {openSection === "fontFamily" ? (
            <View style={styles.inlineOptions}>
              {FONT_FAMILIES.map((font) => (
                <TouchableOpacity
                  key={font.id}
                  style={[
                    styles.optionChip,
                    {
                      borderColor:
                        settings.fontFamily === font.id
                          ? colors.accentPurple
                          : colors.borderCard,
                      backgroundColor: colors.bgCard,
                    },
                  ]}
                  onPress={() => handleFontSelect(font.id)}
                >
                  <Text
                    style={[
                      styles.optionChipLabel,
                      { color: colors.textPrimary },
                    ]}
                  >
                    {font.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          ) : null}

          {openSection === "fontWeight" ? (
            <View style={styles.inlineOptions}>
              {FONT_WEIGHTS.map((weight) => (
                <TouchableOpacity
                  key={weight.id}
                  style={[
                    styles.optionChip,
                    {
                      borderColor:
                        settings.fontWeight === weight.id
                          ? colors.accentPurple
                          : colors.borderCard,
                      backgroundColor: colors.bgCard,
                    },
                  ]}
                  onPress={() => handleWeightSelect(weight.id)}
                >
                  <Text
                    style={[
                      styles.optionChipLabel,
                      { color: colors.textPrimary },
                    ]}
                  >
                    {weight.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          ) : null}
        </PreviewBg>
      </View>

      {/* Mode-specific controls */}
      {settings.mode === "preset" ? (
        <View style={styles.sectionBlock}>
          <TouchableOpacity
            style={styles.compactRow}
            accessibilityRole="button"
            accessibilityLabel="Open theme selector"
            onPress={() => toggleSection("theme")}
          >
            <View style={styles.compactTextWrap}>
              <Text style={[styles.rowLabel, { color: colors.textMuted }]}>
                Reading Theme
              </Text>
              <Text style={[styles.rowValue, { color: colors.textPrimary }]}>
                {selectedTheme.icon} {selectedTheme.label}
              </Text>
            </View>
            <Text style={[styles.chevron, { color: colors.textMuted }]}>
              {openSection === "theme" ? "▴" : "▾"}
            </Text>
          </TouchableOpacity>

          {openSection === "theme" ? (
            <View style={styles.optionStack}>
              {Object.values(READING_THEMES).map((theme) => {
                const active = settings.theme === theme.id;
                return (
                  <TouchableOpacity
                    key={theme.id}
                    style={[
                      styles.optionChip,
                      {
                        borderColor: active
                          ? colors.accentPurple
                          : colors.borderCard,
                        backgroundColor: colors.bgCard,
                      },
                    ]}
                    onPress={() => handleThemeSelect(theme.id)}
                  >
                    <Text
                      style={[
                        styles.optionChipLabel,
                        { color: colors.textPrimary },
                      ]}
                    >
                      {theme.icon} {theme.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          ) : null}
        </View>
      ) : null}

      {settings.mode === "custom" ? (
        <View style={styles.sectionBlock}>
          <Text style={[styles.sectionHeading, { color: colors.textMuted }]}>
            Background Type
          </Text>
          <View style={styles.toggleRow}>
            {[
              { id: "solid", label: "Solid Color" },
              { id: "gradient", label: "Gradient" },
            ].map((type) => {
              const active = settings.customBackgroundType === type.id;
              return (
                <TouchableOpacity
                  key={type.id}
                  style={[
                    styles.toggleBtn,
                    {
                      backgroundColor: active
                        ? colors.accentPurple
                        : colors.bgCard,
                      borderColor: active
                        ? colors.accentPurple
                        : colors.borderCard,
                    },
                  ]}
                  onPress={() =>
                    onUpdateSetting("customBackgroundType", type.id)
                  }
                >
                  <Text
                    style={[
                      styles.toggleBtnText,
                      { color: active ? colors.bgSurface : colors.textPrimary },
                    ]}
                  >
                    {type.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {settings.customBackgroundType === "solid" ? (
            <View style={styles.subBlock}>
              <Text
                style={[styles.sectionHeading, { color: colors.textMuted }]}
              >
                Background Color
              </Text>
              <ColorSwatchPicker
                value={settings.customSolidColor}
                onChange={(hex) => onUpdateSetting("customSolidColor", hex)}
                colors={colors}
              />
            </View>
          ) : (
            <View style={styles.subBlock}>
              <TouchableOpacity
                style={styles.collapsibleHeader}
                onPress={() => toggleSection("gradientColors")}
                accessibilityRole="button"
                accessibilityLabel="Toggle Gradient Colors section"
              >
                <Text
                  style={[
                    styles.sectionHeading,
                    { color: colors.textMuted, marginBottom: 0 },
                  ]}
                >
                  Gradient Colors
                </Text>
                <Text style={[styles.chevron, { color: colors.textMuted }]}>
                  {openSection === "gradientColors" ? "▴" : "▾"}
                </Text>
              </TouchableOpacity>
              {openSection === "gradientColors" ? (
                <View style={{ marginTop: spacing.sm }}>
                  <GradientStopsEditor
                    stops={settings.customGradientColors}
                    onChange={(next) =>
                      onUpdateSetting("customGradientColors", next)
                    }
                    colors={colors}
                  />
                </View>
              ) : null}

              <TouchableOpacity
                style={[styles.collapsibleHeader, { marginTop: spacing.md }]}
                onPress={() => toggleSection("gradientDirection")}
                accessibilityRole="button"
                accessibilityLabel="Toggle Gradient Direction section"
              >
                <Text
                  style={[
                    styles.sectionHeading,
                    { color: colors.textMuted, marginBottom: 0 },
                  ]}
                >
                  Gradient Direction
                </Text>
                <Text style={[styles.chevron, { color: colors.textMuted }]}>
                  {openSection === "gradientDirection" ? "▴" : "▾"}
                </Text>
              </TouchableOpacity>
              {openSection === "gradientDirection" ? (
                <GradientDirectionWheel
                  angle={settings.customGradientAngle}
                  onChange={(angle) =>
                    onUpdateSetting("customGradientAngle", angle)
                  }
                  colors={colors}
                />
              ) : null}

              {showSaveInput ? (
                <View style={styles.saveGradientRow}>
                  <TextInput
                    value={saveNameDraft}
                    onChangeText={setSaveNameDraft}
                    placeholder="Name this gradient"
                    placeholderTextColor={colors.textFaint}
                    style={[
                      styles.saveGradientInput,
                      {
                        color: colors.textPrimary,
                        borderColor: colors.borderCard,
                        backgroundColor: colors.bgCard,
                      },
                    ]}
                  />
                  <TouchableOpacity
                    style={[
                      styles.saveGradientBtn,
                      { backgroundColor: colors.accentPurple },
                    ]}
                    onPress={() => {
                      onSaveCurrentGradient?.(saveNameDraft);
                      setSaveNameDraft("");
                      setShowSaveInput(false);
                    }}
                  >
                    <Text
                      style={[
                        styles.saveGradientBtnText,
                        { color: colors.bgSurface },
                      ]}
                    >
                      Save
                    </Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <TouchableOpacity
                  style={[
                    styles.toggleBtn,
                    { borderColor: colors.accentPurple, marginTop: spacing.sm },
                  ]}
                  onPress={() => {
                    setSaveNameDraft(
                      `My Gradient ${(savedGradients?.length || 0) + 1}`,
                    );
                    setShowSaveInput(true);
                  }}
                >
                  <Text
                    style={[
                      styles.toggleBtnText,
                      { color: colors.accentPurple },
                    ]}
                  >
                    + Save Current Gradient
                  </Text>
                </TouchableOpacity>
              )}

              {savedGradients?.length > 0 ? (
                <View style={styles.myGradientsBlock}>
                  <Text
                    style={[
                      styles.sectionHeading,
                      { color: colors.textMuted, marginTop: spacing.md },
                    ]}
                  >
                    My Gradients
                  </Text>
                  {savedGradients.map((gradient) => {
                    const points = angleToGradientPoints(gradient.angle);
                    const isRenaming = renamingId === gradient.id;
                    return (
                      <View
                        key={gradient.id}
                        style={[
                          styles.savedGradientRow,
                          { borderColor: colors.borderCard },
                        ]}
                      >
                        <TouchableOpacity
                          style={styles.savedGradientSwatchWrap}
                          onPress={() => onApplySavedGradient?.(gradient)}
                          accessibilityRole="button"
                          accessibilityLabel={`Apply gradient ${gradient.name}`}
                        >
                          <LinearGradient
                            colors={gradient.colors}
                            start={points.start}
                            end={points.end}
                            style={styles.savedGradientSwatch}
                          />
                        </TouchableOpacity>

                        {isRenaming ? (
                          <TextInput
                            value={renameDraft}
                            onChangeText={setRenameDraft}
                            autoFocus
                            onBlur={() => {
                              onRenameSavedGradient?.(gradient.id, renameDraft);
                              setRenamingId(null);
                            }}
                            onSubmitEditing={() => {
                              onRenameSavedGradient?.(gradient.id, renameDraft);
                              setRenamingId(null);
                            }}
                            style={[
                              styles.savedGradientNameInput,
                              {
                                color: colors.textPrimary,
                                borderColor: colors.borderCard,
                              },
                            ]}
                          />
                        ) : (
                          <TouchableOpacity
                            style={styles.savedGradientNameWrap}
                            onPress={() => onApplySavedGradient?.(gradient)}
                            onLongPress={() => {
                              setRenamingId(gradient.id);
                              setRenameDraft(gradient.name);
                            }}
                          >
                            <Text
                              style={[
                                styles.savedGradientName,
                                { color: colors.textPrimary },
                              ]}
                              numberOfLines={1}
                            >
                              {gradient.name}
                            </Text>
                          </TouchableOpacity>
                        )}

                        <TouchableOpacity
                          onPress={() => onDeleteSavedGradient?.(gradient.id)}
                          style={styles.savedGradientDeleteBtn}
                          accessibilityRole="button"
                          accessibilityLabel={`Delete gradient ${gradient.name}`}
                        >
                          <Text
                            style={[
                              styles.savedGradientDeleteText,
                              { color: colors.danger },
                            ]}
                          >
                            ✕
                          </Text>
                        </TouchableOpacity>
                      </View>
                    );
                  })}
                </View>
              ) : null}
            </View>
          )}

          <View style={styles.subBlock}>
            <TouchableOpacity
              style={styles.collapsibleHeader}
              onPress={() => toggleSection("textColor")}
              accessibilityRole="button"
              accessibilityLabel="Toggle Text Color section"
            >
              <Text
                style={[
                  styles.sectionHeading,
                  { color: colors.textMuted, marginBottom: 0 },
                ]}
              >
                Text Color
              </Text>
              <Text style={[styles.chevron, { color: colors.textMuted }]}>
                {openSection === "textColor" ? "▴" : "▾"}
              </Text>
            </TouchableOpacity>
            {openSection === "textColor" ? (
              <View style={{ marginTop: spacing.sm }}>
                <ColorSwatchPicker
                  value={settings.customTextColor}
                  onChange={(hex) => onUpdateSetting("customTextColor", hex)}
                  colors={colors}
                />
                {!textIsReadable ? (
                  <View
                    style={[
                      styles.contrastWarning,
                      {
                        backgroundColor: colors.dangerBg,
                        borderColor: colors.dangerBorder,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.contrastWarningText,
                        { color: colors.danger },
                      ]}
                    >
                      Low contrast — this text may be hard to read.
                    </Text>
                    <TouchableOpacity
                      onPress={() =>
                        onUpdateSetting(
                          "customTextColor",
                          getReadableTextColor(contrastBaseHex),
                        )
                      }
                    >
                      <Text
                        style={[
                          styles.contrastFixText,
                          { color: colors.accentPurple },
                        ]}
                      >
                        Auto-fix
                      </Text>
                    </TouchableOpacity>
                  </View>
                ) : null}
              </View>
            ) : null}
          </View>
        </View>
      ) : null}

      {settings.mode === "image" ? (
        <View style={styles.sectionBlock}>
          <Text style={[styles.sectionHeading, { color: colors.textMuted }]}>
            Background Image
          </Text>

          {settings.backgroundImageUri ? (
            <View style={styles.backgroundPanel}>
              <View style={styles.backgroundMeta}>
                <Image
                  source={{ uri: settings.backgroundImageUri }}
                  style={styles.thumb}
                />
                <View style={styles.backgroundMetaText}>
                  <Text
                    style={[
                      styles.backgroundMetaLabel,
                      { color: colors.textPrimary },
                    ]}
                  >
                    Selected background
                  </Text>
                  <Text
                    style={[
                      styles.backgroundMetaName,
                      { color: colors.textMuted },
                    ]}
                    numberOfLines={1}
                  >
                    {getFileName(settings.backgroundImageUri)}
                  </Text>
                </View>
              </View>
              <View style={styles.actionRow}>
                <TouchableOpacity
                  style={[
                    styles.inlineAction,
                    {
                      borderColor: colors.borderCard,
                      backgroundColor: colors.bgCard,
                    },
                  ]}
                  onPress={() => onSelectBackgroundImage()}
                >
                  <Text
                    style={[
                      styles.inlineActionText,
                      { color: colors.textPrimary },
                    ]}
                  >
                    Change Image
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.inlineAction,
                    {
                      borderColor: colors.borderCard,
                      backgroundColor: colors.bgCard,
                    },
                  ]}
                  onPress={() => onRemoveBackgroundImage()}
                >
                  <Text
                    style={[
                      styles.inlineActionText,
                      { color: colors.textPrimary },
                    ]}
                  >
                    Remove Image
                  </Text>
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                style={styles.compactRow}
                accessibilityRole="button"
                accessibilityLabel="Open image fit selector"
                onPress={() => toggleSection("imageFit")}
              >
                <View style={styles.compactTextWrap}>
                  <Text style={[styles.rowLabel, { color: colors.textMuted }]}>
                    Image Fit
                  </Text>
                  <Text
                    style={[styles.rowValue, { color: colors.textPrimary }]}
                  >
                    {selectedFit.label}
                  </Text>
                </View>
                <Text style={[styles.chevron, { color: colors.textMuted }]}>
                  {openSection === "imageFit" ? "▴" : "▾"}
                </Text>
              </TouchableOpacity>

              {openSection === "imageFit" ? (
                <View style={styles.optionStack}>
                  {IMAGE_FITS.map((fit) => (
                    <TouchableOpacity
                      key={fit.id}
                      style={[
                        styles.optionChip,
                        {
                          borderColor:
                            settings.backgroundImageFit === fit.id
                              ? colors.accentPurple
                              : colors.borderCard,
                          backgroundColor: colors.bgCard,
                        },
                      ]}
                      onPress={() => handleFitSelect(fit.id)}
                    >
                      <Text
                        style={[
                          styles.optionChipLabel,
                          { color: colors.textPrimary },
                        ]}
                      >
                        {fit.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              ) : null}

              <View style={styles.sliderBlock}>
                <View style={styles.sliderLabelRow}>
                  <Text
                    style={[styles.sliderLabel, { color: colors.textMuted }]}
                  >
                    Image Transparency
                  </Text>
                  <Text
                    style={[styles.sliderValue, { color: colors.textPrimary }]}
                  >
                    {Math.round(settings.backgroundOpacity * 100)}%
                  </Text>
                </View>
                <Slider
                  minimumValue={0}
                  maximumValue={1}
                  value={settings.backgroundOpacity}
                  onValueChange={(v) => onUpdateSetting("backgroundOpacity", v)}
                  minimumTrackTintColor={colors.accentPurple}
                  maximumTrackTintColor={colors.borderCard}
                  thumbTintColor={colors.accentPurple}
                />
              </View>

              <View style={styles.sliderBlock}>
                <View style={styles.sliderLabelRow}>
                  <Text
                    style={[styles.sliderLabel, { color: colors.textMuted }]}
                  >
                    Blur
                  </Text>
                  <Text
                    style={[styles.sliderValue, { color: colors.textPrimary }]}
                  >
                    {settings.backgroundBlur === 0
                      ? "None"
                      : Math.round(settings.backgroundBlur)}
                  </Text>
                </View>
                <Slider
                  minimumValue={0}
                  maximumValue={20}
                  step={1}
                  value={settings.backgroundBlur}
                  onValueChange={(v) => onUpdateSetting("backgroundBlur", v)}
                  minimumTrackTintColor={colors.accentPurple}
                  maximumTrackTintColor={colors.borderCard}
                  thumbTintColor={colors.accentPurple}
                />
              </View>

              <View style={styles.sliderBlock}>
                <View style={styles.sliderLabelRow}>
                  <Text
                    style={[styles.sliderLabel, { color: colors.textMuted }]}
                  >
                    Dark Overlay
                  </Text>
                  <Text
                    style={[styles.sliderValue, { color: colors.textPrimary }]}
                  >
                    {Math.round(settings.darkOverlay * 100)}%
                  </Text>
                </View>
                <Slider
                  minimumValue={0}
                  maximumValue={0.8}
                  value={settings.darkOverlay}
                  onValueChange={(v) => onUpdateSetting("darkOverlay", v)}
                  minimumTrackTintColor={colors.accentPurple}
                  maximumTrackTintColor={colors.borderCard}
                  thumbTintColor={colors.accentPurple}
                />
              </View>
            </View>
          ) : (
            <TouchableOpacity
              style={[
                styles.chooseImageCard,
                {
                  borderColor: colors.borderCard,
                  backgroundColor: colors.bgCard,
                },
              ]}
              accessibilityRole="button"
              accessibilityLabel="Choose a background image"
              onPress={() => onSelectBackgroundImage()}
            >
              <Text style={styles.chooseImageIcon}>🖼️</Text>
              <View style={styles.chooseImageTextWrap}>
                <Text
                  style={[
                    styles.chooseImageTitle,
                    { color: colors.textPrimary },
                  ]}
                >
                  Choose Image
                </Text>
                <Text
                  style={[styles.chooseImageHint, { color: colors.textMuted }]}
                >
                  Pick a photo from your device to use behind your lyrics.
                </Text>
              </View>
            </TouchableOpacity>
          )}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  collapsibleHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  saveGradientRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: spacing.sm,
  },
  saveGradientInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    fontSize: 13,
  },
  saveGradientBtn: {
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    justifyContent: "center",
  },
  saveGradientBtnText: {
    fontSize: 13,
    fontWeight: "700",
  },
  myGradientsBlock: {
    marginTop: spacing.sm,
  },
  savedGradientRow: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: radius.md,
    padding: 6,
    marginBottom: 8,
    gap: 8,
  },
  savedGradientSwatchWrap: {
    borderRadius: radius.sm,
    overflow: "hidden",
  },
  savedGradientSwatch: {
    width: 36,
    height: 36,
    borderRadius: radius.sm,
  },
  savedGradientNameWrap: {
    flex: 1,
  },
  savedGradientName: {
    fontSize: 13,
    fontWeight: "600",
  },
  savedGradientNameInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    fontSize: 13,
  },
  savedGradientDeleteBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  savedGradientDeleteText: {
    fontSize: 15,
    fontWeight: "700",
  },
  container: {},
  modeRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: spacing.md,
  },
  modeTab: {
    flex: 1,
    borderWidth: 1,
    borderRadius: radius.lg,
    paddingVertical: spacing.sm,
    alignItems: "center",
  },
  modeTabIcon: { fontSize: 16, marginBottom: 2 },
  modeTabLabel: { fontSize: 10, fontWeight: "700", textAlign: "center" },
  sectionBlock: { marginBottom: spacing.md },
  subBlock: { marginBottom: spacing.md },
  compactRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderWidth: 1,
    borderColor: "rgba(128,128,128,0.18)",
    borderRadius: radius.lg,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    marginBottom: spacing.sm,
  },
  compactTextWrap: { flex: 1 },
  rowLabel: {
    fontSize: 11,
    textTransform: "uppercase",
    fontWeight: "700",
    letterSpacing: 1,
  },
  rowValue: { fontSize: 13, fontWeight: "600", marginTop: 2 },
  chevron: { fontSize: 16, fontWeight: "700" },
  optionStack: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: spacing.sm,
  },
  optionChip: {
    borderWidth: 1,
    borderRadius: 999,
    paddingVertical: 6,
    paddingHorizontal: 10,
    marginBottom: 6,
  },
  optionChipLabel: { fontSize: 12, fontWeight: "700" },
  toggleRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: spacing.md,
  },
  toggleBtn: {
    flex: 1,
    borderWidth: 1,
    borderRadius: radius.lg,
    paddingVertical: spacing.sm,
    alignItems: "center",
  },
  toggleBtnText: { fontSize: 12, fontWeight: "700" },
  previewCard: {
    borderWidth: 1,
    borderRadius: radius.xl,
    height: 260,
    overflow: "hidden",
    position: "relative",
    marginBottom: spacing.md,
  },
  previewFill: {
    flex: 1,
  },
  previewBody: {
    flex: 1,
    padding: spacing.lg,
    justifyContent: "center",
    paddingBottom: spacing.xl,
  },
  previewTitle: { fontSize: 20, fontWeight: "700", marginBottom: spacing.sm },
  previewSubtitle: { fontSize: 14, marginBottom: spacing.sm },
  previewText: { fontSize: 16, lineHeight: 24 },
  previewToolbar: {
    flexDirection: "row",
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.18)",
    padding: spacing.sm,
    gap: 8,
  },
  toolbarButton: {
    flex: 1,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
    backgroundColor: "rgba(255,255,255,0.12)",
  },
  toolbarLabel: {
    fontSize: 10,
    textTransform: "uppercase",
    fontWeight: "700",
    letterSpacing: 0.8,
  },
  toolbarValue: { fontSize: 12, fontWeight: "700", marginTop: 2 },
  inlineOptions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    paddingHorizontal: spacing.sm,
    paddingBottom: spacing.sm,
  },
  sectionHeading: {
    fontSize: 12,
    textTransform: "uppercase",
    fontWeight: "700",
    letterSpacing: 1,
    marginBottom: spacing.sm,
  },
  chooseImageCard: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderStyle: "dashed",
    borderRadius: radius.lg,
    padding: spacing.md,
    gap: spacing.sm,
  },
  chooseImageIcon: {
    fontSize: 28,
  },
  chooseImageTextWrap: {
    flex: 1,
  },
  chooseImageTitle: {
    fontSize: 14,
    fontWeight: "700",
    marginBottom: 2,
  },
  chooseImageHint: {
    fontSize: 12,
    lineHeight: 16,
  },
  backgroundPanel: {
    gap: 8,
  },
  backgroundMeta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: spacing.xs,
  },
  thumb: {
    width: 34,
    height: 34,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.25)",
  },
  backgroundMetaText: { flex: 1 },
  backgroundMetaLabel: { fontSize: 12, fontWeight: "700" },
  backgroundMetaName: { fontSize: 11, marginTop: 2 },
  actionRow: {
    flexDirection: "row",
    gap: 8,
  },
  inlineAction: {
    borderWidth: 1,
    borderRadius: radius.md,
    paddingVertical: 7,
    paddingHorizontal: spacing.sm,
    flex: 1,
    alignItems: "center",
  },
  inlineActionText: { fontSize: 12, fontWeight: "700" },
  sliderBlock: { marginTop: spacing.sm },
  sliderLabelRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 2,
  },
  sliderLabel: { fontSize: 11, fontWeight: "700", textTransform: "uppercase" },
  sliderValue: { fontSize: 12, fontWeight: "700" },
  contrastWarning: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: radius.md,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    marginTop: spacing.sm,
  },
  contrastWarningText: { fontSize: 12, fontWeight: "600", flex: 1 },
  contrastFixText: { fontSize: 12, fontWeight: "800", marginLeft: spacing.sm },
});
