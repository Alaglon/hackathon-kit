export type Currency = "HUF" | "EUR";

export type Transaction = {
  id: string;
  date: string; // "YYYY-MM-DD" (string on purpose: no timezone bugs)
  amount: number; // integer MINOR units. Negative = money out, positive = money in.
  currency: Currency;
  description: string;
  counterparty?: string;
  category?: string;
  isMock?: boolean; // true for anything from lib/mock. Never drop this flag.
};
