import { fail } from "@openmonetis/shared/api";
import { createMiddleware } from "hono/factory";
import type { AdvisorsService } from "../services/advisors.service";
import type { ApiKeysService } from "../services/api-keys.service";
import type { ApiVariables } from "../types/context";
import { readActiveAccountCookie, writeActiveAccountCookie } from "../utils/advisor-cookie";
import { extractBearerToken } from "../utils/bearer-token";
import { getSession } from "../utils/session";

type SessionResolver = (
  headers: Headers,
) => Promise<{ user: { id: string; role?: string | null } } | null>;

// Accepts the web session cookie or, when an Authorization header is present, only an API key.
// API keys never fall back to the cookie and always act as a member of their own account.
// A web session may manage a client's account (advisor), always as a member and only while the
// link exists.
export function createRequireAuth(
  apiKeys: Pick<ApiKeysService, "authenticate">,
  advisors: Pick<AdvisorsService, "canManage"> = { canManage: async () => false },
  resolveSession: SessionResolver = getSession,
) {
  return createMiddleware<{ Variables: ApiVariables }>(async (context, next) => {
    const authorization = context.req.header("Authorization");

    if (authorization !== undefined) {
      const principal = await apiKeys.authenticate(extractBearerToken(authorization));
      if (!principal) {
        return context.json(fail("Invalid or expired API key", "invalid_api_key"), 401);
      }

      context.set("userId", principal.userId);
      context.set("sessionUserId", principal.userId);
      context.set("userRole", "member");
      context.set("authMethod", "apiKey");
      context.set("apiKeyId", principal.keyId);
      await next();
      return;
    }

    const session = await resolveSession(context.req.raw.headers);

    if (!session) {
      return context.json(fail("Authentication required", "unauthorized"), 401);
    }

    const sessionUserId = session.user.id;
    const clientUserId = readActiveAccountCookie(context);
    context.set("sessionUserId", sessionUserId);
    context.set("authMethod", "session");

    if (clientUserId !== null && clientUserId !== sessionUserId) {
      if (!clientUserId || !(await advisors.canManage(sessionUserId, clientUserId))) {
        writeActiveAccountCookie(context, null);
        return context.json(
          fail("Access to this account was removed", "advisor_access_revoked"),
          403,
        );
      }
      context.set("userId", clientUserId);
      context.set("advisorUserId", sessionUserId);
      context.set("userRole", "member");
      await next();
      return;
    }

    context.set("userId", sessionUserId);
    context.set("userRole", session.user.role === "admin" ? "admin" : "member");
    await next();
  });
}

// Runs after requireAuth on routes that need the signed-in person, whatever account is open.
export const requireWebSession = createMiddleware<{ Variables: ApiVariables }>(
  async (context, next) => {
    if (context.get("authMethod") !== "session") {
      return context.json(
        fail("A web session is required for this action", "session_required"),
        403,
      );
    }

    await next();
  },
);

// Runs after requireAuth on routes that manage credentials, account data or the installation.
// An advisor never reaches them inside a client's account.
export const requireSession = createMiddleware<{ Variables: ApiVariables }>(
  async (context, next) => {
    if (context.get("authMethod") !== "session") {
      return context.json(
        fail("A web session is required for this action", "session_required"),
        403,
      );
    }
    if (context.get("advisorUserId")) {
      return context.json(
        fail("Advisors cannot change this in a client's account", "advisor_not_allowed"),
        403,
      );
    }

    await next();
  },
);
