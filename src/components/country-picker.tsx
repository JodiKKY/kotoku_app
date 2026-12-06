import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useMemo, useState } from "react";
import { FlatList, Modal, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { colors, layout } from "@/constants/kotoku-theme";
import { countries, getCountry } from "@/constants/countries";

export function CountryPicker({
  value,
  onChange,
}: {
  value?: string;
  onChange: (code: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const current = getCountry(value);

  const results = useMemo(() => {
    const q = search.trim().toLowerCase().replace("+", "");
    if (!q) return countries;
    return countries.filter(
      (c) => c.name.toLowerCase().includes(q) || c.dial.startsWith(q) || c.code.toLowerCase() === q,
    );
  }, [search]);

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Choose country code"
        onPress={() => setOpen(true)}
        style={({ pressed }) => [styles.field, pressed && { opacity: 0.7 }]}
      >
        <Text style={styles.fieldText}>
          {current ? `${current.flag}  ${current.name}  +${current.dial}` : "Choose a country"}
        </Text>
        <MaterialCommunityIcons name="chevron-down" size={22} color={colors.inkSoft} />
      </Pressable>

      <Modal visible={open} animationType="slide" onRequestClose={() => setOpen(false)}>
        <SafeAreaView style={styles.safe}>
          <View style={styles.header}>
            <TextInput
              autoFocus
              value={search}
              onChangeText={setSearch}
              placeholder="Search country or code"
              placeholderTextColor={colors.inkSoft}
              style={styles.search}
            />
            <Pressable onPress={() => setOpen(false)} hitSlop={10}>
              <Text style={styles.cancel}>Cancel</Text>
            </Pressable>
          </View>
          <FlatList
            data={results}
            keyExtractor={(c) => c.code}
            keyboardShouldPersistTaps="handled"
            renderItem={({ item }) => (
              <Pressable
                onPress={() => {
                  onChange(item.code);
                  setOpen(false);
                  setSearch("");
                }}
                style={({ pressed }) => [styles.row, pressed && { opacity: 0.6 }]}
              >
                <Text style={styles.flag}>{item.flag}</Text>
                <Text style={styles.name}>{item.name}</Text>
                <Text style={styles.dial}>+{item.dial}</Text>
              </Pressable>
            )}
          />
        </SafeAreaView>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  field: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 14,
    borderRadius: 14,
    backgroundColor: colors.white,
  },
  fieldText: { fontSize: 16, color: colors.ink },
  safe: { flex: 1, backgroundColor: colors.screen },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: layout.screenPadding,
  },
  search: {
    flex: 1,
    padding: 12,
    borderRadius: 12,
    fontSize: 16,
    backgroundColor: colors.white,
    color: colors.ink,
  },
  cancel: { fontSize: 16, color: colors.forest, fontWeight: "600" },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: layout.screenPadding,
    paddingVertical: 12,
  },
  flag: { fontSize: 24 },
  name: { flex: 1, fontSize: 16, color: colors.ink },
  dial: { fontSize: 15, color: colors.inkSoft },
});