/** Extra discount for paying with crypto. Only these account sizes get it; shared by the checkout page and the server. */
export const CRYPTO_DISCOUNT_PERCENT = 5;
export const CRYPTO_DISCOUNT_SIZES: readonly number[] = [50000, 100000, 200000];

export const cryptoDiscountFor = (size: number) => (CRYPTO_DISCOUNT_SIZES.includes(Number(size)) ? CRYPTO_DISCOUNT_PERCENT : 0);
