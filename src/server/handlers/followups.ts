/**
 * Follow-up emails: admin picks an audience segment (unpaid orders, unverified
 * sign-ups, no purchase yet, failed challenge, all traders), edits a branded
 * message and sends it to the selected users. Recipients are always recomputed
 * on the server from the segment, so only real matching users can be emailed.
 */
import { db, eq } from "../db";
import { env } from "../env";
import { emailHtml } from "../email-template";
import { audit, orderPlan, primePlans, sendEmail, sizeLabel } from "../core";
import { HttpError, body, origin, requireAdmin, str, type Ctx } from "../http";
import { emailOffers, offerLabel, offerPreset, offerSections, offerTakesCoupon, type OfferCoupon } from "../offer-email";
import type { DBCoupon, DBOffer, DBOrder, DBPricingPlan, DBUser } from "../types";

export type SegmentId = "unpaid_orders" | "unverified" | "no_orders" | "failed_challenge" | "all_traders" | "crypto_extra_5" | "pricing" | "offers";

type OrderRef = { orderId: string; plan: string; amount: number; orderDate: string; status: string };
type Recipient = {
  userId: string; name: string; email: string; createdAt: string;
  /** Newest matching order (fills {{plan}} / {{amount}} / {{orderId}}). */
  orderId?: string; plan?: string; amount?: number; orderDate?: string;
  /** Every matching order of this user, newest first. */
  orders?: OrderRef[];
  lastFollowUpAt?: string | null;
};

const UNPAID = new Set(["Pending", "Payment Failed"]);
const FAILED = new Set(["Failed"]);

export const SEGMENTS: Record<SegmentId, { label: string; description: string }> = {
  unpaid_orders: { label: "Unpaid orders", description: "Every unpaid order (Pending / Payment Failed) of each user — shows up live as soon as the order is created." },
  unverified: { label: "Unverified sign-ups", description: "Signed up but haven't confirmed their email address." },
  no_orders: { label: "No purchase yet", description: "Active traders who never created an order." },
  failed_challenge: { label: "Failed challenge", description: "Latest challenge failed and no new paid order since — offer a retry." },
  all_traders: { label: "All active traders", description: "Promotions and announcements for every active trader." },
  crypto_extra_5: { label: "5% extra off (crypto)", description: "Promote the extra 5% OFF on crypto payments for $50K, $100K or $200K accounts (the only sizes that get it) — every active trader." },
  pricing: { label: "Pricing", description: "Send the live price list for the accounts you pick — choose exactly which traders get it." },
  offers: { label: "Live offers", description: "One simple email per live offer (Buy 1 get 2 free, bundles) with live prices — every active trader." },
};

/** Default copy per segment. Placeholders: {{name}} {{plan}} {{amount}} {{orderId}} {{coupon}}. */
export const PRESETS: Record<SegmentId, { subject: string; title: string; message: string; ctaLabel: string; ctaPath: string }> = {
  unpaid_orders: {
    subject: "Your {{plan}} challenge is waiting for you",
    title: "Complete your order",
    message: "Hi {{name}},\nyou started an order for the {{plan}} challenge ({{amount}}) but the payment wasn't completed.\nYour spot is still reserved — finish checkout and start trading today.",
    ctaLabel: "Complete payment",
    ctaPath: "/dashboard/orders",
  },
  unverified: {
    subject: "Confirm your Bullish 4ex email",
    title: "One step left",
    message: "Hi {{name}},\nyou're almost there! Confirm your email address to unlock your dashboard and start your first funded challenge.",
    ctaLabel: "Sign in & verify",
    ctaPath: "/login",
  },
  no_orders: {
    subject: "Ready to get funded, {{name}}?",
    title: "Start your funded journey",
    message: "Hi {{name}},\nthanks for joining Bullish 4ex. Pick a challenge, prove your strategy and trade our capital with up to 90% profit split.",
    ctaLabel: "Choose a challenge",
    ctaPath: "/dashboard/new-challenge",
  },
  failed_challenge: {
    subject: "Every great trader has a comeback",
    title: "Ready for another shot?",
    message: "Hi {{name}},\nyour last challenge didn't go to plan — that's part of trading. Take what you learned and start a new challenge today.",
    ctaLabel: "Start a new challenge",
    ctaPath: "/dashboard/new-challenge",
  },
  all_traders: {
    subject: "A special offer for Bullish 4ex traders",
    title: "Limited-time offer",
    message: "Hi {{name}},\nfor a limited time get a discount on any challenge. Don't miss it!",
    ctaLabel: "Claim offer",
    ctaPath: "/pricing",
  },
  crypto_extra_5: {
    subject: "Extra 5% OFF on your {{account}} challenge",
    title: "Extra 5% OFF with crypto",
    message: "Hi {{name}},\nget an extra 5% OFF on the {{account}} account when you pay with crypto at checkout.\nThe extra discount stacks with your promo code — pick your {{account}} challenge and start trading today.",
    ctaLabel: "Claim 5% OFF",
    ctaPath: "/dashboard/new-challenge",
  },
  pricing: {
    subject: "Bullish 4ex challenge pricing for you, {{name}}",
    title: "Our challenge pricing",
    message: "Hi {{name}},\nhere are the current prices for the accounts we picked for you. Choose your size, pass the challenge and trade our capital with up to 90% profit split.",
    ctaLabel: "Get funded now",
    ctaPath: "/dashboard/new-challenge",
  },
  // Fallback only: each live offer brings its own copy (see offerPreset).
  offers: {
    subject: "A live offer for you, {{name}}",
    title: "Our live offers",
    message: "Hi {{name}},\nsee the offers you can use today.",
    ctaLabel: "See the offers",
    ctaPath: "/dashboard/new-challenge",
  },
};

