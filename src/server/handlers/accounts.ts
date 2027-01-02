import { db, eq, inList } from "../db";
import {
  PENDING_SERVER, PHASE, accountsOfOrder, audit, chunks, createNextStage, credentialsMessage, credentialsTaken, ensureActivationOrder, notify, orderPlan,
  orderStatusForPhase, primePlans, releaseInventory, stagesFor, userMap, withPlanNames,
} from "../core";
import { HttpError, body, isStaff, numv, query, requireAdmin, requireUser, str, type Ctx } from "../http";
import { trackDeliveredPurchase } from "../meta";
import { calendarFor, describeHit, keepCalendar, newsViolations } from "../news";
import { breachTrades, decorateAccount, refreshStats, ticketList, tradesOf, type RuleCheck } from "../stats";
import { ensureOrderActive } from "./orders";
import type { DBAccount, DBCertificate, DBInventory, DBOrder, DBPayout, DBUser } from "../types";

async function ordersFor(accounts: DBAccount[]) {
  const ids = [...new Set(accounts.map((a) => a.orderId).filter(Boolean))];
  const map = new Map<string, DBOrder>();
  await Promise.all(chunks(ids).map(async (part) => {
    (await db.select<DBOrder>("orders", { id: inList(part) })).forEach((o) => map.set(o.id, o));
  }));
  await primePlans([...map.values()]);
  return map;
}

/**
 * A hard rule breach fails the account automatically, with the same side effects as an admin
 * marking it Failed (order failed, breach reason stored, trader emailed). Returns the decorated account.
 */
export async function decorateAndEnforce(acc: DBAccount, order?: DBOrder | null) {
  const decorated = await decorateAccount(acc, order);
  if (acc.status !== "Active" && acc.status !== "Funded") return decorated;
  const waived = ((acc.statisticsPayload as Record<string, unknown> | null)?.["_waivedBreaches"] as string[] | undefined) ?? [];
  const breached = decorated.ruleChecks.filter((c) => c.status === "failed" && !waived.includes(c.id));
  if (!breached.length) return order ? autoPass(acc, decorated, order) : decorated;
  const failed = await failAccount(acc, order, breached, null);
  return failed ? decorateAccount(failed, order) : decorated;
}

/** Fails a running account for the given rules. Returns null when another request changed its status first. */
async function failAccount(acc: DBAccount, order: DBOrder | null | undefined, breached: RuleCheck[], admin: DBUser | null) {
  const now = new Date().toISOString();
  const reason = `Account failed — hard breach of ${breached.map((c) => `${c.label}: ${c.info}`).join("; ")}`;
  const payload = {
    ...((acc.statisticsPayload as Record<string, unknown>) ?? {}),
    breachReason: reason,
    // Trades are kept with the breach: the statistics feed only lists recent trades, so they may drop out later.
    ruleBreach: { message: reason, rules: breached.map((c) => c.id), at: now, trades: breached.flatMap((c) => (c.trades ?? []).map((t) => ({ ...t, rule: c.label }))) },
  };
  // Only the request that flips the status sends the email, even when several load the dashboard at once.
  const [failed] = await db.update<DBAccount>("trading_accounts", { id: eq(acc.id), status: eq(acc.status) }, { status: "Failed", statisticsPayload: payload });
  if (!failed) return null;
  if (order) await db.update("orders", { id: eq(order.id) }, { status: "Failed", updatedAt: now });
  await notify(acc.userId, "Challenge failed", `Account #${acc.id}: ${reason}`, "error", "email");
  await audit(admin, admin ? "account_news_fail" : "account_auto_fail", acc.id, "account", reason);
  return failed;
}

/**
 * A challenge account (Phase 1/2) that reached its profit target with every rule met and no open
 * position is marked Passed automatically, with the same side effects as an admin passing it
 * (next stage or Flex activation-fee email, certificate).
 */
