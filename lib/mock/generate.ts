// ⚠ MOCK DATA GENERATOR. Everything it returns has isMock: true and ids starting with "mock_".
// Deterministic: same seed → same data, so the demo looks the same every time.
import type { Currency, Transaction } from "../finance/types";
import { BILLS, CITIES, EMPLOYERS, FIRST_NAMES, LAST_NAMES, SUBSCRIPTIONS, VARIABLE } from "./merchants";

export type MockUser = {
  id: string;
  name: string;
  city: string;
  employer: string;
  monthlyNetSalary: number; // HUF
  rent: number; // HUF, 0 if they own
  landlord: string | null;
  subscriptions: string[];
  isMock: true;
};

/** Tiny seeded PRNG (mulberry32). Not crypto, just repeatable. */
export function rng(seed: number) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (min: number, max: number) => min + Math.floor(next() * (max - min + 1));
  const pick = <T,>(xs: readonly T[]) => xs[Math.floor(next() * xs.length)];
  const round = (n: number, step: number) => Math.round(n / step) * step;
  return { next, int, pick, round };
}

export function generateUser(seed = 1): MockUser {
  const r = rng(seed);
  const name = `${r.pick(LAST_NAMES)} ${r.pick(FIRST_NAMES)}`; // Hungarian order: family name first
  const rents = r.next() < 0.75; // most young Budapest professionals rent
  const subs = SUBSCRIPTIONS.filter(() => r.next() < 0.5).map((s) => s.name);
  return {
    id: `mock_user_${seed}`,
    name,
    city: r.pick(CITIES),
    employer: r.pick(EMPLOYERS),
    monthlyNetSalary: r.round(r.int(380_000, 850_000), 1_000),
    rent: rents ? r.round(r.int(170_000, 320_000), 5_000) : 0,
    landlord: rents ? `${r.pick(LAST_NAMES)} ${r.pick(FIRST_NAMES)}` : null,
    subscriptions: subs.length ? subs : ["NETFLIX.COM"],
    isMock: true,
  };
}

const daysInMonth = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate(); // m is 1-12
const iso = (y: number, m: number, d: number) =>
  `${y}-${String(m).padStart(2, "0")}-${String(Math.min(d, daysInMonth(y, m))).padStart(2, "0")}`;

/**
 * Transactions for `months` full months ending with `endMonth` ("YYYY-MM", default: last month).
 * Amounts are integer minor units (HUF forints / EUR cents), negative = spending.
 */
export function generateTransactions(user: MockUser, opts: { months?: number; endMonth?: string; seed?: number } = {}): Transaction[] {
  const months = opts.months ?? 6;
  const r = rng((opts.seed ?? Number(user.id.replace(/\D/g, ""))) * 7919 + 13);
  const lastMonth = new Date();
  lastMonth.setUTCDate(1);
  lastMonth.setUTCMonth(lastMonth.getUTCMonth() - 1);
  const [endYear, endM] = (opts.endMonth ?? lastMonth.toISOString().slice(0, 7)).split("-").map(Number);

  const txs: Transaction[] = [];
  let n = 0;
  const add = (date: string, amount: number, description: string, currency: Currency = "HUF", counterparty?: string) =>
    txs.push({ id: `mock_${user.id}_${++n}`, date, amount, currency, description, counterparty, isMock: true });

  for (let i = months - 1; i >= 0; i--) {
    const total = endYear * 12 + (endM - 1) - i;
    const y = Math.floor(total / 12);
    const m = (total % 12) + 1;
    const dim = daysInMonth(y, m);
    const winter = [11, 12, 1, 2, 3].includes(m);

    add(iso(y, m, 10), user.monthlyNetSalary, `Munkabér ${y}/${String(m).padStart(2, "0")}`, "HUF", user.employer);
    if (user.rent) add(iso(y, m, r.int(1, 5)), -user.rent, "Albérlet díj", "HUF", user.landlord ?? undefined);

    for (const b of BILLS) {
      if (b.name.startsWith("BKK") && user.city !== "Budapest") continue; // Budapest transit pass
      const base = Array.isArray(b.amount) ? r.round(r.int(b.amount[0], b.amount[1]), 10) : b.amount;
      add(iso(y, m, b.day + r.int(0, 2)), -(base + (winter ? (b.winterExtra ?? 0) : 0)), b.name);
    }
    for (const s of SUBSCRIPTIONS.filter((s) => user.subscriptions.includes(s.name))) {
      add(iso(y, m, 7), -s.amount, s.name, s.currency);
    }
    for (const v of VARIABLE) {
      const times = r.int(v.perMonth[0], v.perMonth[1]);
      for (let k = 0; k < times; k++) {
        add(iso(y, m, r.int(1, dim)), -r.round(r.int(v.min, v.max), 10), `${v.name} ${r.int(1000, 9999)}`);
      }
    }
    if (r.next() < 0.5) add(iso(y, m, r.int(1, dim)), -r.pick([10_000, 20_000, 30_000]), "ATM KÉSZPÉNZFELVÉTEL");
    if (r.next() < 0.25) add(iso(y, m, r.int(1, dim)), -r.int(2_500, 12_000), "RYANAIR", "EUR"); // EUR cents
  }
  return txs.sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
}

/** Export like a Hungarian bank (semicolon CSV, "2025.01.10." dates, "-12 990" amounts). Feeds lib/finance/csv.ts. */
export function toBankCsv(transactions: Transaction[]): string {
  const header = "Könyvelés dátuma;Összeg;Pénznem;Partner neve;Közlemény";
  const fmt = (t: Transaction) => {
    if (t.currency === "HUF") return String(t.amount).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
    const abs = Math.abs(t.amount);
    return `${t.amount < 0 ? "-" : ""}${Math.floor(abs / 100)},${String(abs % 100).padStart(2, "0")}`;
  };
  const esc = (s = "") => (/[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
  const rows = transactions.map((t) =>
    [`${t.date.replaceAll("-", ".")}.`, fmt(t), t.currency, esc(t.counterparty ?? t.description), esc(t.description)].join(";"),
  );
  return [header, ...rows].join("\n") + "\n";
}

export function generateDataset(opts: { users?: number; months?: number; seed?: number; endMonth?: string } = {}) {
  const seed = opts.seed ?? 1;
  const users = Array.from({ length: opts.users ?? 3 }, (_, i) => generateUser(seed + i));
  return {
    _notice: "MOCK DATA. Synthetic users and transactions generated by lib/mock/generate.ts. Not real people.",
    users: users.map((u) => ({ ...u, transactions: generateTransactions(u, { months: opts.months, endMonth: opts.endMonth }) })),
  };
}
