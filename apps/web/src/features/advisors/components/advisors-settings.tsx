import type { AdvisorAccountOutput } from "@openmonetis/validators/advisors";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeftRight, Trash2, UserCog } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { SettingsSection } from "@/components/settings-panel";
import { SettingsQueryError } from "@/components/settings-query-error";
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
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  useRemoveOwnAdvisorLinkMutation,
  useSwitchAdvisorAccountMutation,
} from "../advisors.mutations";
import { advisorOverviewQueryOptions } from "../advisors.queries";

type Removal = { account: AdvisorAccountOutput; kind: "advisor" | "client" };

/** Who manages the user's account and which accounts the user manages. */
export function AdvisorsSettings() {
  const query = useQuery(advisorOverviewQueryOptions());
  const removeMutation = useRemoveOwnAdvisorLinkMutation();
  const switchAccount = useSwitchAdvisorAccountMutation();
  const [removal, setRemoval] = useState<Removal | null>(null);

  async function remove(target: Removal) {
    try {
      await removeMutation.mutateAsync(target.account.linkId);
      toast.success(target.kind === "advisor" ? "Acesso removido" : "Consultoria encerrada");
      setRemoval(null);
    } catch {
      toast.error("Não foi possível remover o vínculo.");
    }
  }

  return (
    <SettingsSection
      contentClassName="grid gap-6"
      description="Um consultor gerencia todas as contas, cartões e lançamentos de outra pessoa, sem precisar da senha dela. Segurança, chaves de acesso e exclusão de dados continuam só com a dona da conta."
      icon={UserCog}
      title="Consultoria"
    >
      {query.isLoading ? (
        <div className="grid gap-2" role="status" aria-label="Carregando consultoria">
          <Skeleton className="h-16" />
          <Skeleton className="h-16" />
        </div>
      ) : null}
      {query.isError ? (
        <SettingsQueryError
          message="Não foi possível carregar a consultoria."
          isRetrying={query.isFetching}
          onRetry={() => void query.refetch()}
        />
      ) : null}
      {query.data ? (
        <>
          <AccountList
            accounts={query.data.advisors}
            empty="Ninguém gerencia a sua conta."
            renderAction={(account) => (
              <Button
                aria-label={`Remover acesso de ${account.name}`}
                className="text-muted-foreground hover:text-destructive"
                disabled={removeMutation.isPending}
                onClick={() => setRemoval({ account, kind: "advisor" })}
                size="icon"
                type="button"
                variant="ghost"
              >
                <Trash2 aria-hidden="true" />
              </Button>
            )}
            title="Quem gerencia a sua conta"
          />
          <AccountList
            accounts={query.data.clients}
            empty="Você não gerencia a conta de ninguém."
            renderAction={(account) => (
              <div className="flex shrink-0 items-center gap-1">
                <Button
                  disabled={
                    switchAccount.isPending || query.data.activeClientUserId === account.userId
                  }
                  onClick={() =>
                    switchAccount.mutate(account.userId, {
                      onError: () => toast.error("Não foi possível abrir a conta."),
                    })
                  }
                  size="sm"
                  type="button"
                  variant="outline"
                >
                  <ArrowLeftRight aria-hidden="true" />
                  Abrir
                </Button>
                <Button
                  aria-label={`Encerrar consultoria de ${account.name}`}
                  className="text-muted-foreground hover:text-destructive"
                  disabled={removeMutation.isPending}
                  onClick={() => setRemoval({ account, kind: "client" })}
                  size="icon"
                  type="button"
                  variant="ghost"
                >
                  <Trash2 aria-hidden="true" />
                </Button>
              </div>
            )}
            title="Contas que você gerencia"
          />
        </>
      ) : null}

      <AlertDialog
        onOpenChange={(open) => {
          if (!open && !removeMutation.isPending) setRemoval(null);
        }}
        open={Boolean(removal)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {removal?.kind === "advisor"
                ? "Remover este consultor?"
                : "Encerrar esta consultoria?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {removal?.kind === "advisor"
                ? `${removal.account.name} deixará de acessar a sua conta na hora. Nada do que foi lançado é apagado.`
                : `Você deixará de acessar a conta de ${removal?.account.name}. Só um administrador pode criar o vínculo de novo.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={removeMutation.isPending}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              disabled={removeMutation.isPending}
              onClick={() => {
                if (removal) void remove(removal);
              }}
              variant="destructive"
            >
              {removeMutation.isPending ? "Removendo…" : "Remover"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </SettingsSection>
  );
}

function AccountList({
  accounts,
  empty,
  renderAction,
  title,
}: {
  accounts: AdvisorAccountOutput[];
  empty: string;
  renderAction: (account: AdvisorAccountOutput) => React.ReactNode;
  title: string;
}) {
  return (
    <div className="grid gap-2">
      <h3 className="font-medium text-sm">{title}</h3>
      {accounts.length ? (
        <ul className="divide-y divide-border rounded-lg border border-border">
          {accounts.map((account) => (
            <li className="flex items-center gap-3 p-3" key={account.linkId}>
              <Avatar>
                <AvatarImage alt="" src={account.image ?? undefined} />
                <AvatarFallback>{account.name.slice(0, 1).toUpperCase()}</AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium text-sm">{account.name}</p>
                <p className="truncate text-muted-foreground text-xs">{account.email}</p>
              </div>
              {renderAction(account)}
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-lg border border-dashed border-border p-4 text-muted-foreground text-sm">
          {empty}
        </p>
      )}
    </div>
  );
}
