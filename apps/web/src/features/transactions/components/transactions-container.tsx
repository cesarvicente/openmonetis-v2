import { getCurrentPeriodInBrazil } from "@openmonetis/shared/date-time";
import type {
  TransactionActionScope,
  TransactionOutput,
} from "@openmonetis/validators/transactions";
import { useQuery } from "@tanstack/react-query";
import { type ReactNode, useState } from "react";
import { toast } from "sonner";
import { getCategoryLabel } from "@/features/categories/categories.presentation";
import { tagsQueryOptions } from "@/features/tags/tags.queries";
import { accountsQueryOptions } from "../../accounts/accounts.queries";
import { cardsQueryOptions } from "../../cards/cards.queries";
import { categoriesQueryOptions } from "../../categories/categories.queries";
import { InvoicesApiError } from "../../invoices/invoices.api";
import { useDeleteInvoiceAdjustmentMutation } from "../../invoices/invoices.mutations";
import { peopleQueryOptions } from "../../people/people.queries";
import { userPreferencesQueryOptions } from "../../preferences/preferences.queries";
import {
  useDeleteTransactionMutation,
  useExportTransactionsMutation,
  useRecurringRuleActionMutation,
  useRegisterPartialPaymentMutation,
  useRegisterRecurringPartialPaymentMutation,
  useSettleRecurringOccurrenceMutation,
  useSettleTransactionsMutation,
} from "../transactions.mutations";
import {
  buildFilterSlugMap,
  getTransactionMutationErrorMessage,
  parseFilterSlugs,
  shouldGroupCardInvoices,
  type TransactionsSearch,
} from "../transactions.presentation";
import { transactionsQueryOptions } from "../transactions.queries";
import type { TransactionCreateDefaults } from "./transaction-form.validation";
import {
  type SettlementTarget,
  TransactionSettlementDialog,
} from "./transaction-settlement-dialog";
import { TransactionUnsettleDialog, type UnsettleTarget } from "./transaction-unsettle-dialog";
import {
  type TransactionCreateType,
  type TransactionsFilterKey,
  TransactionsScreen,
  type TransactionsScreenHeader,
} from "./transactions-screen";

type TransactionsContainerProps = {
  search: TransactionsSearch;
  onSearchChange: (search: Partial<TransactionsSearch>) => void;
  scope?: TransactionsScope;
};

type TransactionsScope = {
  personIds?: string[];
  accountIds?: string[];
  cardIds?: string[];
  categoryIds?: string[];
  header?: TransactionsScreenHeader;
  hiddenFilters?: readonly TransactionsFilterKey[];
  allowCreate?: boolean;
  createDefaults?: TransactionCreateDefaults;
  createTypes?: readonly TransactionCreateType[];
  settledOnly?: boolean;
  view?: "accountStatement";
  periodNavigationPlacement?: "afterPageHeader" | "afterSummary";
  contentNavigation?: ReactNode;
  contentOverride?: ReactNode;
};

