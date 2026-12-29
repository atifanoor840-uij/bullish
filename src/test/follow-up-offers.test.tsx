import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { propApi, type FollowUpData } from "@/lib/propApi";
import { Route } from "@/routes/admin/follow-ups";

const preset = (subject: string) => ({
  subject,
  title: subject,
  message: "Hi {{name}}",
  ctaLabel: "Get it",
  ctaPath: "/dashboard/new-challenge",
});

it("picks a live offer and sends its own email", async () => {
  const user = {
    userId: "u1",
    name: "Ali Khan",
    email: "ali@example.com",
    createdAt: "2026-01-01T00:00:00Z",
  };
  const data = {
    segments: [
      { id: "unpaid_orders", label: "Unpaid orders", description: "", recipients: [] },
      { id: "offers", label: "Live offers", description: "", recipients: [user] },
    ],
    presets: { unpaid_orders: preset("Unpaid"), offers: preset("Fallback") },
    coupons: [{ code: "XMAS26", discountPercent: 70 }],
    plans: [],
    offers: [
      {
        id: "one",
        label: "1-Step: Buy 1, get 2 free",
        takesCoupon: true,
        preset: preset("Buy 1, get 2 free"),
      },
      {
        id: "combo",
        label: "$5K + $3K for $10",
        takesCoupon: false,
        preset: preset("Two accounts for $10"),
      },
    ],
    siteUrl: "",
    emailConfigured: true,
  } as unknown as FollowUpData;
  vi.spyOn(propApi.admin, "followUps").mockResolvedValue(data);
  const preview = vi
    .spyOn(propApi.admin, "previewFollowUp")
    .mockResolvedValue({ subject: "", html: "" });
  const send = vi
    .spyOn(propApi.admin, "sendFollowUps")
    .mockResolvedValue({ sentCount: 1, failedCount: 0, failed: [] });

  const Page = Route.options.component!;
  render(<Page />);
  fireEvent.click(await screen.findByRole("button", { name: /Live offers/ }));
  expect(await screen.findByDisplayValue("XMAS26 — 70% off")).toBeTruthy();
  await waitFor(() =>
    expect(preview).toHaveBeenLastCalledWith(
      expect.objectContaining({ offerId: "one", coupon: "XMAS26" }),
    ),
  );

  fireEvent.click(screen.getByRole("button", { name: "$5K + $3K for $10" }));
  expect(screen.queryByText("Coupon (optional)")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: /Send to 1 person/ }));
  fireEvent.click(await screen.findByRole("button", { name: "Send 1" }));
  await waitFor(() =>
    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({
        segment: "offers",
        offerId: "combo",
        coupon: "",
        subject: "Two accounts for $10",
        userIds: ["u1"],
      }),
    ),
  );
});
