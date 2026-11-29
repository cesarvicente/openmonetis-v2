import assert from "node:assert/strict";
import test from "node:test";
import { calculateBudgetOverview, calculateBudgetSpending } from "@openmonetis/domain/budgets";
import {
  createDefaultDashboardWidgetPreferences,
  dashboardWidgetIds,
  normalizeDashboardWidgetPreferences,
  resolveDashboardWidgetHeight,
  resolveDashboardWidgetWidth,
} from "@openmonetis/domain/dashboard";
import { DashboardWidgetPreferencesInputSchema } from "@openmonetis/validators/dashboard";
import {
  createDashboardService,
  type DashboardRecurringRuleRecord,
  type DashboardRepository,
  type DashboardTransactionRecord,
} from "./dashboard.service";

const userId = "10000000-0000-4000-8000-000000000001";
const recurringRuleId = "20000000-0000-4000-8000-000000000002";
const recurringSeriesId = "20000000-0000-4000-8000-000000000003";
const accountId = "30000000-0000-4000-8000-000000000003";
const cardId = "31000000-0000-4000-8000-000000000003";

const recurringBoleto: DashboardRecurringRuleRecord = {
  id: recurringRuleId,
  seriesId: recurringSeriesId,
  accountId,
  amount: "-186.40",
  categoryId: "40000000-0000-4000-8000-000000000004",
  categoryIcon: "zap",
  categoryName: "Energia e água",
  cardId: null,
  card: null,
  dueDate: "2026-03-18",
  excludeFromBalance: false,
  frequency: "monthly",
  isSettled: false,
  origin: "regular",
  paymentMethod: "boleto",
  personAvatarUrl: null,
  personId: "50000000-0000-4000-8000-000000000005",
  personName: "Pessoa principal",
  personRole: "admin",
  personStatus: "active",
  sourceAccountId: null,
  sourceExcludeFromBalance: false,
  anchorDate: "2026-03-03",
  startDate: "2026-03-03",
  endDate: null,
  destinationAccountId: null,
  destinationExcludeFromBalance: false,
  type: "expense",
};

const repository: DashboardRepository = {
  deleteWidgetPreferences: async () => undefined,
  findWidgetPreferences: async () => null,
  listCategoryReimbursements: async () => [],
  listInvoicePayments: async () => [],
  listInvoiceStatuses: async () => [],
  listRecurringOccurrenceStates: async () => [
    {
      recurringSeriesId,
      purchaseDate: "2026-08-03",
      boletoPaymentDate: "2026-08-03",
      isSettled: true,
    },
  ],
  listRecurringRules: async () => [recurringBoleto],
  listRecurringPersonSplits: async () => [],
  listTransactionPersonSplits: async () => [],
  listTransactionsThroughPeriod: async () => [],
  saveWidgetPreferences: async () => undefined,
};

test("dashboard posts recurring boletos in each occurrence due month", async () => {
  const service = createDashboardService(repository, { list: async () => [] });

  const snapshot = await service.getSnapshot("2026-08", userId);

  assert.equal(snapshot.metrics.expenses.current, 186.4);
  assert.equal(snapshot.metrics.balance.current, -186.4);
  assert.equal(snapshot.categoryBreakdown.expensesTotal, 186.4);
  assert.equal(snapshot.peopleExpenses.totalAmount, 186.4);
  assert.deepEqual(snapshot.paymentStatus.expenses, {
    confirmed: 186.4,
    pending: 0,
    total: 186.4,
  });
  assert.equal(snapshot.expenseDistribution.totalAmount, 186.4);
});

function boletoRecord(isSettled: boolean): DashboardTransactionRecord {
  return {
    id: "60000000-0000-4000-8000-000000000006",
    accountId,
    countedAmount: "-100.00",
    amount: "-100.00",
    cardId: null,
    categoryId: "40000000-0000-4000-8000-000000000004",
    categoryIcon: "barcode",
    categoryName: "Contas",
    condition: "single",
    excludeFromBalance: false,
    isSettled,
    origin: "regular",
    paymentMethod: "boleto",
    purchaseDate: "2026-08-31",
    dueDate: "2026-09-10",
    boletoPaymentDate: isSettled ? "2026-08-31" : null,
    personAvatarUrl: null,
    personId: "50000000-0000-4000-8000-000000000005",
    personName: "Pessoa principal",
    period: "2026-09",
    personRole: "admin",
    personStatus: "active",
    type: "expense",
  };
}