type PriceRow = Pick<DBPricingPlan, "id" | "model" | "size" | "price" | "realPrice">;
const MODEL_ORDER = ["One Step", "Two Step", "Instant", "Flex"];
const money = (n: number) => `$${(Math.round(n * 100) / 100).toLocaleString("en-US", { maximumFractionDigits: 2 })}`;

async function activePlans(): Promise<PriceRow[]> {
  const rows = await db.select<DBPricingPlan>("pricing_plans", { status: eq("active") }, { order: "size.asc" }).catch(() => [] as DBPricingPlan[]);
  return rows
    .map((p) => ({ id: p.id, model: p.model, size: Number(p.size), price: Number(p.price), ...(p.realPrice ? { realPrice: Number(p.realPrice) } : {}) }))
    .sort((a, b) => MODEL_ORDER.indexOf(a.model) - MODEL_ORDER.indexOf(b.model) || a.size - b.size);
}

const publicOffers = async (plans: PriceRow[]) => emailOffers(await db.select<DBOffer>("offers", { status: eq("active") }), plans);

/** The email parts for one live offer. Throws once the offer has ended, so an expired one can't be sent. */
async function offerParts(id: string, coupon?: OfferCoupon) {
  const plans = await activePlans();
  const all = await publicOffers(plans);
  const offer = all.find((o) => o.id === id);
  if (!offer) throw new HttpError(400, "This offer is not live any more. Pick another one.");
  if (offerTakesCoupon(offer)) return { ...offerSections(offer, all, plans, coupon), coupon: coupon?.code };
  // This offer takes no code, but the other offers it lists do: price them with the best live one, like the site does.
  const best = (await db.select<DBCoupon>("coupons", { status: eq("active") }).catch(() => [] as DBCoupon[]))
    .filter((c) => !c.expiresAt || time(c.expiresAt) > Date.now())
    .sort((a, b) => Number(b.discountPercent) - Number(a.discountPercent))[0];
  const other = best && { code: best.code, discountPercent: Number(best.discountPercent), expiresAt: best.expiresAt ?? null };
  return { ...offerSections(offer, all, plans, other), coupon: undefined };
}
type OfferParts = Awaited<ReturnType<typeof offerParts>>;

/** Puts the coupon in the button link, so checkout opens with it applied. */
const withCoupon = (url: string, code?: string) =>
  url && code && !/[?&]coupon=/.test(url) ? `${url}${url.includes("?") ? "&" : "?"}coupon=${encodeURIComponent(code)}` : url;

/** Picks the requested active plans (kept in catalog order). */
async function pickPlans(raw: unknown): Promise<PriceRow[]> {
  const ids = new Set((Array.isArray(raw) ? raw : []).map((x) => str(x)).filter(Boolean));
  if (!ids.size) return [];
  if (ids.size > 30) throw new HttpError(400, "Pick at most 30 accounts for the price list.");
  return (await activePlans()).filter((p) => ids.has(p.id));
}

