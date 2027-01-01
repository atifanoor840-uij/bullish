import { describe, expect, it } from "vitest";
import { isTrackedPage } from "@/lib/analytics";

describe("GTM and Clarity", () => {
  it("cover the public pages", () => {
    for (const p of ["/", "/pricing", "/pricing/", "/start", "/guides", "/guides/some-guide"]) {
      expect(isTrackedPage(p), p).toBe(true);
    }
  });
  it("never cover pages with personal or payment data, or unknown pages", () => {
    for (const p of ["/login", "/signup", "/dashboard", "/dashboard/kyc", "/dashboard/new-challenge", "/admin", "/admin/orders", "/certificates/abc", "/something-new"]) {
      expect(isTrackedPage(p), p).toBe(false);
    }
  });
});