function accountBalance(period: string, balance: number) {
  return {
    id: accountId,
    name: "Conta principal",
    type: "checking" as const,
    logo: null,
    note: null,
    excludeFromBalance: false,
    isArchived: false,
    summary: { period, income: 0, expenses: 0, balance },
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  };
}

function scenarioRepository(...transactions: DashboardTransactionRecord[]): DashboardRepository {
  return {
    ...repository,
    listRecurringOccurrenceStates: async () => [],
    listRecurringRules: async () => [],
    listTransactionsThroughPeriod: async (_userId, period) =>
      transactions.filter(
        (transaction) =>
          transaction.period <= period || transaction.purchaseDate.slice(0, 7) <= period,
      ),
  };
}

test("early paid boleto affects competence and cash in August without a September forecast", async () => {
  const boleto = boletoRecord(true);
  const service = createDashboardService(scenarioRepository(boleto), {
    list: async (_userId, period) => [accountBalance(period, period < "2026-08" ? 1_000 : 900)],
  });

  const [august, september] = await Promise.all([
    service.getSnapshot("2026-08", userId),
    service.getSnapshot("2026-09", userId),
  ]);

  assert.deepEqual(
    {
      balance: august.metrics.balance.current,
      expenses: august.metrics.expenses.current,
      projected: august.metrics.projected.current,
    },
    { balance: -100, expenses: 100, projected: 900 },
  );
  assert.equal(august.accounts.totalBalance, 900);
  assert.equal(august.categoryBreakdown.expensesTotal, 100);
  assert.equal(august.peopleExpenses.totalAmount, 100);
  assert.equal(august.expenseDistribution.totalAmount, 100);
  assert.equal(august.paymentStatus.expenses.total, 0);
  assert.deepEqual(
    {
      balance: september.metrics.balance.current,
      expenses: september.metrics.expenses.current,
      projected: september.metrics.projected.current,
    },
    { balance: 0, expenses: 0, projected: 900 },
  );
  assert.equal(september.accounts.totalBalance, 900);
  assert.equal(september.categoryBreakdown.expensesTotal, 0);
  assert.equal(september.peopleExpenses.totalAmount, 0);
  assert.equal(september.expenseDistribution.totalAmount, 0);
  assert.deepEqual(september.paymentStatus.expenses, {
    confirmed: 100,
    pending: 0,
    total: 100,
  });
});

test("pending boleto reduces only the September cash forecast", async () => {
  const boleto = boletoRecord(false);
  const service = createDashboardService(scenarioRepository(boleto), {
    list: async (_userId, period) => [accountBalance(period, 1_000)],
  });

  const [august, september] = await Promise.all([
    service.getMetrics("2026-08", userId),
    service.getMetrics("2026-09", userId),
  ]);

  assert.deepEqual(
    {
      balance: august.balance.current,
      expenses: august.expenses.current,
      projected: august.projected.current,
    },
    { balance: -100, expenses: 100, projected: 1_000 },
  );
  assert.deepEqual(
    {
      balance: september.balance.current,
      expenses: september.expenses.current,
      projected: september.projected.current,
    },
    { balance: 0, expenses: 0, projected: 900 },
  );
});

