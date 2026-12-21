import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
} from "firebase/firestore";
import type { PassType } from "@/components/pass-card";
import { db } from "./firebase";

export type SavedCard = {
  id: string;
  label: string;
  number: string; // the line shown on the front
  type: PassType;
  template?: string;
  fields?: Record<string, string>;
  source?: "manual" | "upload" | "scan";
  imageUrl?: string; // added in Step 4
  locked?: boolean; // details stay hidden until unlocked with Face ID, fingerprint or passcode
};
const cardsRef = (uid: string) => collection(db, "users", uid, "cards");

// Live updates: runs now and again whenever the cards change.
// Returns a function that stops listening.
export function watchCards(uid: string, onChange: (cards: SavedCard[]) => void) {
  const q = query(cardsRef(uid), orderBy("createdAt", "desc"));
  return onSnapshot(
    q,
    (snap) =>
      onChange(
        snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SavedCard, "id">) })),
      ),
    (err) => {
      console.warn("Could not load cards", err);
      onChange([]);
    },
  );
}

export async function saveCard(uid: string, card: Omit<SavedCard, "id">) {
  // Firestore rejects `undefined` values, so drop any empty fields
  const data = Object.fromEntries(
    Object.entries(card).filter(([, value]) => value !== undefined),
  );
  await addDoc(cardsRef(uid), { ...data, createdAt: serverTimestamp() });
}

// Lock or unlock one card
export function setCardLocked(uid: string, id: string, locked: boolean) {
  return updateDoc(doc(db, "users", uid, "cards", id), { locked });
}

export function deleteCard(uid: string, id: string) {
  return deleteDoc(doc(db, "users", uid, "cards", id));
}