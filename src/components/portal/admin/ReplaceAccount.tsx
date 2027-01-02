import { useState } from "react";
import { Button, Field, Modal, Note, Tabs, inputCls, useAction } from "@/components/portal/ui";
import { propApi, type InventoryItem, type Order, type TradingAccount } from "@/lib/propApi";
import { describeAccount, money, sizeLabel } from "@/lib/portal";

/** The delivered login is invalid: send the trader a new one, from inventory or typed by hand. */
export function ReplaceAccount({ account: a, ordersById, stock, onClose, onChanged }: { account: TradingAccount; ordersById: Record<string, Order>; stock: InventoryItem[]; onClose: () => void; onChanged: () => void }) {
  const info = describeAccount(a, ordersById);
  const [source, setSource] = useState<"inventory" | "manual">(stock.length ? "inventory" : "manual");
  const [itemId, setItemId] = useState(stock[0]?.id ?? "");
  const [form, setForm] = useState({ platform: a.platform as string, server: a.server, login: "", passwordMaster: "", passwordInvestor: "", externalStatisticsId: "", graphLink: "" });
  const [done, setDone] = useState(false);
  const { busy, note, setNote, run } = useAction();
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setForm({ ...form, [k]: e.target.value });
  const ready = source === "inventory" ? stock.some((i) => i.id === itemId) : !!(form.login.trim() && form.passwordMaster.trim() && form.server.trim());

  const replace = () =>
    run("replace", async () => {
      const res = await propApi.accounts.replace({ accountId: a.id, ...(source === "inventory" ? { inventoryItemId: itemId } : form) });
      setDone(true);
      setNote(res.emailed
        ? { tone: "success", text: `Login #${a.login} replaced with #${res.account.login}. The new credentials were emailed to the trader.` }
        : { tone: "error", text: `Login replaced with #${res.account.login}, but the email could not be sent. The trader can see the new credentials on their dashboard.` });
      onChanged();
    });

  return (
    <Modal
      open
      onClose={onClose}
      wide
      title={`Replace invalid account #${a.login}`}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>{done ? "Close" : "Cancel"}</Button>
          {!done && <Button variant="primary" busy={busy === "replace"} disabled={!ready} onClick={() => void replace()}>Deliver new credentials</Button>}
        </>
      }
    >
      <div className="space-y-4">
        <p className="text-sm text-muted-foreground">{a.userName} · {a.userEmail} · Order {a.orderId || "—"} · {info.model} {sizeLabel(info.size)} · {info.phase}</p>
        {!done && (
          <>
            <Tabs value={source} onChange={setSource} tabs={[{ id: "inventory", label: "From inventory", count: stock.length }, { id: "manual", label: "Enter manually" }]} />
            {source === "inventory" ? (
              stock.length ? (
                <Field label="New account" hint={`${stock.length} available ${a.platform} ${sizeLabel(info.size)} accounts`}>
                  <select value={itemId} onChange={(e) => setItemId(e.target.value)} className={inputCls}>
                    {!stock.some((i) => i.id === itemId) && <option value="">Select an account</option>}
                    {stock.map((i) => <option key={i.id} value={i.id}>#{i.login} · {i.server}</option>)}
                  </select>
                </Field>
              ) : (
                <p className="text-sm text-amber-500">No {a.platform} {sizeLabel(info.size)} account in inventory. Enter the credentials manually.</p>
              )
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Platform"><select value={form.platform} onChange={set("platform")} className={inputCls}>{["MT5", "MT4", "cTrader"].map((p) => <option key={p}>{p}</option>)}</select></Field>
                <Field label="Server"><input value={form.server} onChange={set("server")} className={inputCls} /></Field>
                <Field label="New login"><input value={form.login} onChange={set("login")} className={inputCls} /></Field>
                <Field label="Master password"><input value={form.passwordMaster} onChange={set("passwordMaster")} className={inputCls} /></Field>
                <Field label="Investor password (optional)"><input value={form.passwordInvestor} onChange={set("passwordInvestor")} className={inputCls} /></Field>
                <Field label="Statistics ID (optional)"><input value={form.externalStatisticsId} onChange={set("externalStatisticsId")} className={inputCls} /></Field>
                <Field label="Public stats link (optional)" className="sm:col-span-2"><input value={form.graphLink} onChange={set("graphLink")} className={inputCls} placeholder="https://" /></Field>
              </div>
            )}
            <p className="text-xs text-muted-foreground">
              The trader is emailed the new login. Balance restarts at {money(info.size)} and the old login's trades and P/L are cleared. The phase stays the same, and #{a.login} will not be delivered to anyone again.
            </p>
          </>
        )}
        {note && <Note tone={note.tone}>{note.text}</Note>}
      </div>
    </Modal>
  );
}