test("forecast ignores pending expenses assigned only to an external person", async () => {
  const adminExpense = {
    ...boletoRecord(false),
    id: "70000000-0000-4000-8000-000000000007",
    paymentMethod: "credit_card" as const,
    cardId,
    purchaseDate: "2026-09-01",
    dueDate: null,
    period: "2026-10",
  };
  const externalExpense = {
    ...adminExpense,
    id: "80000000-0000-4000-8000-000000000008",
    countedAmount: null,
    amount: "-22222.22",
    personId: "90000000-0000-4000-8000-000000000009",
    personName: "Pessoa externa",
    personRole: "external" as const,
  };
  const service = createDashboardService(scenarioRepository(adminExpense, externalExpense), {
    list: async (_userId, period) => [accountBalance(period, 0)],
  });

  const october = await service.getMetrics("2026-10", userId);

  assert.deepEqual(
    {
      balance: october.balance.current,
      expenses: october.expenses.current,
      projected: october.projected.current,
    },
    { balance: -100, expenses: 100, projected: -100 },
  );
});

test("forecast uses only the admin allocation from a split expense", async () => {
  const splitExpense = {
    ...boletoRecord(false),
    id: "a0000000-0000-4000-8000-00000000000a",
    countedAmount: "-250.00",
    amount: "-1000.00",
    paymentMethod: "credit_card" as const,
    cardId,
    purchaseDate: "2026-09-01",
    dueDate: null,
    period: "2026-10",
  };
  const service = createDashboardService(scenarioRepository(splitExpense), {
    list: async (_userId, period) => [accountBalance(period, 1_000)],
  });

  const october = await service.getMetrics("2026-10", userId);

  assert.equal(october.projected.current, 750);
});

test("paying a split boleto preserves the admin-scoped forecast", async () => {
  const pendingBoleto = {
    ...boletoRecord(false),
    countedAmount: "-400.00",
    amount: "-1000.00",
  };
  const paidBoleto = {
    ...pendingBoleto,
    boletoPaymentDate: "2026-09-07",
    isSettled: true,
  };
  const pendingService = createDashboardService(scenarioRepository(pendingBoleto), {
    list: async (_userId, period) => [accountBalance(period, 1_000)],
  });
  const paidService = createDashboardService(scenarioRepository(paidBoleto), {
    list: async (_userId, period) => [accountBalance(period, 600)],
  });

  const [pending, paid] = await Promise.all([
    pendingService.getMetrics("2026-09", userId),
    paidService.getMetrics("2026-09", userId),
  ]);

  assert.equal(pending.projected.current, 600);
  assert.equal(paid.projected.current, 600);
});

test("forecast subtracts a partial payment of the invoice", async () => {
  const invoiceExpense = {
    ...boletoRecord(false),
    cardId,
    countedAmount: "-1000.00",
    amount: "-10999.99",
    paymentMethod: "credit_card" as const,
    purchaseDate: "2026-09-01",
    dueDate: null,
    period: "2026-09",
  };
  const service = createDashboardService(
    {
      ...scenarioRepository(invoiceExpense),
      listInvoicePayments: async () => [{ amount: "500.00", cardId, period: "2026-09" }],
    },
    {
      list: async (_userId, period) => [accountBalance(period, 500)],
    },
  );

  const september = await service.getMetrics("2026-09", userId);

  assert.deepEqual(
    {
      balance: september.balance.current,
      expenses: september.expenses.current,
      projected: september.projected.current,
    },
    { balance: -1000, expenses: 1000, projected: 0 },
  );
});

test("invoice reductions preserve the nonnegative unbudgeted spending contract", () => {
  const spending = calculateBudgetSpending(
    [{ categoryId: null, origin: "invoiceAdjustment", type: "expense", amount: "20.00" }],
    [],
    "2026-09",
  );

  assert.equal(spending.uncategorizedActualAmount, -20);
  assert.equal(calculateBudgetOverview([], spending).unbudgetedCommittedAmount, 0);
});

