import { PROOF_BUCKET, db, eq, signedUrl, uploadObject } from "../db";
import { env } from "../env";
import {
  PHASE, WEEKEND_ADDON_PERCENT, accountsOfOrder, activateOrder, activationAccountId, audit, comboItems, comboOfferId, comboPriceOf, comboTag,
  createNextStage, createStageAccount, ensureComboPlan, ensureLegacyPlan, newOrderId, notify, offerLive, orderPlan, orderStatusForPhase,
  releaseInventory, sizeLabel, stagesFor, withPlanNames, withUserNames,
} from "../core";
import { HttpError, body, hmacHex, isAdmin, json, numv, origin, query, requireAdmin, requireUser, safeEqual, str, type Ctx } from "../http";
import { couponExpired } from "./catalog";
import { bullishCheckoutUrl, bullishIdForPrice } from "../../lib/bullishCheckout";
import { cryptoDiscountFor } from "../../lib/cryptoDiscount";
import { CRYPTO_COINS } from "../../lib/cryptoCoins";
import type { DBAccount, DBAffiliate, DBCoupon, DBOffer, DBOrder, DBPricingPlan, DBReferral } from "../types";

export async function listOrders(ctx: Ctx) {
  const user = await requireUser(ctx);
  if (!isAdmin(user)) {
    return { orders: await withPlanNames(await db.select<DBOrder>("orders", { userId: eq(user.id) }, { order: "createdAt.desc" })) };
  }
  const rows = await db.select<DBOrder>("orders", {}, { order: "createdAt.desc" });
  const [orders, planned] = await Promise.all([withUserNames(rows), withPlanNames(rows)]);
  return { orders: orders.map((o, i) => ({ ...o, planName: planned[i]!.planName })) };
}

/** Approved, unspent referral commissions of this user = spendable checkout balance. */
export async function referralBalance(userId: string) {
  const rows = await db.select<DBReferral>("referrals", { affiliateId: eq(userId), status: eq("approved") });
  return +rows.reduce((s, r) => s + Number(r.commissionAmount || 0), 0).toFixed(2);
}

