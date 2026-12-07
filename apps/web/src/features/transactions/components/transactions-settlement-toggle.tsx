import { Circle, CircleCheck, ListFilter } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { TransactionsSearch } from "../transactions.presentation";
import { getNextSettlementToggle, settlementToggleLabels } from "../transactions.presentation";

const icons = { all: ListFilter, paid: CircleCheck, unpaid: Circle };

/** Cycles the "Situação" filter: all, paid / received and pending. */
export function TransactionsSettlementToggle({
  value,
  onChange,
}: {
  value: TransactionsSearch["settlement"];
  onChange: (value: string) => void;
}) {
  const current = value === "paid" || value === "unpaid" ? value : "all";
  const Icon = icons[current];
  return (
    <Button
      aria-label={`Situação: ${settlementToggleLabels[current]}. Alternar`}
      onClick={() => onChange(getNextSettlementToggle(value))}
      title="Alternar situação"
      type="button"
      variant={current === "all" ? "outline" : "secondary"}
    >
      <Icon aria-hidden="true" />
      {settlementToggleLabels[current]}
    </Button>
  );
}
