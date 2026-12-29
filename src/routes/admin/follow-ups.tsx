import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { BadgeCheck, CreditCard, Gift, Megaphone, Percent, RefreshCw, RotateCcw, Send, ShoppingCart, Tag, UserPlus } from "lucide-react";
import {
  Badge, Button, Card, CardHeader, EmptyState, ErrorNote, Field, Loading, Modal, Note, PageHeader, SearchInput, cx, inputCls, useAction, useApi,
} from "@/components/portal/ui";
import { propApi, type FollowUpData, type FollowUpDraft, type FollowUpRecipient, type FollowUpSegmentId } from "@/lib/propApi";
import { fmtDate } from "@/lib/portal";

export const Route = createFileRoute("/admin/follow-ups")({ component: AdminFollowUps });

const ICONS: Record<FollowUpSegmentId, typeof Send> = {
  unpaid_orders: ShoppingCart,
  unverified: BadgeCheck,
  no_orders: UserPlus,
  failed_challenge: RotateCcw,
  all_traders: Megaphone,
  crypto_extra_5: Percent,
  pricing: Tag,
  offers: Gift,
};
const sizeLabel = (n: number) => (n >= 1000 ? `$${+(n / 1000).toFixed(1)}K` : `$${n}`);
const RECENT_MS = 3 * 864e5;
/** How often the audience list is re-fetched so new sign-ups / orders appear live. */
const LIVE_REFRESH_MS = 5_000;
/** Users who joined / ordered within this window get a "New" badge. */
const NEW_MS = 30 * 60_000;
const PLACEHOLDERS = ["{{name}}", "{{plan}}", "{{amount}}", "{{orderId}}", "{{coupon}}", "{{account}}"];
const ACCOUNT_SIZES = ["$5K", "$10K", "$25K", "$50K", "$100K", "$200K"];

/** Ready-made email for one live offer, with the best coupon when the offer takes one. */
const offerDraft = (data: FollowUpData, offer: FollowUpData["offers"][number]): FollowUpDraft => {
  const { ctaPath, ...copy } = offer.preset;
  const best = [...data.coupons].sort((a, b) => b.discountPercent - a.discountPercent)[0];
  return { ...copy, ctaUrl: ctaPath, coupon: offer.takesCoupon ? (best?.code ?? "") : "", account: "", offerId: offer.id };
};

const draftFor = (data: FollowUpData, id: FollowUpSegmentId): FollowUpDraft => {
  if (id === "offers" && data.offers[0]) return offerDraft(data, data.offers[0]);
  const p = data.presets[id];
  const draft: FollowUpDraft = { subject: p.subject, title: p.title, message: p.message, ctaLabel: p.ctaLabel, ctaUrl: p.ctaPath, coupon: "", account: id === "crypto_extra_5" ? "$100K" : "" };
  if (id === "pricing") {
    // Default price list: every Two Step size (or the first few plans if there's no Two Step).
    const two = data.plans.filter((pl) => pl.model === "Two Step");
    draft.planIds = (two.length ? two : data.plans.slice(0, 6)).map((pl) => pl.id);
  }
  return draft;
};

