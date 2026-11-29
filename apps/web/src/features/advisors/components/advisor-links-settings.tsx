import { CreateAdvisorLinkInputSchema } from "@openmonetis/validators/advisors";
import { useForm } from "@tanstack/react-form";
import { useQuery } from "@tanstack/react-query";
import { Link2, Trash2, UserCog } from "lucide-react";
import { useId, useState } from "react";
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
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { showInvalidFormToast } from "@/lib/form-feedback";
import { useCreateAdvisorLinkMutation, useRemoveAdvisorLinkMutation } from "../advisors.mutations";
import { advisorLinkCreateErrorMessage, formatAdvisorLinkDate } from "../advisors.presentation";
import { advisorLinksQueryOptions } from "../advisors.queries";

const fields = [
  { name: "advisorEmail", label: "E-mail do consultor" },
  { name: "clientEmail", label: "E-mail do cliente" },
] as const;

/** Administrators decide who can manage whose account. */
export function AdvisorLinksSettings() {
  const query = useQuery(advisorLinksQueryOptions());
  const createMutation = useCreateAdvisorLinkMutation();
  const removeMutation = useRemoveAdvisorLinkMutation();
  const [removeId, setRemoveId] = useState<string | null>(null);
  const id = useId();
  const form = useForm({
    defaultValues: { advisorEmail: "", clientEmail: "" },
    onSubmitInvalid: showInvalidFormToast,
    validators: {
      onSubmit: ({ value }) => {
        const result = CreateAdvisorLinkInputSchema.safeParse(value);
        if (result.success) return undefined;
        const paths = new Set(result.error.issues.map((issue) => String(issue.path[0])));
        return {
          fields: {
            ...(paths.has("advisorEmail") ? { advisorEmail: "Informe um e-mail válido." } : {}),
            ...(paths.has("clientEmail")
              ? { clientEmail: "Informe um e-mail válido e diferente do consultor." }
              : {}),
          },
        };
      },
    },
    onSubmit: async ({ value }) => {
      try {
        await createMutation.mutateAsync(CreateAdvisorLinkInputSchema.parse(value));
        form.reset();
        toast.success("Vínculo criado");
      } catch (error) {
        toast.error(advisorLinkCreateErrorMessage(error));
      }
    },
  });
  const linkToRemove = query.data?.find((link) => link.id === removeId);

  async function remove(linkId: string) {
    try {
      await removeMutation.mutateAsync(linkId);
      toast.success("Vínculo removido");
      setRemoveId(null);
    } catch {
      toast.error("Não foi possível remover o vínculo.");
    }
  }

  return (
    <SettingsSection
      contentClassName="grid gap-5"
      description="O consultor troca para a conta do cliente pelo menu da foto e gerencia tudo, menos segurança, chaves de acesso e exclusão de dados."
      icon={UserCog}
      title="Consultores"
    >
      <form
        className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-start"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void form.handleSubmit();
        }}
      >
        {fields.map((item) => (
          <form.Field key={item.name} name={item.name}>
            {(field) => (
              <div className="grid gap-2">
                <Label htmlFor={`${id}-${item.name}`}>{item.label}</Label>
                <Input
                  aria-invalid={field.state.meta.errors.length > 0}
                  autoComplete="off"
                  disabled={createMutation.isPending}
                  id={`${id}-${item.name}`}
                  onBlur={field.handleBlur}
                  onChange={(event) => field.handleChange(event.target.value)}
                  placeholder="pessoa@exemplo.com"
                  type="email"
                  value={field.state.value}
                />
                {field.state.meta.errors.length ? (
                  <p className="text-destructive text-xs" role="alert">
                    {String(field.state.meta.errors[0])}
                  </p>
                ) : null}
              </div>
            )}
          </form.Field>
        ))}
        <form.Subscribe selector={(state) => state.isSubmitting}>
          {(isSubmitting) => (
            <Button className="sm:mt-7" disabled={isSubmitting} type="submit">
              <Link2 aria-hidden="true" />
              {isSubmitting ? "Vinculando…" : "Vincular"}
            </Button>
          )}
        </form.Subscribe>
      </form>

      {query.isLoading ? (
        <div className="grid gap-2" role="status" aria-label="Carregando consultores">
          <Skeleton className="h-16" />
        </div>
      ) : null}
      {query.isError ? (
        <SettingsQueryError
          message="Não foi possível carregar os consultores."
          isRetrying={query.isFetching}
          onRetry={() => void query.refetch()}
        />
      ) : null}
      {query.data && !query.isError ? (
        query.data.length ? (
          <ul className="divide-y divide-border rounded-lg border border-border">
            {query.data.map((link) => (
              <li className="flex items-center gap-3 p-4" key={link.id}>
                <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-muted text-foreground">
                  <UserCog aria-hidden="true" className="size-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-sm">
                    {link.advisor.name} → {link.client.name}
                  </p>
                  <p className="truncate text-muted-foreground text-xs">
                    {link.advisor.email} gerencia {link.client.email} · desde{" "}
                    {formatAdvisorLinkDate(link.createdAt)}
                  </p>
                </div>
                <Button
                  aria-label={`Remover vínculo entre ${link.advisor.name} e ${link.client.name}`}
                  className="text-muted-foreground hover:text-destructive"
                  disabled={removeMutation.isPending}
                  onClick={() => setRemoveId(link.id)}
                  size="icon"
                  type="button"
                  variant="ghost"
                >
                  <Trash2 aria-hidden="true" />
                </Button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-lg border border-dashed border-border p-5 text-muted-foreground text-sm">
            Nenhum consultor vinculado.
          </p>
        )
      ) : null}

      <AlertDialog
        onOpenChange={(open) => {
          if (!open && !removeMutation.isPending) setRemoveId(null);
        }}
        open={Boolean(removeId)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remover este vínculo?</AlertDialogTitle>
            <AlertDialogDescription>
              {linkToRemove?.advisor.name} deixará de acessar a conta de {linkToRemove?.client.name}{" "}
              na hora. Nada do que foi lançado é apagado.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={removeMutation.isPending}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              disabled={removeMutation.isPending}
              onClick={() => {
                if (removeId) void remove(removeId);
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
