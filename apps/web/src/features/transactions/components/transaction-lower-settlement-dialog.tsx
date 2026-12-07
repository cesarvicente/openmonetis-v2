import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { getLowerSettlementConfirmation } from "../transactions.presentation";

export function TransactionLowerSettlementDialog({
  amount,
  onConfirm,
  onDiscount,
  onOpenChange,
  onPartial,
  open,
  plannedAmount,
  type,
}: {
  amount: number;
  onConfirm: () => void;
  onDiscount: () => void;
  onOpenChange: (open: boolean) => void;
  onPartial: () => void;
  open: boolean;
  plannedAmount: number;
  type: "income" | "expense";
}) {
  const confirmation = getLowerSettlementConfirmation({ amount, plannedAmount, type });

  return (
    <AlertDialog onOpenChange={onOpenChange} open={open}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{confirmation.title}</AlertDialogTitle>
          <AlertDialogDescription>{confirmation.description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogAction
            onClick={() => {
              onOpenChange(false);
              onPartial();
            }}
            variant="outline"
          >
            {confirmation.partial}
          </AlertDialogAction>
          <AlertDialogAction
            onClick={() => {
              onOpenChange(false);
              onDiscount();
            }}
            variant="outline"
          >
            {confirmation.discount}
          </AlertDialogAction>
          <AlertDialogAction
            className="col-span-2"
            onClick={() => {
              onOpenChange(false);
              onConfirm();
            }}
          >
            {confirmation.confirm}
          </AlertDialogAction>
          <AlertDialogCancel className="col-span-2">Voltar</AlertDialogCancel>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
