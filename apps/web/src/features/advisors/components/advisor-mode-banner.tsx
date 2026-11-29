import { ArrowLeftRight } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useSwitchAdvisorAccountMutation } from "../advisors.mutations";
import { useActiveAccount } from "../useActiveAccount";

/** Keeps in sight that the advisor is changing someone else's account. */
export function AdvisorModeBanner() {
  const { activeClient } = useActiveAccount();
  const switchAccount = useSwitchAdvisorAccountMutation();
  if (!activeClient) return null;

  return (
    <div
      className="sticky top-16 z-40 border-b border-primary/20 bg-primary/10 text-foreground"
      role="status"
    >
      <div className="project-container flex items-center justify-between gap-3 px-[clamp(1rem,3vw,2.5rem)] py-2 text-sm">
        <p className="min-w-0 truncate">
          <span className="max-sm:hidden">Consultoria: você está na conta de </span>
          <span className="sm:hidden">Conta de </span>
          <strong>{activeClient.name}</strong>
        </p>
        <Button
          className="shrink-0"
          disabled={switchAccount.isPending}
          onClick={() =>
            switchAccount.mutate(null, {
              onError: () => toast.error("Não foi possível voltar para a sua conta."),
            })
          }
          size="sm"
          type="button"
          variant="outline"
        >
          <ArrowLeftRight aria-hidden="true" />
          <span className="max-sm:hidden">Voltar para minha conta</span>
          <span className="sm:hidden">Minha conta</span>
        </Button>
      </div>
    </div>
  );
}
