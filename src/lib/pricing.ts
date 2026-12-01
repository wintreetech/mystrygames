export const currencies = ["USD", "EUR"] as const;
export type Currency = typeof currencies[number];

export function money(amount: number, currency: Currency, locale = "en-US") {
  const format = new Intl.NumberFormat(locale, { style: "currency", currency, currencyDisplay: "narrowSymbol" });
  return `${format.format(amount / 100)} ${currency}`;
}

export const ranks = [
  ["Rookie Detective", 0], ["Junior Investigator", 500], ["Field Detective", 1500],
  ["Senior Investigator", 5000], ["Elite Detective", 10000], ["Master Investigator", 25000],
  ["Legendary Detective", 50000],
] as const;
export const rankFor = (xp: number) => ranks.findLast(([, minimum]) => xp >= minimum) ?? ranks[0];

export const achievements = [
  ["first-case", "First Case Solved", "Close an investigation."], ["master-decoder", "Master Decoder", "Solve the archive's cipher investigations."],
  ["evidence-expert", "Evidence Expert", "Inspect all exhibits in a completed case."], ["perfect-deduction", "Perfect Deduction", "Submit a correct deduction on the first attempt."],
  ["ancient-explorer", "Ancient Explorer", "Complete an Ancient Secrets case."], ["cipher-specialist", "Cipher Specialist", "Solve a substitution cipher and close its case."],
  ["timeline-master", "Timeline Master", "Solve a case with a completed timeline reconstruction."], ["observant-detective", "Observant Detective", "Spot and preserve a key exhibit."],
  ["mystery-collector", "Mystery Collector", "Collect at least five case entitlements."], ["complete-season", "Complete Season", "Complete all 25 archive cases."],
] as const;
