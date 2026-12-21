import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useEffect, useMemo, useRef, useState, type ComponentProps } from "react";
import {
  Alert,
  Animated,
  AppState,
  Easing,
  LayoutAnimation,
  Modal,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { KotokuMark } from "@/components/auth-ui";
import { CARD_RATIO, PassCard, type Pass, type PassType } from "@/components/pass-card";
import { getTemplate } from "@/constants/card-templates";
import { layout, type Palette } from "@/constants/kotoku-theme";
import { useAuth } from "@/lib/auth";
import { confirmIdentity } from "@/lib/biometrics";
import { deleteCard, setCardLocked, watchCards } from "@/lib/cards";
import { useTheme } from "@/lib/theme";
import { MoreSheet, type MoreItem, type MoreSection } from "@/components/";

type IconName = ComponentProps<typeof MaterialCommunityIcons>["name"];
type WalletPass = Pass & {
  template?: string;
  fields?: Record<string, string>;
  canHide?: boolean; // has something to hide, so it gets an eye
};
type Filter = "all" | PassType;

// How much each card behind the front one shrinks. Set to 0 for a flat stack.
const STACK_SCALE_STEP = 0.035;

const listIcon: Record<PassType, IconName> = {
  bank: "credit-card",
  id: "card-account-details",
  reward: "star",
};

const typeName: Record<PassType, string> = {
  bank: "Bank card",
  id: "ID card",
  reward: "Rewards & loyalty",
};

// Heading above the list, and the name of each view
const sectionName: Record<Filter, string> = {
  all: "Recently used",
  bank: "Bank cards",
  id: "IDs",
  reward: "Perks & coupons",
};

// Shown to people who haven't logged in yet, so they can see how the wallet looks
const sampleCards = [
  { id: "sample-bank", label: "Sample bank card", number: "•••• 4582", type: "bank" },
  { id: "sample-id", label: "Sample Ghana Card", number: "ID · ••••7", type: "id" },
  { id: "sample-reward", label: "Sample loyalty card", number: "Member · 2840", type: "reward" },
];

// Colours that follow the light / dark theme.
// In dark mode `forest` is a light green, so the bank card uses the darker
// sage with light text, and the reward card keeps dark text on gold.
const makeLook = (
  c: Palette,
  isDark: boolean,
): Record<PassType, { background: string; foreground: string }> => ({
  bank: isDark
    ? { background: c.sage, foreground: c.ink }
    : { background: c.forest, foreground: c.cream },
  reward: { background: c.gold, foreground: "#173A2B" }, // gold is bright in both modes
  id: { background: c.paper, foreground: c.forest },
});

const makeTint = (c: Palette): Record<PassType, string> => ({
  bank: c.sage,
  id: c.goldLight,
  reward: c.mist,
});

// The back of a card: all of its details. Private ones stay as dots until the eye is tapped.
function CardBack({
  pass,
  width,
  height,
  onPress,
  revealed,
  canHide,
  onToggle,
  styles,
}: {
  pass: WalletPass;
  width: number;
  height: number;
  onPress: () => void;
  revealed: boolean; // private details are showing
  canHide: boolean; // there is something to hide, so show the eye
  onToggle: () => void; // the eye
  styles: ReturnType<typeof makeStyles>;
}) {
  const template = getTemplate(pass.template);
  const locked = !!pass.locked;

  // [label, value, hidden]. A template's private fields are hidden until the eye is tapped.
  // On a locked card everything except the name is hidden.
  const rows: [string, string, boolean][] = template
    ? [
        ["Name", pass.label, false],
        ...template.fields
          .filter((f) => pass.fields?.[f.key])
          .map((f): [string, string, boolean] => [
            f.label,
            pass.fields![f.key],
            locked || !!(f.secret || f.encrypted || f.sensitive),
          ]),
      ]
    : [
        ["Name", pass.label, false],
        ["Type", typeName[pass.type], locked],
        ["Details", pass.number, locked],
      ];

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${pass.label} details. Tap to flip back`}
      onPress={onPress}
      style={[styles.back, { width, height, backgroundColor: pass.background }]}
    >
      {/* Large, faint icon in the corner gives the back some depth */}
      <MaterialCommunityIcons
        name={listIcon[pass.type]}
        size={170}
        color={pass.foreground}
        style={styles.watermark}
      />

      <View>
        <View style={styles.backHeader}>
          <MaterialCommunityIcons name={listIcon[pass.type]} size={18} color={pass.foreground} />
          <Text style={[styles.backHeading, { color: pass.foreground }]}>Card details</Text>
          {locked && (
            <MaterialCommunityIcons
              name="lock"
              size={14}
              color={pass.foreground}
              style={{ opacity: 0.7 }}
            />
          )}
          {canHide && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={revealed ? "Hide private details" : "Show private details"}
              hitSlop={12}
              onPress={onToggle}
              style={styles.backEye}
            >
              <MaterialCommunityIcons
                name={revealed ? "eye-off-outline" : "eye-outline"}
                size={22}
                color={pass.foreground}
              />
            </Pressable>
          )}
        </View>
        <View style={[styles.backDivider, { backgroundColor: pass.foreground }]} />
      </View>

      <View style={styles.backRows}>
        {rows.map(([key, value, hidden]) => (
          <View key={key} style={styles.backRow}>
            <Text style={[styles.backKey, { color: pass.foreground }]}>{key}</Text>
            <Text style={[styles.backValue, { color: pass.foreground }]} numberOfLines={1}>
              {hidden && !revealed ? "••••••••" : value}
            </Text>
          </View>
        ))}
      </View>

      <Text style={[styles.backHint, { color: pass.foreground }]}>Tap to flip back</Text>
    </Pressable>
  );
}

export default function HomeScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const look = useMemo(() => makeLook(colors, isDark), [colors, isDark]);
  const listTint = useMemo(() => makeTint(colors), [colors]);

  const { user, signOut } = useAuth();
  const uid = user?.uid;
  const isGuest = !user; // not logged in: they can look around, but nothing is saved
  const firstName = user?.name.trim().split(" ")[0] ?? "there";
  const initial = (user?.name.trim().charAt(0) || "?").toUpperCase();
  const cardWidth = width - layout.screenPadding * 2;
  const cardHeight = cardWidth / CARD_RATIO;

  // Cards from Firestore (newest first). Guests see sample cards instead.
  const [cards, setCards] = useState<any[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!uid) {
      setCards(sampleCards);
      setLoaded(true);
      return;
    }

    setLoaded(false);

    return watchCards(uid, (next) => {
      setCards(next);
      setLoaded(true);
    });
  }, [uid]);

  // The one entrance moment: the wallet rises into place the first time it loads
  const enter = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!loaded) return;
    Animated.timing(enter, {
      toValue: 1,
      duration: 560,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [loaded, enter]);

  // Colours are applied here, so the cards change when the theme changes.
  // A card gets an eye if it is locked, or has private details of its own.
  const passes: WalletPass[] = useMemo(
    () =>
      cards.map((c) => {
        const template = getTemplate(c.template);
        const hasPrivate = !!template?.fields.some(
          (f) => c.fields?.[f.key] && (f.secret || f.encrypted || f.sensitive),
        );
        const locked = !isGuest && !!c.locked;
        return {
          id: c.id,
          label: c.label,
          number: c.number,
          type: c.type,
          template: c.template,
          fields: c.fields,
          locked,
          canHide: locked || hasPrivate,
          ...(look[c.type as PassType] ?? look.bank),
        };
      }),
    [cards, look, isGuest],
  );

  // Which kind of card the wallet is showing, and the "More" sheet
  const [filter, setFilter] = useState<Filter>("all");
  const [menuOpen, setMenuOpen] = useState(false);

  const visible = useMemo(
    () => (filter === "all" ? passes : passes.filter((p) => p.type === filter)),
    [passes, filter],
  );

  // Order the user has shuffled the cards into (last = on top)
  const [order, setOrder] = useState<string[]>([]);
  const [lockedId, setLockedId] = useState<string | null>(null);
  const [flippedId, setFlippedId] = useState<string | null>(null);

  // The card whose private details are showing right now (only one at a time)
  const [revealedId, setRevealedId] = useState<string | null>(null);

  // Keep the shuffle order in step with the visible cards:
  // drop hidden or deleted cards, and put new ones on top.
  const fullOrder = useMemo(() => {
    const ids = visible.map((p) => p.id);
    const kept = order.filter((id) => ids.includes(id));
    const added = ids.filter((id) => !kept.includes(id)).reverse();
    return [...kept, ...added];
  }, [order, visible]);

  const ordered = fullOrder
    .map((id) => visible.find((p) => p.id === id))
    .filter((p): p is WalletPass => !!p);

  const frontId = fullOrder[fullOrder.length - 1];
  const frontCard = ordered[ordered.length - 1];
  const movingId = lockedId ?? frontId; // the card that follows the finger
  const stackHeight = layout.stackOffset * Math.max(ordered.length - 1, 0) + cardHeight;

  const dragX = useRef(new Animated.Value(0)).current;
  const flip = useRef(new Animated.Value(0)).current; // 0 = front, 1 = back
  const busy = useRef(false);
  const swipeRef = useRef<(dir: 1 | -1) => void>(() => {});

  // Private details hide again after 20 seconds, when the card is turned back,
  // or when the app goes to the background
  useEffect(() => {
    if (!revealedId) return;
    const timer = setTimeout(() => setRevealedId(null), 20000);
    return () => clearTimeout(timer);
  }, [revealedId]);

  useEffect(() => {
    if (revealedId && flippedId !== revealedId) setRevealedId(null);
  }, [flippedId, revealedId]);

  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state !== "active") setRevealedId(null);
    });
    return () => sub.remove();
  }, []);

  const rotate = dragX.interpolate({
    inputRange: [-cardWidth, 0, cardWidth],
    outputRange: ["-8deg", "0deg", "8deg"],
    extrapolate: "clamp",
  });

  const frontRotate = flip.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", "180deg"],
  });
  const backRotate = flip.interpolate({
    inputRange: [0, 1],
    outputRange: ["180deg", "360deg"],
  });

  // Fly the front card out sideways, then tuck it behind the stack.
  swipeRef.current = (dir) => {
    if (busy.current || fullOrder.length < 2) return;
    busy.current = true;
    const leavingId = frontId;
    const nextOrder = [fullOrder[fullOrder.length - 1], ...fullOrder.slice(0, -1)];
    const wasFlipped = flippedId !== null;

    Animated.parallel([
      Animated.timing(dragX, {
        toValue: dir * cardWidth * 0.75,
        duration: 160,
        useNativeDriver: false,
      }),
      // If the card was turned over, turn it face-up as it leaves
      ...(wasFlipped
        ? [Animated.timing(flip, { toValue: 0, duration: 160, useNativeDriver: true })]
        : []),
    ]).start(() => {
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      setFlippedId(null);
      setLockedId(leavingId); // keeps the offset on this card as it moves back
      setOrder(nextOrder);

      Animated.spring(dragX, {
        toValue: 0,
        friction: 8,
        useNativeDriver: false,
      }).start(() => {
        setLockedId(null);
        busy.current = false;
      });
    });
  };

  const pan = useRef(
    PanResponder.create({
      // Only take over clearly horizontal drags, so vertical scrolling still works
      onMoveShouldSetPanResponder: (_, g) =>
        !busy.current && Math.abs(g.dx) > 8 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
      onPanResponderTerminationRequest: () => false,
      onPanResponderMove: Animated.event([null, { dx: dragX }], {
        useNativeDriver: false,
      }),
      onPanResponderRelease: (_, g) => {
        if (Math.abs(g.dx) > 90 || Math.abs(g.vx) > 0.6) {
          const direction = Math.abs(g.dx) > 10
            ? (g.dx > 0 ? 1 : -1)
            : (g.vx > 0 ? 1 : -1);
          swipeRef.current(direction);
        } else {
          Animated.spring(dragX, { toValue: 0, friction: 7, useNativeDriver: false }).start();
        }
      },
      onPanResponderTerminate: () => {
        Animated.spring(dragX, { toValue: 0, friction: 7, useNativeDriver: false }).start();
      },
    }),
  ).current;

  function openProfile() {
    router.push("/profile");
  }

  // Guests can look around, but saving needs an account
  function promptLogin() {
    Alert.alert("Log in to save cards", "Create an account or log in to save your own cards.", [
      { text: "Not now", style: "cancel" },
      { text: "Create account", onPress: () => router.push("/signup") },
      { text: "Log in", onPress: () => router.push("/login") },
    ]);
  }

  function addCard() {
    if (isGuest) {
      promptLogin();
      return;
    }
    router.push("/add");
  }

  function bringToFront(id: string) {
    if (id === frontId || busy.current) return;
    if (flippedId) {
      flip.setValue(0);
      setFlippedId(null);
    }
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setOrder([...fullOrder.filter((x) => x !== id), id]);
  }

  // Turn the front card over, or back again
  function flipCard(id: string) {
    if (busy.current) return;
    if (flippedId === id) {
      Animated.timing(flip, {
        toValue: 0,
        duration: 320,
        useNativeDriver: true,
      }).start(() => setFlippedId(null));
    } else {
      flip.setValue(0);
      setFlippedId(id);
      Animated.timing(flip, {
        toValue: 1,
        duration: 320,
        useNativeDriver: true,
      }).start();
    }
  }

  // Front card: flip it. Any other card in the stack: bring it forward.
  function onCardPress(id: string) {
    if (id === frontId) flipCard(id);
    else bringToFront(id);
  }

  // The eye on the front of a card: opens it with the private details showing.
  // A locked card asks for Face ID, fingerprint or the phone passcode first.
  async function openWithEye(pass: WalletPass) {
    if (busy.current) return;
    if (pass.locked && !(await confirmIdentity(`Unlock “${pass.label}”`))) return;
    setRevealedId(pass.id);
    if (flippedId !== pass.id) flipCard(pass.id);
  }

  // The eye on the back: hide the private details again, or show them (locked cards ask first)
  async function toggleReveal(pass: WalletPass) {
    if (revealedId === pass.id) {
      setRevealedId(null);
      return;
    }
    if (pass.locked && !(await confirmIdentity(`Unlock “${pass.label}”`))) return;
    setRevealedId(pass.id);
  }

  // ---- Quick actions ----

  // Switch which kind of card the wallet shows
  function applyFilter(next: Filter) {
    if (busy.current) return;
    if (flippedId) {
      flip.setValue(0);
      setFlippedId(null);
    }
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setFilter(next);
  }

  // Tapping the active button again goes back to showing everything
  function toggleFilter(type: PassType) {
    applyFilter(filter === type ? "all" : type);
  }

  // Turn the front card over to show everything on it
  function showDetails() {
    if (!frontId) {
      Alert.alert(
        passes.length === 0 ? "No cards yet" : "Nothing to show here",
        passes.length === 0
          ? "Add a card and all of its details will show here."
          : "There are no cards in this view. Tap the highlighted button to see all cards.",
      );
      return;
    }
    flipCard(frontId);
  }

  // Lock or unlock the front card. Unlocking asks for Face ID, fingerprint or passcode first.
  async function toggleLock() {
    const target = frontCard;
    if (!target || !uid) return;
    setMenuOpen(false);
    // Let the sheet close first, or the phone's unlock prompt can clash with it
    await new Promise((resolve) => setTimeout(resolve, 350));
    try {
      if (target.locked && !(await confirmIdentity(`Unlock “${target.label}”`))) return;
      if (revealedId === target.id) setRevealedId(null);
      await setCardLocked(uid, target.id, !target.locked);
    } catch (e) {
      console.warn("Could not change the lock", e);
      Alert.alert("Couldn't update", "Please check your connection and try again.");
    }
  }

  // Delete the front card (after asking first)
  function confirmDelete() {
    const target = frontCard;
    if (!target || !uid) return;
    setMenuOpen(false);
    // Wait for the sheet to close, or the alert may not appear on iOS
    setTimeout(() => {
      Alert.alert(`Delete “${target.label}”?`, "This removes it from your wallet.", [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              if (flippedId) {
                flip.setValue(0);
                setFlippedId(null);
              }
              await deleteCard(uid, target.id);
            } catch (e) {
              console.warn("Could not delete card", e);
              Alert.alert("Couldn't delete", "Please check your connection and try again.");
            }
          },
        },
      ]);
    }, 350);
  }

  const quickActions: {
    icon: IconName;
    label: string;
    active?: boolean;
    onPress: () => void;
  }[] = [
    {
      icon: "credit-card-outline",
      label: "Cards",
      active: filter === "bank",
      onPress: () => toggleFilter("bank"),
    },
    {
      icon: "card-account-details-outline",
      label: "IDs",
      active: filter === "id",
      onPress: () => toggleFilter("id"),
    },
    {
      icon: "ticket-percent-outline",
      label: "Perks",
      active: filter === "reward",
      onPress: () => toggleFilter("reward"),
    },
    { icon: "dots-horizontal", label: "More", onPress: () => setMenuOpen(true) },
  ];

  const menuItems: {
    icon: IconName;
    label: string;
    destructive?: boolean;
    onPress: () => void;
  }[] = [
    ...(filter !== "all"
      ? [
          {
            icon: "view-grid-outline" as IconName,
            label: "Show all cards",
            onPress: () => {
              setMenuOpen(false);
              applyFilter("all");
            },
          },
        ]
      : []),
    ...(frontCard
      ? [
          {
            icon: "card-text-outline" as IconName,
            label: "Flip card to see details",
            onPress: () => {
              setMenuOpen(false);
              showDetails();
            },
          },
        ]
      : []),
    // Lock or unlock the front card (not for the guest sample cards)
    ...(frontCard && !isGuest
      ? [
          {
            icon: (frontCard.locked ? "lock-open-outline" : "lock-outline") as IconName,
            label: frontCard.locked
              ? `Unlock “${frontCard.label}”`
              : `Lock “${frontCard.label}”`,
            onPress: toggleLock,
          },
        ]
      : []),
    // Sample cards can't be deleted
    ...(frontCard && !isGuest
      ? [
          {
            icon: "trash-can-outline" as IconName,
            label: `Delete “${frontCard.label}”`,
            destructive: true,
            onPress: confirmDelete,
          },
        ]
      : []),
    // Guests are offered log in / sign up. People who are logged in get profile / log out.
    ...(isGuest
      ? [
          {
            icon: "login" as IconName,
            label: "Log in",
            onPress: () => {
              setMenuOpen(false);
              router.push("/login");
            },
          },
          {
            icon: "account-plus-outline" as IconName,
            label: "Create account",
            onPress: () => {
              setMenuOpen(false);
              router.push("/signup");
            },
          },
        ]
      : [
          {
            icon: "account-circle-outline" as IconName,
            label: "Profile and settings",
            onPress: () => {
              setMenuOpen(false);
              openProfile();
            },
          },
          {
            icon: "logout" as IconName,
            label: "Log out",
            onPress: () => {
              setMenuOpen(false);
              signOut();
            },
          },
        ]),
  ];

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        contentInsetAdjustmentBehavior="automatic"
      >
        {/* Top bar: logo on the left, "Log in" (guests) or profile (logged in) on the right */}
        <View style={styles.topBar}>
          <View style={styles.brand}>
            <KotokuMark size={36} />
            <Text style={styles.brandText}>Kotoku</Text>
          </View>
          {isGuest ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Log in"
              hitSlop={8}
              onPress={() => router.push("/login")}
              style={({ pressed }) => [styles.loginPill, pressed && styles.pressed]}
            >
              <Text style={styles.loginPillText}>Log in</Text>
            </Pressable>
          ) : (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Your profile"
              hitSlop={8}
              onPress={openProfile}
              style={({ pressed }) => [styles.avatar, pressed && styles.pressed]}
            >
              <Text style={styles.avatarText}>{initial}</Text>
            </Pressable>
          )}
        </View>

        {/* Greeting */}
        <View style={styles.header}>
          <Text style={styles.hello}>
            {isGuest ? "Welcome to Kotoku" : `A little hello, ${firstName}`}
          </Text>
          <Text style={styles.title}>{filter === "all" ? "Wallet" : sectionName[filter]}</Text>
        </View>

        {/* Card stack: swipe the front card to shuffle, tap it to flip */}
        <Animated.View
          style={{
            opacity: enter,
            transform: [
              {
                translateY: enter.interpolate({
                  inputRange: [0, 1],
                  outputRange: [28, 0],
                }),
              },
            ],
          }}
        >
          {!loaded ? (
            <View style={{ height: cardHeight }} />
          ) : passes.length === 0 ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Add your first card"
              onPress={addCard}
              style={({ pressed }) => [
                styles.empty,
                { height: cardHeight },
                pressed && styles.pressed,
              ]}
            >
              <View style={styles.emptyIcon}>
                <MaterialCommunityIcons name="plus" size={26} color={colors.cream} />
              </View>
              <Text style={styles.emptyTitle}>Add your first card</Text>
              <Text style={styles.emptySub}>Bank cards, IDs and perks, all in one place.</Text>
            </Pressable>
          ) : visible.length === 0 ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Add a card"
              onPress={addCard}
              style={({ pressed }) => [
                styles.empty,
                { height: cardHeight },
                pressed && styles.pressed,
              ]}
            >
              <View style={styles.emptyIcon}>
                <MaterialCommunityIcons
                  name={listIcon[filter as PassType]}
                  size={24}
                  color={colors.cream}
                />
              </View>
              <Text style={styles.emptyTitle}>
                No {sectionName[filter].toLowerCase()} yet
              </Text>
              <Text style={styles.emptySub}>Tap here to add one.</Text>
            </Pressable>
          ) : (
            <View style={[styles.stack, { height: stackHeight }]}>
              {ordered.map((pass, index) => {
                const isFront = index === ordered.length - 1;
                const isFlipped = pass.id === flippedId;
                const isMoving = pass.id === movingId;

                // Cards further back sit a little smaller, like a real stack
                const depth = Math.min(ordered.length - 1 - index, 3);
                const depthScale = 1 - depth * STACK_SCALE_STEP;
                // Keep the top edge where it was, so the peek between cards stays even
                const depthShift = -(cardHeight * (1 - depthScale)) / 2;

                return (
                  <Animated.View
                    key={pass.id}
                    {...(isFront ? pan.panHandlers : {})}
                    style={[
                      { position: "absolute", top: index * layout.stackOffset, zIndex: index },
                      isMoving
                        ? {
                            transform: [
                              { translateX: dragX },
                              { rotate },
                              { translateY: depthShift },
                              { scale: depthScale },
                            ],
                          }
                        : {
                            transform: [{ translateY: depthShift }, { scale: depthScale }],
                          },
                    ]}
                  >
                    <View style={{ width: cardWidth, height: cardHeight }}>
                      {/* Front face */}
                      <Animated.View
                        pointerEvents={isFlipped ? "none" : "auto"}
                        style={[
                          styles.face,
                          {
                            transform: [
                              { perspective: 1200 },
                              { rotateY: isFlipped ? frontRotate : "0deg" },
                            ],
                          },
                        ]}
                      >
                        <PassCard
                          pass={pass}
                          width={cardWidth}
                          onPress={() => onCardPress(pass.id)}
                        />

                        {/* The eye: opens the card with its private details showing */}
                        {isFront && pass.canHide && (
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={
                              pass.locked ? "Unlock and show card details" : "Show card details"
                            }
                            hitSlop={10}
                            onPress={() => openWithEye(pass)}
                            style={({ pressed }) => [styles.frontEye, pressed && styles.pressed]}
                          >
                            <MaterialCommunityIcons
                              name="eye-outline"
                              size={20}
                              color={pass.foreground}
                            />
                          </Pressable>
                        )}
                      </Animated.View>

                      {/* Back face: full details */}
                      <Animated.View
                        pointerEvents={isFlipped ? "auto" : "none"}
                        style={[
                          styles.face,
                          {
                            transform: [
                              { perspective: 1200 },
                              { rotateY: isFlipped ? backRotate : "180deg" },
                            ],
                          },
                        ]}
                      >
                        <CardBack
                          pass={pass}
                          width={cardWidth}
                          height={cardHeight}
                          onPress={() => onCardPress(pass.id)}
                          revealed={revealedId === pass.id}
                          canHide={!!pass.canHide}
                          onToggle={() => toggleReveal(pass)}
                          styles={styles}
                        />
                      </Animated.View>
                    </View>
                  </Animated.View>
                );
              })}
            </View>
          )}
        </Animated.View>

        {/* Quick actions: one slim bar, the active filter is filled */}
        <View style={styles.dock}>
          {quickActions.map(({ icon, label, active, onPress }) => (
            <Pressable
              key={label}
              accessibilityRole="button"
              accessibilityLabel={label}
              accessibilityState={{ selected: !!active }}
              onPress={onPress}
              style={({ pressed }) => [
                styles.dockItem,
                active && styles.dockItemActive,
                pressed && !active && styles.pressed,
              ]}
            >
              <MaterialCommunityIcons
                name={icon}
                size={22}
                color={active ? colors.cream : colors.forest}
              />
              <Text style={[styles.dockLabel, active && styles.dockLabelActive]}>{label}</Text>
            </Pressable>
          ))}
        </View>

        {/* List of the cards in this view */}
        {visible.length > 0 && (
          <>
            <View style={styles.listHeader}>
              <Text style={styles.sectionTitle}>{sectionName[filter]}</Text>
              <Text style={styles.sectionCount}>
                {visible.length} {visible.length === 1 ? "card" : "cards"}
              </Text>
            </View>
            <View>
              {visible.map((pass, index) => {
                const isOnTop = pass.id === frontId;
                return (
                  <Pressable
                    key={pass.id}
                    accessibilityRole="button"
                    accessibilityLabel={`${pass.label}, ${pass.locked ? "locked" : pass.number}`}
                    accessibilityState={{ selected: isOnTop }}
                    onPress={() => bringToFront(pass.id)}
                    style={({ pressed }) => [
                      styles.row,
                      index < visible.length - 1 && styles.rowDivider,
                      pressed && styles.pressed,
                    ]}
                  >
                    <View style={[styles.rowIcon, { backgroundColor: listTint[pass.type] }]}>
                      <MaterialCommunityIcons
                        name={listIcon[pass.type]}
                        size={20}
                        color={colors.forest}
                      />
                    </View>
                    <View style={styles.rowText}>
                      <Text style={styles.rowTitle}>{pass.label}</Text>
                      <Text style={styles.rowSub}>{pass.locked ? "Locked" : pass.number}</Text>
                    </View>
                    <MaterialCommunityIcons
                      name={pass.locked ? "lock-outline" : "chevron-right"}
                      size={20}
                      color={colors.inkSoft}
                      style={{ opacity: 0.55 }}
                    />
                  </Pressable>
                );
              })}
            </View>
          </>
        )}

        {/* Quiet footer */}
        <View style={styles.footer}>
          <MaterialCommunityIcons name="shimmer" size={16} color={colors.gold} />
          <Text style={styles.footerText}>Everything in its place</Text>
        </View>
      </ScrollView>

      {/* Add a new card */}
      <View pointerEvents="box-none" style={[styles.fabWrap, { bottom: insets.bottom + 20 }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Add a new card"
          onPress={addCard}
          style={({ pressed }) => [styles.fab, pressed && styles.fabPressed]}
        >
          <MaterialCommunityIcons name="plus" size={28} color={colors.cream} />
        </Pressable>
      </View>

      {/* "More" sheet */}
      <Modal
        visible={menuOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setMenuOpen(false)}
      >
        <Pressable style={styles.backdrop} onPress={() => setMenuOpen(false)}>
          <Pressable
            onPress={() => {}} // taps inside the sheet shouldn't close it
            style={[styles.sheet, { paddingBottom: insets.bottom + 12 }]}
          >
            <View style={styles.sheetHandle} />
            {menuItems.map((item) => (
              <Pressable
                key={item.label}
                accessibilityRole="button"
                onPress={item.onPress}
                style={({ pressed }) => [styles.sheetRow, pressed && styles.pressed]}
              >
                <View style={styles.sheetIcon}>
                  <MaterialCommunityIcons
                    name={item.icon}
                    size={20}
                    color={item.destructive ? colors.danger : colors.forest}
                  />
                </View>
                <Text
                  style={[styles.sheetLabel, item.destructive && { color: colors.danger }]}
                  numberOfLines={1}
                >
                  {item.label}
                </Text>
              </Pressable>
            ))}
            <Pressable
              accessibilityRole="button"
              onPress={() => setMenuOpen(false)}
              style={({ pressed }) => [styles.sheetCancel, pressed && styles.pressed]}
            >
              <Text style={styles.sheetCancelText}>Cancel</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    safe: {
      flex: 1,
      backgroundColor: colors.screen,
    },
    content: {
      paddingHorizontal: layout.screenPadding,
      paddingTop: 8,
      paddingBottom: 150,
    },
    topBar: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    brand: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
    },
    brandText: {
      fontSize: 22,
      fontWeight: "700",
      letterSpacing: -0.5,
      color: colors.forest,
    },
    avatar: {
      width: 42,
      height: 42,
      borderRadius: 21,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.sage,
      borderWidth: 1.5,
      borderColor: colors.gold,
    },
    avatarText: {
      fontSize: 17,
      fontWeight: "700",
      color: colors.forest,
    },
    loginPill: {
      height: 42,
      paddingHorizontal: 20,
      borderRadius: 21,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.forest,
    },
    loginPillText: {
      fontSize: 15,
      fontWeight: "700",
      color: colors.cream,
    },
    header: {
      marginTop: 28,
      marginBottom: 24,
    },
    hello: {
      fontSize: 15,
      color: colors.inkSoft,
    },
    title: {
      marginTop: 2,
      fontSize: 40,
      fontWeight: "800",
      letterSpacing: -1.2,
      color: colors.forest,
    },
    pressed: {
      opacity: 0.7,
    },

    // Add-card button, bottom right
    fabWrap: {
      position: "absolute",
      left: 0,
      right: 0,
      paddingHorizontal: layout.screenPadding,
      alignItems: "flex-end",
    },
    fab: {
      width: 60,
      height: 60,
      borderRadius: 30,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.forest,
      shadowColor: "#173A2B",
      shadowOffset: { width: 0, height: 10 },
      shadowOpacity: 0.28,
      shadowRadius: 18,
      elevation: 8,
    },
    fabPressed: {
      opacity: 0.9,
      transform: [{ scale: 0.97 }],
    },

    stack: {
      width: "100%",
    },
    empty: {
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      borderRadius: 24,
      borderCurve: "continuous",
      borderWidth: 1.5,
      borderStyle: "dashed",
      borderColor: colors.sage,
      backgroundColor: colors.white,
    },
    emptyIcon: {
      width: 52,
      height: 52,
      marginBottom: 4,
      borderRadius: 26,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.forest,
    },
    emptyTitle: {
      fontSize: 18,
      fontWeight: "700",
      letterSpacing: -0.3,
      color: colors.forest,
    },
    emptySub: {
      fontSize: 13,
      color: colors.inkSoft,
    },
    face: {
      position: "absolute",
      top: 0,
      left: 0,
      width: "100%",
      height: "100%",
      backfaceVisibility: "hidden",
    },

    // The eye on the front of a card, bottom right
    frontEye: {
      position: "absolute",
      right: 18,
      bottom: 18,
      width: 38,
      height: 38,
      borderRadius: 19,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: "rgba(255,255,255,0.18)",
    },

    // Back of the card
    back: {
      justifyContent: "space-between",
      overflow: "hidden",
      padding: 22,
      borderRadius: 22, // same as PassCard
      borderCurve: "continuous",
      shadowColor: "#173A2B",
      shadowOffset: { width: 0, height: 12 },
      shadowOpacity: 0.2,
      shadowRadius: 20,
      elevation: 6,
    },
    watermark: {
      position: "absolute",
      right: -28,
      bottom: -34,
      opacity: 0.07,
    },
    backHeader: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    backHeading: {
      fontSize: 15,
      fontWeight: "700",
      letterSpacing: -0.1,
    },
    backEye: {
      marginLeft: "auto",
    },
    backDivider: {
      height: StyleSheet.hairlineWidth,
      marginTop: 12,
      opacity: 0.25,
    },
    backRows: {
      flexDirection: "row",
      flexWrap: "wrap",
      rowGap: 12,
    },
    backRow: {
      width: "50%",
      gap: 3,
      paddingRight: 8,
    },
    backKey: {
      fontSize: 12,
      fontWeight: "500",
      letterSpacing: 0.2,
      opacity: 0.6,
    },
    backValue: {
      fontSize: 16,
      fontWeight: "600",
      letterSpacing: -0.2,
    },
    backHint: {
      fontSize: 12,
      textAlign: "center",
      opacity: 0.5,
    },

    // Quick actions
    dock: {
      flexDirection: "row",
      marginTop: 28,
      padding: 6,
      borderRadius: 24,
      borderCurve: "continuous",
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.inkFaint,
      backgroundColor: colors.white,
      shadowColor: "#173A2B",
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.06,
      shadowRadius: 16,
      elevation: 2,
    },
    dockItem: {
      flex: 1,
      alignItems: "center",
      gap: 6,
      paddingVertical: 12,
      borderRadius: 18,
      borderCurve: "continuous",
    },
    dockItemActive: {
      backgroundColor: colors.forest,
    },
    dockLabel: {
      fontSize: 12,
      fontWeight: "600",
      color: colors.inkSoft,
    },
    dockLabelActive: {
      color: colors.cream,
    },

    // Card list: flat rows on the screen, no box around them
    listHeader: {
      flexDirection: "row",
      alignItems: "baseline",
      justifyContent: "space-between",
      marginTop: 36,
      marginBottom: 4,
    },
    sectionTitle: {
      fontSize: 20,
      fontWeight: "700",
      letterSpacing: -0.4,
      color: colors.forest,
    },
    sectionCount: {
      fontSize: 13,
      color: colors.inkSoft,
    },
    row: {
      flexDirection: "row",
      alignItems: "center",
      gap: 14,
      paddingVertical: 14,
    },
    rowDivider: {
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.inkFaint,
    },
    rowIcon: {
      width: 44,
      height: 44,
      borderRadius: 22,
      alignItems: "center",
      justifyContent: "center",
    },
    rowText: {
      flex: 1,
    },
    rowTitle: {
      fontSize: 16,
      fontWeight: "600",
      letterSpacing: -0.2,
      color: colors.ink,
    },
    rowSub: {
      marginTop: 2,
      fontSize: 13,
      color: colors.inkSoft,
    },

    footer: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      marginTop: 36,
    },
    footerText: {
      fontSize: 13,
      fontWeight: "500",
      color: colors.inkSoft,
    },

    // "More" sheet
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
    sheetHandle: {
      alignSelf: "center",
      width: 40,
      height: 4,
      marginBottom: 8,
      borderRadius: 2,
      backgroundColor: colors.inkFaint,
    },
    sheetRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 14,
      paddingVertical: 10,
    },
    sheetIcon: {
      width: 40,
      height: 40,
      borderRadius: 14,
      borderCurve: "continuous",
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.mist,
    },
    sheetLabel: {
      flex: 1,
      fontSize: 16,
      fontWeight: "600",
      letterSpacing: -0.2,
      color: colors.forest,
    },
    sheetCancel: {
      marginTop: 8,
      paddingVertical: 15,
      alignItems: "center",
      borderRadius: 18,
      borderCurve: "continuous",
      backgroundColor: colors.mist,
    },
    sheetCancelText: {
      fontSize: 16,
      fontWeight: "600",
      color: colors.forest,
    },
  });