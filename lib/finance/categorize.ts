// Rule-based categorization: instant, free, explainable. Use the LLM only for what's left in "Other"
// (see .claude/skills/finance-data/SKILL.md).
import { normalize } from "./csv";
import type { Transaction } from "./types";

// Order matters: first match wins. Keywords are accent-free and lowercase.
export const CATEGORY_RULES: { category: string; keywords: string[] }[] = [
  { category: "Income", keywords: ["munkaber", "fizetes", "salary", "payroll", "ber jovairas"] },
  { category: "Rent", keywords: ["alberlet", "lakber", "berleti dij", " rent "] },
  { category: "Utilities", keywords: ["mvm", "elmu", " eon ", "e.on", "fogaz", "vizmuvek", "fcsm", "fkf", "dijbeszedo", "tavho", "kozos koltseg"] },
  { category: "Phone & Internet", keywords: ["telekom", "yettel", "vodafone", "one hungary", " digi ", "invitel"] },
  { category: "Subscriptions", keywords: ["netflix", "spotify", "hbo", "max.com", "disney", "youtube premium", "apple.com/bill", "icloud", "google one", "chatgpt", "openai", "claude.ai", "anthropic", "playstation", "xbox", "microsoft 365", "adobe"] },
  { category: "Groceries", keywords: ["lidl", "aldi", "spar", "tesco", "auchan", "penny", "cba", "coop", "pro-mo"] },
  { category: "Eating out & delivery", keywords: ["wolt", "foodora", "foodpanda", "mcdonald", "burger king", "kfc", "starbucks", "costa", "etterem", "bistro", "pizza", "kavezo"] },
  { category: "Transport", keywords: ["bkk", "mav", "volan", "bolt.eu", "uber", "taxi", "fotaxi", "mol bubi", "ryanair", "wizz"] },
  { category: "Fuel & car", keywords: ["mol ", "omv", "shell", "orlen", "parkolas", "autopalya", "nemzeti mobilfizetesi"] },
  { category: "Health & drugstore", keywords: [" dm ", "dm-drogerie", "rossmann", "patika", "gyogyszertar", "medicover", "fogorvos"] },
  { category: "Shopping", keywords: ["emag", "alza", "temu", "shein", "amazon", "decathlon", "ikea", "mediamarkt", "h&m", "zara"] },
  { category: "Cash", keywords: [" atm ", "keszpenzfelvetel", "cash withdrawal"] },
  { category: "Taxes & fees", keywords: [" nav ", "szja", "adohatosag", "szamlavezetesi dij", "tranzakcios illetek", "kezelesi koltseg"] },
  { category: "Savings & investing", keywords: ["megtakaritas", "befektetes", "allampapir", "map+", "nyugdijpenztar", "savings"] },
];

export function categorize(t: Pick<Transaction, "description" | "counterparty" | "amount">): string {
  const text = ` ${normalize(`${t.counterparty ?? ""} ${t.description}`)} `;
  for (const rule of CATEGORY_RULES) {
    if (rule.keywords.some((k) => text.includes(k))) return rule.category;
  }
  return t.amount > 0 ? "Other income" : "Other";
}

export function categorizeAll(transactions: Transaction[]): Transaction[] {
  return transactions.map((t) => ({ ...t, category: t.category ?? categorize(t) }));
}

/** Spending per category (positive numbers), for one currency. */
export function spendByCategory(transactions: Transaction[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const t of transactions) {
    if (t.amount >= 0) continue;
    const c = t.category ?? categorize(t);
    out[c] = (out[c] ?? 0) - t.amount;
  }
  return out;
}
