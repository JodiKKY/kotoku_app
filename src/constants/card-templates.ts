import type { MaterialCommunityIcons } from "@expo/vector-icons";
import type { ComponentProps } from "react";
import type { PassType } from "@/components/pass-card";
import { dialFor } from "./countries";

type IconName = ComponentProps<typeof MaterialCommunityIcons>["name"];

export type TemplateField = {
  key: string;
  label: string;
  placeholder?: string;
  required?: boolean;
  keyboard?: "default" | "number-pad" | "phone-pad" | "email-address";
  capitalize?: "none" | "words" | "characters" | "sentences";
  digitsOnly?: boolean;
  maxLength?: number;
  secret?: boolean; // hide as dots with a show/hide eye
  sensitive?: boolean; // hidden on the back of the card until the eye is tapped
  multiline?: boolean; // taller box for notes
  encrypted?: boolean; // encrypt on the phone before saving
  kind?: "text" | "country"; // "country" shows the country picker
  defaultValue?: string;
  format?: (text: string) => string; // runs on every keystroke
  validate?: (text: string) => string | null; // returns an error message, or null if OK
};

export type CardTemplate = {
  id: string;
  name: string;
  description: string;
  icon: IconName;
  type: PassType; // which card colour it uses
  defaultName: string; // pre-filled card name
  nameLocked?: boolean; // card name can't be edited
  namePlaceholder: string;
  note?: string;
  fields: TemplateField[];
  summary: (values: Record<string, string>) => string; // the line on the front
};

const tail = (value = "", n = 4) => value.replace(/\s/g, "").slice(-n);

// ---------- input formatting and checks ----------

// GHA-123456789-0
function formatGhanaCard(text: string) {
  const digits = text.replace(/^\s*GHA/i, "").replace(/\D/g, "").slice(0, 10);
  if (!digits) {
    if (text.length > 0 && text.length < 4 && "GHA-".startsWith(text.toUpperCase())) {
      return text.toUpperCase();
    }
    return text.length >= 4 ? "GHA-" : "";
  }
  return "GHA-" + digits.slice(0, 9) + (digits.length > 9 ? "-" + digits[9] : "");
}
const validateGhanaCard = (t: string) =>
  /^GHA-\d{9}-\d$/.test(t) ? null : "Use the format GHA-123456789-0";

// Driver's licence: temporary rule until the exact DVLA format is confirmed
const formatLicence = (t: string) => t.toUpperCase().replace(/[^A-Z0-9-]/g, "");
const validateLicence = (t: string) =>
  /^[A-Z0-9-]{6,15}$/.test(t) ? null : "Enter 6 to 15 letters or numbers";

// Bank card: groups of four, 13 to 19 digits, must pass the Luhn check
const formatCardNumber = (t: string) =>
  t.replace(/\D/g, "").slice(0, 19).replace(/(.{4})/g, "$1 ").trim();

function luhn(num: string) {
  let sum = 0;
  let alt = false;
  for (let i = num.length - 1; i >= 0; i--) {
    let n = Number(num[i]);
    if (alt) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
    alt = !alt;
  }
  return sum % 10 === 0;
}
const validateCardNumber = (t: string) => {
  const d = t.replace(/\s/g, "");
  if (d.length < 13) return "Enter the full card number";
  return luhn(d) ? null : "That card number doesn't look right";
};

// MM/YY
const formatExpiry = (t: string) => {
  const d = t.replace(/\D/g, "").slice(0, 4);
  return d.length <= 2 ? d : d.slice(0, 2) + "/" + d.slice(2);
};
const validateExpiry = (t: string) =>
  /^(0[1-9]|1[0-2])\/\d{2}$/.test(t) ? null : "Use the format MM/YY";

// Phone number without the country code or a leading 0
const formatPhone = (t: string) => t.replace(/\D/g, "").replace(/^0+/, "").slice(0, 12);
const validatePhone = (t: string) => (t.length >= 6 ? null : "Enter a valid phone number");

// ---------- templates ----------

