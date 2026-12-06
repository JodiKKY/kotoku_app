import Constants, { ExecutionEnvironment } from "expo-constants";
import {
  createUserWithEmailAndPassword,
  getAdditionalUserInfo,
  GoogleAuthProvider,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithCredential,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  updateProfile,
  type User as FirebaseUser,
} from "firebase/auth";
import { doc, serverTimestamp, setDoc } from "firebase/firestore";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { auth, db } from "./firebase";

// Expo Go doesn't include the native Google Sign-In code, so we never load it there.
const isExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

export type AppUser = { uid: string; name: string; email: string };

type AuthValue = {
  user: AppUser | null;
  loading: boolean;
  signUp: (name: string, email: string, password: string) => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  signOut: () => Promise<void>;
};

export function isValidEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

function toAppUser(u: FirebaseUser): AppUser {
  return {
    uid: u.uid,
    name: u.displayName ?? u.email?.split("@")[0] ?? "",
    email: u.email ?? "",
  };
}

function friendlyError(e: unknown): Error {
  const code = (e as { code?: string })?.code;
  switch (code) {
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return new Error("Incorrect email or password.");
    case "auth/email-already-in-use":
      return new Error("An account with this email already exists.");
    case "auth/weak-password":
      return new Error("Password should be at least 6 characters.");
    case "auth/invalid-email":
      return new Error("Enter a valid email address.");
    case "auth/user-disabled":
      return new Error("This account has been disabled.");
    case "auth/too-many-requests":
      return new Error("Too many attempts. Please try again in a bit.");
    case "auth/network-request-failed":
      return new Error("Network error. Check your connection.");
    default:
      return new Error("Something went wrong. Please try again.");
  }
}

// The profile doc is nice to have, but the account already exists by now,
// so a failure here shouldn't block the user.
async function createProfile(uid: string, name: string, email: string) {
  try {
    await setDoc(doc(db, "users", uid), { name, email, createdAt: serverTimestamp() });
  } catch (e) {
    console.warn("Could not create profile document", e);
  }
}

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AppUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    return onAuthStateChanged(auth, (u) => {
      setUser(u ? toAppUser(u) : null);
      setLoading(false);
    });
  }, []);

  const value: AuthValue = {
    user,
    loading,

    async signUp(name, email, password) {
      try {
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        await updateProfile(cred.user, { displayName: name.trim() });
        setUser(toAppUser(cred.user)); // show the real name right away
        await createProfile(cred.user.uid, name.trim(), email.trim());
      } catch (e) {
        throw friendlyError(e);
      }
    },

    async signIn(email, password) {
      try {
        await signInWithEmailAndPassword(auth, email.trim(), password);
      } catch (e) {
        throw friendlyError(e);
      }
    },

    async signInWithGoogle() {
      if (isExpoGo) {
        throw new Error(
          "Google sign-in needs a development build and doesn't work in Expo Go. Use email for now.",
        );
      }

      let google: typeof import("@react-native-google-signin/google-signin");
      try {
        google = await import("@react-native-google-signin/google-signin");
      } catch {
        throw new Error("Google sign-in isn't set up in this build yet.");
      }
      const { GoogleSignin, isSuccessResponse, statusCodes } = google;

      try {
        GoogleSignin.configure({
          webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
        });
        await GoogleSignin.hasPlayServices();
        const response = await GoogleSignin.signIn();
        if (!isSuccessResponse(response)) return; // user closed the sheet

        const idToken = response.data.idToken;
        if (!idToken) throw new Error("No ID token from Google");

        const result = await signInWithCredential(
          auth,
          GoogleAuthProvider.credential(idToken),
        );
        if (getAdditionalUserInfo(result)?.isNewUser) {
          await createProfile(
            result.user.uid,
            result.user.displayName ?? "",
            result.user.email ?? "",
          );
        }
      } catch (e) {
        const code = (e as { code?: string })?.code;
        if (code === statusCodes.SIGN_IN_CANCELLED) return;
        console.warn("Google sign-in error", e); // check this log if it fails
        if (code === "auth/network-request-failed") throw friendlyError(e);
        throw new Error("Google sign-in didn't work. Please try again.");
      }
    },

    async resetPassword(email) {
      try {
        await sendPasswordResetEmail(auth, email.trim());
      } catch (e) {
        throw friendlyError(e);
      }
    },

    async signOut() {
      // Only try to sign out of Google where the Google module actually exists
      if (!isExpoGo) {
        try {
          const { GoogleSignin } = await import("@react-native-google-signin/google-signin");
          await GoogleSignin.signOut(); // so the account picker shows again next time
        } catch {
          // not signed in with Google
        }
      }
      await firebaseSignOut(auth);
    },
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}