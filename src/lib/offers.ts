/** Offer helpers shared by the buy page, landing pricing and the trader offers page. */
import type { Offer } from "@/lib/propApi";
import { money, sizeLabel } from "@/lib/portal";

export type ComboItem = { model: string; size: number };

/** Active, started, not expired and not sold out — mirrors the backend's "live" rule. */
export function isLive(o: Offer, now = Date.now()) {
  if (o.status !== "active" || o.isExpired || o.isScheduled) return false;
  if (o.startsAt && new Date(o.startsAt).getTime() > now) return false;
  if (o.expiresAt && new Date(o.expiresAt).getTime() < now) return false;
  return !o.maxRedemptions || o.redeemedCount < o.maxRedemptions;
}

/** Public offers only: ones not restricted to specific users or accounts. */
export const isPublic = (o: Offer) => !(o.userIds?.length || o.accountIds?.length);

/** Does the offer cover this model + account size? Empty scope lists mean "all". */
export function covers(o: Offer, model: string, size: number) {
  const sizeOk = !o.accountSizes?.length || o.accountSizes.map(Number).includes(Number(size));
  const modelOk = !o.models?.length || o.models.some((m) => m.toLowerCase().replace(/[-\s]/g, "") === model.toLowerCase().replace(/[-\s]/g, ""));
  return sizeOk && modelOk;
}

/** Accounts bundled inside a combo offer (`accountSizes` + parallel `models`). */
export function comboItems(o: Pick<Offer, "accountSizes" | "models">): ComboItem[] {
  const sizes = (o.accountSizes ?? []).map(Number).filter((s) => Number.isFinite(s) && s > 0);
  const models = o.models ?? [];
  return sizes.map((size, i) => ({ model: models[i] || models[0] || "Two Step", size }));
}

/** Fixed total USD price of a combo offer. */
export function comboPriceOf(o: { type: Offer["type"]; comboPrice?: number | undefined; buyQuantity?: number | undefined }): number {
  if (o.type !== "combo") return 0;
  return Number(o.comboPrice || o.buyQuantity || 0);
}

/** Live public combo offers ready for purchase on the buy page. */
export const comboFor = (offers: Offer[]) =>
  offers.filter((o) => o.type === "combo" && isLive(o) && isPublic(o) && comboItems(o).length > 0 && comboPriceOf(o) > 0);

/** Live BOGO offers that apply to a plan at checkout. */
export const bogoFor = (offers: Offer[], model: string, size: number) =>
  offers.filter((o) => o.type === "bogo" && isLive(o) && isPublic(o) && covers(o, model, size));

/** Short human summary, e.g. "Buy 1, get 1 free · $100K" or "$5K Two Step + $3K Two Step · $10". */
export function offerSummary(o: Offer) {
  if (o.type === "combo") {
    const items = comboItems(o).map((x) => `${sizeLabel(x.size)} ${x.model}`).join(" + ");
    const total = money(comboPriceOf(o), comboPriceOf(o) % 1 ? 2 : 0);
    return items ? `${items} · ${total}` : `Combo bundle · ${total}`;
  }
  const scope = [o.accountSizes?.length ? o.accountSizes.map((s) => sizeLabel(Number(s))).join(", ") : "", o.models?.length ? o.models.join(", ") : ""].filter(Boolean).join(" · ");
  const what = o.type === "bogo"
    ? `Buy ${o.buyQuantity || 1}, get ${o.freeQuantity || 1} free`
    : `${o.retryLimit || 1} free ${o.retryLimit > 1 ? "retries" : "retry"} if an account fails`;
  return scope ? `${what} · ${scope}` : what;
}

/** Badge text for a size chip, e.g. "+1 free". */
export const bogoBadge = (o: Offer) => `+${o.freeQuantity || 1} free`;

/** What the offer popup shows for one program: its live BOGO, or undefined when only the coupon applies. */
export type Reel = { model: string; bogo: Offer | undefined };

const REEL_MODELS = ["Instant", "One Step", "Two Step"];

/** One reel per program. A program without a live BOGO is kept only when a coupon can stand in for it. */
export function offerReels(offers: Offer[], hasCoupon: boolean): Reel[] {
  const bogos = offers.filter((o) => o.type === "bogo" && isLive(o) && isPublic(o));
  return REEL_MODELS.map((model) => ({
    model,
    bogo: bogos
      .filter((o) => covers({ ...o, accountSizes: [] }, model, 0))
      .sort((a, b) => (b.freeQuantity || 1) - (a.freeQuantity || 1))[0],
  })).filter((r) => r.bogo || hasCoupon);
}

/** One line for all live BOGOs together: "up to" when programs get different amounts. */
export function bogoHeadline(bogos: Offer[]) {
  const free = bogos.map((o) => o.freeQuantity || 1);
  const most = Math.max(...free);
  return `Buy ${bogos[0]?.buyQuantity || 1}, get ${free.every((n) => n === most) ? "" : "up to "}${most} free`;
}