export const templates: CardTemplate[] = [
  {
    id: "student",
    name: "Student ID",
    description: "School, student number, valid until",
    icon: "school-outline",
    type: "id",
    defaultName: "Student ID",
    nameLocked: true,
    namePlaceholder: "Student ID",
    fields: [
      { key: "school", label: "School", placeholder: "e.g. University of Ghana", required: true, capitalize: "words" },
      { key: "studentId", label: "Student ID number", placeholder: "e.g. 004 821", required: true, capitalize: "characters" },
      { key: "holder", label: "Name on ID", capitalize: "words" },
      { key: "programme", label: "Programme", capitalize: "words" },
      { key: "validUntil", label: "Valid until", placeholder: "e.g. 06/2027" },
    ],
    summary: (v) => `ID · ${v.studentId}`,
  },
  {
    id: "national",
    name: "Ghana Card",
    description: "National ID, GHA-000000000-0",
    icon: "card-account-details-outline",
    type: "id",
    defaultName: "Ghana Card",
    nameLocked: true,
    namePlaceholder: "Ghana Card",
    fields: [
      { key: "holder", label: "Name on card", required: true, capitalize: "words", sensitive: true },
      {
        key: "idNumber",
        label: "Ghana Card number",
        placeholder: "GHA-123456789-0",
        required: true,
        capitalize: "characters",
        maxLength: 15,
        sensitive: true,
        format: formatGhanaCard,
        validate: validateGhanaCard,
      },
      { key: "expires", label: "Expires", placeholder: "e.g. 2031", sensitive: true },
    ],
    summary: (v) => `ID · ••••${tail(v.idNumber)}`,
  },
  {
    id: "driver",
    name: "Driver's licence",
    description: "Licence number, class, expiry",
    icon: "car",
    type: "id",
    defaultName: "Driver's licence",
    nameLocked: true,
    namePlaceholder: "Driver's licence",
    fields: [
      { key: "holder", label: "Name on licence", required: true, capitalize: "words" },
      {
        key: "licenceNumber",
        label: "Licence number",
        required: true,
        capitalize: "characters",
        maxLength: 15,
        sensitive: true,
        format: formatLicence,
        validate: validateLicence,
      },
      { key: "licenceClass", label: "Class", capitalize: "characters" },
      { key: "expires", label: "Expires", placeholder: "e.g. 2029" },
    ],
    summary: (v) => `Licence · ••••${tail(v.licenceNumber)}`,
  },
  {
    id: "bank",
    name: "Bank card",
    description: "Bank, name on card, full number and expiry",
    icon: "credit-card-outline",
    type: "bank",
    defaultName: "Bank card",
    namePlaceholder: "e.g. GCB Visa",
    note: "The card number and expiry are encrypted on your phone before saving. We never store the CVV.",
    fields: [
      { key: "bank", label: "Bank", placeholder: "e.g. GCB Bank", required: true, capitalize: "words" },
      { key: "holder", label: "Name on card", capitalize: "words", sensitive: true },
      { key: "network", label: "Visa / Mastercard", placeholder: "e.g. Visa", capitalize: "words" },
      {
        key: "cardNumber",
        label: "Card number",
        placeholder: "1234 5678 9012 3456",
        required: true,
        keyboard: "number-pad",
        maxLength: 23,
        encrypted: true,
        format: formatCardNumber,
        validate: validateCardNumber,
      },
      {
        key: "expiry",
        label: "Expiry date",
        placeholder: "MM/YY",
        required: true,
        keyboard: "number-pad",
        maxLength: 5,
        encrypted: true,
        format: formatExpiry,
        validate: validateExpiry,
      },
    ],
    summary: (v) => `•••• ${tail(v.cardNumber)}`,
  },
  {
    id: "coupon",
    name: "Coupon or voucher",
    description: "Store, code, offer, expiry",
    icon: "ticket-percent-outline",
    type: "reward",
    defaultName: "Coupon",
    namePlaceholder: "e.g. Shoprite voucher",
    fields: [
      { key: "store", label: "Store or brand", required: true, capitalize: "words" },
      { key: "code", label: "Coupon code", required: true, capitalize: "characters" },
      { key: "offer", label: "What it gives", placeholder: "e.g. 20% off", capitalize: "sentences" },
      { key: "expires", label: "Expires", placeholder: "e.g. 31/12/2026" },
    ],
    summary: (v) => `Code · ${v.code}`,
  },
  {
    id: "loyalty",
    name: "Loyalty / rewards",
    description: "Store and membership number",
    icon: "star-circle-outline",
    type: "reward",
    defaultName: "Rewards card",
    namePlaceholder: "e.g. Melcom Rewards",
    fields: [
      { key: "store", label: "Store or brand", required: true, capitalize: "words" },
      { key: "memberNumber", label: "Member number", required: true, capitalize: "characters" },
      { key: "holder", label: "Member name", capitalize: "words" },
    ],
    summary: (v) => `Member · ${v.memberNumber}`,
  },
  {
    id: "login",
    name: "Password or passkey",
    description: "Site or app, username, password, recovery codes",
    icon: "key-outline",
    type: "id",
    defaultName: "",
    namePlaceholder: "e.g. Netflix",
    note: "Passwords, recovery codes and notes are encrypted on your phone. Don't save bank PINs here.",
    fields: [
      { key: "site", label: "Site or app", placeholder: "e.g. netflix.com", required: true, capitalize: "none" },
      { key: "username", label: "Username or email", required: true, capitalize: "none", keyboard: "email-address" },
      { key: "password", label: "Password", secret: true, encrypted: true, capitalize: "none" },
      { key: "passkey", label: "Passkey or recovery code", secret: true, encrypted: true, capitalize: "none" },
      { key: "notes", label: "Notes", multiline: true, encrypted: true, capitalize: "sentences" },
    ],
    summary: (v) => `Login · ${v.username}`,
  },
  {
    id: "note",
    name: "Secure note",
    description: "Wi-Fi codes, account numbers, anything important",
    icon: "note-text-outline",
    type: "id",
    defaultName: "",
    namePlaceholder: "e.g. Home Wi-Fi",
    note: "Everything in a secure note is encrypted on your phone.",
    fields: [
      { key: "details", label: "Details", required: true, multiline: true, encrypted: true, capitalize: "sentences" },
      { key: "secret", label: "Secret (optional)", secret: true, encrypted: true, capitalize: "none" },
    ],
    summary: () => "Secure note",
  },
  {
    id: "contact",
    name: "Contact card",
    description: "Name, country code, phone, email, company",
    icon: "account-box-outline",
    type: "id",
    defaultName: "",
    namePlaceholder: "e.g. Ama Mensah",
    fields: [
      { key: "country", label: "Country code", kind: "country", defaultValue: "GH", required: true },
      {
        key: "phone",
        label: "Phone number",
        placeholder: "24 123 4567",
        required: true,
        keyboard: "phone-pad",
        maxLength: 12,
        format: formatPhone,
        validate: validatePhone,
      },
      { key: "email", label: "Email", keyboard: "email-address", capitalize: "none" },
      { key: "company", label: "Company or role", capitalize: "words" },
      { key: "address", label: "Address", capitalize: "words" },
    ],
    summary: (v) => `+${dialFor(v.country)} ${v.phone}`,
  },
];

export const getTemplate = (id?: string) => templates.find((t) => t.id === id);