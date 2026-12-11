import type { PaginatedTransactionsOutput } from "@openmonetis/validators/transactions";
import { MoneyValue } from "@/components/money-value";
import { cn } from "@/lib/utils";

type TransactionsListSummaryProps = {
  summary: PaginatedTransactionsOutput["summary"];
  totalItems: number;
};

export function TransactionsListSummary({ summary, totalItems }: TransactionsListSummaryProps) {
  return (
    <div
      aria-live="polite"
      className="flex flex-wrap items-center gap-x-5 gap-y-1 rounded-xl border bg-card px-4 py-2.5 text-sm"
      role="status"
    >
      <strong className="font-medium">
        Total do filtro
        <span className="ml-1 font-normal text-muted-foreground">
          ({totalItems} lançamento{totalItems === 1 ? "" : "s"})
        </span>
      </strong>
      <span className="text-muted-foreground">
        Receitas{" "}
        <MoneyValue amount={summary.inflow} className="font-medium text-success" showPositiveSign />
      </span>
      <span className="text-muted-foreground">
        Despesas <MoneyValue amount={-summary.outflow} className="font-medium text-foreground" />
      </span>
      <span className="text-muted-foreground">
        Saldo{" "}
        <MoneyValue
          amount={summary.balance}
          className={cn(
            "font-semibold",
            summary.balance > 0 && "text-success",
            summary.balance < 0 && "text-destructive",
          )}
          showPositiveSign
        />
      </span>
      {summary.neutralCount ? (
        <span
          className="text-muted-foreground text-xs"
          title="Transferências, ajustes de saldo e pagamentos de fatura não entram nas somas."
        >
          {summary.neutralCount}{" "}
          {summary.neutralCount === 1 ? "movimentação neutra" : "movimentações neutras"} fora do
          total
        </span>
      ) : null}
    </div>
  );
}
