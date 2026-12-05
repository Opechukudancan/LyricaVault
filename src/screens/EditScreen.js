import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
} from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-aware-scroll-view";
import { useTheme } from "../ThemeContext";
import { spacing, radius } from "../styles/theme";
import { AppButton, FieldLabel } from "../components";
import { parseKeywords, swapItems, nextLabel, makeSection } from "../utils";
import { SECTION_TYPES } from "../constants";

export default function EditScreen({ song, onSave, onCancel }) {
  const { colors } = useTheme();
  const [form, setForm] = useState(song);
  const [kwInput, setKwInput] = useState(song.keywords?.join(", ") || "");

  const updateField = (field, val) => setForm((f) => ({ ...f, [field]: val }));

  const updateSection = (i, field, val) =>
    setForm((f) => {
      const sections = [...f.sections];
      sections[i] = { ...sections[i], [field]: val };
      return { ...f, sections };
    });

  const addSection = () =>
    setForm((f) => {
      const type = "verse";
      const label = nextLabel(f.sections, type);
      return { ...f, sections: [...f.sections, makeSection(type, label)] };
    });

  const removeSection = (i) => {
    if (form.sections.length <= 1) {
      Alert.alert("Cannot remove", "A song must have at least one section.");
      return;
    }
    setForm((f) => ({
      ...f,
      sections: f.sections.filter((_, idx) => idx !== i),
    }));
  };

  const moveSection = (i, dir) => {
    const j = i + dir;
    if (j < 0 || j >= form.sections.length) return;
    setForm((f) => ({ ...f, sections: swapItems(f.sections, i, j) }));
  };

  const duplicateSection = (i) =>
    setForm((f) => {
      const source = f.sections[i];
      if (!source) return f;
      const label = nextLabel(f.sections, source.type);
      const duplicate = {
        ...makeSection(source.type, label),
        text: source.text,
      };
      const sections = [...f.sections];
      sections.splice(i + 1, 0, duplicate);
      return { ...f, sections };
    });

  const changeType = (i, newType) =>
    setForm((f) => {
      const sections = [...f.sections];
      const label = nextLabel(
        sections.filter((_, idx) => idx !== i),
        newType,
      );
      sections[i] = { ...sections[i], type: newType, label };
      return { ...f, sections };
    });

  const handleSave = () => {
    if (!form.title.trim()) {
      Alert.alert("Missing title", "Please enter a song title.");
      return;
    }
    onSave({ ...form, keywords: parseKeywords(kwInput) });
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.bgBase }]}>
      {/* Action bar */}
      <View
        style={[styles.actionBar, { borderBottomColor: colors.borderSubtle }]}
      >
        <AppButton
          label="Cancel"
          onPress={onCancel}
          variant="secondary"
          style={styles.btnFlex1}
        />
        <AppButton
          label="💾  Save Song"
          onPress={handleSave}
          variant="primary"
          style={styles.btnFlex2}
        />
      </View>

      {/* Scrollable form — auto scrolls to focused input */}
      <KeyboardAwareScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        enableOnAndroid={true}
        enableAutomaticScroll={true}
        extraScrollHeight={100}
        extraHeight={100}
      >
        <FieldLabel>Song Title</FieldLabel>
        <TextInput
          style={[
            styles.input,
            {
              backgroundColor: colors.bgCard,
              borderColor: colors.borderCard,
              color: colors.textPrimary,
            },
          ]}
          value={form.title}
          onChangeText={(v) => updateField("title", v)}
          placeholder="e.g. Amazing Grace"
          placeholderTextColor={colors.textMuted}
        />

        <FieldLabel>Artist</FieldLabel>
        <TextInput
          style={[
            styles.input,
            {
              backgroundColor: colors.bgCard,
              borderColor: colors.borderCard,
              color: colors.textPrimary,
            },
          ]}
          value={form.artist || ""}
          onChangeText={(v) => updateField("artist", v)}
          placeholder="e.g. John Newton"
          placeholderTextColor={colors.textMuted}
        />

        <FieldLabel>Keywords (comma-separated)</FieldLabel>
        <TextInput
          style={[
            styles.input,
            {
              backgroundColor: colors.bgCard,
              borderColor: colors.borderCard,
              color: colors.textPrimary,
              marginBottom: spacing.xl,
            },
          ]}
          value={kwInput}
          onChangeText={setKwInput}
          placeholder="e.g. grace, faith, hope"
          placeholderTextColor={colors.textMuted}
        />

        {/* Sections */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionHeading, { color: colors.accentPurple }]}>
            Sections
          </Text>
          <TouchableOpacity
            onPress={addSection}
            style={[
              styles.addBtn,
              {
                backgroundColor: colors.bgCard,
                borderColor: colors.borderAccent,
              },
            ]}
          >
            <Text style={[styles.addBtnText, { color: colors.accentPurple }]}>
              + Add Section
            </Text>
          </TouchableOpacity>
        </View>

        {form.sections.map((sec, i) => (
          <SectionBlock
            key={sec.id}
            section={sec}
            index={i}
            total={form.sections.length}
            colors={colors}
            onChange={updateSection}
            onChangeType={changeType}
            onMove={moveSection}
            onDuplicate={duplicateSection}
            onRemove={removeSection}
          />
        ))}

        <View style={{ height: 60 }} />
      </KeyboardAwareScrollView>
    </View>
  );
}

