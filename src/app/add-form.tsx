import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Switch, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { PrimaryButton, TextField } from "@/components/auth-ui";
import { CountryPicker } from "@/components/country-picker"; // adjust if your picker lives elsewhere
import { getTemplate, type TemplateField } from "@/constants/card-templates";
import { colors, layout } from "@/constants/kotoku-theme";
import { useAuth } from "@/lib/auth";
import { saveCard } from "@/lib/cards";

export default function AddFormScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { template: templateId, source } = useLocalSearchParams<{
    template: string;  
    source?: string;
  }>();
  const template = getTemplate(templateId);

  const [name, setName] = useState(template?.defaultName ?? "");

  // Start each field at its default, e.g. the contact card begins on Ghana
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      (template?.fields ?? [])
        .filter((f) => f.defaultValue)
        .map((f) => [f.key, f.defaultValue as string]),
    ),
  );
  const [locked, setLocked] = useState(false); // keep the card's details hidden until unlocked
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);

  if (!template) {
    return (
      <SafeAreaView style={styles.safe}>
        <Text style={styles.subtitle}>That template wasn't found.</Text>
      </SafeAreaView>
    );
  }

  // Runs on every keystroke: digits only, then the template's format, then the length limit
  function setField(field: TemplateField, text: string) {
    let next = field.digitsOnly ? text.replace(/\D/g, "") : text;
    if (field.format) next = field.format(next);
    if (field.maxLength) next = next.slice(0, field.maxLength);
    setValues((prev) => ({ ...prev, [field.key]: next }));
  }

  function validate(field: TemplateField): string | undefined {
    const value = (values[field.key] ?? "").trim();
    if (field.required && !value) {
      return field.kind === "country" ? "Choose a country." : `${field.label} is required.`;
    }
    if (!value) return undefined; // optional and empty is fine
    if (field.digitsOnly && field.maxLength && value.length !== field.maxLength) {
      return `Enter ${field.maxLength} digits.`;
    }
    return field.validate?.(value) ?? undefined; // the template's own rule
  }

  const nameError =
    submitted && name.trim().length < 2 ? "Give your card a name." : undefined;

  async function onSave() {
    if (saving || !user || !template) return;
    setSubmitted(true);

    const hasErrors =
      name.trim().length < 2 || template.fields.some((f) => validate(f) !== undefined);
    if (hasErrors) return;

    // Keep only the fields that were filled in
    const clean = Object.fromEntries(
      template.fields
        .map((f) => [f.key, (values[f.key] ?? "").trim()] as const)
        .filter(([, v]) => v.length > 0),
    );

    try {
      setSaving(true);
      await saveCard(user.uid, {
        label: name.trim(),
        number: template.summary(clean),
        type: template.type,
        template: template.id,
        fields: clean,
        locked,
        source: source === "upload" || source === "scan" ? source : "manual",
      });
      router.dismissAll(); // back to the wallet
    } catch (e) {
      console.warn("Could not save card", e);
      Alert.alert("Couldn't save", "Please check your connection and try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      <View style={styles.topBar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Go back"
          hitSlop={10}
          onPress={() => router.back()}
          style={({ pressed }) => [styles.back, pressed && styles.pressed]}
        >
          <MaterialCommunityIcons name="chevron-left" size={28} color={colors.forest} />
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.title}>{template.name}</Text>
        <Text style={styles.subtitle}>{template.description}</Text>

        {template.note && (
          <View style={styles.note}>
            <MaterialCommunityIcons name="shield-check-outline" size={18} color={colors.forest} />
            <Text style={styles.noteText}>{template.note}</Text>
          </View>
        )}

        <View style={styles.form}>
          <TextField
            label="Card name"
            placeholder={template.namePlaceholder}
            value={name}
            onChangeText={setName}
            error={nameError}
            autoCapitalize="words"
            returnKeyType="next"
          />

          {template.fields.map((field) => {
            const label = field.required ? field.label : `${field.label} (optional)`;
            const error = submitted ? validate(field) : undefined;

            // Country field: a picker instead of a text box
            if (field.kind === "country") {
              return (
                <View key={field.key} style={styles.pickerWrap}>
                  <Text style={styles.fieldLabel}>{label}</Text>
                  <CountryPicker
                    value={values[field.key]}
                    onChange={(code) => setValues((prev) => ({ ...prev, [field.key]: code }))}
                  />
                  {error ? <Text style={styles.error}>{error}</Text> : null}
                </View>
              );
            }

            return (
              <TextField
                key={field.key}
                label={label}
                placeholder={field.placeholder}
                value={values[field.key] ?? ""}
                onChangeText={(text) => setField(field, text)}
                error={error}
                keyboardType={field.keyboard ?? "default"}
                autoCapitalize={field.capitalize ?? "sentences"}
                autoCorrect={false}
                secureTextEntry={field.secret}
                multiline={field.multiline}
                returnKeyType={field.multiline ? "default" : "next"}
              />
            );
          })}

          {/* Lock: the card's details stay hidden until the person unlocks them */}
          <View style={styles.lockRow}>
            <MaterialCommunityIcons name="lock-outline" size={22} color={colors.forest} />
            <View style={styles.lockText}>
              <Text style={styles.lockTitle}>Keep this card locked</Text>
              <Text style={styles.lockSub}>
                Its details stay hidden until you unlock them with Face ID, fingerprint or your
                phone passcode.
              </Text>
            </View>
            <Switch
              value={locked}
              onValueChange={setLocked}
              trackColor={{ false: colors.inkFaint, true: colors.forest }}
              thumbColor="#FFFFFF"
              accessibilityLabel="Keep this card locked"
            />
          </View>

          <PrimaryButton label="Save to wallet" onPress={onSave} loading={saving} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.screen },
  topBar: { paddingHorizontal: layout.screenPadding - 8, paddingTop: 4 },
  back: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  content: { paddingHorizontal: layout.screenPadding, paddingTop: 8, paddingBottom: 40 },
  title: { fontSize: 34, fontWeight: "700", letterSpacing: -0.8, color: colors.forest },
  subtitle: { marginTop: 4, fontSize: 15, color: colors.inkSoft },
  note: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 16,
    padding: 12,
    borderRadius: 14,
    borderCurve: "continuous",
    backgroundColor: colors.mint,
  },
  noteText: { flex: 1, fontSize: 13, color: colors.forest },
  form: { marginTop: 24, gap: 16 },
  pickerWrap: { gap: 6 },
  fieldLabel: { fontSize: 14, fontWeight: "600", color: colors.forest },
  error: { fontSize: 13, color: colors.danger },
  lockRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderRadius: 16,
    borderCurve: "continuous",
    backgroundColor: colors.white,
  },
  lockText: { flex: 1 },
  lockTitle: { fontSize: 15, fontWeight: "600", color: colors.forest },
  lockSub: { marginTop: 2, fontSize: 12.5, lineHeight: 17, color: colors.inkSoft },
  pressed: { opacity: 0.7 },
});