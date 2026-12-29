import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  emailOffers,
  offerLabel,
  offerPreset,
  offerSections,
  type OfferPlan,
} from "@/server/offer-email";
import { renderFollowUp } from "@/server/handlers/followups";
import type { DBOffer } from "@/server/types";

const offer = (
  id: string,
  models: string[],
  freeQuantity: number,
  extra: Partial<DBOffer> = {},
): DBOffer => ({
  id,
  name: id,
  type: "bogo",
  status: "active",
  accountSizes: [50000, 100000],
  models,
  userIds: [],
  accountIds: [],
  startsAt: "2026-12-28T00:00:00+00:00",
  expiresAt: "2026-12-31T18:59:59+00:00",
  buyQuantity: 1,
  freeQuantity,
  retryLimit: 0,
  maxRedemptions: 0,
  redeemedCount: 0,
  ...extra,
});
const plan = (
  model: OfferPlan["model"],
  size: number,
  price: number,
  realPrice?: number,
): OfferPlan => ({
  id: `pp-${model.toLowerCase().replace(" ", "-")}-${size / 1000}k`,
  model,
  size,
  price,
  ...(realPrice ? { realPrice } : {}),
});

const plans = [
  plan("One Step", 100000, 250),
  plan("One Step", 50000, 137),
  plan("One Step", 10000, 73),
  plan("Two Step", 50000, 116.67),
  plan("Two Step", 100000, 192),
  plan("Instant", 50000, 303),
  plan("Flex", 50000, 9, 70),
  plan("Flex", 100000, 9, 132),
];
const one = offer("one", ["One Step"], 2);
const two = offer("two", ["Two Step"], 3);
const instant = offer("instant", ["Instant"], 1);
const flex = offer("flex", ["Flex"], 1, { expiresAt: "2026-12-30T00:00:00+00:00" });
const combo = offer("combo", ["Two Step", "Two Step"], 0, {
  type: "combo",
  accountSizes: [5000, 3000],
  buyQuantity: 10,
  startsAt: null,
  expiresAt: null,
});
const every = [combo, flex, instant, one, two];
const coupon = { code: "XMAS26", discountPercent: 70, expiresAt: "2026-12-31T00:00:00+00:00" };

const render = (o: DBOffer) => {
  const all = emailOffers(every, plans);
  const p = offerPreset(o, plans);
  return renderFollowUp(
    { userId: "u", name: "Ali Khan", email: "t@example.com", createdAt: "" },
    {
      ...p,
      ctaUrl: `https://x.test${p.ctaPath}`,
      coupon: "XMAS26",
      couponPercent: 70,
      offer: {
        ...offerSections(o, all, plans, coupon),
        coupon: o.type === "bogo" && o !== flex ? "XMAS26" : undefined,
      },
    },
  );
};
const text = (html: string) => html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ");

describe("offer emails", () => {
  beforeEach(
    () => void vi.useFakeTimers({ now: new Date("2026-12-29T12:00:00Z"), toFake: ["Date"] }),
  );
  afterEach(() => void vi.useRealTimers());

  it("lists every live public offer and skips ended or private ones", () => {
    const ended = offer("ended", ["Two Step"], 1, { expiresAt: "2026-10-27T00:00:00+00:00" });
    const mine = offer("private", ["Two Step"], 9, { userIds: ["u1"] });
    expect(emailOffers([...every, ended, mine], plans).map(offerLabel)).toEqual([
      "2-Step: Buy 1, get 3 free",
      "1-Step: Buy 1, get 2 free",
      "Instant: Buy 1, get 1 free",
      "Pay After Pass: Buy 1, get 1 free",
      "$5K + $3K for $10",
    ]);
  });

  it("writes the buy 1 get 2 email with checkout prices, covered sizes and the coupon link", () => {
    const html = render(one),
      t = text(html);
    expect(t).toContain("Three accounts. You pay for one.");
    expect(t).toContain("Hi Ali, Buy one 1-Step account and we add two more for free.");
    expect(t).toContain("Code XMAS26 is already applied, so you pay $42."); // ceil(137 * 0.3)
    expect(t).toContain("$50K + 2 free $42 $100K + 2 free $75");
    expect(t).not.toContain("$10K +"); // size the offer does not cover
    expect(t).toContain(
      "This offer ends 31 December 2026, 18:59 UTC. Prices include code XMAS26, which ends 31 December 2026, 00:00 UTC.",
    );
    expect(html).toContain(
      'href="https://x.test/dashboard/new-challenge?plan=pp-one-step-50k&coupon=XMAS26"',
    );
  });

  it("never discounts Pay After Pass or combos, and names the second fee", () => {
    const f = text(render(flex));
    expect(f).toContain("You pay $9 today.");
    expect(f).toContain(
      "You pay it only for an account that passes, free accounts included ($50K: $",
    );
    expect(f).not.toContain("is already applied");
    const c = render(combo);
    expect(text(c)).toContain("Two accounts. One price: $10.");
    expect(text(c)).toContain("Prices of the other offers include code XMAS26");
    expect(c).toContain('?combo=combo"');
  });
});
