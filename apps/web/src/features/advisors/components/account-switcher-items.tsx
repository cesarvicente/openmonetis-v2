import { defaultAdminPersonAvatarUrl } from "@openmonetis/domain/people";
import { Check } from "lucide-react";
import { toast } from "sonner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { useSwitchAdvisorAccountMutation } from "../advisors.mutations";
import { useActiveAccount } from "../useActiveAccount";

/** The accounts the user can open from the profile menu: their own and the ones they manage. */
export function AccountSwitcherItems() {
  const { activeClient, overview, sessionUser } = useActiveAccount();
  const switchAccount = useSwitchAdvisorAccountMutation();
  if (!sessionUser || !overview?.clients.length) return null;

  const accounts = [
    {
      userId: null,
      name: sessionUser.name,
      email: sessionUser.email,
      image: sessionUser.image?.trim() || defaultAdminPersonAvatarUrl,
      label: "Minha conta",
    },
    ...overview.clients.map((client) => ({
      userId: client.userId,
      name: client.name,
      email: client.email,
      image: client.image?.trim() || undefined,
      label: "Consultoria",
    })),
  ];

  function open(userId: string | null) {
    if (userId === (activeClient?.userId ?? null)) return;
    switchAccount.mutate(userId, {
      onError: () => toast.error("Não foi possível trocar de conta."),
    });
  }

  return (
    <>
      <DropdownMenuSeparator />
      <DropdownMenuGroup>
        <DropdownMenuLabel className="text-muted-foreground text-xs">Contas</DropdownMenuLabel>
        {accounts.map((account) => {
          const active = account.userId === (activeClient?.userId ?? null);
          return (
            <DropdownMenuItem
              aria-current={active ? "true" : undefined}
              disabled={switchAccount.isPending}
              key={account.userId ?? "own"}
              onClick={() => open(account.userId)}
            >
              <Avatar size="sm">
                <AvatarImage alt="" src={account.image} />
                <AvatarFallback>{account.name.slice(0, 1).toUpperCase()}</AvatarFallback>
              </Avatar>
              <span className="grid min-w-0 flex-1">
                <span className="truncate text-sm">{account.name}</span>
                <span className="truncate text-muted-foreground text-xs">{account.label}</span>
              </span>
              {active ? <Check aria-label="Conta aberta" className="size-4" /> : null}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuGroup>
    </>
  );
}
