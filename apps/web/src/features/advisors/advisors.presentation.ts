import { formatDateInBrazil } from "@openmonetis/shared/date-time";
import { ApiClientError } from "../../lib/api-client";

export function formatAdvisorLinkDate(value: string) {
  return formatDateInBrazil(new Date(value), {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).replace(" de ", " ");
}

export function advisorLinkCreateErrorMessage(error: unknown) {
  if (error instanceof ApiClientError) {
    if (error.code === "advisor_user_not_found") return "Nenhuma conta usa o e-mail do consultor.";
    if (error.code === "client_user_not_found") return "Nenhuma conta usa o e-mail do cliente.";
    if (error.code === "advisor_link_exists") return "Este consultor já gerencia esta conta.";
    if (error.status === 429) return "Muitas tentativas. Aguarde um minuto e tente novamente.";
  }
  return "Não foi possível criar o vínculo.";
}
