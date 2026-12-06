import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { sendPasswordResetEmail, updateProfile } from "firebase/auth";
import { useEffect, useState, type ComponentProps } from "react";
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { layout } from "@/constants/kotoku-theme";
import { useAuth } from "@/lib/auth";
import { watchCards } from "@/lib/cards";
import { auth } from "@/lib/firebase";
import { useTheme, type Mode } from "@/lib/theme";

type IconName = ComponentProps<typeof MaterialCommunityIcons>["name"];

const modes: { id: Mode; label: string; icon: IconName }[] = [
  { id: "system", label: "System", icon: "cellphone" },
  { id: "light", label: "Light", icon: "white-balance-sunny" },
  { id: "dark", label: "Dark", icon: "weather-night" },
];

// Defined at module level so it keeps a stable identity between renders
// (a component declared inside another component remounts every render).
function Row({
  icon,
  label,
  value,
  onPress,
  danger,
}: {
  icon: IconName;
  label: string;
  value?: string;
  onPress?: () => void;
  danger?: boolean;
}) {
  const { colors } = useTheme();

  return (
    <Pressable
      accessibilityRole={onPress ? "button" : undefined}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.6 }]}
    >
      <View style={[styles.rowIcon, { backgroundColor: colors.mist }]}>
        <MaterialCommunityIcons
          name={icon}
          size={20}
          color={danger ? colors.danger : colors.forest}
        />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[styles.rowLabel, { color: danger ? colors.danger : colors.ink }]}>
          {label}
        </Text>
        {value ? (
          <Text style={[styles.rowValue, { color: colors.inkSoft }]} numberOfLines={1}>
            {value}
          </Text>
        ) : null}
      </View>
      {onPress && !danger ? (
        <MaterialCommunityIcons name="chevron-right" size={22} color={colors.inkSoft} />
      ) : null}
    </Pressable>
  );
}

