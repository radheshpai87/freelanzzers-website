/**
 * Money rules for scouts and developers, from the FreeLanZZers Business & Financial Model.
 * All amounts are whole rupees. Nothing here is ever decided by an AI model.
 */
export const DAY = 86_400_000;

export const TIERS = [
  { name: "Starter", from: 1, deals: "0 – 3 deals a quarter", commission: 8, monthly: 2 },
  { name: "Active", from: 4, deals: "4 – 8 deals a quarter", commission: 10, monthly: 3 },
  { name: "Lead Scout", from: 9, deals: "9+ deals a quarter", commission: 12, monthly: 4 },
] as const;

/** The tier for a scout's nth deal of the quarter. */
export const tierFor = (dealsThisQuarter: number) => [...TIERS].reverse().find((t) => dealsThisQuarter >= t.from) ?? TIERS[0];

export const LEAD_WINDOW_DAYS = 90;
export const CLAWBACK_DAYS = 30;
export const MONTHLY_SHARE_MONTHS = 6;
export const MIN_PAYOUT = 500;
/** Share of the start-up amount set aside for developers. The model allows 33% to 44%. */
export const DEV_SHARE = 40;

/** Commission is paid in two halves. The second takes the odd rupee, so they always add up. */
export function commissionHalves(startup: number, percent: number): [number, number] {
  const total = Math.round((startup * percent) / 100);
  const first = Math.floor(total / 2);
  return [first, total - first];
}

const IST = 5.5 * 3_600_000;
/** Start of the calendar quarter, in Indian time. */
export function quarterStart(at: number) {
  const d = new Date(at + IST);
  return Date.UTC(d.getUTCFullYear(), Math.floor(d.getUTCMonth() / 3) * 3, 1) - IST;
}

/** The same day n months later, in Indian time. 31 January plus one month is the last day of February. */
export function addMonths(at: number, n: number) {
  const d = new Date(at + IST);
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n + 1, 0)).getUTCDate();
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n, Math.min(d.getUTCDate(), last), d.getUTCHours(), d.getUTCMinutes()) - IST;
}

/** Clients pay half the start-up amount to begin and the rest after handover. */
export const startupHalves = (startup: number): [number, number] => [Math.ceil(startup / 2), Math.floor(startup / 2)];

export const devPool = (startup: number) => Math.floor((startup * DEV_SHARE) / 100);

/** Splits a pool into whole-rupee shares that add up exactly. */
export function split(pool: number, weights: number[]) {
  const sum = weights.reduce((a, b) => a + b, 0);
  const out = weights.map((w) => Math.floor((pool * w) / sum));
  out[out.length - 1] += pool - out.reduce((a, b) => a + b, 0);
  return out;
}

export function withTds(gross: number, percent: number) {
  const tds = Math.round((gross * percent) / 100);
  return { gross, tds, net: gross - tds };
}
