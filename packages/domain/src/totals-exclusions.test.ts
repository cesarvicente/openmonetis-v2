import assert from "node:assert/strict";
import test from "node:test";
import { isExcludedFromTotals, isOccurrenceExcludedFromTotals } from "./accounts";
import { calculateDashboardPaymentStatus } from "./dashboard";
import { buildRecurringTransactionsReport } from "./recurring-transactions";
import { summarizeTags } from "./tags";

test("an account out of the totals leaves its entries out", () => {
  assert.equal(isExcludedFromTotals({ excludeFromBalance: true }), true);
  assert.equal(isExcludedFromTotals({ excludeFromBalance: false }), false);
  assert.equal(isExcludedFromTotals({}), false);
});

test("a recurring occurrence follows the account it was paid from", () => {
  const rule = {
    excludeFromBalance: false,
    occurrenceAccountExclusions: { "2026-11-05": true, "2026-12-05": false },
  };
  assert.equal(isOccurrenceExcludedFromTotals(rule, "2026-11-05"), true);
  assert.equal(isOccurrenceExcludedFromTotals(rule, "2027-01-05"), false);
  const hiddenRule = {
    excludeFromBalance: true,
    occurrenceAccountExclusions: rule.occurrenceAccountExclusions,
  };
  assert.equal(isOccurrenceExcludedFromTotals(hiddenRule, "2026-12-05"), false);
  assert.equal(isOccurrenceExcludedFromTotals(hiddenRule, "2027-01-05"), true);
});

test("payment status skips hidden accounts", () => {
  const entry = {
    countedAmount: 100,
    isSettled: true,
    origin: "regular" as const,
    period: "2026-11",
    type: "expense" as const,
  };
  const status = calculateDashboardPaymentStatus(
    [entry, { ...entry, countedAmount: 50, excludeFromBalance: true }],
    "2026-11",
  );
  assert.equal(status.expenses.total, 100);
});

test("tags skip hidden accounts and money from others not yet received nor guaranteed", () => {
  const income = { type: "income" as const, origin: "regular" as const, tagIds: ["tag"] };
  const [summary] = summarizeTags(
    ["tag"],
    [
      { ...income, id: "own", amount: 100, personRole: "admin" },
      { ...income, id: "hidden", amount: 70, excludeFromBalance: true },
      { ...income, id: "owed", amount: 300, personRole: "external", isSettled: false },
      { ...income, id: "trusted", amount: 20, personRole: "external", isGuaranteed: true },
      { ...income, id: "paid", amount: 5, personRole: "external", isSettled: true },
    ],
  );
  assert.equal(summary?.income, 125);
});

test("recurring projections skip hidden accounts and money without guarantee", () => {
  const version = {
    id: "rule",
    seriesId: "series",
    status: "active" as const,
    startDate: "2026-01-05",
    endDate: null,
    recurrenceEndDate: null,
    anchorDate: "2026-01-05",
    frequency: "monthly" as const,
    amount: "100",
    dueDate: null,
  };
  const report = buildRecurringTransactionsReport({
    period: "2026-11",
    today: "2026-11-01",
    versions: [
      version,
      { ...version, id: "hidden", seriesId: "hidden", excludeFromBalance: true },
      { ...version, id: "owed", seriesId: "owed", requiresSettlement: true },
    ],
  });
  assert.equal(report.summary.projectedTotal, 100);
});
