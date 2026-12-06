import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import type { PassType } from "@/components/pass-card";
import { templates } from "@/constants/card-templates";
import { colors, layout } from "@/constants/kotoku-theme";

const tint: Record<PassType, string> = {
  bank: colors.sage,
  id: colors.goldLight,
  reward: colors.mist,
};

export default function AddTemplateScreen() {
  const router = useRouter();
  const { source } = useLocalSearchParams<{ source?: string }>();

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

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.title}>What are you adding?</Text>
        <Text style={styles.subtitle}>Pick a template and we'll ask for the right details.</Text>

        <View style={styles.list}>
          {templates.map((t) => (
            <Pressable
              key={t.id}
              accessibilityRole="button"
              accessibilityLabel={`${t.name}. ${t.description}`}
              onPress={() =>
                router.push({
                  pathname: "/add-form",
                  params: { template: t.id, source: source ?? "manual" },
                })
              }
              style={({ pressed }) => [styles.card, pressed && styles.pressed]}
            >
              <View style={[styles.iconWrap, { backgroundColor: tint[t.type] }]}>
                <MaterialCommunityIcons name={t.icon} size={24} color={colors.forest} />
              </View>
              <View style={styles.cardText}>
                <Text style={styles.cardTitle}>{t.name}</Text>
                <Text style={styles.cardSub}>{t.description}</Text>
              </View>
              <MaterialCommunityIcons name="chevron-right" size={24} color={colors.inkSoft} />
            </Pressable>
          ))}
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
  list: { marginTop: 24, gap: 12 },
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 16,
    borderRadius: 20,
    borderCurve: "continuous",
    backgroundColor: colors.white,
  },
  iconWrap: {
    width: 48,
    height: 48,
    borderRadius: 14,
    borderCurve: "continuous",
    alignItems: "center",
    justifyContent: "center",
  },
  cardText: { flex: 1 },
  cardTitle: { fontSize: 17, fontWeight: "600", color: colors.ink },
  cardSub: { marginTop: 2, fontSize: 13, color: colors.inkSoft },
  pressed: { opacity: 0.7 },
});