export function TransactionsContainer({
  search,
  onSearchChange,
  scope,
}: TransactionsContainerProps) {
  const accountsQuery = useQuery(accountsQueryOptions());
  const cardsQuery = useQuery(cardsQueryOptions());
  const categoriesQuery = useQuery(categoriesQueryOptions());
  const tagsQuery = useQuery(tagsQueryOptions());
  const peopleQuery = useQuery(peopleQueryOptions());
  const preferencesQuery = useQuery(userPreferencesQueryOptions());
  const selectedPeriod = search.period ?? getCurrentPeriodInBrazil();
  const defaultPageSize = preferencesQuery.data?.transactionsPageSize ?? 30;
  const effectivePageSize = search.pageSize ?? defaultPageSize;
  const peopleSlugMap = buildFilterSlugMap(peopleQuery.data ?? []);
  const categoriesSlugMap = buildFilterSlugMap(
    (categoriesQuery.data ?? []).map((category) => ({
      ...category,
      name: getCategoryLabel(category),
    })),
  );
  const accountsSlugMap = buildFilterSlugMap(accountsQuery.data ?? []);
  const cardsSlugMap = buildFilterSlugMap(cardsQuery.data ?? []);
  const transactionsSearch = {
    ...search,
    period: selectedPeriod,
    pageSize: effectivePageSize,
    personIds: scope?.personIds ?? resolveFilterIds(search.people, peopleSlugMap.slugToId),
    settlement: scope?.settledOnly ? ("paid" as const) : search.settlement,
    view: scope?.view,
    includeOverdue: !scope || scope.personIds ? (true as const) : undefined,
    groupCardInvoices: !scope && shouldGroupCardInvoices(search) ? (true as const) : undefined,
    tagIds: parseFilterSlugs(search.tags),
    categoryIds:
      scope?.categoryIds ?? resolveFilterIds(search.categories, categoriesSlugMap.slugToId),
    accountIds: scope?.accountIds ?? resolveFilterIds(search.accounts, accountsSlugMap.slugToId),
    cardIds: scope?.cardIds ?? resolveFilterIds(search.cards, cardsSlugMap.slugToId),
  };
  const transactionsQuery = useQuery({
    ...transactionsQueryOptions(transactionsSearch),
    enabled: !scope?.contentOverride,
  });
  const deleteTransaction = useDeleteTransactionMutation();
  const exportMutation = useExportTransactionsMutation();
  const deleteInvoiceAdjustment = useDeleteInvoiceAdjustmentMutation();
  const settleTransactions = useSettleTransactionsMutation();
  const settleRecurringOccurrence = useSettleRecurringOccurrenceMutation();
  const registerPartialPayment = useRegisterPartialPaymentMutation();
  const registerRecurringPartialPayment = useRegisterRecurringPartialPaymentMutation();
  const recurringStatus = useRecurringRuleActionMutation();
  const [settlementTarget, setSettlementTarget] = useState<SettlementTarget | null>(null);
  const [unsettleTarget, setUnsettleTarget] = useState<UnsettleTarget | null>(null);

  async function handleDeleteTransaction(
    transaction: TransactionOutput,
    scope: TransactionActionScope = "single",
  ) {
    try {
      if (transaction.origin === "invoiceAdjustment" && transaction.cardId) {
        await deleteInvoiceAdjustment.mutateAsync({
          cardId: transaction.cardId,
          period: transaction.period,
          adjustmentId: transaction.recordId as string,
        });
        toast.success("Ajuste de fatura removido");
        return;
      }
      await deleteTransaction.mutateAsync({ id: transaction.recordId as string, scope });
      toast.success("Lançamento removido");
    } catch (error) {
      if (error instanceof InvoicesApiError && error.code === "invoice_requires_reopen") {
        toast.error("Reabra a fatura antes de remover o ajuste", {
          description: "A reabertura desfaz os pagamentos para que a fatura possa ser alterada.",
        });
        return;
      }
      toast.error("Não foi possível remover o lançamento", {
        description: getTransactionMutationErrorMessage(error),
      });
    }
  }

  return (
    <>
      <TransactionsScreen
        onExport={
          !scope
            ? (format) =>
                exportMutation.mutate(
                  { search: transactionsSearch, format },
                  {
                    onSuccess: () => toast.success("Lançamentos exportados"),
                    onError: () =>
                      toast.error("Não foi possível exportar os lançamentos. Tente novamente."),
                  },
                )
            : undefined
        }
        isExporting={exportMutation.isPending}
        accountStatement={scope?.view === "accountStatement"}
        onRetry={() => {
          void transactionsQuery.refetch();
          void accountsQuery.refetch();
          void cardsQuery.refetch();
          void categoriesQuery.refetch();
          void tagsQuery.refetch();
          void peopleQuery.refetch();
        }}
        isUpdating={transactionsQuery.isPlaceholderData}
        accounts={accountsQuery.data ?? []}
        cards={cardsQuery.data ?? []}
        categories={categoriesQuery.data ?? []}
        hasLoadError={
          transactionsQuery.isError ||
          accountsQuery.isError ||
          cardsQuery.isError ||
          categoriesQuery.isError ||
          tagsQuery.isError ||
          peopleQuery.isError
        }
        isLoading={
          (!scope?.contentOverride && transactionsQuery.isLoading) ||
          accountsQuery.isLoading ||
          cardsQuery.isLoading ||
          categoriesQuery.isLoading ||
          tagsQuery.isLoading ||
          peopleQuery.isLoading
        }
        onDeleteTransaction={handleDeleteTransaction}
        onSettleTransactions={async (ids, isSettled, settledDate) => {
          const selected =
            transactionsQuery.data?.items.filter((item) =>
              ids.includes(item.recordId ?? item.id),
            ) ?? [];
          const item = selected[0];
          if (isSettled && item && item.type !== "transfer") {
            setSettlementTarget({
              ids,
              type: item.type,
              name: ids.length > 1 ? "Baixa em lote" : item.name,
              plannedAmount: item.plannedAmount ?? item.displayAmount,
              accountId: item.accountId,
              divided: selected.some((entry) => entry.isDivided),
              reimbursementId:
                ids.length === 1 && item.origin === "reimbursement" ? ids[0] : undefined,
              partiallyPaid: Boolean(item.partialPayment),
              settlementNote: ids.length === 1 ? item.settlementNote : null,
            });
            return;
          }
          if (!isSettled) {
            setUnsettleTarget({
              name: item?.name ?? "Este lançamento",
              type: item?.type ?? "expense",
              onConfirm: async () => {
                try {
                  await settleTransactions.mutateAsync({ ids, isSettled: false });
                  toast.success("Lançamento marcado em aberto");
                } catch (error) {
                  toast.error("Não foi possível atualizar a situação", {
                    description: getTransactionMutationErrorMessage(error),
                  });
                }
              },
            });
            return;
          }
          try {
            await settleTransactions.mutateAsync({ ids, isSettled, settledDate });
            const item = transactionsQuery.data?.items.find((item) =>
              ids.includes(item.recordId ?? item.id),
            );
            toast.success(
              item?.type === "income"
                ? "Recebimento registrado"
                : item?.type === "transfer"
                  ? "Transferência confirmada"
                  : "Pagamento registrado",
              {
                action:
                  item && !item.isDivided
                    ? {
                        label: "Desfazer",
                        onClick: () =>
                          settleTransactions.mutate(
                            { ids, isSettled: false },
                            {
                              onError: () =>
                                toast.error(
                                  "Não foi possível desfazer. Tente pela lista de lançamentos.",
                                ),
                            },
                          ),
                      }
                    : undefined,
              },
            );
          } catch (error) {
            toast.error("Não foi possível atualizar a situação", {
              description: getTransactionMutationErrorMessage(error),
            });
          }
        }}
        onSettleRecurringOccurrence={async (
          recurringRuleId,
          purchaseDate,
          isSettled,
          settledDate,
        ) => {
          const selected = transactionsQuery.data?.items.find(
            (item) =>
              item.recurringRuleId === recurringRuleId && item.purchaseDate === purchaseDate,
          );
          if (isSettled && selected && selected.type !== "transfer") {
            setSettlementTarget({
              recurringRuleId,
              purchaseDate,
              type: selected.type,
              name: selected.name,
              plannedAmount: selected.plannedAmount ?? selected.displayAmount,
              accountId: selected.accountId,
              divided: selected.isDivided,
              settlementNote: selected.settlementNote,
            });
            return;
          }
          if (!isSettled) {
            setUnsettleTarget({
              name: selected?.name ?? "Este lançamento",
              type: selected?.type ?? "expense",
              onConfirm: async () => {
                try {
                  await settleRecurringOccurrence.mutateAsync({
                    recurringRuleId,
                    purchaseDate,
                    isSettled: false,
                  });
                  toast.success("Lançamento marcado em aberto");
                } catch (error) {
                  toast.error("Não foi possível atualizar a situação", {
                    description: getTransactionMutationErrorMessage(error),
                  });
                }
              },
            });
            return;
          }
          try {
            await settleRecurringOccurrence.mutateAsync({
              recurringRuleId,
              purchaseDate,
              isSettled,
              settledDate,
            });
            const item = transactionsQuery.data?.items.find(
              (item) =>
                item.recurringRuleId === recurringRuleId && item.purchaseDate === purchaseDate,
            );
            toast.success(
              item?.type === "income" ? "Recebimento registrado" : "Pagamento registrado",
            );
          } catch {
            toast.error("Não foi possível atualizar a situação");
          }
        }}
        onRecurringAction={async (id, action, occurrenceDate) => {
          try {
            await recurringStatus.mutateAsync({ id, action, occurrenceDate });
            toast.success(
              action === "resume"
                ? "Recorrência retomada"
                : action === "pause"
                  ? "Recorrência pausada"
                  : action === "skip"
                    ? "Ocorrência ignorada"
                    : "Recorrência encerrada",
            );
          } catch (error) {
            toast.error("Não foi possível atualizar a recorrência", {
              description: getTransactionMutationErrorMessage(error),
            });
            throw error;
          }
        }}
        onPeriodChange={(nextPeriod) => {
          onSearchChange({
            period: nextPeriod,
            dateStart: undefined,
            dateEnd: undefined,
            page: undefined,
          });
        }}
        onSearchChange={onSearchChange}
        pendingTransactionId={
          deleteTransaction.isPending
            ? (deleteTransaction.variables?.id ?? null)
            : deleteInvoiceAdjustment.isPending
              ? (deleteInvoiceAdjustment.variables?.adjustmentId ?? null)
              : null
        }
        pendingSettlementKey={
          settleTransactions.isPending
            ? (settleTransactions.variables?.ids[0] ?? null)
            : settleRecurringOccurrence.isPending
              ? settleRecurringOccurrence.variables
                ? `${settleRecurringOccurrence.variables.recurringRuleId}:${settleRecurringOccurrence.variables.purchaseDate}`
                : null
              : null
        }
        people={peopleQuery.data ?? []}
        periodNavigationPlacement={scope?.periodNavigationPlacement}
        contentNavigation={scope?.contentNavigation}
        contentOverride={scope?.contentOverride}
        pageCount={Math.max(
          1,
          Math.ceil(
            (transactionsQuery.data?.total ?? 0) /
              (transactionsQuery.data?.pageSize ?? effectivePageSize),
          ),
        )}
        defaultPageSize={defaultPageSize}
        totalItems={transactionsQuery.data?.total ?? 0}
        listSummary={transactionsQuery.data?.summary}
        period={selectedPeriod}
        search={search}
        allowCreate={scope?.allowCreate}
        allowImport={!scope}
        createDefaults={scope?.createDefaults}
        createTypes={scope?.createTypes}
        header={scope?.header}
        hiddenFilters={scope?.hiddenFilters}
        transactions={transactionsQuery.data?.items ?? []}
        cardInvoices={transactionsQuery.data?.cardInvoices ?? []}
      />
      <TransactionUnsettleDialog onClose={() => setUnsettleTarget(null)} target={unsettleTarget} />
      {settlementTarget ? (
        <TransactionSettlementDialog
          key={`${settlementTarget.ids?.join(",") ?? settlementTarget.recurringRuleId}:${settlementTarget.purchaseDate ?? ""}`}
          target={settlementTarget}
          accounts={accountsQuery.data ?? []}
          onClose={() => setSettlementTarget(null)}
          onConfirm={async (values) => {
            if (settlementTarget.ids)
              await settleTransactions.mutateAsync({
                ids: settlementTarget.ids,
                isSettled: true,
                ...values,
              });
            else if (settlementTarget.recurringRuleId && settlementTarget.purchaseDate)
              await settleRecurringOccurrence.mutateAsync({
                recurringRuleId: settlementTarget.recurringRuleId,
                purchaseDate: settlementTarget.purchaseDate,
                isSettled: true,
                ...values,
              });
            toast.success(
              settlementTarget.type === "income"
                ? "Recebimento registrado"
                : "Pagamento registrado",
            );
          }}
          onPartial={async (values) => {
            const [id] = settlementTarget.ids ?? [];
            if (id) await registerPartialPayment.mutateAsync({ id, data: values });
            else if (settlementTarget.recurringRuleId && settlementTarget.purchaseDate)
              await registerRecurringPartialPayment.mutateAsync({
                recurringRuleId: settlementTarget.recurringRuleId,
                purchaseDate: settlementTarget.purchaseDate,
                ...values,
              });
            toast.success(
              settlementTarget.type === "income"
                ? "Recebimento parcial registrado"
                : "Pagamento parcial registrado",
            );
          }}
        />
      ) : null}
    </>
  );
}

function resolveFilterIds(value: string | undefined, slugToId: Map<string, string>) {
  return parseFilterSlugs(value)
    .map((slug) => slugToId.get(slug))
    .filter((id): id is string => Boolean(id));
}
