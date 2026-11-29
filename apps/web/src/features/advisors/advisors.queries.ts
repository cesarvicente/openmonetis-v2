import { queryOptions } from "@tanstack/react-query";
import { getAdvisorLinks, getAdvisorOverview } from "./advisors.api";

export const advisorKeys = {
  overview: ["advisors", "overview"] as const,
  links: ["advisors", "links"] as const,
};

export function advisorOverviewQueryOptions(enabled = true) {
  return queryOptions({
    queryKey: advisorKeys.overview,
    queryFn: getAdvisorOverview,
    enabled,
    staleTime: 60_000,
  });
}

export function advisorLinksQueryOptions() {
  return queryOptions({ queryKey: advisorKeys.links, queryFn: getAdvisorLinks });
}
