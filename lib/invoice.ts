import type { YachtRate } from "./types";
import { toCents } from "./format";

export type DayType = "weekday" | "weekend" | "holiday";

/** Mon–Thu = weekday, Fri–Sun = weekend (as on yacht-luxe.com); public holiday / eve is a manual tick. */
export function dayTypeFor(iso: string, holiday: boolean): DayType {
  if (holiday) return "holiday";
  if (!iso) return "weekday";
  const dow = new Date(iso + "T00:00:00Z").getUTCDay(); // 0 Sun … 6 Sat
  return dow >= 1 && dow <= 4 ? "weekday" : "weekend";
}

export function rateFor(rates: YachtRate[], guests: number, day: DayType): { tier?: YachtRate; price: string | null } {
  const tier = rates.find((r) => guests >= r.min_pax && guests <= r.max_pax);
  if (!tier) return { price: null };
  const p = day === "holiday" ? tier.holiday_rate : day === "weekend" ? tier.weekend_rate : tier.weekday_rate;
  return { tier, price: p };
}

export function hoursBetween(start: string, end: string): number | null {
  if (!start || !end) return null;
  const [sh, sm] = start.split(":").map(Number), [eh, em] = end.split(":").map(Number);
  const mins = eh * 60 + em - (sh * 60 + sm);
  return mins > 0 ? Math.round((mins / 60) * 10) / 10 : null;
}

export function calcTotals(amountsCents: number[], pct: number, discountCents: number) {
  const sub = amountsCents.reduce((a, b) => a + b, 0);
  const svc = Math.round((sub * pct) / 100);
  return { sub, svc, before: sub + svc, total: sub + svc - discountCents };
}
export const safeCents = (v: string) => { try { return toCents(v); } catch { return 0; } };

export function fmtTime(t: string | null): string {
  if (!t) return "";
  const [h, m] = t.split(":").map(Number);
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h >= 12 ? "pm" : "am"}`;
}
export function fmtInvDate(iso: string): string {
  return new Date(iso + "T00:00:00Z").toLocaleDateString("en-GB", { timeZone: "UTC", day: "numeric", month: "long", year: "numeric" });
}
export function weekday(iso: string): string {
  return new Date(iso + "T00:00:00Z").toLocaleDateString("en-GB", { timeZone: "UTC", weekday: "long" });
}