export default function ProfileScreen() {
  const router = useRouter();
  const { colors, mode, setMode } = useTheme();
  const { user, signOut } = useAuth();
  const uid = user?.uid;
  const name = user?.name ?? "";
  const email = user?.email ?? "";
  const initial = (name.trim().charAt(0) || "?").toUpperCase();

  const [cardCount, setCardCount] = useState(0);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(name);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!uid) return;
    return watchCards(uid, (cards) => setCardCount(cards.length));
  }, [uid]);

  async function saveName() {
    const next = draft.trim();
    if (!next) return Alert.alert("Enter your name");
    if (!auth.currentUser) return;
    setSaving(true);
    try {
      await updateProfile(auth.currentUser, { displayName: next });
      setEditing(false);
    } catch (e: any) {
      Alert.alert("Couldn't save", e?.message ?? "Please try again.");
    } finally {
      setSaving(false);
    }
  }

  async function resetPassword() {
    if (!email) return;
    try {
      await sendPasswordResetEmail(auth, email);
      Alert.alert("Check your email", `We sent a password reset link to ${email}.`);
    } catch (e: any) {
      Alert.alert("Couldn't send", e?.message ?? "Please try again.");
    }
  }

  function confirmSignOut() {
    Alert.alert("Log out?", undefined, [
      { text: "Cancel", style: "cancel" },
      { text: "Log out", style: "destructive", onPress: signOut },
    ]);
  }

  const divider = { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.inkFaint };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.screen }]} edges={["top", "bottom"]}>
      <View style={styles.topBar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Go back"
          hitSlop={10}
          onPress={() => router.back()}
          style={styles.back}
        >
          <MaterialCommunityIcons name="chevron-left" size={28} color={colors.forest} />
        </Pressable>
        <Text style={[styles.topTitle, { color: colors.forest }]}>Profile</Text>
        <View style={styles.back} />
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* Who you are */}
        <View style={styles.hero}>
          <View style={[styles.avatar, { backgroundColor: colors.sage }]}>
            <Text style={[styles.avatarText, { color: colors.forest }]}>{initial}</Text>
          </View>
          <Text style={[styles.name, { color: colors.forest }]}>{name || "Your name"}</Text>
          <Text style={[styles.email, { color: colors.inkSoft }]}>{email}</Text>
          <View style={[styles.pill, { backgroundColor: colors.mist }]}>
            <MaterialCommunityIcons name="wallet-outline" size={16} color={colors.forest} />
            <Text style={[styles.pillText, { color: colors.forest }]}>
              {cardCount} {cardCount === 1 ? "card" : "cards"} in your wallet
            </Text>
          </View>
        </View>

        {/* Appearance */}
        <Text style={[styles.section, { color: colors.inkSoft }]}>Appearance</Text>
        <View style={[styles.segment, { backgroundColor: colors.white }]}>
          {modes.map((m) => {
            const active = mode === m.id;
            return (
              <Pressable
                key={m.id}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() => setMode(m.id)}
                style={[styles.segmentItem, active && { backgroundColor: colors.forest }]}
              >
                <MaterialCommunityIcons
                  name={m.icon}
                  size={20}
                  color={active ? colors.cream : colors.forest}
                />
                <Text
                  style={[styles.segmentText, { color: active ? colors.cream : colors.inkSoft }]}
                >
                  {m.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Account */}
        <Text style={[styles.section, { color: colors.inkSoft }]}>Account</Text>
        <View style={[styles.card, { backgroundColor: colors.white }]}>
          <View style={divider}>
            <Row
              icon="account-outline"
              label="Name"
              value={name}
              onPress={() => {
                setDraft(name);
                setEditing(true);
              }}
            />
          </View>
          <View style={divider}>
            <Row icon="email-outline" label="Email" value={email} />
          </View>
          <Row icon="lock-reset" label="Change password" value="Send a reset link" onPress={resetPassword} />
        </View>

        <View style={[styles.card, { backgroundColor: colors.white, marginTop: 20 }]}>
          <Row icon="logout" label="Log out" onPress={confirmSignOut} danger />
        </View>
      </ScrollView>

      {/* Edit name */}
      <Modal visible={editing} transparent animationType="fade" onRequestClose={() => setEditing(false)}>
        <Pressable style={styles.backdrop} onPress={() => setEditing(false)}>
          <Pressable onPress={() => {}} style={[styles.dialog, { backgroundColor: colors.white }]}>
            <Text style={[styles.dialogTitle, { color: colors.forest }]}>Your name</Text>
            <TextInput
              autoFocus
              value={draft}
              onChangeText={setDraft}
              autoCapitalize="words"
              placeholder="Full name"
              placeholderTextColor={colors.inkSoft}
              style={[styles.input, { backgroundColor: colors.mist, color: colors.ink }]}
            />
            <View style={styles.dialogActions}>
              <Pressable onPress={() => setEditing(false)} style={styles.dialogBtn}>
                <Text style={[styles.dialogBtnText, { color: colors.inkSoft }]}>Cancel</Text>
              </Pressable>
              <Pressable
                onPress={saveName}
                disabled={saving}
                style={[styles.dialogBtn, { backgroundColor: colors.forest, opacity: saving ? 0.6 : 1 }]}
              >
                <Text style={[styles.dialogBtnText, { color: colors.cream }]}>
                  {saving ? "Saving…" : "Save"}
                </Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: layout.screenPadding - 8,
    paddingTop: 4,
  },
  back: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  topTitle: { fontSize: 17, fontWeight: "700" },
  content: { paddingHorizontal: layout.screenPadding, paddingBottom: 40 },
  hero: { alignItems: "center", marginTop: 12 },
  avatar: { width: 88, height: 88, borderRadius: 44, alignItems: "center", justifyContent: "center" },
  avatarText: { fontSize: 36, fontWeight: "700" },
  name: { marginTop: 14, fontSize: 26, fontWeight: "700", letterSpacing: -0.5 },
  email: { marginTop: 2, fontSize: 14 },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 14,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 14,
    borderCurve: "continuous",
  },
  pillText: { fontSize: 13, fontWeight: "600" },
  section: { marginTop: 28, marginBottom: 10, fontSize: 13, fontWeight: "600", letterSpacing: 0.3 },
  segment: { flexDirection: "row", padding: 4, borderRadius: 18, borderCurve: "continuous", gap: 4 },
  segmentItem: {
    flex: 1,
    alignItems: "center",
    gap: 4,
    paddingVertical: 12,
    borderRadius: 14,
    borderCurve: "continuous",
  },
  segmentText: { fontSize: 12, fontWeight: "600" },
  card: { borderRadius: 20, borderCurve: "continuous", overflow: "hidden" },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 14, paddingVertical: 12 },
  rowIcon: { width: 38, height: 38, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  rowLabel: { fontSize: 15, fontWeight: "600" },
  rowValue: { marginTop: 2, fontSize: 13 },
  backdrop: {
    flex: 1,
    justifyContent: "center",
    padding: layout.screenPadding,
    backgroundColor: "rgba(0,0,0,0.4)",
  },
  dialog: { padding: 20, borderRadius: 24, borderCurve: "continuous", gap: 14 },
  dialogTitle: { fontSize: 20, fontWeight: "700" },
  input: { padding: 14, borderRadius: 14, fontSize: 16 },
  dialogActions: { flexDirection: "row", justifyContent: "flex-end", gap: 8 },
  dialogBtn: { paddingHorizontal: 18, paddingVertical: 11, borderRadius: 14 },
  dialogBtnText: { fontSize: 15, fontWeight: "600" },
});