async function autoPass(acc: DBAccount, decorated: Awaited<ReturnType<typeof decorateAccount>>, order: DBOrder) {
  if (acc.status !== "Active" || acc.phase === PHASE.FUNDED || acc.deliveryStatus !== "delivered") return decorated;
  const checks = decorated.ruleChecks;
  const target = checks.find((c) => c.id === "profit-target");
  if (target?.status !== "passed") return decorated;
  const days = checks.find((c) => c.id === "minimum-profitable-trading-days");
  if (days && days.status !== "passed") return decorated;
  if (checks.some((c) => c.status === "failed")) return decorated;
  if (Math.abs(acc.equity - acc.balance) >= 0.01) return decorated; // open positions: wait until flat

  // Only the request that flips the status runs the side effects, even when several load the dashboard at once.
  const [passed] = await db.update<DBAccount>("trading_accounts", { id: eq(acc.id), status: eq("Active") }, { status: "Passed" });
  if (!passed) return decorated;
  await createNextStage(passed, order);
  await issuePassCertificate(passed, order);
  await audit(null, "account_auto_pass", acc.id, "account", `Account ${acc.id} passed ${acc.phase} automatically (profit $${(acc.balance - decorated.size).toFixed(2)})`);
  return decorateAccount(passed, order);
}

/** Everything except statisticsPayload (the synced trade history), which makes up ~95% of an account's size. */
const LIST_COLUMNS = [
  "id", "userId", "orderId", "platform", "login", "passwordMaster", "passwordInvestor", "server", "profitTarget", "balance", "equity",
  "todayPl", "totalPl", "status", "phase", "graphLink", "deliveryStatus", "deliveredAt", "createdAt", "externalStatisticsId",
  "statisticsUpdatedAt", "weekendHoldingAddon",
] as const;
const LIVE = ["Active", "Funded"];

/**
 * CRM list. The trade history stays on the server: it is only read for running accounts, whose rules are
 * still enforced here, and is never sent. The account page loads it for one account (see getAccount).
 */
async function adminAccounts() {
  const order = "createdAt.desc";
  const [live, closed] = await Promise.all([
    db.select<DBAccount>("trading_accounts", { status: inList(LIVE) }, { order }),
    db.select<DBAccount>("trading_accounts", { status: `not.${inList(LIVE)}` }, { order, select: LIST_COLUMNS.join(",") }),
    keepCalendar(),
  ]);
  const all = [...live, ...closed];
  const [orders, users] = await Promise.all([ordersFor(all), userMap(all.map((a) => a.userId))]);
  const rows = await Promise.all(all.map(async (a) => {
    const o = orders.get(a.orderId);
    const d = LIVE.includes(a.status) ? await decorateAndEnforce(a, o) : await decorateAccount(a, o);
    return {
      ...Object.fromEntries(LIST_COLUMNS.map((k) => [k, d[k]])), size: d.size, planName: d.planName, createdAt: a.createdAt,
      userName: users.get(a.userId)?.name ?? "", userEmail: users.get(a.userId)?.email ?? "",
    };
  }));
  return rows.sort((x, y) => new Date(y.createdAt).getTime() - new Date(x.createdAt).getTime());
}

/** CRM account page: one account in full, with its order. */
async function getAccount(id: string) {
  const acc = await db.one<DBAccount>("trading_accounts", { id: eq(id) });
  if (!acc) return { account: null, order: null };
  const [order, users] = await Promise.all([
    acc.orderId ? db.one<DBOrder>("orders", { id: eq(acc.orderId) }) : null,
    userMap([acc.userId]),
  ]);
  const u = users.get(acc.userId);
  const account = { ...(await decorateAndEnforce(acc, order)), userName: u?.name ?? "", userEmail: u?.email ?? "" };
  return { account, order: order ? (await withPlanNames([order]))[0]! : null };
}

