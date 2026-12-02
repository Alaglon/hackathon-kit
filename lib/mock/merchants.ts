// ⚠ MOCK reference data. Prices are rough 2025 Budapest ballparks, NOT live prices.
// Employers and landlords are fictional. Merchant names are real chains so categorization looks real.

export const FIRST_NAMES = ["Anna", "Eszter", "Réka", "Zsófia", "Dóra", "Lilla", "Bence", "Máté", "Dániel", "Gergő", "Ádám", "Levente", "Péter", "Katalin", "Balázs"];
export const LAST_NAMES = ["Nagy", "Kovács", "Tóth", "Szabó", "Horváth", "Varga", "Kiss", "Molnár", "Németh", "Farkas", "Balogh", "Papp", "Takács", "Juhász"];
export const CITIES = ["Budapest", "Budapest", "Budapest", "Debrecen", "Szeged", "Pécs", "Győr"];
export const EMPLOYERS = ["Duna Digital Kft.", "Pannon Logisztika Zrt.", "Tisza Software Kft.", "Balaton Retail Kft.", "Kárpát Mérnöki Iroda Kft."];

// Variable spending: [merchant description, minAmount, maxAmount, timesPerMonth range]
export const VARIABLE: { name: string; min: number; max: number; perMonth: [number, number] }[] = [
  { name: "LIDL ÁRUHÁZ", min: 3_000, max: 22_000, perMonth: [3, 6] },
  { name: "SPAR MARKET", min: 1_500, max: 14_000, perMonth: [2, 5] },
  { name: "TESCO HIPERMARKET", min: 5_000, max: 30_000, perMonth: [0, 2] },
  { name: "ALDI", min: 2_500, max: 18_000, perMonth: [0, 3] },
  { name: "PENNY", min: 1_000, max: 9_000, perMonth: [0, 3] },
  { name: "CBA ÉLELMISZER", min: 600, max: 5_000, perMonth: [1, 4] },
  { name: "WOLT BUDAPEST", min: 3_500, max: 9_500, perMonth: [1, 5] },
  { name: "McDONALD'S", min: 2_200, max: 5_500, perMonth: [0, 3] },
  { name: "BOLT.EU/R", min: 1_800, max: 6_500, perMonth: [0, 4] },
  { name: "MOL TÖLTŐÁLLOMÁS", min: 12_000, max: 28_000, perMonth: [0, 2] },
  { name: "DM DROGERIE MARKT", min: 1_500, max: 12_000, perMonth: [1, 2] },
  { name: "ROSSMANN", min: 1_200, max: 8_000, perMonth: [0, 2] },
  { name: "PATIKA GYÓGYSZERTÁR", min: 900, max: 9_000, perMonth: [0, 1] },
  { name: "EMAG.HU", min: 4_000, max: 45_000, perMonth: [0, 1] },
  { name: "ALZA.HU", min: 5_000, max: 60_000, perMonth: [0, 1] },
  { name: "KÁVÉZÓ BISTRO", min: 1_200, max: 4_500, perMonth: [2, 8] },
];

// Fixed monthly bills: [name, amount or [min,max], day of month]
export const BILLS: { name: string; amount: number | [number, number]; day: number; winterExtra?: number }[] = [
  { name: "MVM NEXT ÁRAM", amount: [9_000, 16_000], day: 15 },
  { name: "MVM NEXT GÁZ", amount: [6_000, 12_000], day: 15, winterExtra: 18_000 },
  { name: "FŐVÁROSI VÍZMŰVEK", amount: [4_000, 7_000], day: 18 },
  { name: "TELEKOM MOBIL", amount: 7_990, day: 20 },
  { name: "BKK BÉRLET", amount: 8_950, day: 1 },
];

export const SUBSCRIPTIONS: { name: string; amount: number; currency: "HUF" | "EUR" }[] = [
  { name: "NETFLIX.COM", amount: 4_490, currency: "HUF" },
  { name: "SPOTIFY P1234", amount: 2_290, currency: "HUF" },
  { name: "HBO MAX", amount: 2_990, currency: "HUF" },
  { name: "YOUTUBE PREMIUM", amount: 2_390, currency: "HUF" },
  { name: "APPLE.COM/BILL ICLOUD", amount: 1_190, currency: "HUF" },
  { name: "GYM ALLPASS", amount: 17_900, currency: "HUF" },
  { name: "CHATGPT SUBSCRIPTION", amount: 2_200, currency: "EUR" }, // €22.00 in cents → exercises EUR handling
];