test("invoice reductions decrease expenses instead of contributing to income", async () => {
  const purchase = {
    ...boletoRecord(false),
    id: "b0000000-0000-4000-8000-00000000000b",
    countedAmount: "-100.00",
    amount: "-100.00",
    cardId,
    paymentMethod: "credit_card" as const,
    period: "2026-09",
    purchaseDate: "2026-09-02",
  };
  const reduction = {
    ...purchase,
    id: "c0000000-0000-4000-8000-00000000000c",
    countedAmount: "20.00",
    amount: "20.00",
    categoryName: "Outras receitas",
    origin: "invoiceAdjustment" as const,
    type: "expense" as const,
  };
  const increase = {
    ...purchase,
    id: "d0000000-0000-4000-8000-00000000000d",
    countedAmount: "-10.00",
    amount: "-10.00",
    categoryName: "Outras despesas",
    origin: "invoiceAdjustment" as const,
  };
  const service = createDashboardService(scenarioRepository(purchase, reduction, increase), {
    list: async () => [],
  });

  const snapshot = await service.getSnapshot("2026-09", userId);

  assert.deepEqual(
    {
      balance: snapshot.metrics.balance.current,
      expenses: snapshot.metrics.expenses.current,
      income: snapshot.metrics.income.current,
      projected: snapshot.metrics.projected.current,
    },
    { balance: -90, expenses: 90, income: 0, projected: -90 },
  );
  assert.deepEqual(snapshot.paymentStatus.expenses, {
    confirmed: 0,
    pending: 90,
    total: 90,
  });
  assert.deepEqual(snapshot.paymentStatus.income, {
    confirmed: 0,
    pending: 0,
    total: 0,
  });
  assert.equal(snapshot.peopleExpenses.totalAmount, 90);
  assert.equal(snapshot.categoryBreakdown.incomeTotal, 0);
  assert.equal(snapshot.categoryBreakdown.expensesTotal, 90);
  assert.equal(snapshot.expenseDistribution.totalAmount, 90);
});

test("dashboard upgrades only the old default order without hiding widgets", () => {
  const previous = [
    "accounts",
    "invoices",
    "bills",
    "payment-status",
    "inbox",
    "external-expenses",
    "income-expense-balance",
    "budgets",
    "category-trends",
    "expense-categories",
    "income-categories",
    "category-transactions",
    "people",
    "payment-conditions",
    "payment-methods",
    "installments",
    "recurring-expenses",
    "notes",
  ];
  const result = normalizeDashboardWidgetPreferences({ order: previous, hidden: [] });
  assert.deepEqual(result.order, createDefaultDashboardWidgetPreferences().order);
  assert.equal(result.order.includes("reimbursements"), true);
  assert.deepEqual(result.hidden, []);
  const custom = [...previous].reverse();
  const expectedCustom = custom.map((id) => (id === "external-expenses" ? "reimbursements" : id));
  expectedCustom.splice(expectedCustom.indexOf("budgets") + 1, 0, "goals");
  assert.deepEqual(
    normalizeDashboardWidgetPreferences({ order: custom, hidden: ["external-expenses"] }),
    {
      columns: 3,
      layouts: createDefaultDashboardWidgetPreferences().layouts,
      order: expectedCustom,
      hidden: ["reimbursements"],
    },
  );
});

test("payment status counts whole transactions and skips what is neither received nor guaranteed", async () => {
  const records: DashboardTransactionRecord[] = [
    { ...boletoRecord(true), amount: "-500.00", countedAmount: "-125.25" },
    { ...boletoRecord(false), amount: "-800.00", countedAmount: "-250.50", personRole: "external" },
    { ...boletoRecord(false), amount: "-900.00", countedAmount: null },
    { ...boletoRecord(true), type: "income", amount: "600.00", countedAmount: "200.00" },
    {
      ...boletoRecord(false),
      type: "income",
      amount: "400.00",
      countedAmount: "100.00",
      personRole: "external",
    },
    {
      ...boletoRecord(true),
      type: "income",
      origin: "refund",
      amount: "50.00",
      countedAmount: "25.00",
    },
    { ...boletoRecord(true), origin: "invoicePayment", countedAmount: "-1000.00" },
    { ...boletoRecord(true), origin: "accountBalanceAdjustment", countedAmount: "-1000.00" },
    { ...boletoRecord(true), type: "transfer", countedAmount: "-1000.00" },
    { ...boletoRecord(true), period: "2026-08", countedAmount: "-1000.00" },
  ];
  const service = createDashboardService(scenarioRepository(...records), { list: async () => [] });
  assert.deepEqual(await service.getPaymentStatus("2026-09", userId), {
    period: "2026-09",
    expenses: { confirmed: 100.25, pending: 250.5, total: 350.75 },
    income: { confirmed: 200, pending: 100, total: 300 },
  });
});

