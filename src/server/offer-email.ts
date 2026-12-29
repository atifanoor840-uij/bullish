/**
 * Offer follow-up emails: one simple email per live public offer (Buy X get Y free, or a fixed-price combo).
 * Every quantity, price, code and date comes from the CRM, with the same price formula as checkout.
 */
import { flexFeeAfterPass } from "../lib/flexFee";
import { computeCheckoutTotal } from "../lib/propApi";
import { comboItems, comboPriceOf, offerLive, sizeLabel } from "./core";
import { FONT, C } from "./email-template";
import type { DBOffer, DBPricingPlan } from "./types";

export type OfferPlan = Pick<DBPricingPlan, "id" | "model" | "size" | "price" | "realPrice">;
export type OfferCoupon = { code: string; discountPercent: number; expiresAt?: string | null };
export type OfferPreset = {
  subject: string;
  title: string;
  message: string;
  ctaLabel: string;
  ctaPath: string;
};

const MODEL_LABEL: Record<string, string> = {
  "One Step": "1-Step",
  "Two Step": "2-Step",
  Instant: "Instant",
  Flex: "Pay After Pass",
};
const OFFER_ORDER = ["Two Step", "One Step", "Instant", "Flex"];
const WORDS = [
  "zero",
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "ten",
];
const word = (n: number) => WORDS[n] ?? String(n);
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const accounts = (n: number) => `account${n === 1 ? "" : "s"}`;
const usd = (n: number) =>
  `$${n.toLocaleString("en-US", n % 1 ? { minimumFractionDigits: 2, maximumFractionDigits: 2 } : {})}`;
const esc = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!,
  );
const utc = (d: string) =>
  `${new Date(d).toLocaleString("en-GB", { timeZone: "UTC", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).replace(" at ", ", ")} UTC`;

const buyOf = (o: DBOffer) => Math.max(1, o.buyQuantity || 1);
const freeOf = (o: DBOffer) => Math.max(1, o.freeQuantity || 1);
const modelsOf = (o: DBOffer) => (o.models?.length ? o.models : OFFER_ORDER);
const nameOf = (o: DBOffer) =>
  modelsOf(o)
    .map((m) => MODEL_LABEL[m] ?? m)
    .join(" / ");

/** Plans a BOGO covers, smallest first. */
const plansFor = (o: DBOffer, plans: OfferPlan[]) =>
  plans
    .filter(
      (p) =>
        modelsOf(o).includes(p.model) &&
        (!o.accountSizes?.length || o.accountSizes.map(Number).includes(p.size)),
    )
    .sort((a, b) => a.size - b.size);

/** What the customer pays now for the offer on this plan. Coupons never apply to Pay After Pass. */
const payFor = (o: DBOffer, p: OfferPlan, coupon?: OfferCoupon) =>
  computeCheckoutTotal({
    catalogPrice: p.price,
    discountPercent: p.model === "Flex" ? 0 : (coupon?.discountPercent ?? 0),
  }) * buyOf(o);

/** Live offers open to everyone that can be bought right now. */
export function emailOffers(offers: DBOffer[], plans: OfferPlan[]) {
  const rank = (o: DBOffer) =>
    o.type === "combo" ? OFFER_ORDER.length : OFFER_ORDER.indexOf(modelsOf(o)[0]!);
  return offers
    .filter((o) => offerLive(o) && !o.userIds?.length && !o.accountIds?.length)
    .filter((o) =>
      o.type === "bogo"
        ? plansFor(o, plans).length > 0
        : o.type === "combo" && comboItems(o).length > 0 && comboPriceOf(o) > 0,
    )
    .sort((a, b) => rank(a) - rank(b));
}

export const offerLabel = (o: DBOffer) =>
  o.type === "combo"
    ? `${comboItems(o)
        .map((i) => sizeLabel(i.size))
        .join(" + ")} for ${usd(comboPriceOf(o))}`
    : `${nameOf(o)}: Buy ${buyOf(o)}, get ${freeOf(o)} free`;

/** Coupons work on every BOGO except Pay After Pass, and never on combos. */
export const offerTakesCoupon = (o: DBOffer) =>
  o.type === "bogo" && modelsOf(o).some((m) => m !== "Flex");

export function offerPreset(o: DBOffer, plans: OfferPlan[]): OfferPreset {
  if (o.type === "combo") {
    const items = comboItems(o);
    const list = items
      .map((i) => `one ${sizeLabel(i.size)} ${MODEL_LABEL[i.model] ?? i.model} account`)
      .join(" and ");
    const price = usd(comboPriceOf(o));
    return {
      subject: `${cap(word(items.length))} ${accounts(items.length)} for ${price}`,
      title: `${cap(word(items.length))} ${accounts(items.length)}. One price: ${price}.`,
      message: `Hi {{name}},\nThis bundle gives you ${list}. You pay ${price} once for everything.`,
      ctaLabel: `Get the bundle for ${price}`,
      ctaPath: `/dashboard/new-challenge?combo=${encodeURIComponent(o.id)}`,
    };
  }
  const buy = buyOf(o),
    free = freeOf(o),
    name = nameOf(o);
  const first = plansFor(o, plans)[0]!;
  return {
    subject: `Buy ${buy}, get ${free} free on ${name} accounts`,
    title: `${cap(word(buy + free))} accounts. You pay for ${word(buy)}.`,
    message: `Hi {{name}},\nBuy ${word(buy)} ${name} ${accounts(buy)} and we add ${word(free)} more for free. The free ${accounts(free)} ${free === 1 ? "is" : "are"} the same size as the one you buy.`,
    ctaLabel: `Get ${word(buy + free)} ${sizeLabel(first.size)} accounts`,
    ctaPath: `/dashboard/new-challenge?plan=${encodeURIComponent(first.id)}`,
  };
}

