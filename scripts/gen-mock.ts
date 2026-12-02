// npm run mock -- [--users 3] [--months 6] [--seed 1]
// Writes mock-data/MOCK-dataset.json and one MOCK bank CSV per user. All synthetic.
import { mkdirSync, writeFileSync } from "node:fs";
import { categorizeAll, spendByCategory } from "../lib/finance/categorize";
import { formatMoney } from "../lib/finance/money";
import { detectRecurring } from "../lib/finance/recurring";
import { generateDataset, toBankCsv } from "../lib/mock/generate";

const arg = (name: string, fallback: number) => {
  const i = process.argv.indexOf(`--${name}`);
  return i !== -1 ? Number(process.argv[i + 1]) : fallback;
};

const data = generateDataset({ users: arg("users", 3), months: arg("months", 6), seed: arg("seed", 1) });
mkdirSync("mock-data", { recursive: true });
writeFileSync("mock-data/MOCK-dataset.json", JSON.stringify(data, null, 2));

console.log(`⚠ ${data._notice}\n`);
for (const u of data.users) {
  writeFileSync(`mock-data/MOCK-${u.id}.csv`, toBankCsv(u.transactions));
  const huf = categorizeAll(u.transactions.filter((t) => t.currency === "HUF"));
  const top = Object.entries(spendByCategory(huf)).sort((a, b) => b[1] - a[1]).slice(0, 3);
  const subs = detectRecurring(u.transactions).filter((r) => r.typicalAmount < 0);
  console.log(`${u.name} (${u.city}, ${u.employer}): salary ${formatMoney(u.monthlyNetSalary, "HUF")}, rent ${formatMoney(u.rent, "HUF")}`);
  console.log(`  ${u.transactions.length} transactions · top spend: ${top.map(([c, v]) => `${c} ${formatMoney(v, "HUF")}`).join(", ")}`);
  console.log(`  recurring: ${subs.map((s) => `${s.merchant} (${formatMoney(s.monthlyCost, s.currency)}/mo)`).join(", ")}\n`);
}
console.log("Wrote mock-data/MOCK-dataset.json and mock-data/MOCK-*.csv");
