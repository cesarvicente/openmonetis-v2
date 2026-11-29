import assert from "node:assert/strict";
import test from "node:test";
import type { TransactionOutput } from "@openmonetis/validators/transactions";
import { createTestApiClient } from "./test-support/api-client";
import { withIntegrationDatabase } from "./test-support/integration-database";

/**
 * Guard for every total, forecast and report: money in an account "fora do saldo total" (and in
 * the cards it pays) and money expected from someone else without guarantee never change them.
 *
 * Every GET route must be listed below. A new route either joins `totalsRoutes`, and is then
 * checked by this test, or `itemizedRoutes`, with the reason it may show those entries. An
 * unlisted route makes the test fail, so a new screen cannot skip the decision.
 */
const period = "2020-03";

type Projection = (data: unknown) => unknown;
type TotalsRoute = { query: string; project?: Projection };

const whole: Projection = (data) => data;
const pick =
  (...keys: string[]): Projection =>
  (data) =>
    Object.fromEntries(keys.map((key) => [key, (data as Record<string, unknown>)[key]]));

// Recurring reports count every series they list; only the money they project must not change.
const projectedMoney: Projection = (data) => {
  const report = data as { summary: { projectedTotal: number }; projections: unknown };
  return { projectedTotal: report.summary.projectedTotal, projections: report.projections };
};

const totalsRoutes: Record<string, TotalsRoute> = {
  "/dashboard": { query: `?period=${period}` },
  "/dashboard/accounts": { query: `?period=${period}`, project: pick("totalBalance") },
  "/dashboard/payment-status": { query: `?period=${period}` },
  "/dashboard/expense-distribution": { query: `?period=${period}` },
  "/dashboard/category-breakdown": { query: `?period=${period}` },
  "/dashboard/people-expenses": { query: `?period=${period}` },
  "/dashboard/snapshot": {
    query: `?period=${period}`,
    project: (data) => {
      const { accounts, ...rest } = data as { accounts: { totalBalance: number } };
      return { ...rest, totalBalance: accounts.totalBalance };
    },
  },
  "/budgets": { query: `?period=${period}` },
  "/reports/category-trends": { query: `?startPeriod=2020-01&endPeriod=2020-06` },
  "/reports/financial-distribution": { query: `?period=${period}&mode=forecast` },
  "/reports/commitments": { query: `?startPeriod=${period}&endPeriod=2020-08` },
  "/reports/installments": {
    query: `?period=${period}&status=all`,
    project: pick("summary", "monthlyHistory"),
  },
  "/recurring-expenses/report": {
    query: `?period=${period}`,
    project: projectedMoney,
  },
  "/recurring-transactions/report": {
    query: `?period=${period}&type=income`,
    project: projectedMoney,
  },
  "/tags/report": { query: `?period=${period}` },
  "/people/:id/summary": { query: `?period=${period}` },
};

// Lists of individual items, settings and per-account screens: they show every entry on purpose.
const itemizedRoutes = new Set([
  "/accounts", // each account with its own balance
  "/accounts/:id", // the account itself
  "/accounts/:id/cash-flow", // the account's own statement
  "/advisors",
  "/api-keys",
  "/attachments",
  "/attachments/transaction/:transactionId",
  "/attachments/:id/download-url",
  "/auth-config",
  "/bills", // bills still have to be paid, whatever the account
  "/budgets/:id", // one budget (its spending is covered by /budgets)
  "/cards", // each card with its own invoice
  "/cards/:id",
  "/cards/:id/invoice-period",
  "/cards/:id/invoice-history",
  "/categories",
  "/categories/:id",
  "/dashboard/preferences",
  "/device-tokens",
  "/due-date-rules",
  "/due-date-rules/options",
  "/due-date-rules/holidays",
  "/establishments/logo",
  "/establishments/logo/search",
  "/external-expenses", // what other people shared, to review
  "/external-expenses/summary",
  "/external-expenses/:id",
  "/goals", // a goal reads the balance of the account linked to it on purpose
  "/goals/:id",
  "/inbox",
  "/inbox/snapshot",
  "/inbox/:id",
  "/inbox-rules",
  "/inbox-rules/suggestions/:inboxItemId",
  "/invoices", // invoices still have to be paid
  "/notes",
  "/notes/:id",
  "/notifications", // reminders; budget alerts come from /budgets
  "/people",
  "/people/admin",
  "/people/:id",
  "/person-connections",
  "/person-connections/invitations",
  "/preferences",
  "/preferences/defaults",
  "/recurring-expenses", // the month's occurrences, to settle each one
  "/reimbursements", // what each person owes, guaranteed or not
  "/releases",
  "/reports/installments/dashboard", // this month's installments, one by one
  "/reports/installments/:seriesId/anticipations/:anticipationId",
  "/settings/security",
  "/tags",
  "/transactions",
  "/transactions/:id",
  "/transactions/export",
  "/transactions/installments/preview",
  "/transactions/establishments/recent",
  "/transactions/imports/template",
  "/transactions/recurring-rules/:id/occurrence",
  "/transactions/recurring-rules/:id/reimbursements",
  "/transactions/:id/reimbursements",
  "/transactions/:id/partial-payments",
  "/admin/signup-allowlist",
  "/admin/advisor-links",
  "/health",
  "/api/health",
  "/openapi.json",
]);

