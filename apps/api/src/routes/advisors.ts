import { createRoute, OpenAPIHono, z } from "@hono/zod-openapi";
import { ok } from "@openmonetis/shared/api";
import {
  AdvisorLinkOutputSchema,
  AdvisorLinkParamsSchema,
  AdvisorOverviewOutputSchema,
  CreateAdvisorLinkInputSchema,
  SwitchAdvisorAccountInputSchema,
} from "@openmonetis/validators/advisors";
import type { AdvisorsService } from "../services/advisors.service";
import type { ApiVariables } from "../types/context";
import { writeActiveAccountCookie } from "../utils/advisor-cookie";
import { ErrorResponseSchema as errorSchema, validationHook } from "../utils/openapi";

const json = (schema: z.ZodType, description: string) => ({
  description,
  content: { "application/json": { schema: z.object({ data: schema, error: z.null() }) } },
});
const error = (description: string) => ({
  description,
  content: { "application/json": { schema: errorSchema } },
});
const errorResponses = {
  400: error("Invalid request"),
  401: error("Authentication required"),
  403: error("Access denied"),
} as const;
const removedSchema = z.object({ id: z.uuid() });

/** The signed-in person's advisors and clients, and the switch between accounts. */
export function createAdvisorsRoute(service: AdvisorsService) {
  const route = new OpenAPIHono<{ Variables: ApiVariables }>({ defaultHook: validationHook });

  route.openapi(
    createRoute({
      method: "get",
      path: "/",
      tags: ["Advisors"],
      responses: {
        200: json(
          AdvisorOverviewOutputSchema,
          "Accounts this person manages and who manages theirs",
        ),
        ...errorResponses,
      },
    }),
    async (context) => {
      const sessionUserId = context.get("sessionUserId");
      const userId = context.get("userId");
      const overview = await service.getOverview(
        sessionUserId,
        userId === sessionUserId ? null : userId,
      );
      return context.json(ok(overview), 200);
    },
  );

  route.openapi(
    createRoute({
      method: "put",
      path: "/active",
      tags: ["Advisors"],
      request: {
        body: {
          required: true,
          content: { "application/json": { schema: SwitchAdvisorAccountInputSchema } },
        },
      },
      responses: {
        200: json(
          z.object({ activeClientUserId: z.uuid().nullable() }),
          "Account opened for the following requests",
        ),
        ...errorResponses,
      },
    }),
    async (context) => {
      const activeClientUserId = await service.resolveSwitch(
        context.get("sessionUserId"),
        context.req.valid("json").clientUserId,
      );
      writeActiveAccountCookie(context, activeClientUserId);
      return context.json(ok({ activeClientUserId }), 200);
    },
  );

  route.openapi(
    createRoute({
      method: "delete",
      path: "/{id}",
      tags: ["Advisors"],
      request: { params: AdvisorLinkParamsSchema },
      responses: {
        200: json(removedSchema, "Advisor link removed"),
        404: error("Advisor link not found"),
        ...errorResponses,
      },
    }),
    async (context) =>
      context.json(
        ok(
          await service.removeOwnLink(context.get("sessionUserId"), context.req.valid("param").id),
        ),
        200,
      ),
  );

  return route;
}

/** Installation-wide management of advisor links, for administrators. */
export function createAdvisorLinksAdminRoute(service: AdvisorsService) {
  const route = new OpenAPIHono<{ Variables: ApiVariables }>({ defaultHook: validationHook });

  route.openapi(
    createRoute({
      method: "get",
      path: "/",
      tags: ["Admin"],
      responses: {
        200: json(z.array(AdvisorLinkOutputSchema), "Advisor links"),
        ...errorResponses,
      },
    }),
    async (context) => context.json(ok(await service.listLinks()), 200),
  );

  route.openapi(
    createRoute({
      method: "post",
      path: "/",
      tags: ["Admin"],
      request: {
        body: {
          required: true,
          content: { "application/json": { schema: CreateAdvisorLinkInputSchema } },
        },
      },
      responses: {
        201: json(AdvisorLinkOutputSchema, "Advisor link created"),
        404: error("User not found"),
        409: error("Link already exists"),
        ...errorResponses,
      },
    }),
    async (context) => context.json(ok(await service.createLink(context.req.valid("json"))), 201),
  );

  route.openapi(
    createRoute({
      method: "delete",
      path: "/{id}",
      tags: ["Admin"],
      request: { params: AdvisorLinkParamsSchema },
      responses: {
        200: json(removedSchema, "Advisor link removed"),
        404: error("Advisor link not found"),
        ...errorResponses,
      },
    }),
    async (context) =>
      context.json(ok(await service.removeLink(context.req.valid("param").id)), 200),
  );

  return route;
}