function AdminFollowUps() {
  const { data, error, loading, reload } = useApi(() => propApi.admin.followUps(), [], "/admin");
  const [segment, setSegment] = useState<FollowUpSegmentId>("unpaid_orders");
  const [draft, setDraft] = useState<FollowUpDraft | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState("");
  const [skipRecent, setSkipRecent] = useState(true);
  /** Send a separate email for each of a user's orders instead of one combined email. */
  const [perOrder, setPerOrder] = useState(false);
  /** Orders the admin unticked; an order is included when its user is selected and it isn't here. */
  const [excludedOrders, setExcludedOrders] = useState<Set<string>>(new Set());
  const [preview, setPreview] = useState<{ subject: string; html: string } | null>(null);
  const [confirm, setConfirm] = useState(false);
  const { busy, note, setNote, run } = useAction();

  const seg = data?.segments.find((s) => s.id === segment);
  // Recipients that appeared via a live refresh while this page was open.
  const [arrived, setArrived] = useState<Set<string>>(new Set());
  const isNew = (r: FollowUpRecipient) => arrived.has(r.userId) || Date.now() - new Date(r.orderDate ?? r.createdAt).getTime() < NEW_MS;
  const recent = (r: FollowUpRecipient) => !!r.lastFollowUpAt && Date.now() - new Date(r.lastFollowUpAt).getTime() < RECENT_MS;

  // Reset the draft and selection when the audience changes (not when data reloads after a send).
  const [initFor, setInitFor] = useState<FollowUpSegmentId | null>(null);
  // Recipient IDs already shown for the current audience, so live refreshes can tell who is new.
  const seen = useRef<Set<string>>(new Set());
  useEffect(() => {
    if (!data || !seg) return;
    if (initFor !== segment) {
      setInitFor(segment);
      setDraft(draftFor(data, segment));
      setSelected(new Set(seg.recipients.filter((r) => !skipRecent || !recent(r)).map((r) => r.userId)));
      seen.current = new Set(seg.recipients.map((r) => r.userId));
      setArrived(new Set());
      setExcludedOrders(new Set());
      setNote(null);
      return;
    }
    // Live refresh: auto-select newly arrived users and drop ones who left this audience.
    const ids = new Set(seg.recipients.map((r) => r.userId));
    const fresh = seg.recipients.filter((r) => !seen.current.has(r.userId) && (!skipRecent || !recent(r)));
    if (fresh.length) setArrived((a) => new Set([...a, ...fresh.map((r) => r.userId)]));
    seen.current = ids;
    setSelected((s) => {
      const n = new Set([...s].filter((id) => ids.has(id)));
      fresh.forEach((r) => n.add(r.userId));
      return n;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, segment]);

  // Live data: poll while the tab is visible, and refresh as soon as the admin comes back to it.
  // Paused while the send confirmation is open or a send is running so the list can't change mid-send.
  const [updatedAt, setUpdatedAt] = useState<number>(Date.now());
  const [, tick] = useState(0);
  useEffect(() => { if (data) setUpdatedAt(Date.now()); }, [data]);
  const paused = confirm || busy === "send";
  useEffect(() => {
    if (paused) return;
    const refresh = () => { if (document.visibilityState === "visible") void reload(); };
    const id = setInterval(refresh, LIVE_REFRESH_MS);
    const clock = setInterval(() => tick((n) => n + 1), 5_000);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      clearInterval(id);
      clearInterval(clock);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, [paused, reload]);
  const ago = Math.max(0, Math.round((Date.now() - updatedAt) / 1000));

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = (seg?.recipients ?? []).filter((r) => !q || r.name.toLowerCase().includes(q) || r.email.toLowerCase().includes(q) || r.orderId?.toLowerCase().includes(q) || r.orders?.some((o) => o.orderId.toLowerCase().includes(q)));
    // Newest activity first, so a just-registered user / just-created order is always at the top.
    const at = (r: FollowUpRecipient) => new Date(r.orderDate ?? r.createdAt).getTime() || 0;
    return [...list].sort((a, b) => at(b) - at(a));
  }, [seg, search]);

  const coupon = data?.coupons.find((c) => c.code === draft?.coupon);
  const hasOrder = segment === "unpaid_orders" || segment === "failed_challenge";

  // Debounced server-rendered preview of the exact branded email.
  useEffect(() => {
    if (!draft) return;
    const t = setTimeout(() => {
      propApi.admin.previewFollowUp({ ...draft, withOrder: hasOrder, ...(coupon ? { couponPercent: coupon.discountPercent } : {}) })
        .then(setPreview)
        .catch(() => setPreview(null));
    }, 400);
    return () => clearTimeout(t);
  }, [draft, hasOrder, coupon]);

  const orderIdsOf = (r: FollowUpRecipient) => (r.orders ?? []).map((o) => o.orderId);
  const toggle = (id: string) => {
    // Re-ticking a user includes all of their orders again.
    const r = seg?.recipients.find((x) => x.userId === id);
    if (r && !selected.has(id)) setExcludedOrders((ex) => { const n = new Set(ex); orderIdsOf(r).forEach((o) => n.delete(o)); return n; });
    setSelected((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  };
  const orderOn = (r: FollowUpRecipient, orderId: string) => selected.has(r.userId) && !excludedOrders.has(orderId);
  const toggleOrder = (r: FollowUpRecipient, orderId: string) => {
    const all = orderIdsOf(r);
    const ex = new Set(excludedOrders);
    if (orderOn(r, orderId)) {
      ex.add(orderId);
      // Last order unticked → the user is no longer selected.
      if (all.every((o) => ex.has(o))) {
        all.forEach((o) => ex.delete(o));
        setSelected((s) => { const n = new Set(s); n.delete(r.userId); return n; });
      }
    } else if (!selected.has(r.userId)) {
      // Ticking one order of an unselected user selects just that order.
      all.forEach((o) => (o === orderId ? ex.delete(o) : ex.add(o)));
      setSelected((s) => new Set(s).add(r.userId));
    } else {
      ex.delete(orderId);
    }
    setExcludedOrders(ex);
  };
  const allShown = rows.length > 0 && rows.every((r) => selected.has(r.userId));
  const toggleAll = () => {
    if (!allShown) setExcludedOrders((ex) => { const n = new Set(ex); rows.forEach((r) => orderIdsOf(r).forEach((o) => n.delete(o))); return n; });
    selectRows();
  };
  const selectRows = () => setSelected((s) => {
    const n = new Set(s);
    rows.forEach((r) => (allShown ? n.delete(r.userId) : n.add(r.userId)));
    return n;
  });
  const applySkipRecent = (on: boolean) => {
    setSkipRecent(on);
    if (on && seg) setSelected((s) => new Set([...s].filter((id) => !recent(seg.recipients.find((r) => r.userId === id)!))));
  };

  const set = (k: keyof FollowUpDraft) => (e: { target: { value: string } }) => draft && setDraft({ ...draft, [k]: e.target.value });
  const planIds = new Set(draft?.planIds ?? []);
  const setPlans = (ids: Set<string>) => draft && setDraft({ ...draft, planIds: (data?.plans ?? []).filter((p) => ids.has(p.id)).map((p) => p.id) });
  const togglePlan = (id: string) => { const n = new Set(planIds); if (n.has(id)) n.delete(id); else n.add(id); setPlans(n); };
  const models = [...new Set((data?.plans ?? []).map((p) => p.model))];
  const offer = segment === "offers" ? data?.offers.find((o) => o.id === draft?.offerId) : undefined;
  // The price list needs plans; an offer email needs an offer that is still live.
  const incomplete = (segment === "pricing" && !planIds.size) || (segment === "offers" && !offer);
  const count = selected.size;
  const splitOrders = hasOrder && perOrder;
  const chosen = (seg?.recipients ?? []).filter((r) => selected.has(r.userId));
  const pickedOrderIds = hasOrder ? chosen.flatMap(orderIdsOf).filter((o) => !excludedOrders.has(o)) : [];
  // Emails that will actually go out: one per ticked order when split, else one per person.
  const emailCount = splitOrders ? chosen.reduce((n, r) => n + (r.orders?.length ? orderIdsOf(r).filter((o) => !excludedOrders.has(o)).length : 1), 0) : count;
  const send = async () => {
    if (!draft) return;
    let res = { sentCount: 0, failedCount: 0, failed: [] as string[] };
    setConfirm(false);
    if (await run("send", async () => { res = await propApi.admin.sendFollowUps({ ...draft, segment, userIds: [...selected], perOrder: splitOrders, ...(hasOrder ? { orderIds: pickedOrderIds } : {}) }); })) {
      setNote({
        tone: res.failedCount ? "error" : "success",
        text: `Sent ${res.sentCount} email${res.sentCount === 1 ? "" : "s"}${res.failedCount ? `, ${res.failedCount} failed: ${res.failed.join(", ")}` : "."}`,
      });
      void reload();
    }
  };

  return (
    <>
      <PageHeader
        title="Follow-ups"
        subtitle="Win back unpaid orders, nudge new sign-ups and send promotions — in the Bullish 4ex email style."
        actions={
          <>
            <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <span className={cx("h-2 w-2 rounded-full", paused ? "bg-amber-400" : "bg-emerald-400 animate-pulse")} />
              {paused ? "Live paused" : "Live"} · updated {ago < 5 ? "just now" : `${ago}s ago`}
            </span>
            <Button size="sm" variant="ghost" busy={loading && !!data} onClick={() => void reload()}>
              <RefreshCw className="h-3.5 w-3.5" />Refresh
            </Button>
          </>
        }
      />
      {error && <ErrorNote message={error} onRetry={reload} />}
      {data && !data.emailConfigured && <div className="mb-4"><Note tone="warning">Email delivery is not configured on the server yet (SMTP_PASS). Emails can't be sent until it is set.</Note></div>}

      {loading && !data ? <Card><Loading /></Card> : data && draft && seg ? (
        <>
          <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7">
            {data.segments.map((s) => {
              const Icon = ICONS[s.id];
              const active = s.id === segment;
              return (
                <button
                  key={s.id}
                  onClick={() => setSegment(s.id)}
                  className={cx(
                    "rounded-xl border p-4 text-left transition",
                    active ? "border-primary/60 bg-primary/[0.08]" : "border-white/[0.06] bg-card hover:border-white/15",
                  )}
                >
                  <div className="flex items-center justify-between">
                    <Icon className={cx("h-4 w-4", active ? "text-primary" : "text-muted-foreground")} />
                    <span className={cx("text-xl font-bold tabular-nums", active ? "text-primary" : "")}>{s.recipients.length}</span>
                  </div>
                  <p className="mt-2 text-sm font-semibold">{s.label}</p>
                  <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{s.description}</p>
                </button>
              );
            })}
          </div>

          <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
            {/* Recipients */}
            <Card className="min-w-0 xl:self-start">
              <CardHeader title={`Recipients · ${seg.label}`} meta={<span className="text-xs text-muted-foreground">{count} of {seg.recipients.length} selected</span>} />
              <div className="flex flex-wrap items-center gap-3 border-b border-white/[0.05] px-5 py-3">
                <div className="min-w-[12rem] flex-1"><SearchInput value={search} onChange={setSearch} placeholder="Search name, email or order…" /></div>
                <label className="flex items-center gap-2 text-xs text-muted-foreground">
                  <input type="checkbox" checked={skipRecent} onChange={(e) => applySkipRecent(e.target.checked)} className="accent-[#2563eb]" />
                  Skip if emailed in last 3 days
                </label>
                {hasOrder && (
                  <label className="flex items-center gap-2 text-xs text-muted-foreground">
                    <input type="checkbox" checked={perOrder} onChange={(e) => setPerOrder(e.target.checked)} className="accent-[#2563eb]" />
                    Separate email for each order
                  </label>
                )}
              </div>
              {!rows.length ? (
                <EmptyState title="Nobody in this audience" body="When users match this segment they'll show up here." />
              ) : (
                <div className="max-h-[32rem] overflow-y-auto">
                  <label className="flex items-center gap-3 border-b border-white/[0.05] px-5 py-2.5 text-xs font-medium text-muted-foreground">
                    <input type="checkbox" checked={allShown} onChange={toggleAll} className="accent-[#2563eb]" />
                    Select all {rows.length}
                  </label>
                  {rows.map((r) => (
                    <label key={r.userId} className={cx("flex cursor-pointer items-start gap-3 border-b border-white/[0.04] px-5 py-3 transition hover:bg-white/[0.02]", selected.has(r.userId) && "bg-primary/[0.04]")}>
                      <input type="checkbox" checked={selected.has(r.userId)} onChange={() => toggle(r.userId)} className="mt-1 accent-[#2563eb]" />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="truncate text-sm font-medium">{r.name}</p>
                          {isNew(r) && <Badge tone="success">New</Badge>}
                          {recent(r) && <Badge tone="warning">Emailed {fmtDate(r.lastFollowUpAt!)}</Badge>}
                        </div>
                        <p className="truncate text-xs text-muted-foreground">{r.email} · joined {fmtDate(r.createdAt)}</p>
                        {r.orders?.length ? r.orders.map((o) => (
                          // Each order has its own tick, so the admin picks exactly which orders get emailed.
                          <span
                            key={o.orderId}
                            role="checkbox"
                            aria-checked={orderOn(r, o.orderId)}
                            tabIndex={0}
                            onClick={(e) => { e.preventDefault(); e.stopPropagation(); toggleOrder(r, o.orderId); }}
                            onKeyDown={(e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); toggleOrder(r, o.orderId); } }}
                            className={cx("mt-1 flex flex-wrap items-center gap-x-2 rounded px-1 -mx-1 text-xs hover:bg-white/[0.04]", orderOn(r, o.orderId) ? "text-muted-foreground" : "text-muted-foreground/50 line-through")}
                          >
                            <input type="checkbox" readOnly tabIndex={-1} checked={orderOn(r, o.orderId)} className="pointer-events-none accent-[#2563eb]" />
                            <CreditCard className="h-3 w-3" />
                            <span className="text-foreground">{o.plan}</span>· ${o.amount.toFixed(2)} · {o.orderId}{o.orderDate && ` · ${fmtDate(o.orderDate)}`}{o.status && ` · ${o.status}`}
                          </span>
                        )) : r.orderId && (
                          <p className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                            <CreditCard className="h-3 w-3" />
                            <span className="text-foreground">{r.plan}</span>· ${r.amount?.toFixed(2)} · {r.orderId}{r.orderDate && ` · ${fmtDate(r.orderDate)}`}
                          </p>
                        )}
                        {(r.orders?.length ?? 0) > 1 && <Badge tone="warning">{r.orders!.length} orders</Badge>}
                      </div>
                    </label>
                  ))}
                </div>
              )}
            </Card>

            {/* Composer + preview */}
            <Card className="min-w-0">
              <CardHeader title="Email" actions={<Button size="sm" variant="ghost" onClick={() => setDraft(offer ? offerDraft(data, offer) : draftFor(data, segment))}><RotateCcw className="h-3.5 w-3.5" />Reset</Button>} />
              <div className="space-y-4 p-5">
                {segment === "offers" && (
                  <Field label="Offer" hint="Each offer has its own email. Prices, sizes and end dates come live from the CRM.">
                    {!data.offers.length ? (
                      <Note tone="warning">No live offer right now. Add or activate one on the Offers page first.</Note>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {data.offers.map((o) => (
                          <button
                            key={o.id}
                            type="button"
                            aria-pressed={o.id === offer?.id}
                            onClick={() => setDraft(offerDraft(data, o))}
                            className={cx(
                              "rounded-md border px-2.5 py-1.5 text-xs transition",
                              o.id === offer?.id ? "border-primary/60 bg-primary/[0.12] text-foreground" : "border-white/10 text-muted-foreground hover:border-white/20",
                            )}
                          >
                            {o.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </Field>
                )}
                {segment === "pricing" && (
                  <Field label={`Accounts in the price list · ${planIds.size} selected`} hint="Selected accounts are shown with their live price in the email (coupon discount applied if you pick one).">
                    {!data.plans.length ? (
                      <Note tone="warning">No active pricing plans found. Add plans on the Pricing page first.</Note>
                    ) : (
                      <div className="space-y-3 rounded-lg border border-white/[0.06] p-3">
                        {models.map((m) => {
                          const list = data.plans.filter((p) => p.model === m);
                          const all = list.every((p) => planIds.has(p.id));
                          return (
                            <div key={m}>
                              <div className="mb-1.5 flex items-center justify-between">
                                <p className="text-xs font-semibold">{m}</p>
                                <button
                                  type="button"
                                  onClick={() => { const n = new Set(planIds); list.forEach((p) => (all ? n.delete(p.id) : n.add(p.id))); setPlans(n); }}
                                  className="text-[11px] text-primary hover:underline"
                                >
                                  {all ? "Clear" : "Select all"}
                                </button>
                              </div>
                              <div className="flex flex-wrap gap-1.5">
                                {list.map((p) => {
                                  const on = planIds.has(p.id);
                                  return (
                                    <button
                                      key={p.id}
                                      type="button"
                                      onClick={() => togglePlan(p.id)}
                                      className={cx(
                                        "rounded-md border px-2.5 py-1 text-xs tabular-nums transition",
                                        on ? "border-primary/60 bg-primary/[0.12] text-foreground" : "border-white/10 text-muted-foreground hover:border-white/20",
                                      )}
                                    >
                                      {sizeLabel(p.size)} <span className={on ? "text-primary" : ""}>${p.price}</span>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </Field>
                )}
                {(segment === "crypto_extra_5" || `${draft.subject}${draft.title}${draft.message}`.includes("{{account}}")) && (
                  <Field label="Account size" hint="Fills {{account}} in the subject, heading and message">
                    <input list="followup-account-sizes" value={draft.account ?? ""} onChange={set("account")} className={inputCls} placeholder="e.g. $100K" />
                    <datalist id="followup-account-sizes">{ACCOUNT_SIZES.map((s) => <option key={s} value={s} />)}</datalist>
                  </Field>
                )}
                <Field label="Subject"><input value={draft.subject} onChange={set("subject")} className={inputCls} /></Field>
                <Field label="Heading"><input value={draft.title} onChange={set("title")} className={inputCls} /></Field>
                <Field label="Message"><textarea rows={5} value={draft.message} onChange={set("message")} className={inputCls} /></Field>
                <p className="-mt-2 flex flex-wrap gap-1.5 text-[11px] text-muted-foreground">
                  Insert:
                  {PLACEHOLDERS.map((p) => (
                    <button key={p} type="button" onClick={() => setDraft({ ...draft, message: `${draft.message}${p}` })} className="rounded bg-white/[0.06] px-1.5 py-0.5 font-mono hover:bg-white/10">{p}</button>
                  ))}
                </p>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Button text"><input value={draft.ctaLabel} onChange={set("ctaLabel")} className={inputCls} /></Field>
                  <Field label="Button link" hint="A path like /pricing or a full URL"><input value={draft.ctaUrl} onChange={set("ctaUrl")} className={inputCls} /></Field>
                </div>
                {(!offer || offer.takesCoupon) && <Field label="Coupon (optional)">
                  <select value={draft.coupon} onChange={set("coupon")} className={inputCls}>
                    <option value="">No coupon</option>
                    {data.coupons.map((c) => <option key={c.code} value={c.code}>{c.code} — {c.discountPercent}% off</option>)}
                  </select>
                </Field>}

                <div>
                  <p className="mb-1.5 text-xs font-medium text-muted-foreground">Preview{preview?.subject && <span className="ml-2 text-foreground">“{preview.subject}”</span>}</p>
                  <iframe title="Email preview" sandbox="" srcDoc={preview?.html ?? ""} className="h-[26rem] w-full rounded-lg border border-white/10 bg-[#e6eefb]" />
                </div>

                <Button variant="primary" className="w-full" busy={busy === "send"} disabled={!count || incomplete || !draft.subject || !draft.title || !draft.message || !data.emailConfigured} onClick={() => setConfirm(true)}>
                  <Send className="h-4 w-4" />Send to {count} {count === 1 ? "person" : "people"}{splitOrders && ` · ${emailCount} email${emailCount === 1 ? "" : "s"}`}
                </Button>
                {note && <Note tone={note.tone}>{note.text}</Note>}
              </div>
            </Card>
          </div>

          <Modal
            open={confirm}
            onClose={() => setConfirm(false)}
            title="Send follow-up emails?"
            footer={<>
              <Button variant="ghost" onClick={() => setConfirm(false)}>Cancel</Button>
              <Button variant="primary" onClick={send}><Send className="h-4 w-4" />Send {emailCount}</Button>
            </>}
          >
            <p className="text-sm text-muted-foreground">
              “<span className="text-foreground">{draft.subject}</span>” will be emailed to <b className="text-foreground">{count}</b> {count === 1 ? "person" : "people"} in <b className="text-foreground">{seg.label}</b>
              {splitOrders && <> as <b className="text-foreground">{emailCount}</b> separate email{emailCount === 1 ? "" : "s"} (one per order)</>}
              {segment === "pricing" && <> with prices for <b className="text-foreground">{planIds.size}</b> account{planIds.size === 1 ? "" : "s"}</>}
              {draft.coupon && <> with coupon <b className="text-primary">{draft.coupon}</b></>}. This can't be undone.
            </p>
          </Modal>
        </>
      ) : null}
    </>
  );
}
