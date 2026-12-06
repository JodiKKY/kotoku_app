import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { Appearance, useColorScheme } from "react-native";
import { darkColors, lightColors, type Palette } from "@/constants/kotoku-theme";

export type Mode = "system" | "light" | "dark";

type ThemeValue = {
  colors: Palette;
  isDark: boolean;
  mode: Mode;
  setMode: (mode: Mode) => void;
};

const STORAGE_KEY = "kotoku.theme-mode";
const ThemeContext = createContext<ThemeValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<Mode>("system");

  // Load the saved choice. The app renders right away with "system" and
  // switches if a different mode was saved, so a storage problem can never
  // leave the screen blank.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const saved = await AsyncStorage.getItem(STORAGE_KEY);
        if (!cancelled && (saved === "light" || saved === "dark" || saved === "system")) {
          setModeState(saved);
        }
      } catch (e) {
        console.warn("Could not load theme mode", e);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Make native UI (alerts, keyboard) follow the choice too.
  useEffect(() => {
    try {
      Appearance.setColorScheme(mode === "system" ? "unspecified" : mode);
    } catch (e) {
      console.warn("Could not set color scheme", e);
    }
  }, [mode]);

  const scheme = useColorScheme();
  // Follow the chosen mode directly, so the UI doesn't depend on the
  // native override having applied yet.
  const isDark = mode === "system" ? scheme === "dark" : mode === "dark";

  const setMode = useCallback((next: Mode) => {
    setModeState(next);
    AsyncStorage.setItem(STORAGE_KEY, next).catch(() => {});
  }, []);

  const value = useMemo<ThemeValue>(
    () => ({ colors: isDark ? darkColors : lightColors, isDark, mode, setMode }),
    [isDark, mode, setMode],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used inside <ThemeProvider>");
  return ctx;
}