function SectionBlock({
  section,
  index,
  total,
  colors,
  onChange,
  onChangeType,
  onMove,
  onDuplicate,
  onRemove,
}) {
  return (
    <View
      style={[
        styles.sectionBlock,
        {
          backgroundColor: colors.bgSurface,
          borderColor: colors.borderCard,
        },
      ]}
    >
      <View style={styles.controlRow}>
        <TouchableOpacity
          style={[
            styles.typePicker,
            {
              backgroundColor: colors.bgCard,
              borderColor: colors.borderCard,
            },
          ]}
          onPress={() => {
            const idx = SECTION_TYPES.indexOf(section.type);
            const next = SECTION_TYPES[(idx + 1) % SECTION_TYPES.length];
            onChangeType(index, next);
          }}
        >
          <Text style={[styles.typePickerText, { color: colors.accentPurple }]}>
            {section.type} ▾
          </Text>
        </TouchableOpacity>

        <TextInput
          style={[
            styles.input,
            styles.labelInput,
            {
              backgroundColor: colors.bgCard,
              borderColor: colors.borderCard,
              color: colors.textPrimary,
            },
          ]}
          value={section.label}
          onChangeText={(v) => onChange(index, "label", v)}
          placeholder="Label"
          placeholderTextColor={colors.textMuted}
        />

        <TouchableOpacity
          onPress={() => onMove(index, -1)}
          disabled={index === 0}
          style={[styles.miniBtn, { backgroundColor: colors.bgCard }]}
        >
          <Text style={[styles.miniBtnText, { color: colors.textMuted }]}>
            ↑
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => onMove(index, 1)}
          disabled={index === total - 1}
          style={[styles.miniBtn, { backgroundColor: colors.bgCard }]}
        >
          <Text style={[styles.miniBtnText, { color: colors.textMuted }]}>
            ↓
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => onDuplicate(index)}
          style={[styles.miniBtn, { backgroundColor: colors.bgCard }]}
          accessibilityRole="button"
          accessibilityLabel="Duplicate section"
        >
          <Text style={[styles.miniBtnText, { color: colors.accentPurple }]}>
            ⧉
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => onRemove(index)}
          style={[styles.miniBtn, { backgroundColor: colors.dangerBg }]}
        >
          <Text style={[styles.miniBtnText, { color: colors.danger }]}>✕</Text>
        </TouchableOpacity>
      </View>

      <TextInput
        style={[
          styles.input,
          styles.textarea,
          {
            backgroundColor: colors.bgCard,
            borderColor: colors.borderCard,
            color: colors.textPrimary,
          },
        ]}
        value={section.text}
        onChangeText={(v) => onChange(index, "text", v)}
        placeholder="Type lyrics here… (each line on a new line)"
        placeholderTextColor={colors.textMuted}
        multiline
        numberOfLines={5}
        textAlignVertical="top"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  actionBar: {
    flexDirection: "row",
    gap: 8,
    padding: spacing.lg,
    borderBottomWidth: 0.5,
  },
  btnFlex1: { flex: 1 },
  btnFlex2: { flex: 2 },
  content: { padding: spacing.lg },
  input: {
    borderWidth: 0.5,
    borderRadius: radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    marginBottom: 10,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 10,
  },
  sectionHeading: { fontSize: 13, fontWeight: "700" },
  addBtn: {
    borderWidth: 0.5,
    borderRadius: 8,
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  addBtnText: { fontSize: 12, fontWeight: "700" },
  sectionBlock: {
    borderWidth: 0.5,
    borderRadius: radius.md,
    padding: 12,
    marginBottom: 10,
  },
  controlRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 8,
  },
  typePicker: {
    borderWidth: 0.5,
    borderRadius: 6,
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  typePickerText: { fontSize: 12, fontWeight: "700" },
  labelInput: { flex: 1, marginBottom: 0, paddingVertical: 8 },
  miniBtn: {
    width: 32,
    height: 32,
    borderRadius: 6,
    alignItems: "center",
    justifyContent: "center",
  },
  miniBtnText: { fontSize: 14 },
  textarea: { minHeight: 100, paddingTop: 10 },
});
