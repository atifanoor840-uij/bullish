import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const replace = vi.hoisted(() => vi.fn());
vi.mock("@/lib/propApi", async (orig) => {
  const mod = await orig<typeof import("@/lib/propApi")>();
  return { ...mod, propApi: { ...mod.propApi, accounts: { ...mod.propApi.accounts, replace } } };
});

import { ReplaceAccount } from "@/components/portal/admin/ReplaceAccount";
import type { InventoryItem, TradingAccount } from "@/lib/propApi";

const account = {
  id: "100001", userId: "u-1", userName: "Test", userEmail: "t@example.com", orderId: "o-1", platform: "MT5", login: "111", server: "Srv",
  balance: 5000, equity: 5000, todayPl: 0, totalPl: 0, profitTarget: 400, status: "Active", phase: "Phase 1 (Evaluation)", deliveryStatus: "delivered", createdAt: "2026-12-01",
} as unknown as TradingAccount;
const stock = [{ id: "inv-new", platform: "MT5", size: 5000, login: "222", password: "pw", server: "Srv", status: "available" }] as InventoryItem[];
const show = (s: InventoryItem[]) => render(<ReplaceAccount account={account} ordersById={{}} stock={s} onClose={() => {}} onChanged={() => {}} />);
const deliver = () => screen.getByRole("button", { name: /deliver new credentials/i }) as HTMLButtonElement;

describe("replace account dialog", () => {
  beforeEach(() => {
    replace.mockReset();
    replace.mockResolvedValue({ account: { login: "222" }, emailed: true });
  });

  it("offers inventory first and sends the picked item", async () => {
    show(stock);
    fireEvent.click(deliver());
    await waitFor(() => expect(replace).toHaveBeenCalledWith({ accountId: "100001", inventoryItemId: "inv-new" }));
    await screen.findByText(/emailed to the trader/i);
    expect(screen.queryByRole("button", { name: /deliver new credentials/i })).toBeNull();
  });

  it("falls back to manual entry when there is no stock", async () => {
    replace.mockResolvedValue({ account: { login: "999" }, emailed: false });
    show([]);
    expect(deliver().disabled).toBe(true);
    fireEvent.change(screen.getByLabelText(/new login/i), { target: { value: "999" } });
    fireEvent.change(screen.getByLabelText(/master password/i), { target: { value: "new" } });
    fireEvent.click(deliver());
    await waitFor(() => expect(replace).toHaveBeenCalledWith(expect.objectContaining({ accountId: "100001", platform: "MT5", server: "Srv", login: "999", passwordMaster: "new" })));
    await screen.findByText(/email could not be sent/i);
  });
});
