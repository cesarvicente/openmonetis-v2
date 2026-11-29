import assert from "node:assert/strict";
import test from "node:test";
import { Hono } from "hono";
import type { ApiVariables } from "../types/context";
import { createRequireAuth, requireSession } from "./auth";

const userId = "00000000-0000-4000-8000-000000000001";
const validKey = `omk_${"a".repeat(43)}`;

function createApp() {
  const app = new Hono<{ Variables: ApiVariables }>();
  const requireAuth = createRequireAuth({
    authenticate: async (key) =>
      key === validKey ? { keyId: "00000000-0000-4000-8000-000000000002", userId } : null,
  });
  app.use("*", requireAuth);
  app.get("/data", (context) =>
    context.json({
      userId: context.get("userId"),
      role: context.get("userRole"),
      method: context.get("authMethod"),
    }),
  );
  app.use("/settings", requireSession);
  app.get("/settings", (context) => context.json({ ok: true }));
  return app;
}

test("API keys authenticate as a member of their owner", async () => {
  const response = await createApp().request("/data", {
    headers: { Authorization: `Bearer ${validKey}` },
  });

  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { userId, role: "member", method: "apiKey" });
});

test("an invalid Authorization header is rejected without falling back to the cookie", async () => {
  for (const authorization of [`Bearer omk_${"b".repeat(43)}`, `Basic ${validKey}`, ""]) {
    const response = await createApp().request("/data", {
      headers: { Authorization: authorization, Cookie: "better-auth.session_token=anything" },
    });
    assert.equal(response.status, 401);
    assert.equal((await response.json()).code, "invalid_api_key");
  }
});

test("routes that require a web session refuse API keys", async () => {
  const response = await createApp().request("/settings", {
    headers: { Authorization: `Bearer ${validKey}` },
  });

  assert.equal(response.status, 403);
  assert.equal((await response.json()).code, "session_required");
});

const advisorId = "00000000-0000-4000-8000-000000000010";
const clientId = "00000000-0000-4000-8000-000000000011";
const strangerId = "00000000-0000-4000-8000-000000000012";

function createAdvisorApp() {
  const app = new Hono<{ Variables: ApiVariables }>();
  app.use(
    "*",
    createRequireAuth(
      { authenticate: async () => null },
      { canManage: async (advisor, client) => advisor === advisorId && client === clientId },
      async (headers) =>
        headers.get("x-test-user")
          ? { user: { id: headers.get("x-test-user") as string, role: "admin" } }
          : null,
    ),
  );
  app.get("/data", (context) =>
    context.json({
      userId: context.get("userId"),
      sessionUserId: context.get("sessionUserId"),
      role: context.get("userRole"),
    }),
  );
  app.use("/settings", requireSession);
  app.get("/settings", (context) => context.json({ ok: true }));
  return app;
}

function asUser(user: string, activeAccount?: string) {
  return {
    headers: {
      "x-test-user": user,
      ...(activeAccount ? { Cookie: `openmonetis.active_account=${activeAccount}` } : {}),
    },
  };
}

test("an advisor works in the client's account as a member", async () => {
  const response = await createAdvisorApp().request("/data", asUser(advisorId, clientId));
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    userId: clientId,
    sessionUserId: advisorId,
    role: "member",
  });
});

test("without the cookie the advisor stays in their own account", async () => {
  const response = await createAdvisorApp().request("/data", asUser(advisorId));
  assert.deepEqual(await response.json(), {
    userId: advisorId,
    sessionUserId: advisorId,
    role: "admin",
  });
});

test("an account without a link, or a malformed cookie, is refused and the cookie cleared", async () => {
  for (const [user, account] of [
    [strangerId, clientId],
    [advisorId, strangerId],
    [advisorId, "not-a-uuid"],
  ] as const) {
    const response = await createAdvisorApp().request("/data", asUser(user, account));
    assert.equal(response.status, 403);
    assert.equal((await response.json()).code, "advisor_access_revoked");
    assert.match(response.headers.get("set-cookie") ?? "", /openmonetis\.active_account=;/);
  }
});

test("an advisor cannot reach credentials and account settings of the client", async () => {
  const response = await createAdvisorApp().request("/settings", asUser(advisorId, clientId));
  assert.equal(response.status, 403);
  assert.equal((await response.json()).code, "advisor_not_allowed");
});
