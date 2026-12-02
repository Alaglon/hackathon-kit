// Finance domain contracts. Amounts are ALWAYS integer minor units (HUF forints, EUR cents).
import { z } from "zod";

export const Currency = z.enum(["HUF", "EUR"]);
export type Currency = z.infer<typeof Currency>;

export const Money = z.object({ amount: z.number().int(), currency: Currency });
export type Money = z.infer<typeof Money>;

export const Transaction = z.object({
  id: z.string(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "YYYY-MM-DD"), // string on purpose: no timezone bugs
  amount: z.number().int(), // negative = money out, positive = money in
  currency: Currency,
  description: z.string(),
  counterparty: z.string().optional(),
  category: z.string().optional(),
  isMock: z.boolean().optional(), // true for anything from lib/mock. Never drop it.
});
export type Transaction = z.infer<typeof Transaction>;
