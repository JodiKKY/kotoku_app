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

export type IconName = ComponentProps<typeof MaterialCommunityIcons>["name"];

export type MoreItem = {
  icon: IconName;
  label: string;
  hint?: string; // small line under the label
  destructive?: boolean;
  onPress: () => void;
};

export type MoreSection = {
  title?: string;
  items: MoreItem[];
};

// The card the menu is about, shown at the top of the sheet
export type MoreHeader = {
  icon: IconName;
  title: string;
  subtitle?: string;
  background: string;
  foreground: string;
};

type Props = {
  visible: boolean;
  onClose: () => void;
  sections: MoreSection[];
  header?: MoreHeader;
  title?: string; // plain heading, used when there is no card header
};

export function MoreSheet({ visible, onClose, sections, header, title }: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();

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
      <Pressable
        accessibilityLabel="Close menu"
        style={styles.backdrop}
        onPress={onClose}
      >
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

            {header && (
              <View style={styles.header}>
                <View style={[styles.headerChip, { backgroundColor: header.background }]}>
                  <MaterialCommunityIcons name={header.icon} size={18} color={header.foreground} />
                </View>
                <View style={styles.headerText}>
                  <Text style={styles.headerTitle} numberOfLines={1}>
                    {header.title}
                  </Text>
                  {!!header.subtitle && (
                    <Text style={styles.headerSub} numberOfLines={1}>
                      {header.subtitle}
                    </Text>
                  )}
                </View>
              </View>
            )}

            {!header && !!title && <Text style={styles.title}>{title}</Text>}

            <ScrollView
              style={styles.scroll}
              showsVerticalScrollIndicator={false}
              bounces={false}
            >
              {sections.map((section, sectionIndex) => (
                <View key={section.title ?? sectionIndex}>
                  {!!section.title && <Text style={styles.sectionTitle}>{section.title}</Text>}
                  <View style={styles.group}>
                    {section.items.map((item, index) => (
                      <Pressable
                        key={item.label}
                        accessibilityRole="button"
                        accessibilityLabel={item.hint ? `${item.label}. ${item.hint}` : item.label}
                        onPress={item.onPress}
                        style={({ pressed }) => [
                          styles.row,
                          index < section.items.length - 1 && styles.rowDivider,
                          pressed && styles.pressed,
                        ]}
                      >
                        <View style={styles.rowIcon}>
                          <MaterialCommunityIcons
                            name={item.icon}
                            size={20}
                            color={item.destructive ? colors.danger : colors.forest}
                          />
                        </View>
                        <View style={styles.rowText}>
                          <Text
                            style={[styles.rowLabel, item.destructive && { color: colors.danger }]}
                            numberOfLines={1}
                          >
                            {item.label}
                          </Text>
                          {!!item.hint && (
                            <Text style={styles.rowHint} numberOfLines={1}>
                              {item.hint}
                            </Text>
                          )}
                        </View>
                        {!item.destructive && (
                          <MaterialCommunityIcons
                            name="chevron-right"
                            size={20}
                            color={colors.inkSoft}
                            style={{ opacity: 0.5 }}
                          />
                        )}
                      </Pressable>
                    ))}
                  </View>
                </View>
              ))}
            </ScrollView>

            <Pressable
              accessibilityRole="button"
              onPress={onClose}
              style={({ pressed }) => [styles.cancel, pressed && styles.pressed]}
            >
              <Text style={styles.cancelText}>Cancel</Text>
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

    title: {
      fontSize: 20,
      fontWeight: "700",
      letterSpacing: -0.4,
      color: colors.forest,
    },

    // Top of the sheet: the card this menu is about
    header: {
      flexDirection: "row",
      alignItems: "center",
      gap: 14,
      paddingBottom: 6,
    },
    headerChip: {
      width: 52,
      height: 34,
      borderRadius: 9,
      borderCurve: "continuous",
      alignItems: "center",
      justifyContent: "center",
    },
    headerText: {
      flex: 1,
    },
    headerTitle: {
      fontSize: 17,
      fontWeight: "700",
      letterSpacing: -0.3,
      color: colors.forest,
    },
    headerSub: {
      marginTop: 1,
      fontSize: 13,
      color: colors.inkSoft,
    },

    scroll: {
      flexGrow: 0,
      flexShrink: 1,
    },
    sectionTitle: {
      marginTop: 16,
      marginBottom: 6,
      marginLeft: 4,
      fontSize: 12,
      fontWeight: "700",
      letterSpacing: 0.6,
      textTransform: "uppercase",
      color: colors.inkSoft,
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
      width: 36,
      height: 36,
      borderRadius: 12,
      borderCurve: "continuous",
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.white,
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
    rowHint: {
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