import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

const api = vi.hoisted(() => ({ get: vi.fn(), checkNews: vi.fn() }));
vi.mock("@/lib/propApi", () => ({ propApi: { accounts: api } }));

const { AccountDetail } = await import("@/components/portal/AccountDetail");

const load = (over: object) => {
  const account = {
    id: "a1",
    userId: "u1",
    orderId: "o1",
    platform: "MT5",
    login: "123",
    server: "s",
    balance: 100000,
    equity: 100000,
    totalPl: 0,
    todayPl: 0,
    profitTarget: 0,
    size: 100000,
    status: "Funded",
    phase: "Funded (Live)",
    deliveryStatus: "delivered",
    createdAt: "2026-12-01",
    graphLink: "",
    ruleChecks: [],
    ...over,
  };
  api.get.mockResolvedValue({ account, order: null });
  render(<AccountDetail accountId="a1" admin />);
};
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  api.checkNews.mockReset();
});

describe("Check news trading button", () => {
  it("asks first, then shows what was and wasn't checked", async () => {
    load({});
    const button = (await screen.findAllByRole("button", { name: /check news trading/i }))[0]!;
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    fireEvent.click(button);
    expect(api.checkNews).not.toHaveBeenCalled();
    confirm.mockReturnValue(true);
    api.checkNews.mockResolvedValue({
      result: "partial",
      message: "2 of 5 trade(s) could not be checked",
    });
    fireEvent.click(button);
    expect(await screen.findByText(/2 of 5 trade\(s\) could not be checked/)).toBeInTheDocument();
    expect(api.checkNews).toHaveBeenCalledWith("a1");
  });

  it("is hidden in the challenge phase and on failed accounts", async () => {
    load({ status: "Active", phase: "Phase 1 (Evaluation)", profitTarget: 6000 });
    await screen.findAllByText(/Login ID/);
    expect(screen.queryByRole("button", { name: /check news trading/i })).toBeNull();
    cleanup();
    load({ status: "Failed" });
    await screen.findAllByText(/Login ID/);
    expect(screen.queryByRole("button", { name: /check news trading/i })).toBeNull();
  });
});