/** Price-list rows: with a coupon show the discounted price, otherwise strike the "real" price when it's higher. */
function priceRows(plans: PriceRow[], couponPercent?: number): [string, string][] {
  return plans.map((p) => {
    const now = couponPercent ? p.price * (1 - couponPercent / 100) : p.price;
    const was = couponPercent ? p.price : p.realPrice && p.realPrice > p.price ? p.realPrice : 0;
    return [
      `${esc(p.model)} ${sizeLabel(p.size)}`,
      `${was ? `<s style="color:#71717a;font-weight:400">${money(was)}</s>&nbsp; ` : ""}<span style="color:#0057ff">${money(now)}</span>`,
    ];
  });
}

const isSegment = (s: string): s is SegmentId => s in SEGMENTS;
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const time = (s?: string | null) => (s ? new Date(s).getTime() : 0);

async function lastFollowUps(): Promise<Map<string, string>> {
  try {
    const rows = await db.select<{ userId: string; sentAt: string }>("email_logs", { provider: eq("follow-up") }, { select: "userId,sentAt", order: "sentAt.desc", limit: 5000 });
    const map = new Map<string, string>();
    for (const r of rows) if (r.userId && !map.has(r.userId)) map.set(r.userId, r.sentAt);
    return map;
  } catch {
    return new Map(); // email_logs table not created on this project
  }
}

/** Computes every segment's recipients from users + orders. */
async function computeSegments(): Promise<Record<SegmentId, Recipient[]>> {
  const [users, orders, last] = await Promise.all([
    db.select<DBUser>("users", { role: eq("trader"), status: eq("active") }, { order: "createdAt.desc" }),
    db.select<DBOrder>("orders", {}, { select: "id,userId,planId,amountPaid,status,createdAt", order: "createdAt.desc" }),
    lastFollowUps(),
  ]);
  const byUser = new Map<string, DBOrder[]>();
  for (const o of orders) byUser.set(o.userId, [...(byUser.get(o.userId) ?? []), o]); // newest first
  const base = (u: DBUser): Recipient => ({ userId: u.id, name: u.name, email: u.email, createdAt: u.createdAt, lastFollowUpAt: last.get(u.id) ?? null });

  const out: Record<SegmentId, Recipient[]> = { unpaid_orders: [], unverified: [], no_orders: [], failed_challenge: [], all_traders: [], crypto_extra_5: [], pricing: [], offers: [] };
  // All plans come from one request, so the list stays fast.
  const planNames = new Map<string, string>();
  await primePlans(orders);
  await Promise.all([...new Set(orders.map((o) => o.planId))].map(async (id) => planNames.set(id, (await orderPlan({ planId: id })).planName)));
  const ref = (o: DBOrder): OrderRef => ({ orderId: o.id, plan: planNames.get(o.planId) ?? o.planId, amount: Number(o.amountPaid), orderDate: o.createdAt, status: o.status });
  // One recipient per user (one email each), carrying all of their matching orders.
  const withOrders = (r: Recipient, list: DBOrder[]): Recipient => {
    const orders = list.map(ref);
    const [o] = orders;
    return { ...r, orderId: o!.orderId, plan: o!.plan, amount: o!.amount, orderDate: o!.orderDate, orders };
  };
  for (const u of users) {
    const list = byUser.get(u.id) ?? [];
    const r = base(u);
    out.all_traders.push(r);
    out.crypto_extra_5.push(r);
    out.pricing.push(r);
    out.offers.push(r);
    if (u.emailVerified === false) out.unverified.push(r);
    if (!list.length) out.no_orders.push(r);

    const paid = list.filter((o) => !UNPAID.has(o.status));
    // Every unpaid order of the user, not just one — shown immediately so a just-created order appears live.
    const unpaid = list.filter((o) => UNPAID.has(o.status));
    if (unpaid.length) out.unpaid_orders.push(withOrders(r, unpaid));

    const newest = paid[0];
    if (newest && FAILED.has(newest.status)) out.failed_challenge.push(withOrders(r, paid.filter((o) => FAILED.has(o.status))));
  }
  return out;
}

