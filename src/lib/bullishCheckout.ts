/**
 * Card payments go through the Bullish Academy hosted checkout
 * (https://www.bullish-academy.online/bullish-checkout.js).
 * Each product id there has a fixed price and is named after it, so the id follows from the amount.
 */
const BULLISH_ORIGIN = "https://www.bullish-academy.online";

/** The card checkout has one product per whole dollar, "usd-5" to "usd-300". Anything else answers 404 there. */
export const CARD_MIN_USD = 5;
export const CARD_MAX_USD = 300;

/**
 * Card product id that charges exactly `amount`, e.g. 10 → "usd-10".
 * Undefined for totals with cents or outside the range: those cannot be charged exactly, and the
 * payment webhook rejects anything below the order total.
 */
export function bullishIdForPrice(amount: number): string | undefined {
  return Number.isInteger(amount) && amount >= CARD_MIN_USD && amount <= CARD_MAX_USD ? `usd-${amount}` : undefined;
}

/**
 * With an order id, it is sent as `orderId` and also tagged in the title ("… · Order o-123456"),
 * so the payment-success webhook can send it back and we can activate the right order.
 */
export function bullishCheckoutUrl(id: string, title: string, orderId?: string) {
  const params = new URLSearchParams({ id, title: orderId ? `${title} · Order ${orderId}` : title });
  // Same value as the script's `data-bullish-order-id`; sent under both common names.
  if (orderId) { params.set("orderId", orderId); params.set("order_id", orderId); }
  return `${BULLISH_ORIGIN}/api/v1/checkout?${params.toString()}`;
}

/** Opens the Bullish card checkout for an order. */
export function openBullishCheckout(id: string, title: string, orderId?: string) {
  window.location.href = bullishCheckoutUrl(id, title, orderId);
}