export async function createOrder(ctx: Ctx) {
  const user = await requireUser(ctx);
  const b = await body(ctx);
  // Crypto (NOWPayments / manual QR) or Card (Bullish hosted checkout).
  const paymentMethod = str(b.paymentMethod) || "Crypto";
  const pm = paymentMethod.toLowerCase();
  if (!pm.includes("crypto") && !pm.includes("card")) throw new HttpError(400, "Unsupported payment method.");

  // Combo offer purchase: fixed exact price, no coupons or crypto discount applied.
  const offerId = str(b.offerId);
  if (offerId) {
    const offer = await db.one<DBOffer>("offers", { id: eq(offerId) });
    if (!offer || offer.type !== "combo" || !offerLive(offer)) throw new HttpError(400, "This combo offer is not available right now.");
    if (offer.userIds?.length && !offer.userIds.includes(user.id)) throw new HttpError(403, "This combo offer is not available for your account.");
    const items = comboItems(offer);
    const amount = +comboPriceOf(offer).toFixed(2);
    if (!items.length || amount <= 0) throw new HttpError(400, "This combo offer is not configured properly.");
    if (b.expectedAmount !== undefined && Math.abs(numv(b.expectedAmount) - amount) > 0.01) {
      throw new HttpError(409, "The price changed. Please review the new total.", { code: "PRICE_CHANGED", amount });
    }
    const primary = items[0]!;
    const planId = await ensureComboPlan(primary.model, primary.size, amount);
    const now = new Date().toISOString();
    const [order] = await db.insert<DBOrder>("orders", {
      id: newOrderId(), userId: user.id, planId, couponUsed: comboTag(offer.id), amountPaid: amount, paymentMethod, status: "Pending",
      gatewayRef: "", createdAt: now, updatedAt: now, referralBalanceApplied: 0, weekendHoldingAddon: false, legacyRules: false,
    });
    if (!order) throw new HttpError(500, "Could not create the order.");
    const itemsSummary = items.map((i) => `${sizeLabel(i.size)} ${i.model}`).join(" + ");
    const planName = `${primary.model} ${sizeLabel(primary.size)} · Combo (${items.map((i) => sizeLabel(i.size)).join(" + ")})`;
    await notify(user.id, "Order created", `Order ${order.id} for ${offer.name} (${itemsSummary} — $${amount}) is awaiting payment.`, "info", "email", user.email, {
      details: [
        ["Order ID", order.id],
        ["Combo Offer", offer.name],
        ["Accounts", itemsSummary],
        ["Payment method", paymentMethod],
        ["Amount", `$${amount.toFixed(2)}`],
        ["Status", "Awaiting payment"],
      ],
      cta: { label: "View order", url: `${origin(ctx)}/dashboard` },
    });
    return { order: { ...order, planName } };
  }

  const planId = str(b.planId);
  const plan = await db.one<DBPricingPlan>("pricing_plans", { id: eq(planId) });
  if (!plan) throw new HttpError(404, "Plan not found.");
  if (plan.status !== "active") throw new HttpError(400, "This plan is not available in the pricing catalog.");

  const weekend = !!b.weekendHoldingAddon;
  let base = Number(plan.price) * (weekend ? 1 + WEEKEND_ADDON_PERCENT / 100 : 1);
  // Flex initial price is fixed: coupon / referral-code discounts never apply to it
  // (referral attribution is still kept so the affiliate gets credit).
  const isFlex = plan.model === "Flex";
  let code = str(b.couponUsed).toUpperCase();
  let discount = 0;
  let affiliate: DBAffiliate | null = null;
  if (code) {
    if (code.startsWith("COMBO:")) throw new HttpError(400, "This coupon code is invalid or expired.");
    const coupon = await db.one<DBCoupon>("coupons", { code: eq(code) });
    if (coupon && coupon.status === "active" && !couponExpired(coupon)) {
      if (isFlex) code = "";
      else discount = Number(coupon.discountPercent);
    } else {
      affiliate = await db.one<DBAffiliate>("affiliates", { referralCode: eq(code) });
      if (affiliate && affiliate.userId !== user.id) {
        if (!isFlex) discount = 10;
      } else if (isFlex) {
        affiliate = null;
        code = "";
      } else throw new HttpError(400, "This coupon code is invalid or expired.");
    }
  }
  const isCrypto = paymentMethod.toLowerCase().includes("crypto");
  const pct = discount + (isCrypto ? cryptoDiscountFor(plan.size) : 0);
  const final = Math.ceil(base - base * (pct / 100));
  const referral = b.useReferralBalance ? Math.min(final, await referralBalance(user.id)) : 0;
  const amount = +(final - referral).toFixed(2);
  if (b.expectedAmount !== undefined && Math.abs(numv(b.expectedAmount) - amount) > 0.01) {
    throw new HttpError(409, "The price changed. Please review the new total.", { code: "PRICE_CHANGED", amount });
  }

  await ensureLegacyPlan(plan);
  const now = new Date().toISOString();
  const [order] = await db.insert<DBOrder>("orders", {
    id: newOrderId(), userId: user.id, planId, couponUsed: code, amountPaid: amount, paymentMethod, status: "Pending",
    gatewayRef: "", createdAt: now, updatedAt: now, referralBalanceApplied: referral, weekendHoldingAddon: weekend, legacyRules: false,
  });
  if (!order) throw new HttpError(500, "Could not create the order.");
  if (affiliate && affiliate.userId !== user.id) {
    base = Number(plan.price) * (weekend ? 1 + WEEKEND_ADDON_PERCENT / 100 : 1);
    await db.insert("referrals", {
      referredUserId: user.id, affiliateId: affiliate.userId, orderId: order.id,
      commissionAmount: +((base * 0.9 * Number(affiliate.commissionRate || 10)) / 100).toFixed(2), status: "pending", createdAt: now,
    }).catch(() => {});
  }
  const { planName } = await orderPlan(order);
  await notify(user.id, "Order created", `Order ${order.id} for ${planName} ($${amount}) is awaiting payment.`, "info", "email", user.email, {
    details: [
      ["Order ID", order.id],
      ["Plan", planName],
      ["Payment method", paymentMethod],
      ["Amount", `$${amount.toFixed(2)}`],
      ["Status", "Awaiting payment"],
    ],
    cta: { label: "View order", url: `${origin(ctx)}/dashboard` },
  });
  return { order: { ...order, planName } };
}

