import { Alert } from "react-native";
import * as LocalAuthentication from "expo-local-authentication";

/*
  Tells you which kind of biometric the device offers, so the UI can say
  "Use Face ID" or "Use fingerprint" instead of something generic.
*/
export async function getBiometricType(): Promise<"face" | "fingerprint" | "none"> {
  const types = await LocalAuthentication.supportedAuthenticationTypesAsync();

  if (types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION)) {
    return "face";
  }
  if (types.includes(LocalAuthentication.AuthenticationType.FINGERPRINT)) {
    return "fingerprint";
  }
  return "none";
}

/*
  Asks the person to prove it's them with Face ID, fingerprint, or the phone's
  own passcode / pattern. Resolves true only if they pass.

  If the phone has no screen lock at all, there is nothing to check against, so
  we explain how to set one up and return false instead of letting them through.
*/
export async function confirmIdentity(reason = "Unlock your card"): Promise<boolean> {
  try {
    const level = await LocalAuthentication.getEnrolledLevelAsync();

    if (level === LocalAuthentication.SecurityLevel.NONE) {
      Alert.alert(
        "Set up a screen lock",
        "To unlock private cards, set a passcode, fingerprint or Face ID in your phone's settings first.",
      );
      return false;
    }

const result = await LocalAuthentication.authenticateAsync({
  promptMessage: reason,
  cancelLabel: "Cancel",
  fallbackLabel: "Use passcode",
  disableDeviceFallback: false,
  biometricsSecurityLevel: "weak", // Android: allow Class 2 and Class 3 (the default)
});
    return result.success;
  } catch (e) {
    console.warn("Could not check identity", e);
    return false;
  }
}