test("payment status counts whole recurrences and waits for money that is not guaranteed", async () => {
  const service = createDashboardService(
    {
      ...repository,
      listRecurringRules: async () => [
        { ...recurringBoleto, amount: "-125.25" },
        {
          ...recurringBoleto,
          id: "external-owner",
          seriesId: "external-owner-series",
          amount: "-250.50",
          personRole: "external",
        },
        {
          ...recurringBoleto,
          id: "income",
          seriesId: "income-series",
          type: "income",
          amount: "200.00",
          personRole: "external",
        },
        {
          ...recurringBoleto,
          id: "unguaranteed-income",
          seriesId: "unguaranteed-income-series",
          type: "income",
          amount: "999.00",
          personRole: "external",
          requiresSettlement: true,
        },
      ],
    },
    { list: async () => [] },
  );
  assert.deepEqual(await service.getPaymentStatus("2026-08", userId), {
    period: "2026-08",
    expenses: { confirmed: 125.25, pending: 250.5, total: 375.75 },
    income: { confirmed: 0, pending: 200, total: 200 },
  });
});

test("a reimbursement is income of the month it arrives and reduces the expense's category", async () => {
  const dinner = {
    ...boletoRecord(true),
    paymentMethod: "pix" as const,
    amount: "-200.00",
    countedAmount: "-200.00",
    period: "2026-09",
    purchaseDate: "2026-09-05",
  };
  const reimbursement = {
    ...dinner,
    id: "reimbursement",
    type: "income" as const,
    origin: "reimbursement" as const,
    personRole: "external" as const,
    categoryId: "40000000-0000-4000-8000-000000000009",
    categoryName: "Reembolso",
    amount: "100.00",
    countedAmount: "100.00",
  };
  const service = createDashboardService(
    {
      ...scenarioRepository(dinner, reimbursement),
      listCategoryReimbursements: async () => [
        {
          amount: "100.00",
          categoryId: dinner.categoryId,
          categoryIcon: null,
          categoryName: dinner.categoryName,
          categoryParentId: null,
          categoryParentName: null,
          categoryParentIcon: null,
          expensePaymentMethod: "pix",
          expensePurchaseDate: "2026-09-05",
          excludeFromBalance: false,
          origin: "refund",
          period: "2026-09",
          type: "income",
        },
      ],
    },
    { list: async () => [] },
  );
  const snapshot = await service.getSnapshot("2026-09", userId);
  assert.equal(snapshot.metrics.expenses.current, 200);
  assert.equal(snapshot.metrics.income.current, 100);
  assert.equal(snapshot.metrics.balance.current, -100);
  assert.equal(snapshot.categoryBreakdown.expensesTotal, 100);
  assert.equal(snapshot.categoryBreakdown.incomeTotal, 100);
});

test("dashboard migrates the recent default order and retains hidden widgets", () => {
  const defaults = createDefaultDashboardWidgetPreferences();
  assert.deepEqual(defaults.order.slice(0, 4), ["accounts", "invoices", "bills", "payment-status"]);
  const recent = [
    "accounts",
    "payment-status",
    "invoices",
    "bills",
    ...dashboardWidgetIds.slice(4),
  ];
  assert.deepEqual(normalizeDashboardWidgetPreferences({ order: recent, hidden: ["notes"] }), {
    columns: 3,
    layouts: createDefaultDashboardWidgetPreferences().layouts,
    order: defaults.order,
    hidden: ["notes"],
  });
});