const skip = process.env.TOTALS_EXCLUSIONS_INTEGRATION_TEST !== "1";

/** Fails while a GET route is in neither list, or a listed route no longer exists. */
function assertRoutesClassified(app: { routes: Array<{ method: string; path: string }> }) {
  const routes = new Set(
    app.routes
      .filter((route) => route.method === "GET" && !route.path.includes("*"))
      .map((route) => route.path.replace(/\/$/, "") || "/"),
  );
  const unclassified = [...routes].filter(
    (path) => !(path in totalsRoutes) && !itemizedRoutes.has(path),
  );
  assert.deepEqual(
    unclassified,
    [],
    "Classify these routes in totals-exclusions.integration.test.ts: in totalsRoutes when they " +
      "sum, forecast or report money; in itemizedRoutes when they list individual items.",
  );
  const stale = [...Object.keys(totalsRoutes), ...itemizedRoutes].filter(
    (path) => !routes.has(path),
  );
  assert.deepEqual(stale, [], "Remove routes that no longer exist");
}

test("every total ignores hidden accounts and money without guarantee", { skip }, async () => {
  await withIntegrationDatabase(async () => {
    const api = await createTestApiClient();
    assertRoutesClassified(api.app);
    const owner = await api.register();
    const create = async <T>(path: string, body: unknown) =>
      api.data<T>(await api.request(path, owner, "POST", body), 201);
    const visible = await api.account(owner);
    const hidden = await create<{ id: string }>("/accounts", {
      name: "Hidden",
      type: "checking",
      excludeFromBalance: true,
    });
    const card = (accountId: string, name: string) =>
      create<{ id: string }>("/cards", {
        name,
        accountId,
        brand: "visa",
        closingDay: 20,
        dueDay: 25,
        limit: 5000,
      });
    const visibleCard = await card(visible.id, "Visible card");
    const hiddenCard = await card(hidden.id, "Hidden card");
    const tag = await create<{ id: string }>("/tags", { name: "Guard" });
    const ket = await create<{ id: string }>("/people", { name: "Ket" });
    const entry = (overrides: Record<string, unknown>) =>
      create<TransactionOutput>("/transactions", {
        type: "expense",
        paymentMethod: "pix",
        name: "Entry",
        amount: 10,
        purchaseDate: `${period}-10`,
        personId: owner.personId,
        categoryId: owner.expenseCategoryId,
        accountId: visible.id,
        ...overrides,
      });
    const income = { type: "income", categoryId: owner.incomeCategoryId };
    const recurring = { condition: "recurring", recurrenceFrequency: "monthly" };
    const installments = { condition: "installment", installmentCount: 3 };
    const onCard = (cardId: string) => ({
      paymentMethod: "credit_card",
      cardId,
      accountId: null,
      invoicePeriod: period,
    });

    // What counts: the same kinds of entries the noise below repeats.
    await entry({ amount: 100, tagIds: [tag.id], isSettled: true });
    await entry({ amount: 30 });
    await entry({ ...income, amount: 1000, tagIds: [tag.id], isSettled: true });
    await entry({ ...recurring, amount: 20, purchaseDate: "2020-01-15" });
    await entry({ ...recurring, ...income, amount: 500, purchaseDate: "2020-01-05" });
    await entry({ ...installments, amount: 60 });
    await entry({ ...onCard(visibleCard.id), amount: 40 });
    await entry({ ...onCard(visibleCard.id), ...installments, amount: 90 });
    await create("/budgets", { categoryId: owner.expenseCategoryId, period, amount: 400 });

    const read = async () => {
      const results: Record<string, unknown> = {};
      for (const [path, route] of Object.entries(totalsRoutes)) {
        const url = path.replace(":id", owner.personId) + route.query;
        const data = await api.data(await api.request(url, owner));
        results[path] = (route.project ?? whole)(data);
      }
      return results;
    };
    const before = await read();

    // Out of the totals: the hidden account, its card, and money expected from Ket without guarantee.
    const hiddenAccount = { accountId: hidden.id };
    await entry({ ...hiddenAccount, amount: 55, tagIds: [tag.id], isSettled: true });
    await entry({ ...hiddenAccount, amount: 35 });
    await entry({ ...hiddenAccount, ...income, amount: 700, tagIds: [tag.id], isSettled: true });
    await entry({ ...hiddenAccount, ...recurring, amount: 11, purchaseDate: "2020-01-15" });
    await entry({
      ...hiddenAccount,
      ...recurring,
      ...income,
      amount: 77,
      purchaseDate: "2020-01-05",
    });
    await entry({ ...hiddenAccount, ...installments, amount: 66 });
    await entry({ ...onCard(hiddenCard.id), amount: 17 });
    await entry({ ...onCard(hiddenCard.id), ...installments, amount: 33 });
    await entry({ ...income, personId: ket.id, amount: 300, tagIds: [tag.id], isSettled: false });
    await entry({
      ...income,
      ...recurring,
      personId: ket.id,
      amount: 25,
      purchaseDate: "2020-01-08",
    });

    const after = await read();
    for (const path of Object.keys(totalsRoutes)) {
      assert.deepEqual(after[path], before[path], `${path} counted an entry it must ignore`);
    }
  });
});