/** The part under the button: price list, the other live offers and the terms. */
export function offerSections(
  o: DBOffer,
  all: DBOffer[],
  plans: OfferPlan[],
  coupon?: OfferCoupon,
) {
  const code = offerTakesCoupon(o) ? coupon : undefined;
  const free = freeOf(o);
  const list = plansFor(o, plans);
  const first = list[0];
  const multi = modelsOf(o).length > 1;
  const rows: [string, string][] =
    o.type === "combo"
      ? comboItems(o).map((i) => [`${sizeLabel(i.size)} account`, MODEL_LABEL[i.model] ?? i.model])
      : list.map((p) => [
          `${multi ? `${MODEL_LABEL[p.model] ?? p.model} ` : ""}${sizeLabel(p.size)} <span style="color:${C.brand}">+ ${free} free</span>`,
          usd(payFor(o, p, code)),
        ]);
  if (o.type === "combo") rows.push(["<b>You pay</b>", usd(comboPriceOf(o))]);

  const note =
    o.type === "combo"
      ? "Both the price and the accounts are fixed. No code needed."
      : `${code && first?.model !== "Flex" ? `Code ${esc(code.code)} is already applied, so you pay ${usd(payFor(o, first!, code))}.` : `You pay ${usd(payFor(o, first!, code))} today. No code needed.`}<br>The free ${accounts(free)} ${free === 1 ? "is" : "are"} added automatically.`;

  const others = all
    .filter((x) => x.id !== o.id)
    .map((x) => {
      if (x.type === "combo") {
        const items = comboItems(x);
        return {
          name: "Bundle",
          text: `${items.map((i) => `${sizeLabel(i.size)} ${MODEL_LABEL[i.model] ?? i.model}`).join(" + ")}, in one order.`,
          price: usd(comboPriceOf(x)),
        };
      }
      const p = plansFor(x, plans)[0]!;
      const total = buyOf(x) + freeOf(x);
      return {
        name: nameOf(x),
        text: `Buy ${buyOf(x)}, get ${freeOf(x)} free. ${cap(word(total))} ${sizeLabel(p.size)} accounts.`,
        price: usd(payFor(x, p, coupon)),
      };
    });

  // Terms cover this offer and, for Pay After Pass, the later fee wherever its price is shown.
  const flex = (x: DBOffer) => x.type === "bogo" && modelsOf(x).includes("Flex");
  const terms: string[] = [];
  if (o.expiresAt) terms.push(`This offer ends ${utc(o.expiresAt)}.`);
  if (coupon && (code || all.some((x) => x.id !== o.id && offerTakesCoupon(x))))
    terms.push(
      `${code ? "Prices" : "Prices of the other offers"} include code ${esc(coupon.code)}${coupon.expiresAt ? `, which ends ${utc(coupon.expiresAt)}` : ""}. Pay After Pass and bundles need no code.`,
    );
  if (all.some((x) => x.id !== o.id && x.expiresAt)) terms.push("Other offers can end earlier.");
  if (flex(o)) {
    const fees = list
      .filter((p) => p.model === "Flex")
      .map((p) => `${sizeLabel(p.size)}: ${usd(flexFeeAfterPass(p))}`);
    terms.push(
      `Pay After Pass has a second fee. You pay it only for an account that passes, free accounts included (${fees.join(", ")}).`,
    );
  } else if (all.some(flex))
    terms.push("Pay After Pass has a second fee for each account that passes.");
  terms.push("Prices can change after this email is sent. All accounts are simulated.");

  const table = `role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"`;
  const heading = (t: string, s = "") =>
    `<tr><td style="padding:28px 36px 10px;color:${C.ink};font:700 18px/1.3 ${FONT}">${t}${s && `<div style="padding-top:4px;color:${C.text};font:400 14px/1.5 ${FONT}">${s}</div>`}</td></tr>`;
  const box = `<tr><td style="padding:0 36px"><table ${table} bgcolor="${C.box}" style="background:${C.box};border-top:1px dashed #a9bbe0;border-bottom:1px dashed #a9bbe0">
    ${rows
      .map(([k, v], i) => {
        const line = i ? `border-top:1px dashed #a9bbe0;` : "";
        return `<tr><td style="${line}padding:12px 16px;color:${C.ink};font:15px/1.4 ${FONT}">${k}</td><td align="right" style="${line}padding:12px 16px;color:${C.ink};font:700 16px/1.4 ${FONT}">${v}</td></tr>`;
      })
      .join("")}</table></td></tr>`;
  const otherRows = others.length
    ? `${heading("Our other offers")}<tr><td style="padding:0 36px"><table ${table}>${others
        .map((x, i) => {
          const line = i ? `border-top:1px solid ${C.line};` : "";
          return `<tr><td style="${line}padding:11px 0;color:${C.text};font:14px/1.5 ${FONT}"><b style="color:${C.ink}">${x.name}</b><br>${x.text}</td><td align="right" style="${line}padding:11px 0 11px 12px;color:${C.brand};font:700 16px/1.4 ${FONT}">${x.price}</td></tr>`;
        })
        .join("")}</table></td></tr>`
    : "";
  return {
    note,
    after:
      (o.type === "combo"
        ? heading("What you get")
        : heading(
            "Pick your size",
            `Each price is for ${buyOf(o) + free === 2 ? "both" : `all ${word(buyOf(o) + free)}`} accounts together.`,
          )) +
      box +
      otherRows +
      `<tr><td style="padding:22px 36px 0;color:${C.text};font:12px/1.6 ${FONT}">${terms.join(" ")}</td></tr>`,
  };
}