/** Staff: all accounts (`?view=summary` for counting only), or `?id=` for one in full. Traders: their own. */
export async function listAccounts(ctx: Ctx) {
  const user = await requireUser(ctx);
  if (isStaff(user)) {
    const id = query(ctx, "id");
    if (id) return getAccount(id);
    if (query(ctx, "view") === "summary") {
      return { accounts: await db.select<DBAccount>("trading_accounts", {}, { select: "id,status,deliveryStatus" }) };
    }
    return { accounts: await adminAccounts() };
  }
  // Traders get fresh numbers on load; admins refresh one account at a time (refresh-stats).
  const own = await db.select<DBAccount>("trading_accounts", { userId: eq(user.id) }, { order: "createdAt.desc" });
  const accounts = await Promise.all(own.map(async (a) => (await refreshStats(a)).account));
  const orders = await ordersFor(accounts);
  return { accounts: await Promise.all(accounts.map((a) => decorateAndEnforce(a, orders.get(a.orderId)))) };
}

/** Admin delivery desk: create / deliver / edit an account and change its status. */
export async function saveAccount(ctx: Ctx) {
  const admin = await requireAdmin(ctx);
  const b = await body(ctx);
  const id = str(b.id), platform = str(b.platform), login = str(b.login), passwordMaster = str(b.passwordMaster), server = str(b.server);
  if (!id || !platform || !login || !passwordMaster || !server) throw new HttpError(400, "id, platform, login, passwordMaster and server are required.");
  if (server !== PENDING_SERVER && (await credentialsTaken(platform, server, login, id))) {
    throw new HttpError(409, "These credentials are already delivered on another account.");
  }

  const existing = await db.one<DBAccount>("trading_accounts", { id: eq(id) });
  const orderId = str(b.orderId) || existing?.orderId || "";
  const order = orderId ? await db.one<DBOrder>("orders", { id: eq(orderId) }) : null;
  const now = new Date().toISOString();

  const inventoryId = str(b.inventoryItemId);
  if (inventoryId) {
    const inv = await db.one<DBInventory>("challenge_inventory", { id: eq(inventoryId) });
    if (!inv || inv.status !== "available") throw new HttpError(409, "That inventory account is no longer available.");
    if (inv.login !== login || inv.server !== server || inv.platform !== platform) throw new HttpError(400, "Inventory credentials do not match.");
    await db.update("challenge_inventory", { id: eq(inventoryId) }, { status: "delivered", orderId: orderId || null });
  }

  const statsId = str(b.externalStatisticsId) || str(b.statisticsApiId);
  const patch: Partial<DBAccount> = {
    platform, login, passwordMaster, server, passwordInvestor: str(b.passwordInvestor) || existing?.passwordInvestor || "",
    deliveryStatus: "delivered", deliveredAt: existing?.deliveredAt || now,
  };
  if (b.profitTarget !== undefined) patch.profitTarget = numv(b.profitTarget);
  if (b.graphLink !== undefined) patch.graphLink = str(b.graphLink);
  if (b.balance !== undefined) patch.balance = numv(b.balance);
  if (b.equity !== undefined) patch.equity = numv(b.equity);
  if (b.phase !== undefined) patch.phase = str(b.phase);
  if (statsId) patch.externalStatisticsId = statsId;
  const status = str(b.status) as DBAccount["status"] | "";
  if (status) patch.status = status;

  let account: DBAccount;
  if (!existing) {
    if (!order) throw new HttpError(400, "orderId is required to create an account.");
    const { model, size } = await orderPlan(order);
    const phase = str(b.phase) || stagesFor(model)[0]!;
    [account] = (await db.insert<DBAccount>("trading_accounts", {
      id, userId: str(b.userId) || order.userId, orderId: order.id, profitTarget: 0, balance: size, equity: size, todayPl: 0, totalPl: 0,
      status: phase === PHASE.FUNDED ? "Funded" : "Active", phase, graphLink: "", createdAt: now, weekendHoldingAddon: !!order.weekendHoldingAddon,
      ...patch,
    })) as [DBAccount];
    await ensureOrderActive(order, account);
    await notify(account.userId, "Account delivered", await credentialsMessage(account), "success", "email");
  } else {
    const credsChanged = existing.platform !== platform || existing.server !== server || existing.login !== login;
    [account] = (await db.update<DBAccount>("trading_accounts", { id: eq(id) }, patch)) as [DBAccount];
    if (existing.deliveryStatus === "pending") {
      if (order) await ensureOrderActive(order, account);
      await notify(account.userId, "Account delivered", await credentialsMessage(account), "success", "email");
    } else {
      // Editing an already-delivered account: optionally free the old credentials and re-send the new ones.
      if (credsChanged && b.releaseOld === true) await releaseInventory(existing);
      if (b.notifyTrader === true) await notify(account.userId, "Account credentials updated", await credentialsMessage(account), "info", "email");
    }
  }

  // First delivery of a purchased account (not later stages, not credential edits) = Meta Purchase.
  if (order && existing?.deliveryStatus !== "delivered") {
    const { model, planName } = await orderPlan(order);
    if (account.phase === stagesFor(model)[0]) await trackDeliveredPurchase(order, planName);
  }

  if (status && existing && status !== existing.status && order) {
    if (status === "Failed") {
      const reason = str(b.breachReason) || "Marked as failed by the risk team.";
      const payload = { ...((account.statisticsPayload as Record<string, unknown>) ?? {}), breachReason: reason };
      await db.update("trading_accounts", { id: eq(id) }, { statisticsPayload: payload });
      await db.update("orders", { id: eq(order.id) }, { status: "Failed", updatedAt: now });
      await notify(account.userId, "Challenge failed", `Account #${id}: ${reason}`, "error", "email");
    } else if (existing.status === "Failed") {
      // Admin reinstated the account: the breaches it had so far are waived and won't auto-fail it again.
      const prev = (account.statisticsPayload as Record<string, unknown>) ?? {};
      const waived = [...new Set([...((prev["_waivedBreaches"] as string[] | undefined) ?? []), ...(((prev["ruleBreach"] as { rules?: string[] } | undefined)?.rules) ?? [])])];
      const { breachReason: _r, ruleBreach: _b, ...rest } = prev;
      await db.update("trading_accounts", { id: eq(id) }, { statisticsPayload: { ...rest, _waivedBreaches: waived } });
      await db.update("orders", { id: eq(order.id) }, { status: orderStatusForPhase(account.phase), updatedAt: now });
    }
    if (status === "Passed") {
      // Manual pass by an admin: no breach is kept or shown on this account anymore.
      const cur = await db.one<DBAccount>("trading_accounts", { id: eq(id) });
      const { breachReason: _r, ruleBreach: _b, ...rest } = ((cur?.statisticsPayload as Record<string, unknown>) ?? {});
      [account] = (await db.update<DBAccount>("trading_accounts", { id: eq(id) }, { statisticsPayload: { ...rest, _manualPass: { by: admin.id, at: now } } })) as [DBAccount];
      await createNextStage(account, order);
      await issuePassCertificate(account, order);
    }
  }
  await audit(admin, "account_save", id, "account", `Account ${id} saved${status ? ` (${status})` : ""}`);
  return { account };
}

