import { describe, expect, it } from "vitest";
import { bogoHeadline, offerReels } from "@/lib/offers";
import type { Offer } from "@/lib/propApi";

const bogo = (models: string[], freeQuantity: number, extra: Partial<Offer> = {}): Offer => ({
  id: `${models.join()}-${freeQuantity}`,
  name: "BOGO",
  type: "bogo",
  status: "active",
  accountSizes: [50000],
  models,
  userIds: [],
  accountIds: [],
  buyQuantity: 1,
  freeQuantity,
  retryLimit: 0,
  maxRedemptions: 0,
  redeemedCount: 0,
  ...extra,
});
const free = (offers: Offer[], coupon = true) =>
  offerReels(offers, coupon).map((r) => [r.model, r.bogo?.freeQuantity]);

describe("offerReels", () => {
  it("shows each program's own free quantity", () => {
    expect(free([bogo(["Two Step"], 3), bogo(["Instant"], 1), bogo(["One Step"], 2)])).toEqual([
      ["Instant", 1],
      ["One Step", 2],
      ["Two Step", 3],
    ]);
  });

  it("never promises a paused, expired or private BOGO", () => {
    const offers = [
      bogo(["Instant"], 1, { status: "paused" }),
      bogo(["One Step"], 2, { expiresAt: "2020-01-01T00:00:00Z" }),
      bogo(["Two Step"], 3, { userIds: ["u-1"] }),
    ];
    expect(free(offers)).toEqual([
      ["Instant", undefined],
      ["One Step", undefined],
      ["Two Step", undefined],
    ]);
    expect(free(offers, false)).toEqual([]);
  });

  it("applies a BOGO without models to every program", () => {
    expect(free([bogo([], 1)], false)).toEqual([
      ["Instant", 1],
      ["One Step", 1],
      ["Two Step", 1],
    ]);
  });
});

describe("bogoHeadline", () => {
  it("says up to only when programs differ", () => {
    expect(bogoHeadline([bogo(["Instant"], 1), bogo(["Two Step"], 3)])).toBe(
      "Buy 1, get up to 3 free",
    );
    expect(bogoHeadline([bogo(["One Step"], 2)])).toBe("Buy 1, get 2 free");
  });
});
