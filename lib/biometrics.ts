import { Alert } from "react-native";
import * as LocalAuthentication from "expo-local-authentication";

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
        "To unlock private cards, set a passcode, fingerprint or Face ID in your phone’s settings first.",
      );
      return false;
    }

    const result = await LocalAuthentication.authenticateAsync({
      promptMessage: reason,
      cancelLabel: "Cancel",
      // Leave the phone passcode available when Face ID or fingerprint isn't
      disableDeviceFallback: false,
    });

    return result.success;
  } catch (e) {
    console.warn("Could not check identity", e);
    return false;
  }
}