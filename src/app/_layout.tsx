import { SplashScreen, Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { ThemeProvider, useTheme } from "@/lib/theme";
import { AuthProvider, useAuth } from "../../lib/auth";

SplashScreen.preventAutoHideAsync();

function RootNavigator() {
  const { user, loading } = useAuth();
  const { colors, isDark } = useTheme();
  const isSignedIn = !!user;

  useEffect(() => {
    if (!loading) SplashScreen.hideAsync();
  }, [loading]);

  if (loading) return null;

  return (
    <>
      <StatusBar style={isDark ? "light" : "dark"} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.screen },
        }}
      >
        {/* Everyone starts on the wallet. Guests see a preview, and are asked to log in when they try to save a card */}
        <Stack.Screen name="index" />

        {/* Signed out: log in and sign up, opened on top of the wallet */}
        <Stack.Protected guard={!isSignedIn}>
          <Stack.Screen name="login" />
          <Stack.Screen name="signup" />
        </Stack.Protected>

        {/* Signed in only: profile and the add-card pages */}
        <Stack.Protected guard={isSignedIn}>
          <Stack.Screen name="profile" />
          <Stack.Screen name="add" options={{ presentation: "modal" }} />
          <Stack.Screen name="add-template" />
          <Stack.Screen name="add-form" />
        </Stack.Protected>
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <RootNavigator />
      </AuthProvider>
    </ThemeProvider>
  );
}