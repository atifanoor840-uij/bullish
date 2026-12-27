/**
 * Flex (Pay After Pass): what a trader still owes after passing.
 * Shared by the public pricing, the buy page, the admin and the server, so the fee shown is the fee charged.
 */

/** Full Flex price per size, used when the pricing plan has no realPrice set. */
export const FLEX_DEFAULT_REAL_PRICE: Record<number, number> = {
  3000: 35,
  5000: 49,
  10000: 89,
  25000: 179,
  50000: 299,
  100000: 529,
  200000: 999,
};
export const FLEX_ACTIVATION_DISCOUNT = 5;

/** (full price − initial price) with the flat activation discount, rounded up to whole dollars. */
export function flexFeeAfterPass(plan: { size: number; price: number; realPrice?: number | null | undefined }) {
  const real = Number(plan.realPrice || FLEX_DEFAULT_REAL_PRICE[plan.size] || 529);
  return Math.ceil(Math.max(0, real - plan.price) * (1 - FLEX_ACTIVATION_DISCOUNT / 100));
}
