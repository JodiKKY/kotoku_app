import { useRouter } from "expo-router";
import { useRef, useState } from "react";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";
import {
  AuthScreen,
  FormError,
  PrimaryButton,
  TextField,
  type TextInputHandle,
} from "@/components/auth-ui";
import { GoogleButton, OrDivider } from "@/components/google-button";
import { colors } from "@/constants/kotoku-theme";
import { isValidEmail, useAuth } from "../../lib/auth";

export default function LoginScreen() {
  const router = useRouter();
  const { signIn, signInWithGoogle, resetPassword } = useAuth();
  const passwordRef = useRef<TextInputHandle>(null);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const emailError = submitted && !isValidEmail(email) ? "Enter a valid email address." : undefined;
  const passwordError = submitted && password.length === 0 ? "Enter your password." : undefined;

  const busy = loading || googleLoading;

  function changeEmail(text: string) {
    setEmail(text);
    if (formError) setFormError(null);
  }

  function changePassword(text: string) {
    setPassword(text);
    if (formError) setFormError(null);
  }

  async function onSubmit() {
    if (busy) return;
    setSubmitted(true);
    setFormError(null);

    if (!isValidEmail(email) || password.length === 0) return;

    try {
      setLoading(true);
      await signIn(email, password);
      // On success the root layout sends you to the home screen.
    } catch (e) {
      setFormError(
        e instanceof Error ? e.message : "We couldn't log you in. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  }

  async function onGoogle() {
    if (busy) return;
    setFormError(null);
    try {
      setGoogleLoading(true);
      await signInWithGoogle();
    } catch (e) {
      setFormError(
        e instanceof Error ? e.message : "Google sign-in didn't work. Please try again.",
      );
    } finally {
      setGoogleLoading(false);
    }
  }

  async function onForgotPassword() {
    if (busy) return;
    if (!isValidEmail(email)) {
      setSubmitted(true);
      setFormError("Enter your email above first, then tap “Forgot password?”.");
      return;
    }
    try {
      await resetPassword(email);
      Alert.alert(
        "Check your inbox",
        `If an account exists for ${email.trim()}, we've sent a link to reset your password.`,
      );
    } catch (e) {
      setFormError(e instanceof Error ? e.message : "We couldn't send the reset email.");
    }
  }

  return (
    <AuthScreen
      title="Welcome back"
      subtitle="Log in to your wallet."
      footer={
        <View style={styles.footerRow}>
          <Text style={styles.footerText}>Don't have an account?</Text>
          <Pressable
            accessibilityRole="link"
            hitSlop={10}
            onPress={() => router.replace("/signup")}
          >
            <Text style={styles.link}>Sign up</Text>
          </Pressable>
        </View>
      }
    >
      {formError && <FormError message={formError} />}

      <TextField
        label="Email"
        placeholder="you@example.com"
        value={email}
        onChangeText={changeEmail}
        error={emailError}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        textContentType="emailAddress"
        returnKeyType="next"
        onSubmitEditing={() => passwordRef.current?.focus()}
      />

      <TextField
        ref={passwordRef}
        label="Password"
        placeholder="Your password"
        value={password}
        onChangeText={changePassword}
        error={passwordError}
        secure
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="password"
        textContentType="password"
        returnKeyType="go"
        onSubmitEditing={onSubmit}
      />

      <Pressable
        accessibilityRole="link"
        hitSlop={10}
        onPress={onForgotPassword}
        style={styles.forgot}
      >
        <Text style={styles.link}>Forgot password?</Text>
      </Pressable>

      <PrimaryButton label="Log in" onPress={onSubmit} loading={loading} />

      <OrDivider />

      <GoogleButton onPress={onGoogle} loading={googleLoading} />
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  footerRow: { flexDirection: "row", gap: 6, alignItems: "center" },
  footerText: { fontSize: 15, color: colors.inkSoft },
  link: { fontSize: 15, fontWeight: "700", color: colors.forest },
  forgot: { alignSelf: "flex-end" },
});