export async function updateOrder(ctx: Ctx) {
  const admin = await requireAdmin(ctx);
  const b = await body(ctx);
  const order = await db.one<DBOrder>("orders", { id: eq(str(b.orderId)) });
  if (!order) throw new HttpError(404, "Order not found.");

  if (b.status === undefined && typeof b.legacyRules === "boolean") {
    const [o] = await db.update<DBOrder>("orders", { id: eq(order.id) }, { legacyRules: b.legacyRules, updatedAt: new Date().toISOString() });
    await audit(admin, "order_rulebook", order.id, "order", `Legacy rules ${b.legacyRules ? "on" : "off"}`);
    return { order: o };
  }

  const status = str(b.status);
  if (!status) throw new HttpError(400, "status is required.");
  const { model } = await orderPlan(order);
  const stages = stagesFor(model);
  const accounts = await accountsOfOrder(order.id);
  const latest = accounts.at(-1);
  const now = new Date().toISOString();
  const setStatus = async (s: string) => (await db.update<DBOrder>("orders", { id: eq(order.id) }, { status: s, updatedAt: now }))[0];

  let result: DBOrder | undefined;
  if (status === "Active" || status.toLowerCase() === "paid") {
    result = (await activateOrder(order, { status: status.toLowerCase() === "paid" ? "Paid" : "Active", actor: admin })).order;
  } else if (status === "Step2 Active" || status === "Live Active") {
    const phase = status === "Step2 Active" ? PHASE.P2 : PHASE.FUNDED;
    if (!stages.includes(phase)) throw new HttpError(400, `${model} plans have no ${phase} stage.`);
    if (!accounts.some((a) => a.phase === phase)) {
      const acc = await createStageAccount(order, phase, latest?.platform);
      await notify(order.userId, `${phase} account created`, `Your ${phase} account #${acc.id} is being prepared.`, "success");
    }
    result = await setStatus(status);
  } else if (status === "Failed") {
    if (latest) await db.update("trading_accounts", { id: eq(latest.id) }, { status: "Failed" });
    result = await setStatus("Failed");
    await notify(order.userId, "Challenge failed", `Your account${latest ? ` #${latest.id}` : ""} has been marked as failed.`, "error", "email");
  } else if (status === "Passed") {
    if (!latest) throw new HttpError(400, "This order has no account yet.");
    await db.update("trading_accounts", { id: eq(latest.id) }, { status: "Passed" });
    const next = await createNextStage({ ...latest, status: "Passed" }, order);
    result = next ? (await db.one<DBOrder>("orders", { id: eq(order.id) }))! : await setStatus("Passed");
  } else if (status === "Replaced") {
    if (latest) {
      const { size } = await orderPlan(order);
      await db.update("trading_accounts", { id: eq(latest.id) }, { status: latest.phase === PHASE.FUNDED ? "Funded" : "Active", balance: size, equity: size, todayPl: 0, totalPl: 0 });
    }
    result = await setStatus(latest ? orderStatusForPhase(latest.phase) : "Active");
  } else {
    result = await setStatus(status);
  }
  await audit(admin, "order_status", order.id, "order", `Order ${order.id}: ${order.status} → ${status}`);
  return { order: result };
}

export async function deleteOrder(ctx: Ctx) {
  const admin = await requireAdmin(ctx);
  const id = query(ctx, "id");
  const order = await db.one<DBOrder>("orders", { id: eq(id) });
  if (!order) throw new HttpError(404, "Order not found.");
  const accounts = await accountsOfOrder(id);
  for (const a of accounts) await releaseInventory(a);
  await db.remove("trading_accounts", { orderId: eq(id) });
  await db.remove("orders", { id: eq(id) });
  await audit(admin, "order_delete", id, "order", `Deleted order ${id} and ${accounts.length} account(s)`);
  return { removedAccounts: accounts.length };
}

/* ---------------- payments ---------------- */

export async function payOrder(ctx: Ctx) {
  const user = await requireUser(ctx);
  const b = await body(ctx);
  const order = await db.one<DBOrder>("orders", { id: eq(str(b.orderId)) });
  if (!order || order.userId !== user.id) throw new HttpError(404, "Order not found.");
  if (order.status !== "Pending") throw new HttpError(400, "This order is not awaiting payment.");
  const platform = ["MT4", "MT5", "cTrader"].includes(str(b.platform)) ? str(b.platform) : "MT5";
  // Coin picked at checkout: the gateway then opens straight on its address. Without one, the buyer picks there.
  const coin = CRYPTO_COINS.find((c) => c.id === str(b.coin))?.id;
  let method = order.paymentMethod.toLowerCase();
  // A card order whose total has no card product can never be paid by card: let it be paid with crypto instead.
  if (method.includes("card") && !bullishIdForPrice(order.amountPaid) && str(b.coin)) {
    await db.update("orders", { id: eq(order.id) }, { paymentMethod: "Crypto", updatedAt: new Date().toISOString() });
    method = "crypto";
  }
  if (method.includes("crypto qr")) throw new HttpError(400, "Submit your crypto payment proof instead.");
  if (method.includes("crypto") || method.includes("nowpayments")) {
    if (!env.nowpayments.apiKey) throw new HttpError(503, "Crypto payments are not configured yet (NOWPAYMENTS_API_KEY).");
    const planName = (await withPlanNames([order]))[0]?.planName ?? (await orderPlan(order)).planName;
    const origin = env.appUrl || ctx.url.origin;
    const res = await fetch("https://api.nowpayments.io/v1/invoice", {
      method: "POST",
      headers: { "x-api-key": env.nowpayments.apiKey, "Content-Type": "application/json" },
      body: JSON.stringify({
        price_amount: Number(order.amountPaid.toFixed(2)),
        price_currency: "usd",
        ...(coin ? { pay_currency: coin } : {}),
        order_id: order.id,
        order_description: `Bullish 4ex ${planName} challenge (${platform})`,
        ipn_callback_url: `${origin}/api/orders/pay/nowpayments-webhook`,
        success_url: `${origin}/dashboard/orders?paid=${encodeURIComponent(order.id)}`,
        cancel_url: `${origin}/dashboard/orders?pay=${encodeURIComponent(order.id)}`,
      }),
    });
    const data = (await res.json().catch(() => ({}))) as { id?: string | number; invoice_url?: string; message?: string };
    if (!res.ok || !data.invoice_url) throw new HttpError(502, data.message || "Could not start the crypto checkout.");
    const gatewayRef = `nowpayments:${data.id}:platform=${platform}`;
    await db.update("orders", { id: eq(order.id) }, { gatewayRef, updatedAt: new Date().toISOString() });
    return { provider: "nowpayments", checkoutUrl: data.invoice_url, gatewayRef };
  }
  if (method.includes("card")) {
    const planName = (await withPlanNames([order]))[0]?.planName ?? (await orderPlan(order)).planName;
    // Only ever charge the order's own total, never the plan's undiscounted catalog price.
    const productId = bullishIdForPrice(order.amountPaid);
    if (!productId) throw new HttpError(400, `Card payment is not available for $${order.amountPaid.toFixed(2)}. Please pay with crypto.`);
    const gatewayRef = `bullish:${productId}:platform=${platform}`;
    await db.update("orders", { id: eq(order.id) }, { gatewayRef, updatedAt: new Date().toISOString() });
    return { provider: "bullish", checkoutUrl: bullishCheckoutUrl(productId, planName, order.id), gatewayRef };
  }
  throw new HttpError(400, "Unsupported payment method.");
}

export async function paddleWebhook(ctx: Ctx) {
  const raw = await ctx.req.text();
  const secret = env.paddle.webhookSecret;
  if (!secret) return json({ error: "Webhook secret not configured." }, 503);
  const sig = Object.fromEntries((ctx.req.headers.get("paddle-signature") || "").split(";").map((p) => p.split("=") as [string, string]));
  const ts = sig["ts"], h1 = sig["h1"];
  if (!ts || !h1 || !safeEqual(h1, await hmacHex(secret, `${ts}:${raw}`))) return json({ error: "Invalid signature." }, 401);

  const event = JSON.parse(raw) as { event_type?: string; data?: { id?: string; custom_data?: { orderId?: string; platform?: string } } };
  if (event.event_type !== "transaction.completed") return json({ success: true, ignored: true });
  const orderId = event.data?.custom_data?.orderId;
  const order = orderId ? await db.one<DBOrder>("orders", { id: eq(orderId) }) : null;
  if (!order) return json({ success: true, ignored: "order not found" });
  if (order.status !== "Pending") return json({ success: true, alreadyProcessed: true });
  const platform = event.data?.custom_data?.platform || "MT5";
  await activateOrder(order, { status: "Paid", gatewayRef: `paddle:${event.data?.id}:platform=${platform}` });
  return json({ success: true });
}

export async function whopWebhook(ctx: Ctx) {
  const raw = await ctx.req.text();
  const secret = env.whop.webhookSecret;
  if (secret) {
    const sig = ctx.req.headers.get("webhook-signature") || ctx.req.headers.get("x-whop-signature") || "";
    const ts = ctx.req.headers.get("webhook-timestamp") || "";
    if (sig && ts) {
      const toSign = `${ts}.${raw}`;
      const expected = await hmacHex(secret, toSign);
      if (!sig.includes(expected) && !safeEqual(sig, expected)) return json({ error: "Invalid signature." }, 401);
    }
  }

  let event: { type?: string; action?: string; event?: string; id?: string; data?: any } = {};
  try {
    event = JSON.parse(raw);
  } catch {
    return json({ error: "Invalid JSON" }, 400);
  }

  const eventType = event.type || event.action || event.event;
  if (eventType !== "payment.succeeded" && eventType !== "payment.created" && eventType !== "membership.went_valid") {
    return json({ success: true, ignored: true, eventType });
  }

  const orderId =
    event.data?.metadata?.orderId ||
    event.data?.metadata?.order_id ||
    event.data?.checkout_configuration?.metadata?.orderId ||
    event.data?.custom_fields?.orderId ||
    event.data?.line_items?.[0]?.metadata?.orderId;

  const order = orderId ? await db.one<DBOrder>("orders", { id: eq(orderId) }) : null;
  if (!order) return json({ success: true, ignored: "order not found" });
  if (order.status !== "Pending") return json({ success: true, alreadyProcessed: true });

  const platform =
    event.data?.metadata?.platform ||
    event.data?.checkout_configuration?.metadata?.platform ||
    event.data?.custom_fields?.platform ||
    "MT5";

  const paymentId = event.data?.id || event.id || "whop_payment";
  await activateOrder(order, { status: "Paid", gatewayRef: `whop:${paymentId}:platform=${platform}` });
  return json({ success: true });
}

/**
 * Bullish Academy card checkout → payment success event.
 * POST /api/orders/pay/bullish-webhook
 * Auth (either): header `X-Bullish-Signature: <hex HMAC-SHA256(raw body, BULLISH_WEBHOOK_SECRET)>`
 *             or header `Authorization: Bearer <BULLISH_WEBHOOK_SECRET>`.
 * Body: { event: "payment.succeeded", orderId: "o-123456", amount?: 9, paymentId?: "pay_…", title?: "…" }
 */
export async function bullishWebhook(ctx: Ctx) {
  const raw = await ctx.req.text();
  const secret = env.bullish.webhookSecret;
  if (!secret) return json({ error: "Webhook secret not configured (BULLISH_WEBHOOK_SECRET)." }, 503);
  const sig = (ctx.req.headers.get("x-bullish-signature") || "").replace(/^sha256=/i, "").toLowerCase();
  const bearer = (ctx.req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  const authed = (sig && safeEqual(sig, await hmacHex(secret, raw))) || (bearer && safeEqual(bearer, secret));
  if (!authed) return json({ error: "Invalid signature." }, 401);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- payload shape is defined by Bullish
  let e: any = {};
  try { e = JSON.parse(raw); } catch { return json({ error: "Invalid JSON" }, 400); }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const d: any = e?.data && typeof e.data === "object" ? e.data : e;

  const type = String(e.event || e.type || d.status || "").toLowerCase();
  if (!/(succeeded|success|paid|completed|confirmed)/.test(type)) return json({ success: true, ignored: type || "no event" });

  // Order id: explicit field, metadata, or the "Order o-123456" tag in the checkout title.
  const orderId = String(
    d.orderId || d.order_id || d.ref || d.metadata?.orderId || d.metadata?.order_id || e.orderId ||
    (/\bo-\d+\b/.exec(String(d.title || e.title || ""))?.[0] ?? ""),
  ).trim();
  const order = orderId ? await db.one<DBOrder>("orders", { id: eq(orderId) }) : null;
  if (!order) return json({ success: true, ignored: "order not found", orderId });
  if (order.status !== "Pending") return json({ success: true, alreadyProcessed: true, orderId });
  if (!order.paymentMethod.toLowerCase().includes("card")) return json({ success: true, ignored: "not a card order", orderId });

  const paid = numv(d.amount ?? d.total ?? d.amountPaid);
  if (Number.isFinite(paid) && paid > 0 && paid + 0.01 < Number(order.amountPaid)) {
    return json({ error: `Paid amount $${paid} is less than the order total $${order.amountPaid}.` }, 400);
  }

  const platform = /platform=([A-Za-z0-9]+)/.exec(order.gatewayRef || "")?.[1] || "MT5";
  const productId = /^bullish:(usd-\d+|\d+)/.exec(order.gatewayRef || "")?.[1] || "";
  const paymentId = String(d.paymentId || d.payment_id || d.id || e.id || "paid");
  await activateOrder(order, { status: "Paid", gatewayRef: `bullish:${productId}:${paymentId}:platform=${platform}` });
  return json({ success: true, orderId: order.id, status: "Paid" });
}

/** JSON with object keys sorted recursively — NOWPayments signs the IPN body this way. */
function sortedJson(v: unknown): string {
  const sort = (x: unknown): unknown =>
    Array.isArray(x) ? x.map(sort)
      : x && typeof x === "object" ? Object.fromEntries(Object.keys(x as object).sort().map((k) => [k, sort((x as Record<string, unknown>)[k])]))
        : x;
  return JSON.stringify(sort(v));
}

export async function nowpaymentsWebhook(ctx: Ctx) {
  const raw = await ctx.req.text();
  const secret = env.nowpayments.ipnSecret;
  if (!secret) return json({ error: "IPN secret not configured." }, 503);
  let event: { payment_id?: string | number; invoice_id?: string | number; payment_status?: string; order_id?: string } = {};
  try {
    event = JSON.parse(raw);
  } catch {
    return json({ error: "Invalid JSON" }, 400);
  }
  const sig = (ctx.req.headers.get("x-nowpayments-sig") || "").toLowerCase();
  if (!sig || !safeEqual(sig, await hmacHex(secret, sortedJson(event), "SHA-512"))) return json({ error: "Invalid signature." }, 401);

  if (event.payment_status !== "finished" && event.payment_status !== "confirmed") return json({ success: true, ignored: event.payment_status });
  const order = event.order_id ? await db.one<DBOrder>("orders", { id: eq(event.order_id) }) : null;
  if (!order) return json({ success: true, ignored: "order not found" });
  if (order.status !== "Pending") return json({ success: true, alreadyProcessed: true });
  const platform = /platform=([A-Za-z0-9]+)/.exec(order.gatewayRef || "")?.[1] || "MT5";
  await activateOrder(order, { status: "Paid", gatewayRef: `nowpayments:${event.payment_id ?? event.invoice_id}:platform=${platform}` });
  return json({ success: true });
}

/* ---------------- manual crypto (Crypto QR) ---------------- */

const TXID_RULES: Record<string, RegExp> = {
  USDT_TRC20: /^[a-fA-F0-9]{64}$/,
  BTC: /^[a-fA-F0-9]{64}$/,
  USDT_BEP20: /^0x[a-fA-F0-9]{64}$/,
  USDT_ERC20: /^0x[a-fA-F0-9]{64}$/,
  USDT_POLYGON: /^0x[a-fA-F0-9]{64}$/,
  SOL: /^[1-9A-HJ-NP-Za-km-z]{64,90}$/,
};
const IMAGE_TYPES: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" };

export async function submitManualPayment(ctx: Ctx) {
  const user = await requireUser(ctx);
  const form = await ctx.req.formData().catch(() => null);
  if (!form) throw new HttpError(400, "Expected multipart form data.");
  const orderId = str(form.get("orderId")), walletId = str(form.get("walletId")), txid = str(form.get("txid"));
  const file = form.get("screenshot");
  const order = await db.one<DBOrder>("orders", { id: eq(orderId) });
  if (!order || order.userId !== user.id) throw new HttpError(404, "Order not found.");
  if (order.status !== "Pending") throw new HttpError(400, "This order is not awaiting payment.");
  const rule = TXID_RULES[walletId];
  if (!rule) throw new HttpError(400, "Unknown wallet.");
  if (!rule.test(txid)) throw new HttpError(400, "This transaction ID does not look valid for the selected network.");
  if (!(file instanceof Blob) || !IMAGE_TYPES[file.type]) throw new HttpError(400, "Upload a PNG, JPG or WEBP screenshot.");
  if (file.size > 5 * 1024 * 1024) throw new HttpError(400, "Screenshot must be 5 MB or smaller.");
  const reused = await db.select<DBOrder>("orders", { gatewayRef: `like.manual:*:${txid}:*` }, { select: "id" });
  if (reused.some((o) => o.id !== order.id)) throw new HttpError(409, "This transaction ID was already used for another order.");

  const path = `${order.id}/${Date.now()}.${IMAGE_TYPES[file.type]}`;
  await uploadObject(PROOF_BUCKET, path, file, file.type);
  const [updated] = await db.update<DBOrder>("orders", { id: eq(order.id) }, { gatewayRef: `manual:${walletId}:${txid}:${path}`, updatedAt: new Date().toISOString() });
  await notify(user.id, "Payment proof received", `We received your payment proof for order ${order.id}. Your account will be activated after confirmation.`, "info");
  return { order: updated };
}

export async function viewManualPayment(ctx: Ctx) {
  await requireAdmin(ctx, true);
  const order = await db.one<DBOrder>("orders", { id: eq(query(ctx, "orderId")) });
  if (!order?.gatewayRef?.startsWith("manual:")) throw new HttpError(404, "No payment proof for this order.");
  const [, walletId = "", txid = "", ...rest] = order.gatewayRef.split(":");
  const proofPath = rest.join(":");
  return { url: await signedUrl(PROOF_BUCKET, proofPath), walletId, txid, proofPath };
}

/** Used by the account desk: delivering the first account of a still-pending order activates it. */
export async function ensureOrderActive(order: DBOrder, account: DBAccount) {
  if (order.status === "Pending" || order.status === "Paid") {
    await db.update("orders", { id: eq(order.id) }, { status: orderStatusForPhase(account.phase), updatedAt: new Date().toISOString() });
  }
}