/**
 * Admin: the delivered login turned out to be invalid. Swaps in a new one (an inventory item, or credentials
 * typed by hand) on the same account and emails the trader. Stats of the dead login are cleared so its trades
 * can't be judged against the new one, and the dead login is never put back in the pool.
 */
export async function replaceAccount(ctx: Ctx) {
  const admin = await requireAdmin(ctx);
  const b = await body(ctx);
  const acc = await db.one<DBAccount>("trading_accounts", { id: eq(str(b.accountId)) });
  if (!acc) throw new HttpError(404, "Account not found.");
  if (acc.deliveryStatus !== "delivered") throw new HttpError(400, "This account is not delivered yet. Use Deliver instead.");
  if (acc.status !== "Active" && acc.status !== "Funded") throw new HttpError(400, `Only active or funded accounts can be replaced (this one is ${acc.status}).`);

  const inventoryId = str(b.inventoryItemId);
  const picked = inventoryId ? await db.one<DBInventory>("challenge_inventory", { id: eq(inventoryId) }) : null;
  if (inventoryId && picked?.status !== "available") throw new HttpError(409, "That inventory account is no longer available.");
  const next = picked
    ? { platform: picked.platform, login: picked.login, passwordMaster: picked.password, passwordInvestor: "", server: picked.server, externalStatisticsId: picked.externalStatisticsId || null, graphLink: picked.graphLink || "" }
    : {
        platform: str(b.platform), login: str(b.login), passwordMaster: str(b.passwordMaster), passwordInvestor: str(b.passwordInvestor), server: str(b.server),
        externalStatisticsId: str(b.externalStatisticsId) || null, graphLink: str(b.graphLink),
      };
  if (!next.platform || !next.login || !next.passwordMaster || !next.server) throw new HttpError(400, "platform, login, passwordMaster and server are required.");
  if (next.graphLink && !/^https?:\/\//i.test(next.graphLink)) throw new HttpError(400, "graphLink must start with http(s)://");
  if (next.platform === acc.platform && next.server === acc.server && next.login === acc.login) {
    throw new HttpError(400, "This is the same login. To correct only its password, use Edit.");
  }
  if (await credentialsTaken(next.platform, next.server, next.login, acc.id)) throw new HttpError(409, "These credentials are already delivered on another account.");

  const payouts = await db.select<DBPayout>("payouts", { accountId: eq(acc.id) });
  if (payouts.some((p) => ["pending", "approved", "processing"].includes(p.status))) {
    throw new HttpError(409, "This account has a payout in progress. Finish or reject it before replacing the login.");
  }

  const order = acc.orderId ? await db.one<DBOrder>("orders", { id: eq(acc.orderId) }) : null;
  const size = (order ? (await orderPlan(order)).size : 0) || Math.max(0, acc.balance - acc.totalPl);

  // Claim the stock item first (atomic). A login typed by hand is claimed too when it happens to be in stock.
  const [claimed] = await db.update<DBInventory>(
    "challenge_inventory",
    picked ? { id: eq(picked.id), status: eq("available") } : { platform: eq(next.platform), server: eq(next.server), login: eq(next.login), status: eq("available") },
    { status: "delivered", orderId: acc.orderId || null },
  );
  if (picked && !claimed) throw new HttpError(409, "That inventory account is no longer available.");

  let account: DBAccount | undefined;
  try {
    // Matching on the old login: two admins replacing at once can't both win.
    [account] = await db.update<DBAccount>("trading_accounts", { id: eq(acc.id), login: eq(acc.login), status: eq(acc.status) }, {
      ...next, balance: size, equity: size, todayPl: 0, totalPl: 0, statisticsPayload: null, statisticsUpdatedAt: null,
      ...(acc.statisticsApiId ? { statisticsApiId: null } : {}),
    });
    if (!account) throw new HttpError(409, "The account changed meanwhile. Reload and try again.");
  } catch (e) {
    if (claimed) await db.update<DBInventory>("challenge_inventory", { id: eq(claimed.id) }, { status: "available", orderId: null }).catch(() => {});
    throw e;
  }
  // The dead login stays marked as used, so auto-delivery can never hand it out again.
  await db
    .update<DBInventory>("challenge_inventory", { platform: eq(acc.platform), server: eq(acc.server), login: eq(acc.login) }, { status: "delivered", orderId: acc.orderId || null })
    .catch(() => {});

  const email = await notify(
    account.userId, "New account credentials",
    `Your previous login ${acc.login} is no longer valid and has been replaced. Please use the new credentials below.\n${await credentialsMessage(account)}`,
    "info", "email",
  );
  await audit(admin, "account_replace", acc.id, "account", `Invalid login ${acc.login} replaced with ${account.login} (${picked ? "inventory" : "manual"})`);
  return { account, emailed: email === "sent" };
}

async function issuePassCertificate(account: DBAccount, order: DBOrder) {
  const user = await db.one<DBUser>("users", { id: eq(account.userId) }, { select: "id,name" });
  const { size, planName } = await orderPlan(order);
  await db.insert<DBCertificate>("certificates", {
    id: `cert-${account.id}-${Date.now().toString(36)}`, userId: account.userId, accountId: account.id, traderName: user?.name ?? "",
    accountSize: size, planName: `${planName} · ${account.phase}`, datePassed: new Date().toISOString(),
  }).catch(() => {});
}

export async function deleteAccount(ctx: Ctx) {
  const admin = await requireAdmin(ctx);
  const id = query(ctx, "id");
  const acc = await db.one<DBAccount>("trading_accounts", { id: eq(id) });
  if (!acc) throw new HttpError(404, "Account not found.");
  await releaseInventory(acc);
  await db.remove("trading_accounts", { id: eq(id) });
  const remaining = acc.orderId ? await accountsOfOrder(acc.orderId) : [];
  if (acc.orderId) {
    const last = remaining.at(-1);
    await db.update("orders", { id: eq(acc.orderId) }, { status: last ? orderStatusForPhase(last.phase) : "Pending", updatedAt: new Date().toISOString() });
  }
  await notify(acc.userId, "Account removed", `Trading account #${id} was removed by the support team.`, "warning");
  await audit(admin, "account_delete", id, "account", `Deleted account ${id}`);
  return {};
}

export async function requestNext(ctx: Ctx) {
  const user = await requireUser(ctx);
  const b = await body(ctx);
  const acc = await db.one<DBAccount>("trading_accounts", { id: eq(str(b.accountId)) });
  if (!acc || acc.userId !== user.id) throw new HttpError(404, "Account not found.");
  if (acc.status !== "Passed") throw new HttpError(400, "Only passed accounts can move to the next stage.");
  const order = await db.one<DBOrder>("orders", { id: eq(acc.orderId) });
  if (!order) throw new HttpError(404, "Order not found.");
  const { model } = await orderPlan(order);
  const stages = stagesFor(model);
  const nextPhase = stages[stages.indexOf(acc.phase) + 1];
  if (!nextPhase) throw new HttpError(400, "This account is already at its final stage.");
  if ((await accountsOfOrder(order.id)).some((a) => a.phase === nextPhase)) throw new HttpError(400, "The next stage was already requested.");
  if (model === "Flex" && nextPhase === PHASE.FUNDED) {
    // Each passed Flex account pays its own activation fee (a BOGO pair = two separate payments).
    const activation = await ensureActivationOrder(acc, order);
    if (!activation) throw new HttpError(500, "Could not create the activation payment.");
    return {
      message: `Pay the $${activation.amountPaid} activation fee for account #${acc.id} to receive your funded account.`,
      accountId: acc.id, activationOrderId: activation.id, amount: activation.amountPaid, requiresPayment: true,
    };
  }
  const next = await createNextStage(acc, order);
  return {
    message: next?.deliveryStatus === "delivered" ? "Your next stage account is ready." : "Your next stage account is being prepared.",
    accountId: next?.id ?? "",
  };
}

export async function refreshAccountStats(ctx: Ctx) {
  await requireAdmin(ctx, true);
  const b = await body(ctx);
  const acc = await db.one<DBAccount>("trading_accounts", { id: eq(str(b.accountId)) });
  if (!acc) throw new HttpError(404, "Account not found.");
  if (!acc.externalStatisticsId && !acc.statisticsApiId) throw new HttpError(400, "This account has no statistics (Graph) ID.");
  const { account, error } = await refreshStats(acc, true);
  const order = await db.one<DBOrder>("orders", { id: eq(acc.orderId) });
  const u = (await userMap([acc.userId])).get(acc.userId);
  return { success: !error, ...(error ? { error } : {}), account: { ...(await decorateAndEnforce(account, order)), userName: u?.name ?? "", userEmail: u?.email ?? "" } };
}

/**
 * Admin "Recheck": pulls fresh statistics and re-runs every rule on a failed account as if it
 * were still trading. If no rule fails now (e.g. it was failed by a feed glitch) the account and
 * its order are reactivated; otherwise it stays failed and the breaching rules/trades are returned.
 */
export async function recheckAccount(ctx: Ctx) {
  const admin = await requireAdmin(ctx);
  const b = await body(ctx);
  const acc = await db.one<DBAccount>("trading_accounts", { id: eq(str(b.accountId)) });
  if (!acc) throw new HttpError(404, "Account not found.");
  if (acc.status !== "Failed") throw new HttpError(400, `Only failed accounts can be rechecked (this one is ${acc.status}).`);
  const order = acc.orderId ? await db.one<DBOrder>("orders", { id: eq(acc.orderId) }) : null;

  let fresh = acc;
  if (acc.externalStatisticsId || acc.statisticsApiId) {
    const { account, error } = await refreshStats(acc, true);
    if (error) throw new HttpError(502, `Could not pull fresh statistics, nothing changed: ${error}`);
    fresh = account;
  }

  // Evaluate as a live account; the old breach record is set aside so it can't influence the result.
  const restored: DBAccount["status"] = fresh.phase === PHASE.FUNDED ? "Funded" : "Active";
  const prev = (fresh.statisticsPayload as Record<string, unknown>) ?? {};
  const { breachReason: oldReason, ruleBreach: oldBreach, ...cleanPayload } = prev;
  const decorated = await decorateAccount({ ...fresh, status: restored, statisticsPayload: cleanPayload }, order);
  const failing: Pick<RuleCheck, "id" | "label" | "info">[] = decorated.ruleChecks.filter((c) => c.status === "failed");
  // News breaches come from the news check, not from the rules above: a recheck must not clear them.
  const newsBreach = oldBreach as { rules?: string[] } | undefined;
  if (newsBreach?.rules?.includes(NEWS_RULE) && !((cleanPayload["_waivedBreaches"] as string[] | undefined) ?? []).includes(NEWS_RULE)) {
    failing.push({ id: NEWS_RULE, label: NEWS_LABEL, info: "Found by the news check. To forgive it, set the account back to active with Edit." });
  }

  if (failing.length) {
    await audit(admin, "account_recheck", acc.id, "account", `Recheck kept account ${acc.id} failed: ${failing.map((c) => c.label).join(", ")}`);
    return {
      reactivated: false,
      message: `Still breached: ${failing.map((c) => `${c.label} — ${c.info}`).join("; ")}`,
      failedRules: failing,
    };
  }

  const now = new Date().toISOString();
  const payload = { ...cleanPayload, _previousBreach: { reason: oldReason ?? null, ruleBreach: oldBreach ?? null, clearedAt: now, clearedBy: admin.id } };
  const [updated] = await db.update<DBAccount>("trading_accounts", { id: eq(acc.id), status: eq("Failed") }, { status: restored, statisticsPayload: payload });
  if (!updated) throw new HttpError(409, "The account changed while rechecking. Reload and try again.");
  if (order) await db.update("orders", { id: eq(order.id) }, { status: orderStatusForPhase(updated.phase), updatedAt: now });
  await notify(acc.userId, "Account reactivated", `Account #${acc.id} was rechecked by the risk team and no rule breach was found. It is active again.`, "success", "email");
  await audit(admin, "account_recheck", acc.id, "account", `Recheck found no breach — account ${acc.id} reactivated (${restored})`);
  return { reactivated: true, message: `No rule breach found — account reactivated as ${restored}.`, failedRules: [] };
}

const NEWS_RULE = "news-trading";
const NEWS_LABEL = "News Trading Window (±5 Min)";

/**
 * Admin "Check news trading": compares every trade with the high-impact calendar and fails the account
 * if one was opened or closed inside a news window. Trades from weeks without a stored calendar are
 * reported as not checked, never as clean.
 */
export async function checkNews(ctx: Ctx) {
  const admin = await requireAdmin(ctx);
  const b = await body(ctx);
  const acc = await db.one<DBAccount>("trading_accounts", { id: eq(str(b.accountId)) });
  if (!acc) throw new HttpError(404, "Account not found.");
  if (acc.deliveryStatus !== "delivered" || (acc.status !== "Active" && acc.status !== "Funded")) {
    throw new HttpError(400, `Only running accounts can be checked (this one is ${acc.deliveryStatus === "delivered" ? acc.status : "not delivered"}).`);
  }
  const order = acc.orderId ? await db.one<DBOrder>("orders", { id: eq(acc.orderId) }) : null;
  const model = order ? (await orderPlan(order)).model : "";
  if (acc.status !== "Funded" && acc.phase !== PHASE.FUNDED && model !== "Instant") throw new HttpError(400, "News trading is allowed in the challenge phase.");
  if (order?.legacyRules) throw new HttpError(400, "This order uses the legacy rules, which have no news window.");

  let fresh = acc;
  if (acc.externalStatisticsId || acc.statisticsApiId) {
    const { account, error } = await refreshStats(acc, true);
    if (error) throw new HttpError(502, `Could not pull fresh statistics, nothing changed: ${error}`);
    fresh = account;
  }
  const trades = tradesOf(fresh.statisticsPayload);
  if (!trades.length) throw new HttpError(400, "This account has no trades to check yet.");

  const { hits, unchecked, limited } = newsViolations(trades, await calendarFor(trades));
  const missing =
    (limited.length ? ` ${limited.length} older trade(s) were compared with official US releases only (CPI, NFP, FOMC, GDP, PCE, retail sales), not ISM or speeches.` : "") +
    (unchecked.length ? ` ${unchecked.length} of ${trades.length} trade(s) could not be checked: no news calendar for their week or currency.` : "");
  const payload = (fresh.statisticsPayload as Record<string, unknown>) ?? {};

  if (hits.length) {
    const details = new Map(hits.map((h) => [h.trade, describeHit(h)]));
    const list = hits.map((h) => h.trade);
    const info = `${hits.length} trade(s) opened or closed within 5 minutes of high-impact news (platform time): ${ticketList(list, (t) => details.get(t)!)}`;
    if (((payload["_waivedBreaches"] as string[] | undefined) ?? []).includes(NEWS_RULE)) {
      return { result: "waived", message: `Not failed: the news rule was waived when this account was reinstated. ${info}.${missing}` };
    }
    const failed = await failAccount(fresh, order, [{ id: NEWS_RULE, label: NEWS_LABEL, status: "failed", info, trades: breachTrades(list) }], admin);
    if (!failed) throw new HttpError(409, "The account changed while checking. Reload and try again.");
    return { result: "failed", message: `News violation found, account failed: ${info}.${missing}` };
  }

  const checked = trades.length - unchecked.length;
  if (checked) {
    await db.update<DBAccount>("trading_accounts", { id: eq(acc.id), status: eq(acc.status) }, {
      statisticsPayload: { ...payload, _newsCheck: { at: new Date().toISOString(), by: admin.id, checked, unchecked: unchecked.length } },
    });
  }
  await audit(admin, "account_news_check", acc.id, "account", `News check: no violation in ${checked} of ${trades.length} trade(s)`);
  return {
    result: unchecked.length || limited.length ? "partial" : "clean",
    message: checked ? `No news violation in ${checked} checked trade(s).${missing}` : `Nothing could be checked.${missing}`,
  };
}
