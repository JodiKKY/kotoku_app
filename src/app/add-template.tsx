import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useRef } from "react";
import { Animated, Easing, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import type { PassType } from "@/components/pass-card";
import { templates } from "@/constants/card-templates";
import { layout } from "@/constants/kotoku-theme";
import { useTheme } from "@/lib/theme";

type Palette = ReturnType<typeof useTheme>["colors"];

const tintFor = (colors: Palette): Record<PassType, string> => ({
  bank: colors.sage,
  id: colors.goldLight,
  reward: colors.mist,
});

const typeLabel: Record<PassType, string> = {
  bank: "Bank",
  id: "ID",
  reward: "Reward",
};

type Template = (typeof templates)[number];

function TemplateCard({
  template,
  index,
  onPress,
}: {
  template: Template;
  index: number;
  onPress: () => void;
}) {
  const { colors, isDark } = useTheme();
  const tint = tintFor(colors);
  const enter = useRef(new Animated.Value(0)).current;
  const press = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.timing(enter, {
      toValue: 1,
      duration: 380,
      delay: 80 + index * 70,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [enter, index]);

  const animatePress = (to: number) =>
    Animated.spring(press, {
      toValue: to,
      speed: 40,
      bounciness: 0,
      useNativeDriver: true,
    }).start();

  return (
    <Animated.View
      style={{
        opacity: enter,
        transform: [
          { translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) },
          { scale: press },
        ],
      }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${template.name}. ${template.description}`}
        accessibilityHint="Opens the form for this template"
        onPress={onPress}
        onPressIn={() => animatePress(0.97)}
        onPressOut={() => animatePress(1)}
        style={[
          styles.card,
          { backgroundColor: colors.white, shadowColor: colors.forest, shadowOpacity: isDark ? 0 : 0.07 },
        ]}
      >
        <View style={[styles.iconWrap, { backgroundColor: tint[template.type] }]}>
          <MaterialCommunityIcons name={template.icon} size={26} color={colors.forest} />
        </View>

        <View style={styles.cardText}>
          <Text style={[styles.cardEyebrow, { color: colors.inkSoft }]}>{typeLabel[template.type]}</Text>
          <Text style={[styles.cardTitle, { color: colors.ink }]}>{template.name}</Text>
          <Text style={[styles.cardSub, { color: colors.inkSoft }]} numberOfLines={2}>
            {template.description}
          </Text>
        </View>

        <View style={[styles.chevron, { backgroundColor: colors.screen }]}>
          <MaterialCommunityIcons name="arrow-right" size={18} color={colors.forest} />
        </View>
      </Pressable>
    </Animated.View>
  );
}

export default function AddTemplateScreen() {
  const router = useRouter();
  const { colors, isDark } = useTheme();
  const { source } = useLocalSearchParams<{ source?: string }>();

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.screen }]} edges={["top", "bottom"]}>
      <View style={styles.topBar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Go back"
          hitSlop={10}
          onPress={() => router.back()}
          style={({ pressed }) => [
            styles.back,
            { backgroundColor: colors.white, shadowColor: colors.forest, shadowOpacity: isDark ? 0 : 0.08 },
            pressed && styles.pressed,
          ]}
        >
          <MaterialCommunityIcons name="chevron-left" size={26} color={colors.forest} />
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        contentInsetAdjustmentBehavior="automatic"
      >
        <View style={styles.header}>
          <Text accessibilityRole="header" style={[styles.title, { color: colors.forest }]}>
            What are you adding?
          </Text>
          <Text style={[styles.subtitle, { color: colors.inkSoft }]}>
            Pick a template and we'll ask for the right details.
          </Text>
        </View>

        <View style={styles.list}>
          {templates.map((t, i) => (
            <TemplateCard
              key={t.id}
              template={t}
              index={i}
              onPress={() =>
                router.push({
                  pathname: "/add-form",
                  params: { template: t.id, source: source ?? "manual" },
                })
              }
            />
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  topBar: { paddingHorizontal: layout.screenPadding, paddingTop: 8 },
  back: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  content: { paddingHorizontal: layout.screenPadding, paddingTop: 20, paddingBottom: 40 },
  header: { gap: 6 },
  title: { fontSize: 34, lineHeight: 40, fontWeight: "700", letterSpacing: -0.8 },
  subtitle: { fontSize: 15, lineHeight: 22 },
  list: { marginTop: 28, gap: 12 },
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 16,
    borderRadius: 24,
    borderCurve: "continuous",
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  iconWrap: {
    width: 56,
    height: 56,
    borderRadius: 18,
    borderCurve: "continuous",
    alignItems: "center",
    justifyContent: "center",
  },
  cardText: { flex: 1 },
  cardEyebrow: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.8,
    textTransform: "uppercase",
  },
  cardTitle: { marginTop: 2, fontSize: 17, fontWeight: "600" },
  cardSub: { marginTop: 2, fontSize: 13, lineHeight: 18 },
  chevron: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  pressed: { opacity: 0.7 },
});