export async function listFollowUps(ctx: Ctx) {
  await requireAdmin(ctx);
  const [segments, coupons, plans] = await Promise.all([
    computeSegments(),
    db.select<DBCoupon>("coupons", { status: eq("active") }).catch(() => [] as DBCoupon[]),
    activePlans(),
  ]);
  const offers = await publicOffers(plans).catch(() => [] as DBOffer[]);
  return {
    segments: (Object.keys(SEGMENTS) as SegmentId[]).map((id) => ({ id, ...SEGMENTS[id], recipients: segments[id] })),
    presets: PRESETS,
    coupons: coupons.filter((c) => !c.expiresAt || time(c.expiresAt) > Date.now()).map((c) => ({ code: c.code, discountPercent: Number(c.discountPercent) })),
    plans,
    offers: offers.map((o) => ({ id: o.id, label: offerLabel(o), takesCoupon: offerTakesCoupon(o), preset: offerPreset(o, plans) })),
    siteUrl: origin(ctx),
    emailConfigured: env.emailConfigured,
  };
}

function fill(text: string, r: Recipient, coupon: string, html: boolean, account = "") {
  const v = (s: string) => (html ? esc(s) : s);
  return text
    .replaceAll("{{account}}", v(account || "challenge"))
    .replaceAll("{{name}}", v(r.name.split(" ")[0] || r.name || "there"))
    .replaceAll("{{plan}}", v(r.plan ?? "challenge"))
    .replaceAll("{{amount}}", r.amount !== undefined ? `$${r.amount.toFixed(2)}` : "")
    .replaceAll("{{orderId}}", v(r.orderId ?? ""))
    .replaceAll("{{coupon}}", v(coupon));
}

/** Renders the email for one recipient (also used by the admin preview). */
export function renderFollowUp(r: Recipient, input: { title: string; message: string; ctaLabel: string; ctaUrl: string; coupon: string; couponPercent?: number | undefined; account?: string; plans?: PriceRow[]; offer?: OfferParts | undefined }) {
  // Offer emails name the code next to the price instead.
  const couponLine = input.coupon && !input.offer
    ? `\n\nUse code <b style="color:#0057ff;letter-spacing:.04em">${esc(input.coupon)}</b>${input.couponPercent ? ` for ${input.couponPercent}% off` : ""} at checkout.`
    : "";
  const account = input.account ?? "";
  const details: [string, string][] = [
    ...(r.orders && r.orders.length > 1
      ? r.orders.map((o): [string, string] => [esc(o.orderId), `${esc(o.plan)} · $${o.amount.toFixed(2)}`])
      : r.orderId ? ([["Order ID", esc(r.orderId)], ["Plan", esc(r.plan ?? "")], ["Amount", `$${(r.amount ?? 0).toFixed(2)}`]] as [string, string][]) : []),
    ...(input.plans?.length ? priceRows(input.plans, input.couponPercent) : []),
  ];
  return emailHtml(fill(input.title, r, input.coupon, true, account), fill(input.message, r, input.coupon, true, account) + couponLine, {
    ...(details.length ? { details } : {}),
    ...(input.ctaLabel && input.ctaUrl ? { cta: { label: esc(input.ctaLabel), url: withCoupon(input.ctaUrl, input.offer?.coupon) } } : {}),
    ...(input.offer ? { ctaNote: input.offer.note, after: input.offer.after } : {}),
  });
}

async function logEmail(r: Recipient, subject: string, html: string, ok: boolean) {
  await db
    .insert("email_logs", { id: `mail-${crypto.randomUUID()}`, userId: r.userId, toEmail: r.email, subject, content: html, status: ok ? "sent" : "failed", provider: "follow-up", sentAt: new Date().toISOString() })
    .catch(() => {});
}

