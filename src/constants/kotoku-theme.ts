/**
 * Kotoku brand colors.
 * These are close matches to the website. If your globals.css uses different
 * hex values for forest, sage, gold, cream or ink, paste them in here.
 */

// No `as const` on purpose: it would make every value a literal type,
// and darkColors couldn't use different values under the same type.
export const lightColors = {
  forest: "#173A2B",
  sage: "#CFE0CB",
  sageLight: "#DCE9DA",
  mint: "#E8F0E5",
  gold: "#F4B63F",
  goldLight: "#F8E3A7",
  cream: "#FBF6EA",
  screen: "#FFFCF4",
  paper: "#F7F3E8",
  mist: "#F0EEE4",
  ink: "#1B2620",
  inkSoft: "rgba(27, 38, 32, 0.55)",
  inkFaint: "rgba(27, 38, 32, 0.08)",
  white: "#FFFFFF",
  line: "#D9D2BF",
  danger: "#B3261E",
};

export type Palette = typeof lightColors;

// Same keys, same roles as the light palette.
// - `forest` (titles, icons, active buttons) becomes a light green.
// - `cream` (text on forest buttons) becomes dark.
// - `white` (card surface) becomes a dark green-grey.
export const darkColors: Palette = {
  forest: "#BFDDB8",
  sage: "#2A4536",
  sageLight: "#233A2D",
  mint: "#1C2E25",
  gold: "#F4B63F",
  goldLight: "#4A3B14",
  cream: "#10201A",
  screen: "#0F1713",
  paper: "#141E19",
  mist: "#223029",
  ink: "#EEF2EC",
  inkSoft: "rgba(238, 242, 236, 0.6)",
  inkFaint: "rgba(238, 242, 236, 0.1)",
  white: "#18241E",
  line: "#2E3D35",
  danger: "#FF8A80",
};

// Kept so files that still import `colors` keep compiling.
// They stay light until you convert them to useTheme().
export const colors = lightColors;

export const layout = {
  screenPadding: 20,
  /** How much of each stacked card stays visible behind the one in front. */
  stackOffset: 60,
} as const;