import { z } from "@hono/zod-openapi";
import {
  normalizeSignupEmail,
  signupEmailMaximumLength,
} from "@openmonetis/domain/signup-allowlist";

const email = z.email().max(signupEmailMaximumLength).transform(normalizeSignupEmail);

export const AdvisorAccountOutputSchema = z
  .object({
    linkId: z.uuid(),
    userId: z.uuid(),
    name: z.string(),
    email: z.string(),
    image: z.string().nullable(),
  })
  .openapi("AdvisorAccount");

export const AdvisorOverviewOutputSchema = z
  .object({
    /** The account being managed right now; null when the user is in their own account. */
    activeClientUserId: z.uuid().nullable(),
    /** Accounts this user manages as an advisor. */
    clients: z.array(AdvisorAccountOutputSchema),
    /** People who manage this user's account. */
    advisors: z.array(AdvisorAccountOutputSchema),
  })
  .openapi("AdvisorOverview");

export const SwitchAdvisorAccountInputSchema = z
  .object({ clientUserId: z.uuid().nullable() })
  .strict()
  .openapi("SwitchAdvisorAccountInput");

export const AdvisorLinkParamsSchema = z
  .object({ id: z.uuid().openapi({ param: { name: "id", in: "path" } }) })
  .openapi("AdvisorLinkParams");

export const CreateAdvisorLinkInputSchema = z
  .object({ advisorEmail: email, clientEmail: email })
  .strict()
  .refine((input) => input.advisorEmail !== input.clientEmail, {
    path: ["clientEmail"],
    message: "The advisor and the client must be different users",
  })
  .openapi("CreateAdvisorLinkInput");

export const AdvisorLinkOutputSchema = z
  .object({
    id: z.uuid(),
    advisor: z.object({ name: z.string(), email: z.string() }),
    client: z.object({ name: z.string(), email: z.string() }),
    createdAt: z.iso.datetime(),
  })
  .openapi("AdvisorLink");

export type AdvisorAccountOutput = z.infer<typeof AdvisorAccountOutputSchema>;
export type AdvisorOverviewOutput = z.infer<typeof AdvisorOverviewOutputSchema>;
export type SwitchAdvisorAccountInput = z.infer<typeof SwitchAdvisorAccountInputSchema>;
export type CreateAdvisorLinkInput = z.input<typeof CreateAdvisorLinkInputSchema>;
export type AdvisorLinkOutput = z.infer<typeof AdvisorLinkOutputSchema>;
