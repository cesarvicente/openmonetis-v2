import type {
  AdvisorLinkOutput,
  AdvisorOverviewOutput,
  CreateAdvisorLinkInput,
} from "@openmonetis/validators/advisors";
import { requestApi } from "@/lib/api-client";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  return requestApi<T>(path, init, { errorMessage: "advisors_request_failed" });
}

export function getAdvisorOverview() {
  return request<AdvisorOverviewOutput>("/advisors");
}

export function switchAdvisorAccount(clientUserId: string | null) {
  return request<{ activeClientUserId: string | null }>("/advisors/active", {
    method: "PUT",
    body: JSON.stringify({ clientUserId }),
  });
}

export function removeOwnAdvisorLink(id: string) {
  return request<{ id: string }>(`/advisors/${id}`, { method: "DELETE" });
}

export function getAdvisorLinks() {
  return request<AdvisorLinkOutput[]>("/admin/advisor-links");
}

export function createAdvisorLink(input: CreateAdvisorLinkInput) {
  return request<AdvisorLinkOutput>("/admin/advisor-links", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function removeAdvisorLink(id: string) {
  return request<{ id: string }>(`/admin/advisor-links/${id}`, { method: "DELETE" });
}
