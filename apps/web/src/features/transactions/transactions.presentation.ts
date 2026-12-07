import {
  dateOnlyToSafeInstant,
  formatDateInBrazil,
  periodToSafeInstant,
} from "@openmonetis/shared/date-time";
import type {
  InstallmentOptionOutput,
  LinkedReimbursementOutput,
  TransactionInput,
  TransactionOutput,
} from "@openmonetis/validators/transactions";
import {
  Banknote,
  Barcode,
  CalendarClock,
  Check,
  CreditCard,
  Landmark,
  type LucideIcon,
  QrCode,
  RefreshCw,
} from "lucide-react";
import { formatCurrency } from "../../lib/money-presentation";

export { formatCurrency as formatTransactionFilterAmount } from "../../lib/money-presentation";

export function downloadTransactionExport(file: {
  contentBase64: string;
  contentType: string;
  fileName: string;
}) {
  const content = Uint8Array.from(atob(file.contentBase64), (character) => character.charCodeAt(0));
  const url = URL.createObjectURL(new Blob([content], { type: file.contentType }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = file.fileName;
  anchor.click();
  URL.revokeObjectURL(url);
}

type TransactionType = TransactionInput["type"];
type TransactionCondition = NonNullable<TransactionInput["condition"]>;
type PaymentMethod = TransactionInput["paymentMethod"];
type RecurrenceFrequency = NonNullable<TransactionInput["recurrenceFrequency"]>;
type TransactionOrigin = TransactionOutput["origin"];

export const transactionConditionIcons: Record<TransactionCondition, LucideIcon> = {
  single: Check,
  installment: CalendarClock,
  recurring: RefreshCw,
};

export const paymentMethodIcons: Record<NonNullable<PaymentMethod>, LucideIcon> = {
  credit_card: CreditCard,
  debit_card: CreditCard,
  pix: QrCode,
  cash: Banknote,
  boleto: Barcode,
  benefits: Landmark,
  bank_transfer: Landmark,
};

export type TransactionsSearch = {
  edit?: string;
  period?: string;
  q?: string;
  type?: TransactionType;
  condition?: TransactionCondition;
  paymentMethod?: PaymentMethod;
  settlement?: "paid" | "unpaid" | "invoice";
  sort?: "recent" | "oldest" | "dueDate" | "amount";
  people?: string;
  categories?: string;
  tags?: string;
  withoutTags?: true;
  accounts?: string;
  cards?: string;
  minAmount?: number;
  maxAmount?: number;
  dateStart?: string;
  dateEnd?: string;
  hasAttachments?: true;
  payables?: true;
  isDivided?: true;
  page?: number;
  pageSize?: 5 | 10 | 20 | 30 | 40 | 50 | 100;
};

const datePattern = /^\d{4}-(0[1-9]|1[0-2])-([0-2]\d|3[01])$/;
const slugListPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*(?:,[a-z0-9]+(?:-[a-z0-9]+)*)*$/;
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function tagIdList(value: unknown) {
  if (typeof value !== "string" || !value.split(",").every((id) => uuidPattern.test(id)))
    return undefined;
  return [...new Set(value.toLowerCase().split(","))].join(",");
}

function slugList(value: unknown) {
  if (typeof value !== "string" || !slugListPattern.test(value)) return undefined;

  return [...new Set(value.split(","))].join(",");
}

export function validateTransactionsSearch(search: Record<string, unknown>): TransactionsSearch {
  const withoutTags = search.withoutTags === true || search.withoutTags === "true";
  return {
    edit:
      typeof search.edit === "string" &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(search.edit)
        ? search.edit
        : undefined,
    period:
      typeof search.period === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(search.period)
        ? search.period
        : undefined,
    q: typeof search.q === "string" && search.q.trim() ? search.q : undefined,
    type:
      search.type === "income" || search.type === "expense" || search.type === "transfer"
        ? search.type
        : undefined,
    condition:
      search.condition === "single" ||
      search.condition === "installment" ||
      search.condition === "recurring"
        ? search.condition
        : undefined,
    paymentMethod:
      search.paymentMethod === "credit_card" ||
      search.paymentMethod === "debit_card" ||
      search.paymentMethod === "pix" ||
      search.paymentMethod === "cash" ||
      search.paymentMethod === "boleto" ||
      search.paymentMethod === "benefits" ||
      search.paymentMethod === "bank_transfer"
        ? search.paymentMethod
        : undefined,
    settlement:
      search.settlement === "paid" ||
      search.settlement === "unpaid" ||
      search.settlement === "invoice"
        ? search.settlement
        : undefined,
    sort: ["recent", "oldest", "dueDate", "amount"].includes(String(search.sort))
      ? (search.sort as TransactionsSearch["sort"])
      : undefined,
    people: slugList(search.people),
    categories: slugList(search.categories),
    tags: withoutTags ? undefined : tagIdList(search.tags),
    withoutTags: withoutTags ? true : undefined,
    accounts: slugList(search.accounts),
    cards: slugList(search.cards),
    minAmount: numberSearchValue(search.minAmount),
    maxAmount: numberSearchValue(search.maxAmount),
    dateStart:
      typeof search.dateStart === "string" && datePattern.test(search.dateStart)
        ? search.dateStart
        : undefined,
    dateEnd:
      typeof search.dateEnd === "string" && datePattern.test(search.dateEnd)
        ? search.dateEnd
        : undefined,
    hasAttachments:
      search.hasAttachments === true || search.hasAttachments === "true" ? true : undefined,
    payables: search.payables === true || search.payables === "true" ? true : undefined,
    isDivided: search.isDivided === true || search.isDivided === "true" ? true : undefined,
    page: positiveIntegerSearchValue(search.page),
    pageSize: pageSizeSearchValue(search.pageSize),
  };
}

function numberSearchValue(value: unknown) {
  const amount = typeof value === "string" ? Number(value) : value;

  return typeof amount === "number" && Number.isFinite(amount) && amount >= 0 ? amount : undefined;
}

function positiveIntegerSearchValue(value: unknown) {
  const page = typeof value === "string" ? Number(value) : value;

  return typeof page === "number" && Number.isInteger(page) && page > 1 ? page : undefined;
}

function pageSizeSearchValue(value: unknown): TransactionsSearch["pageSize"] {
  const size = typeof value === "string" ? Number(value) : value;

  return size === 5 ||
    size === 10 ||
    size === 20 ||
    size === 30 ||
    size === 40 ||
    size === 50 ||
    size === 100
    ? size
    : undefined;
}

export const transactionTypeLabels: Record<TransactionType, string> = {
  income: "Receita",
  expense: "Despesa",
  transfer: "Transferência",
};

export const transactionConditionLabels: Record<TransactionCondition, string> = {
  single: "Única",
  installment: "Parcelada",
  recurring: "Recorrente",
};

export const transactionOriginLabels: Record<TransactionOrigin, string> = {
  regular: "Lançamento manual",
  invoicePayment: "Pagamento de fatura",
  refund: "Estorno",
  accountBalanceAdjustment: "Ajuste de saldo",
  invoiceAdjustment: "Ajuste de fatura",
  personSettlement: "Repasse de pessoa",
  reimbursement: "Reembolso de pessoa",
};

export const paymentMethodLabels: Record<PaymentMethod, string> = {
  credit_card: "Cartão de crédito",
  debit_card: "Cartão de débito",
  pix: "Pix",
  cash: "Dinheiro",
  boleto: "Boleto",
  benefits: "Benefícios",
  bank_transfer: "Transferência bancária",
};

export function formatPaymentMethod(
  paymentMethod: PaymentMethod | null,
  origin?: TransactionOrigin,
) {
  if (origin === "accountBalanceAdjustment") return "Ajuste de saldo";
  return paymentMethod === null ? "Não se aplica" : paymentMethodLabels[paymentMethod];
}

export function formatPaymentMethodTable(
  paymentMethod: PaymentMethod | null,
  origin?: TransactionOrigin,
) {
  return paymentMethod === "bank_transfer"
    ? "Transf. bancária"
    : formatPaymentMethod(paymentMethod, origin);
}

export const recurrenceFrequencyLabels: Record<RecurrenceFrequency, string> = {
  weekly: "Semanal",
  monthly: "Mensal",
  bimonthly: "Bimestral",
  quarterly: "Trimestral",
  semiannual: "Semestral",
  annual: "Anual",
};

export function formatPeriod(period: string) {
  const label = formatDateInBrazil(periodToSafeInstant(period), {
    month: "long",
    year: "numeric",
  });

  return `${label.charAt(0).toLocaleUpperCase("pt-BR")}${label.slice(1)}`;
}

export function formatInstallmentOption(count: number, option?: InstallmentOptionOutput) {
  if (!Number.isInteger(count) || count < 2) return "Selecione";
  if (!option) return `${count}x`;
  return option.minimumAmount === option.maximumAmount
    ? `${count}x de ${formatCurrency(option.maximumAmount)}`
    : `${count} parcelas · de ${formatCurrency(option.minimumAmount)} a ${formatCurrency(option.maximumAmount)}`;
}

export function getTransactionDateLabel(type: TransactionType, condition: TransactionCondition) {
  if (condition === "recurring") return "Início da recorrência";
  if (type === "income") return "Data do recebimento";
  if (type === "transfer") return "Data da transferência";
  return "Data da compra";
}

export function formatDate(value: string) {
  return formatDateInBrazil(dateOnlyToSafeInstant(value), {});
}

export function formatDateTime(value: string) {
  return formatDateInBrazil(new Date(value), {
    dateStyle: "short",
    timeStyle: "short",
  });
}

/** The list shows each card as one invoice row unless the search targets card entries. */
export function shouldGroupCardInvoices(search: TransactionsSearch) {
  return (
    !search.cards &&
    !search.payables &&
    search.paymentMethod !== "credit_card" &&
    search.settlement !== "invoice"
  );
}

export function formatInstallmentPurchaseTotal(totalAmount: number, installmentCount: number) {
  return `Total da compra: ${formatCurrency(totalAmount)} em ${installmentCount} parcelas`;
}

export function formatCardInvoiceEntryCount(count: number) {
  return `${count} ${count === 1 ? "lançamento" : "lançamentos"}`;
}

export function formatCompactDate(value: string) {
  return formatDateInBrazil(dateOnlyToSafeInstant(value), {
    weekday: "short",
    day: "2-digit",
    month: "short",
  })
    .replaceAll(".", "")
    .toLocaleLowerCase("pt-BR");
}

function slugifyUrlValue(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("pt-BR")
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function buildFilterSlugMap(items: Array<{ id: string; name: string }>) {
  const occurrences = new Map<string, number>();
  const idToSlug = new Map<string, string>();
  const slugToId = new Map<string, string>();

  for (const item of [...items].sort(
    (left, right) =>
      left.name.localeCompare(right.name, "pt-BR", { sensitivity: "base" }) ||
      left.id.localeCompare(right.id),
  )) {
    const base = slugifyUrlValue(item.name) || "sem-nome";
    const count = (occurrences.get(base) ?? 0) + 1;
    const slug = count === 1 ? base : `${base}-${count}`;
    occurrences.set(base, count);
    idToSlug.set(item.id, slug);
    slugToId.set(slug, item.id);
  }

  return { idToSlug, slugToId };
}

export function parseFilterSlugs(value?: string) {
  return value?.split(",").filter(Boolean) ?? [];
}

export function serializeFilterSlugs(values: string[]) {
  return values.length ? values.join(",") : undefined;
}

const transactionMutationErrorMessages: Record<string, string> = {
  INVALID_RECURRING_TRANSITION:
    "A recorrência mudou ou esta data não aceita a ação. Atualize a lista e confira a ocorrência.",
  RECURRING_OCCURRENCE_SETTLED:
    "Há uma baixa registrada nesta ocorrência ou nas próximas. Desfaça a baixa antes de pular, pausar ou encerrar.",
  RECURRING_END_DATE_SCOPE_UNSUPPORTED:
    "A data final deve ser aplicada às próximas ocorrências ou a toda a série.",
  SETTLEMENT_USE_ACTION:
    "Use a ação de pagar, receber ou desfazer a baixa na lista de lançamentos.",
  SETTLEMENT_REQUIRES_UNDO:
    "Desfaça a baixa antes de alterar os dados financeiros deste lançamento.",
  SETTLEMENT_ALREADY_CONFIRMED: "Este lançamento já foi confirmado. Atualize a lista.",
  SETTLEMENT_UNSUPPORTED: "Use o fluxo de pagamento correspondente a este lançamento.",
  SETTLEMENT_ACCOUNT_NOT_FOUND: "Escolha uma conta ativa para registrar a baixa.",
  INVALID_SETTLEMENT_AMOUNT: "Informe um valor maior que zero, com até duas casas decimais.",
  SETTLEMENT_DISCOUNT_REQUIRES_LOWER_AMOUNT:
    "O desconto vale apenas para um valor menor que o previsto, em um lançamento por vez.",
  RECURRING_NO_FUTURE_OCCURRENCE: "Não há próximas ocorrências dentro da data final configurada.",
  REIMBURSEMENT_RECEIVED:
    "O reembolso desta despesa já foi recebido. Desfaça o recebimento antes de alterar.",
  REIMBURSEMENT_DATE_LOCKED:
    "A previsão acompanha o vencimento da despesa e só pode mudar depois de atrasar.",
  REIMBURSEMENT_SURPLUS_CHOICE_REQUIRED:
    "Escolha se a sobra vira receita ou é descontada do próximo reembolso.",
  PARTIAL_PAYMENT_LOCKED:
    "Este pagamento parcial é controlado pelo lançamento principal. Abra-o para desfazer.",
  PARTIAL_PAYMENT_REQUIRES_UNDO:
    "Há pagamentos parciais neste lançamento. Desfaça-os antes de alterar os dados financeiros.",
  PARTIAL_PAYMENT_NOT_PARTIAL: "O valor parcial deve ser menor que o restante.",
  TRANSACTION_HAS_REFUNDS: "Remova os estornos desta despesa antes de removê-la.",
  SETTLEMENT_DATE_FUTURE: "A data do pagamento não pode estar no futuro.",
  validation_error: "Revise os campos destacados e tente novamente.",
  CARD_LIMIT_EXCEEDED: "O valor ultrapassa o limite disponível do cartão.",
  INSUFFICIENT_TRANSFER_BALANCE: "O valor ultrapassa o saldo disponível da conta de origem.",
  INVOICE_ALREADY_PAID: "A fatura selecionada já foi paga. Escolha outra fatura.",
  PERSON_NOT_FOUND: "A pessoa selecionada não está mais disponível. Atualize a página.",
  SPLIT_PERSON_NOT_FOUND: "Uma das pessoas da divisão não está mais disponível. Revise a divisão.",
  CATEGORY_NOT_FOUND: "A categoria selecionada não está mais disponível. Escolha outra.",
  ACCOUNT_NOT_FOUND: "A conta selecionada não está mais disponível. Escolha outra.",
  SOURCE_ACCOUNT_NOT_FOUND: "A conta de origem não está mais disponível. Escolha outra.",
  DESTINATION_ACCOUNT_NOT_FOUND: "A conta de destino não está mais disponível. Escolha outra.",
  CARD_NOT_FOUND: "O cartão selecionado não está mais disponível. Escolha outro.",
  TRANSFER_ACCOUNTS_REQUIRED: "Selecione as contas de origem e destino.",
  RECURRING_SCHEDULE_SCOPE_UNSUPPORTED:
    "Para alterar a data ou frequência, escolha esta e as próximas ocorrências.",
  RECURRING_SCHEDULE_OVERLAPS_HISTORY:
    "Escolha uma data posterior à ocorrência anterior para preservar o histórico.",
  RECURRING_SCHEDULE_OUTSIDE_RANGE:
    "Escolha uma data dentro do período ativo ou pausado da recorrência.",
  RECURRING_RULE_CHANGED: "Esta recorrência mudou. Atualize a página e tente novamente.",
  external_expense_state_conflict:
    "Este lançamento compartilhado mudou ou já foi importado. Atualize a página.",
  external_expense_version_conflict:
    "Este lançamento compartilhado foi atualizado. Revise os dados mais recentes.",
  rate_limited: "Muitas tentativas em pouco tempo. Aguarde um minuto e tente novamente.",
};

export function getTransactionMutationErrorMessage(error: unknown) {
  if (!error || typeof error !== "object" || !("code" in error)) {
    return "Não foi possível concluir. Tente novamente em instantes.";
  }

  const code = error.code;
  return typeof code === "string" && transactionMutationErrorMessages[code]
    ? transactionMutationErrorMessages[code]
    : "Não foi possível concluir. Tente novamente em instantes.";
}

/** Keep the visible shares of one purchase together without joining separate occurrences. */
export function groupTransactionRows<
  T extends Pick<
    TransactionOutput,
    "id" | "isDivided" | "allocation" | "recordId" | "recurringRuleId" | "purchaseDate"
  >,
>(transactions: readonly T[]) {
  const groups = new Map<string, T[]>();
  for (const transaction of transactions) {
    const sharedKey =
      transaction.isDivided && transaction.allocation
        ? transaction.recordId
          ? `record:${transaction.recordId}`
          : transaction.recurringRuleId
            ? `occurrence:${transaction.recurringRuleId}:${transaction.purchaseDate}`
            : null
        : null;
    const key = sharedKey ?? `row:${transaction.id}`;
    const group = groups.get(key);
    if (group) group.push(transaction);
    else groups.set(key, [transaction]);
  }
  return [...groups.values()].flatMap((group) =>
    group.map((transaction, index) => ({
      transaction,
      splitConnector:
        group.length < 2
          ? null
          : index === 0
            ? ("start" as const)
            : index === group.length - 1
              ? ("end" as const)
              : ("middle" as const),
    })),
  );
}

export function getTransactionSettlementLabel(
  transaction: Pick<TransactionOutput, "type" | "isSettled" | "paymentMethod"> &
    Partial<Pick<TransactionOutput, "isOverdue" | "partialPayment">>,
) {
  if (transaction.paymentMethod === "credit_card" || transaction.isSettled === null)
    return "Pagamento pela fatura";
  if (!transaction.isSettled)
    return transaction.partialPayment
      ? transaction.type === "income"
        ? "Recebido em parte"
        : "Pago em parte"
      : transaction.isOverdue
        ? "Atrasado"
        : "Em aberto";
  return transaction.type === "income"
    ? "Recebido"
    : transaction.type === "transfer"
      ? "Realizada"
      : "Pago";
}

export function getTransactionUnsettleConfirmation(type: TransactionOutput["type"], name: string) {
  const action = getTransactionSettlementAction({ type, isSettled: true });
  const description =
    type === "income"
      ? `“${name}” volta a ficar em aberto e o valor recebido sai do saldo da conta.`
      : type === "transfer"
        ? `“${name}” volta a ficar em aberto e os valores saem dos saldos das contas.`
        : `“${name}” volta a ficar em aberto e o valor pago é devolvido ao saldo da conta.`;
  return { action, description, title: `${action}?` };
}

export function getTransactionSettlementAction(
  transaction: Pick<TransactionOutput, "type" | "isSettled">,
) {
  if (transaction.isSettled)
    return transaction.type === "income"
      ? "Desfazer recebimento"
      : transaction.type === "transfer"
        ? "Desfazer confirmação"
        : "Desfazer pagamento";
  return transaction.type === "income"
    ? "Registrar recebimento"
    : transaction.type === "transfer"
      ? "Confirmar transferência"
      : "Registrar pagamento";
}

export function formatTransactionFilterDate(value: string) {
  return formatDateInBrazil(dateOnlyToSafeInstant(value), {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

/** Reimbursements and partial payments are kept in line with another transaction. */
export function isTransactionLocked(
  transaction: Pick<TransactionOutput, "origin" | "parentTransactionId">,
) {
  return transaction.origin === "reimbursement" || Boolean(transaction.parentTransactionId);
}

/** What removing a transaction takes along, so that nothing already paid is undone unnoticed. */
export function getTransactionRemovalWarnings(
  transaction: Pick<
    TransactionOutput,
    "type" | "isSettled" | "partialPayment" | "reimbursementSummary"
  >,
) {
  const warnings: string[] = [];
  const { partialPayment, reimbursementSummary: reimbursement } = transaction;
  if (reimbursement)
    warnings.push(
      reimbursement.receivedAmount > 0
        ? `O reembolso vinculado também será removido, com ${formatCurrency(reimbursement.receivedAmount)} já recebidos, que saem do saldo da conta.`
        : "O reembolso vinculado também será removido.",
    );
  if (partialPayment)
    warnings.push(
      `Os pagamentos parciais (${formatCurrency(partialPayment.paidAmount)}) também serão desfeitos no saldo da conta.`,
    );
  if (transaction.isSettled && transaction.type !== "transfer")
    warnings.push(
      transaction.type === "income"
        ? "O valor recebido sai do saldo da conta."
        : "O valor pago volta ao saldo da conta.",
    );
  return warnings;
}

export const settlementToggleLabels = {
  all: "Todos",
  paid: "Pagos / recebidos",
  unpaid: "Em aberto",
} as const;

/** Next value of the "Situação" toggle: all, then paid / received, then pending. */
export function getNextSettlementToggle(current: TransactionsSearch["settlement"]) {
  if (current === "paid") return "unpaid";
  if (current === "unpaid") return "all";
  return "paid";
}

/** Label under an amount paid differently from the planned one. */
export function getSettledAmountLabel(transaction: Pick<TransactionOutput, "settlementDiscount">) {
  return transaction.settlementDiscount
    ? `Desconto de ${formatCurrency(transaction.settlementDiscount)}`
    : "Valor ajustado";
}

/** A smaller amount settles the whole transaction, so it needs confirmation. */
export function getLowerSettlementConfirmation(input: {
  type: "income" | "expense";
  amount: number;
  plannedAmount: number;
}) {
  const income = input.type === "income";
  const amount = formatCurrency(input.amount);
  return {
    title: income ? "Você está recebendo um valor menor" : "Você está pagando um valor menor",
    description: `O previsto é ${formatCurrency(input.plannedAmount)} e você informou ${amount}. Se quitar, o lançamento será reajustado para ${amount} e nada ficará em aberto. Se a diferença foi um desconto, como ao ${income ? "receber" : "pagar"} antes do prazo, considere como desconto. Se o restante ainda será ${income ? "recebido" : "pago"}, registre como parcial.`,
    confirm: `Quitar com ${amount}`,
    discount: "Considerar como desconto",
    partial: "Registrar como parcial",
  };
}

export function getReimbursementSurplusQuestion(input: {
  surplus: number;
  next: Pick<LinkedReimbursementOutput, "personName" | "pendingAmount" | "period">;
}) {
  return {
    title: `Sobraram ${formatCurrency(input.surplus)}`,
    description: `${input.next.personName} pagou mais do que devia neste reembolso. O próximo é de ${formatCurrency(input.next.pendingAmount)}, em ${formatPeriod(input.next.period)}. Quer descontar a sobra dele ou registrá-la como receita comum?`,
  };
}

type TransactionStatusTag = {
  kind: "overdue" | "partial" | "partialParent" | "guaranteed" | "reimbursement" | "scheduled";
  label: string;
  tone: "danger" | "info" | "muted" | "success" | "warning";
  /** Shown when hovering the tag. */
  tooltip?: string;
};

export function getTransactionStatusTags(
  transaction: Pick<
    TransactionOutput,
    | "allocation"
    | "autoSettle"
    | "isGuaranteed"
    | "isOverdue"
    | "isSettled"
    | "origin"
    | "parentTransactionId"
    | "partialPayment"
    | "personId"
    | "reimbursementSource"
    | "reimbursementSummary"
    | "type"
  >,
): TransactionStatusTag[] {
  const tags: TransactionStatusTag[] = [];
  const source = transaction.reimbursementSource;
  if (source?.currentInstallment && source.installmentCount)
    tags.push({
      kind: "reimbursement",
      label: `${source.currentInstallment} de ${source.installmentCount}`,
      tone: "muted",
    });
  if (transaction.isOverdue) tags.push({ kind: "overdue", label: "Atrasado", tone: "danger" });
  // Once overdue, the automatic settlement did not happen and the tag would mislead.
  if (transaction.autoSettle && transaction.isSettled === false && !transaction.isOverdue)
    tags.push({
      kind: "scheduled",
      label: transaction.type === "income" ? "Recebimento programado" : "Pagamento programado",
      tone: "info",
      tooltip: "Lançamento irá efetivar automaticamente",
    });
  if (transaction.parentTransactionId)
    tags.push({
      kind: "partial",
      label: transaction.type === "income" ? "Recebimento parcial" : "Pagamento parcial",
      tone: "info",
    });
  else if (transaction.partialPayment && transaction.isSettled === false)
    tags.push({
      kind: "partialParent",
      label: `Restante de ${formatCurrency(transaction.partialPayment.totalAmount)}`,
      tone: "warning",
    });
  if (transaction.type === "income" && transaction.isGuaranteed && transaction.isSettled === false)
    tags.push({ kind: "guaranteed", label: "Garantido", tone: "success" });
  const summary = transaction.reimbursementSummary;
  // In a split, the owner's own share is not paid back.
  const isOwnShare = transaction.allocation?.personId === transaction.personId;
  if (summary && !transaction.parentTransactionId && !isOwnShare)
    tags.push(
      summary.pendingAmount <= 0
        ? { kind: "reimbursement", label: "Reembolsado", tone: "success" }
        : summary.receivedAmount > 0
          ? { kind: "reimbursement", label: "Reembolso parcial", tone: "warning" }
          : { kind: "reimbursement", label: "A reembolsar", tone: "muted" },
    );
  return tags;
}

export function getLinkedReimbursementStatus(
  item: Pick<
    LinkedReimbursementOutput,
    "dueDate" | "isGuaranteed" | "isOverdue" | "isSettled" | "pendingAmount" | "receivedAmount"
  >,
): { label: string; tone: "danger" | "muted" | "success" | "warning" } {
  if (item.isSettled) return { label: "Recebido", tone: "success" };
  const date = item.dueDate ? ` · previsto para ${formatDate(item.dueDate)}` : "";
  const guaranteed = item.isGuaranteed ? " · garantido" : "";
  if (item.receivedAmount > 0)
    return {
      label: `Falta ${formatCurrency(item.pendingAmount)}${item.isOverdue ? " · atrasado" : date}${guaranteed}`,
      tone: item.isOverdue ? "danger" : "warning",
    };
  if (item.isOverdue) return { label: `Atrasado${date}${guaranteed}`, tone: "danger" };
  return { label: `A receber${date}${guaranteed}`, tone: "muted" };
}
