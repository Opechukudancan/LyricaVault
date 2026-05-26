import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Alert,
} from "react-native";
import { colors, spacing, radius } from "../styles/theme";
import { AppButton, FieldLabel } from "../components";
import { parseKeywords, swapItems, nextLabel, makeSection } from "../utils";
import { SECTION_TYPES } from "../constants";

export default function EditScreen({ song, onSave, onCancel }) {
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
    <View style={styles.container}>
      {/* Action bar */}
      <View style={styles.actionBar}>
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

      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <FieldLabel>Song Title</FieldLabel>
        <TextInput
          style={styles.input}
          value={form.title}
          onChangeText={(v) => updateField("title", v)}
          placeholder="e.g. Amazing Grace"
          placeholderTextColor={colors.textMuted}
        />

        <FieldLabel>Artist</FieldLabel>
        <TextInput
          style={styles.input}
          value={form.artist || ""}
          onChangeText={(v) => updateField("artist", v)}
          placeholder="e.g. John Newton"
          placeholderTextColor={colors.textMuted}
        />

        <FieldLabel>Keywords (comma-separated)</FieldLabel>
        <TextInput
          style={[styles.input, { marginBottom: spacing.xl }]}
          value={kwInput}
          onChangeText={setKwInput}
          placeholder="e.g. grace, faith, hope"
          placeholderTextColor={colors.textMuted}
        />

        {/* Sections */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionHeading}>Sections</Text>
          <TouchableOpacity onPress={addSection} style={styles.addBtn}>
            <Text style={styles.addBtnText}>+ Add Section</Text>
          </TouchableOpacity>
        </View>

        {form.sections.map((sec, i) => (
          <SectionBlock
            key={sec.id}
            section={sec}
            index={i}
            total={form.sections.length}
            onChange={updateSection}
            onChangeType={changeType}
            onMove={moveSection}
            onRemove={removeSection}
          />
        ))}

        <View style={{ height: 40 }} />
      </ScrollView>
    </View>
  );
}

function SectionBlock({
  section,
  index,
  total,
  onChange,
  onChangeType,
  onMove,
  onRemove,
}) {
  return (
    <View style={styles.sectionBlock}>
      <View style={styles.controlRow}>
        <TouchableOpacity
          style={styles.typePicker}
          onPress={() => {
            const idx = SECTION_TYPES.indexOf(section.type);
            const next = SECTION_TYPES[(idx + 1) % SECTION_TYPES.length];
            onChangeType(index, next);
          }}
        >
          <Text style={styles.typePickerText}>{section.type} ▾</Text>
        </TouchableOpacity>

        <TextInput
          style={[styles.input, styles.labelInput]}
          value={section.label}
          onChangeText={(v) => onChange(index, "label", v)}
          placeholder="Label"
          placeholderTextColor={colors.textMuted}
        />

        <TouchableOpacity
          onPress={() => onMove(index, -1)}
          disabled={index === 0}
          style={styles.miniBtn}
        >
          <Text style={styles.miniBtnText}>↑</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => onMove(index, 1)}
          disabled={index === total - 1}
          style={styles.miniBtn}
        >
          <Text style={styles.miniBtnText}>↓</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => onRemove(index)}
          style={[styles.miniBtn, styles.miniBtnDanger]}
        >
          <Text style={styles.miniBtnText}>✕</Text>
        </TouchableOpacity>
      </View>

      <TextInput
        style={[styles.input, styles.textarea]}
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
  container: { flex: 1, backgroundColor: colors.bgBase },
  actionBar: {
    flexDirection: "row",
    gap: 8,
    padding: spacing.lg,
    borderBottomWidth: 0.5,
    borderBottomColor: colors.borderSubtle,
  },
  btnFlex1: { flex: 1 },
  btnFlex2: { flex: 2 },
  content: { padding: spacing.lg },
  input: {
    backgroundColor: colors.bgCard,
    borderWidth: 0.5,
    borderColor: colors.borderCard,
    borderRadius: radius.sm,
    color: colors.textPrimary,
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
  sectionHeading: {
    fontSize: 13,
    fontWeight: "700",
    color: colors.accentPurple,
  },
  addBtn: {
    backgroundColor: colors.bgCard,
    borderWidth: 0.5,
    borderColor: colors.borderAccent,
    borderRadius: 8,
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  addBtnText: {
    fontSize: 12,
    color: colors.accentPurple,
    fontWeight: "700",
  },
  sectionBlock: {
    backgroundColor: colors.bgSurface,
    borderWidth: 0.5,
    borderColor: colors.borderCard,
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
    backgroundColor: colors.bgCard,
    borderWidth: 0.5,
    borderColor: colors.borderCard,
    borderRadius: 6,
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  typePickerText: {
    color: colors.accentPurple,
    fontSize: 12,
    fontWeight: "700",
  },
  labelInput: { flex: 1, marginBottom: 0, paddingVertical: 8 },
  miniBtn: {
    width: 32,
    height: 32,
    backgroundColor: colors.bgCard,
    borderRadius: 6,
    alignItems: "center",
    justifyContent: "center",
  },
  miniBtnDanger: { backgroundColor: colors.dangerBg },
  miniBtnText: { color: colors.textMuted, fontSize: 14 },
  textarea: { minHeight: 100, paddingTop: 10 },
});
