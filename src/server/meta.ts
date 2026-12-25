/**
 * Meta (Facebook) Conversions API: raw event sender + the Purchase event fired when a paid account is delivered.
 */
import { db, eq } from "./db";
import { env } from "./env";
import { sha256Hex } from "./http";
import { META_PIXEL_ID, META_PIXEL_ID_2 } from "../lib/metaPixelIds";
import { purchaseEventId } from "../lib/purchaseEvent";
import type { DBOrder, DBUser } from "./types";

/** Conversions API tokens, one per pixel (hardcoded on purpose — no env setup needed). META_CAPI_TOKEN_2 overrides the second. Server-only file. */
const META_CAPI_TOKEN =
  "EAAhBb2ZBESXEBTMkqZA9UY7Eko6WnMZCjY5esICKTbCzEuqcsOWMoWwswzRYEC8qjZBxJhHIzBLCnsPpMDTS89JvoKnZBlIMMENpzReURqYJ75dD7BXX58R38ovL5wlqybmjX0fUvWoahBPMNnBVfIN334ajntSZBFnBEyB3gyGSMMZAM9qblCGOgD1TSePNAZDZD";
const META_CAPI_TOKEN_2 =
  "EAAVcWeOiMcIBTIZBNtNmZAiJnIrIVtsRtPU1om26LfvEinv1TzxdzhDIei7dUaq06pF4ZAOv4BGSQDe45GfUCy57NZAHn5IFZA0GuOcXvqwiCgdHGa2Ram53g7zl2adFT5SHArrl2fRAMDTrvJp5Guf06ZCmFKkfP4yB65BbEBwwoUriG5auaNRaP5ug0qTwZDZD";

export type CapiEvent = {
  eventName: string; eventId?: string; eventSourceUrl?: string; userData: Record<string, string>; customData?: Record<string, unknown>;
};

/** Sends one event to the Conversions API of both pixels. Returns null on success, or the error text. Never throws. */
export async function postCapi(e: CapiEvent): Promise<string | null> {
  const data = [{
    event_name: e.eventName, event_time: Math.floor(Date.now() / 1000), action_source: "website", user_data: e.userData,
    ...(e.eventId ? { event_id: e.eventId } : {}),
    ...(e.eventSourceUrl ? { event_source_url: e.eventSourceUrl } : {}),
    ...(e.customData ? { custom_data: e.customData } : {}),
  }];
  const post = async (pixelId: string, token: string, testCode?: string) => {
    try {
      const res = await fetch(`https://graph.facebook.com/v19.0/${pixelId}/events?access_token=${encodeURIComponent(token)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ data, ...(testCode ? { test_event_code: testCode } : {}) }),
        signal: AbortSignal.timeout(8000),
      });
      if (res.ok) return null;
      return `Meta ${pixelId} ${res.status}${testCode ? " (test)" : ""}: ${(await res.text()).slice(0, 300)}`;
    } catch (err) {
      return `Meta ${pixelId}: ${err instanceof Error ? err.message : "network error"}`;
    }
  };
  // The real event always goes out. With a test code set, a copy also goes to Events Manager → Test events.
  // Test codes belong to one pixel, so the copy goes to the first pixel only.
  const errors = await Promise.all([
    post(META_PIXEL_ID, META_CAPI_TOKEN),
    post(META_PIXEL_ID_2, env.metaCapiToken2 || META_CAPI_TOKEN_2),
    ...(env.metaTestEventCode ? [post(META_PIXEL_ID, META_CAPI_TOKEN, env.metaTestEventCode)] : []),
  ]);
  return errors.filter(Boolean).join(" | ") || null;
}

/** The trader's details, hashed as Meta requires. The request's IP / user agent belong to an admin or a payment gateway, so they are not used. */
async function hashedUserData(userId: string, user: DBUser | null) {
  const [first = "", ...rest] = (user?.name ?? "").trim().toLowerCase().split(/\s+/);
  const fields: Record<string, string> = {
    em: (user?.email ?? "").trim().toLowerCase(),
    ph: (user?.phone ?? "").replace(/\D/g, "").replace(/^0+/, ""),
    fn: first,
    ln: rest.join(" "),
    external_id: userId,
  };
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(fields)) if (v) out[k] = await sha256Hex(v);
  return out;
}

/**
 * Fires Purchase once per paid order, when its first account is delivered. Free orders (BOGO, retry, combo extras) are skipped.
 * The pixel_events row id is derived from the order, so a repeated delivery can't send it twice.
 * Never throws: tracking must not break a delivery.
 */
export async function trackDeliveredPurchase(order: DBOrder, planName: string) {
  try {
    const value = Number(order.amountPaid);
    if (!(value > 0)) return;
    const eventId = purchaseEventId(order.id);
    const user = await db.one<DBUser>("users", { id: eq(order.userId) });
    const eventSourceUrl = `${env.appUrl || "https://www.bullish4ex.site"}/dashboard/orders`;
    try {
      await db.insert("pixel_events", {
        id: eventId, eventName: "Purchase", eventId, source: "capi", status: "failed", error: "Not sent yet", pixelId: META_PIXEL_ID,
        orderId: order.id, userId: order.userId, userEmail: user?.email ?? null, value, currency: "USD",
        contentName: planName, contentIds: order.planId, eventSourceUrl, createdAt: new Date().toISOString(),
      });
    } catch (err) {
      if ((err as { code?: string }).code === "23505") return; // already fired for this order
    }
    const error = await postCapi({
      eventName: "Purchase", eventId, eventSourceUrl, userData: await hashedUserData(order.userId, user),
      customData: { value, currency: "USD", content_name: planName, content_ids: [order.planId], content_type: "product", num_items: 1, order_id: order.id },
    });
    await db.update("pixel_events", { id: eq(eventId) }, { status: error ? "failed" : "sent", error });
  } catch (err) {
    console.warn("[Meta] Purchase tracking failed for order", order.id, err);
  }
}