test("dashboard restores the initial accounts, invoices and bills order without changing custom orders", () => {
  const first = ["payment-status", "inbox", "bills", "invoices"];
  const uxOrder = [...first, ...dashboardWidgetIds.filter((id) => !first.includes(id))];
  assert.deepEqual(normalizeDashboardWidgetPreferences({ order: uxOrder, hidden: ["notes"] }), {
    columns: 3,
    layouts: createDefaultDashboardWidgetPreferences().layouts,
    order: [...dashboardWidgetIds],
    hidden: ["notes"],
  });
  const previousUxOrder = uxOrder.filter((id) => id !== "goals");
  assert.deepEqual(
    normalizeDashboardWidgetPreferences({ order: previousUxOrder, hidden: [] }).order,
    [...dashboardWidgetIds],
  );
  const custom = ["notes", ...dashboardWidgetIds.filter((id) => id !== "notes")];
  assert.deepEqual(
    normalizeDashboardWidgetPreferences({ order: custom, hidden: [] }).order,
    custom,
  );
});

test("dashboard places the new goals widget after budgets in existing custom layouts", () => {
  const previousWidgets = dashboardWidgetIds.filter((id) => id !== "goals");
  const custom = ["notes", ...previousWidgets.filter((id) => id !== "notes")];
  const normalized = normalizeDashboardWidgetPreferences({ order: custom, hidden: ["budgets"] });
  const budgetsIndex = normalized.order.indexOf("budgets");

  assert.equal(normalized.order[budgetsIndex + 1], "goals");
  assert.deepEqual(normalized.hidden, ["budgets"]);
  assert.equal(
    createDefaultDashboardWidgetPreferences().order.indexOf("goals"),
    dashboardWidgetIds.indexOf("budgets") + 1,
  );
});

test("dashboard keeps the configured size of each widget and limits it only when displayed", async () => {
  const layout = { autoHeight: true, height: 2, scroll: true, width: 4 };
  const preferences = normalizeDashboardWidgetPreferences({
    columns: 3,
    hidden: [],
    layouts: { accounts: layout, bills: { height: 9, width: 0 } },
    order: [],
  });

  assert.equal(preferences.columns, 3);
  assert.deepEqual(preferences.layouts.accounts, layout);
  assert.deepEqual(preferences.layouts.bills, {
    autoHeight: false,
    height: 4,
    scroll: false,
    width: 1,
  });
  assert.equal(resolveDashboardWidgetWidth(layout.width, preferences.columns), 3);
  assert.equal(resolveDashboardWidgetWidth(layout.width, 4), 4);
  assert.deepEqual(Object.keys(preferences.layouts), [...dashboardWidgetIds]);
});

test("dashboard fixed heights ignore the content and automatic ones grow up to the limit", () => {
  for (const contentHeight of [1, 2, 4])
    assert.equal(resolveDashboardWidgetHeight({ autoHeight: false, height: 3 }, contentHeight), 3);
  assert.equal(resolveDashboardWidgetHeight({ autoHeight: true, height: 3 }, 1), 1);
  assert.equal(resolveDashboardWidgetHeight({ autoHeight: true, height: 3 }, 2), 2);
  assert.equal(resolveDashboardWidgetHeight({ autoHeight: true, height: 3 }, 4), 3);
});

test("dashboard preferences contract accepts sizes within the grid and stays optional", () => {
  const base = { order: [], hidden: [] };
  const layout = { autoHeight: false, height: 1, scroll: false, width: 4 };
  assert.equal(DashboardWidgetPreferencesInputSchema.safeParse(base).success, true);
  assert.equal(
    DashboardWidgetPreferencesInputSchema.safeParse({
      ...base,
      columns: 4,
      layouts: { accounts: layout },
    }).success,
    true,
  );
  for (const invalid of [
    { columns: 5 },
    { columns: 0 },
    { layouts: { accounts: { ...layout, width: 5 } } },
    { layouts: { unknown: layout } },
    { hidden: ["notes", "notes"] },
  ])
    assert.equal(
      DashboardWidgetPreferencesInputSchema.safeParse({ ...base, ...invalid }).success,
      false,
    );
});
