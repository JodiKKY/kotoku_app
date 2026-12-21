import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useEffect, useMemo, useRef, type ComponentProps } from "react";
import {
  Animated,
  Easing,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { layout, type Palette } from "@/constants/kotoku-theme";
import { useTheme } from "@/lib/theme";

type IconName = ComponentProps<typeof MaterialCommunityIcons>["name"];

export type CardListItem = {
  id: string;
  label: string;
  sub: string; // small line under the name, like the card number
  icon: IconName;
  tint: string; // background of the round icon
};

type Props = {
  // null = closed. "view" lists every card; "delete" lists them so one can be picked for deleting.
  mode: "view" | "delete" | null;
  items: CardListItem[];
  onClose: () => void;
  onSelect: (id: string) => void;
};

export function CardListSheet({ mode, items, onClose, onSelect }: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();

  // Remember the last mode so the title doesn't change while the sheet fades out
  const lastMode = useRef<"view" | "delete">("view");
  if (mode) lastMode.current = mode;
  const isDelete = lastMode.current === "delete";
  const visible = mode !== null;

  // The sheet rises into place and fades in
  const rise = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!visible) {
      rise.setValue(0);
      return;
    }
    Animated.timing(rise, {
      toValue: 1,
      duration: 260,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [visible, rise]);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable accessibilityLabel="Close list" style={styles.backdrop} onPress={onClose}>
        <Animated.View
          style={[
            styles.sheet,
            {
              maxHeight: height * 0.85,
              paddingBottom: insets.bottom + 12,
              opacity: rise,
              transform: [
                {
                  translateY: rise.interpolate({
                    inputRange: [0, 1],
                    outputRange: [60, 0],
                  }),
                },
              ],
            },
          ]}
        >
          {/* Taps inside the sheet shouldn't close it */}
          <Pressable onPress={() => {}} style={styles.inner}>
            <View style={styles.handle} />

            <View style={styles.header}>
              <Text style={styles.title}>{isDelete ? "Delete a card" : "All cards"}</Text>
              <Text style={styles.count}>
                {items.length} {items.length === 1 ? "card" : "cards"}
              </Text>
            </View>
            <Text style={styles.subtitle}>
              {isDelete ? "Tap the card you want to delete" : "Tap a card to bring it to the front"}
            </Text>

            <ScrollView
              style={styles.scroll}
              showsVerticalScrollIndicator={false}
              bounces={false}
            >
              <View style={styles.group}>
                {items.map((item, index) => (
                  <Pressable
                    key={item.id}
                    accessibilityRole="button"
                    accessibilityLabel={
                      isDelete ? `Delete ${item.label}` : `Show ${item.label}`
                    }
                    onPress={() => onSelect(item.id)}
                    style={({ pressed }) => [
                      styles.row,
                      index < items.length - 1 && styles.rowDivider,
                      pressed && styles.pressed,
                    ]}
                  >
                    <View style={[styles.rowIcon, { backgroundColor: item.tint }]}>
                      <MaterialCommunityIcons name={item.icon} size={20} color={colors.forest} />
                    </View>
                    <View style={styles.rowText}>
                      <Text style={styles.rowLabel} numberOfLines={1}>
                        {item.label}
                      </Text>
                      <Text style={styles.rowSub} numberOfLines={1}>
                        {item.sub}
                      </Text>
                    </View>
                    <MaterialCommunityIcons
                      name={isDelete ? "trash-can-outline" : "chevron-right"}
                      size={20}
                      color={isDelete ? colors.danger : colors.inkSoft}
                      style={{ opacity: isDelete ? 1 : 0.5 }}
                    />
                  </Pressable>
                ))}
              </View>
            </ScrollView>

            <Pressable
              accessibilityRole="button"
              onPress={onClose}
              style={({ pressed }) => [styles.cancel, pressed && styles.pressed]}
            >
              <Text style={styles.cancelText}>{isDelete ? "Cancel" : "Close"}</Text>
            </Pressable>
          </Pressable>
        </Animated.View>
      </Pressable>
    </Modal>
  );
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    backdrop: {
      flex: 1,
      justifyContent: "flex-end",
      backgroundColor: "rgba(0,0,0,0.4)",
    },
    sheet: {
      paddingHorizontal: layout.screenPadding,
      paddingTop: 10,
      borderTopLeftRadius: 28,
      borderTopRightRadius: 28,
      borderCurve: "continuous",
      backgroundColor: colors.white,
    },
    inner: {
      flexShrink: 1,
    },
    handle: {
      alignSelf: "center",
      width: 40,
      height: 4,
      marginBottom: 12,
      borderRadius: 2,
      backgroundColor: colors.inkFaint,
    },
    pressed: {
      opacity: 0.7,
    },
    header: {
      flexDirection: "row",
      alignItems: "baseline",
      justifyContent: "space-between",
    },
    title: {
      fontSize: 20,
      fontWeight: "700",
      letterSpacing: -0.4,
      color: colors.forest,
    },
    count: {
      fontSize: 13,
      color: colors.inkSoft,
    },
    subtitle: {
      marginTop: 2,
      marginBottom: 12,
      fontSize: 13,
      color: colors.inkSoft,
    },
    scroll: {
      flexGrow: 0,
      flexShrink: 1,
    },
    group: {
      overflow: "hidden",
      borderRadius: 18,
      borderCurve: "continuous",
      backgroundColor: colors.mist,
    },
    row: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingVertical: 12,
      paddingHorizontal: 12,
    },
    rowDivider: {
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.inkFaint,
    },
    rowIcon: {
      width: 40,
      height: 40,
      borderRadius: 20,
      alignItems: "center",
      justifyContent: "center",
    },
    rowText: {
      flex: 1,
    },
    rowLabel: {
      fontSize: 16,
      fontWeight: "600",
      letterSpacing: -0.2,
      color: colors.forest,
    },
    rowSub: {
      marginTop: 1,
      fontSize: 12.5,
      color: colors.inkSoft,
    },
    cancel: {
      marginTop: 14,
      paddingVertical: 15,
      alignItems: "center",
      borderRadius: 18,
      borderCurve: "continuous",
      backgroundColor: colors.mist,
    },
    cancelText: {
      fontSize: 16,
      fontWeight: "600",
      color: colors.forest,
    },
  });