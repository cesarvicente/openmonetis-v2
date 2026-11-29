import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  createAdvisorLink,
  removeAdvisorLink,
  removeOwnAdvisorLink,
  switchAdvisorAccount,
} from "./advisors.api";
import { advisorKeys } from "./advisors.queries";

/** Opens another account and reloads, so nothing cached from the previous account remains. */
export function useSwitchAdvisorAccountMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: switchAdvisorAccount,
    onSuccess: () => {
      queryClient.clear();
      window.location.assign("/dashboard");
    },
  });
}

export function useRemoveOwnAdvisorLinkMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: removeOwnAdvisorLink,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: advisorKeys.overview }),
  });
}

export function useCreateAdvisorLinkMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createAdvisorLink,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["advisors"] }),
  });
}

export function useRemoveAdvisorLinkMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: removeAdvisorLink,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["advisors"] }),
  });
}