export async function sendFollowUps(ctx: Ctx) {
  const admin = await requireAdmin(ctx);
  const b = await body(ctx);
  const segment = str(b.segment);
  if (!isSegment(segment)) throw new HttpError(400, "Unknown audience segment.");
  const subject = str(b.subject), title = str(b.title), message = str(b.message);
  const ctaLabel = str(b.ctaLabel), coupon = str(b.coupon).toUpperCase(), account = str(b.account);
  let ctaUrl = str(b.ctaUrl);
  if (!subject || !title || !message) throw new HttpError(400, "Subject, heading and message are required.");
  if (ctaUrl && !/^https?:\/\//.test(ctaUrl)) ctaUrl = `${origin(ctx)}${ctaUrl.startsWith("/") ? "" : "/"}${ctaUrl}`;
  if (!env.emailConfigured) throw new HttpError(503, "Email delivery is not configured (SMTP_PASS is missing on the server).");

  let couponPercent: number | undefined;
  let offerCoupon: OfferCoupon | undefined;
  if (coupon) {
    const c = await db.one<DBCoupon>("coupons", { code: eq(coupon) });
    if (!c || c.status !== "active" || (c.expiresAt && time(c.expiresAt) < Date.now())) throw new HttpError(400, `Coupon ${coupon} is not active.`);
    couponPercent = Number(c.discountPercent);
    offerCoupon = { code: c.code, discountPercent: couponPercent, expiresAt: c.expiresAt ?? null };
  }

  const offer = segment === "offers" ? await offerParts(str(b.offerId), offerCoupon) : undefined;
  const plans = await pickPlans(b.planIds);
  if (segment === "pricing" && !plans.length) throw new HttpError(400, "Pick at least one account for the price list.");

  const ids = new Set((Array.isArray(b.userIds) ? (b.userIds as unknown[]) : []).map((x) => str(x)));
  const users = (await computeSegments())[segment].filter((r) => ids.has(r.userId));
  if (!users.length) throw new HttpError(400, "Select at least one recipient from this audience.");
  // perOrder: a separate email for each of the user's orders, each showing only that order.
  // orderIds (optional): only the orders the admin ticked are included / emailed.
  const perOrder = b.perOrder === true;
  const pickedOrders = Array.isArray(b.orderIds) ? new Set((b.orderIds as unknown[]).map((x) => str(x))) : null;
  const withOnly = (r: Recipient, orders: OrderRef[]): Recipient => ({ ...r, orderId: orders[0]!.orderId, plan: orders[0]!.plan, amount: orders[0]!.amount, orderDate: orders[0]!.orderDate, orders });
  const recipients = users.flatMap((r): Recipient[] => {
    if (!r.orders?.length) return [r];
    const orders = r.orders.filter((o) => !pickedOrders || pickedOrders.has(o.orderId));
    if (!orders.length) return [];
    return perOrder ? orders.map((o) => withOnly(r, [o])) : [withOnly(r, orders)];
  });
  if (!recipients.length) throw new HttpError(400, "Select at least one order to email.");
  if (recipients.length > 200) throw new HttpError(400, "Send at most 200 emails per batch.");

  const failed: string[] = [];
  for (let i = 0; i < recipients.length; i += 5) {
    await Promise.all(recipients.slice(i, i + 5).map(async (r) => {
      const html = renderFollowUp(r, { title, message, ctaLabel, ctaUrl, coupon, couponPercent, account, plans, offer });
      const subj = fill(subject, r, coupon, false, account);
      const ok = await sendEmail(r.email, subj, html);
      if (!ok) failed.push(r.email);
      await logEmail(r, subj, html, ok);
    }));
  }
  await audit(admin, "follow_up_send", segment, "email", `${SEGMENTS[segment].label}${perOrder ? " (per order)" : ""}: "${subject}" →${recipients.length - failed.length}/${recipients.length}`);
  return { sentCount: recipients.length - failed.length, failedCount: failed.length, failed };
}

/** Server-rendered preview so the admin sees the exact branded email. */
export async function previewFollowUp(ctx: Ctx) {
  await requireAdmin(ctx);
  const b = await body(ctx);
  const sample: Recipient = {
    userId: "preview", name: str(b.name) || "Ali Khan", email: "trader@example.com", createdAt: new Date().toISOString(),
    ...(b.withOrder ? { orderId: str(b.orderId) || "ORD-10234", plan: str(b.plan) || "Two Step $10K", amount: Number(b.amount) || 89 } : {}),
  };
  let ctaUrl = str(b.ctaUrl);
  if (ctaUrl && !/^https?:\/\//.test(ctaUrl)) ctaUrl = `${origin(ctx)}${ctaUrl.startsWith("/") ? "" : "/"}${ctaUrl}`;
  const offerId = str(b.offerId), code = str(b.coupon).toUpperCase();
  const c = offerId && code ? await db.one<DBCoupon>("coupons", { code: eq(code) }) : null;
  const offer = offerId
    ? await offerParts(offerId, c ? { code: c.code, discountPercent: Number(c.discountPercent), expiresAt: c.expiresAt ?? null } : undefined)
    : undefined;
  return {
    subject: fill(str(b.subject), sample, str(b.coupon).toUpperCase(), false, str(b.account)),
    html: renderFollowUp(sample, {
      title: str(b.title), message: str(b.message), ctaLabel: str(b.ctaLabel), ctaUrl, account: str(b.account),
      coupon: str(b.coupon).toUpperCase(), couponPercent: Number(b.couponPercent) || undefined,
      plans: await pickPlans(b.planIds), offer,
    }),
  };
}
