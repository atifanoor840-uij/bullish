/** Only allow internal dashboard paths as a post-auth target. */
export function safeNext(n: string | null | undefined): string {
  return n && n.startsWith("/dashboard") ? n : "/dashboard";
}

/**
 * After sign-in/sign-up: open the target. A plan picked on the pricing page stays in the URL and is
 * preselected on the buy page. Never create the order here: traders who have not chosen to pay yet
 * would each leave an unpaid order behind.
 */
export function redirectAfterAuth(targetNext: string): void {
  window.location.href = targetNext;
}
