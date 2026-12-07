import assert from "node:assert/strict";
import test from "node:test";
import type { TransactionOutput } from "@openmonetis/validators/transactions";
import { withIntegrationDatabase } from "./test-support/integration-database";

test("a settlement keeps its discount and notes, and the notes survive an undo", {
  skip: process.env.TRANSACTIONS_INTEGRATION_TEST !== "1",
}, async () => {
  await withIntegrationDatabase(async () => {
    const { createTestApiClient } = await import("./test-support/api-client");
    const api = await createTestApiClient();
    const owner = await api.register();
    const bill = await api.expense(owner, { amount: 100, dueDate: "2020-01-20" });
    const id = bill.recordId ?? bill.id;
    const settle = (body: Record<string, unknown>) =>
      api.request("/transactions/settlement", owner, "PATCH", { ids: [id], ...body });
    const read = async () =>
      api.data<TransactionOutput>(await api.request(`/transactions/${id}`, owner));

    await api.error(
      await settle({ isSettled: true, settledAmount: 100, discount: true }),
      400,
      "SETTLEMENT_DISCOUNT_REQUIRES_LOWER_AMOUNT",
    );
    await api.data(
      await settle({
        isSettled: true,
        settledAmount: 92.5,
        settledDate: "2020-01-15",
        discount: true,
        settlementNote: "  Pago antes do vencimento  ",
      }),
    );
    let current = await read();
    assert.equal(current.settledAmount, 92.5);
    assert.equal(current.settledWithDiscount, true);
    assert.equal(current.settlementDiscount, 7.5);
    assert.equal(current.settlementNote, "Pago antes do vencimento");
    assert.equal(current.note, null);

    await api.data(await settle({ isSettled: false }));
    current = await read();
    assert.equal(current.isSettled, false);
    assert.equal(current.settledWithDiscount, false);
    assert.equal(current.settlementDiscount, null);
    assert.equal(current.settlementNote, "Pago antes do vencimento");

    // Paying again without new notes keeps them; a lower amount without discount is an adjustment.
    await api.data(await settle({ isSettled: true, settledAmount: 95, settledDate: "2020-01-16" }));
    current = await read();
    assert.equal(current.settlementDiscount, null);
    assert.equal(current.settlementNote, "Pago antes do vencimento");
    await api.data(await settle({ isSettled: false }));
    await api.data(
      await settle({ isSettled: true, settledDate: "2020-01-16", settlementNote: "" }),
    );
    assert.equal((await read()).settlementNote, null);

    const recurring = await api.expense(owner, {
      amount: 50,
      condition: "recurring",
      recurrenceFrequency: "monthly",
      purchaseDate: "2020-01-05",
      dueDate: "2020-01-05",
    });
    const recurringRuleId = recurring.recurringRuleId as string;
    const settleOccurrence = (body: Record<string, unknown>) =>
      api.request("/transactions/recurring-occurrences/settlement", owner, "PATCH", {
        recurringRuleId,
        purchaseDate: "2020-02-05",
        ...body,
      });
    const occurrence = async () =>
      (
        await api.data<{ items: TransactionOutput[] }>(
          await api.request("/transactions?period=2020-02", owner),
        )
      ).items.find((item) => item.recurringRuleId === recurringRuleId);
    await api.data(
      await settleOccurrence({
        isSettled: true,
        settledAmount: 45,
        settledDate: "2020-02-01",
        discount: true,
        settlementNote: "Desconto à vista",
      }),
    );
    let listed = await occurrence();
    assert.equal(listed?.settlementDiscount, 5);
    assert.equal(listed?.settlementNote, "Desconto à vista");
    await api.data(await settleOccurrence({ isSettled: false }));
    listed = await occurrence();
    assert.equal(listed?.settledWithDiscount, false);
    assert.equal(listed?.settlementNote, "Desconto à vista");

    const partial = await api.expense(owner, { amount: 80 });
    const payments = await api.data<{ payments: Array<{ note: string | null }> }>(
      await api.request(`/transactions/${partial.recordId}/partial-payments`, owner, "POST", {
        amount: 30,
        date: "2020-01-12",
        accountId: partial.accountId,
        note: "Primeira parte",
      }),
    );
    assert.deepEqual(
      payments.payments.map((payment) => payment.note),
      ["Primeira parte"],
    );
  });
});
