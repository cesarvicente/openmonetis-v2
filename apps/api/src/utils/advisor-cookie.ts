import type { Context } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";

// Holds the id of the account an advisor is managing. It only names the account: every request
// checks the advisor link again before using it.
const advisorCookieName = "openmonetis.active_account";
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isSecure() {
  return (process.env.BETTER_AUTH_URL ?? "").startsWith("https:");
}

/** The account named by the cookie; an empty string when the cookie is malformed. */
export function readActiveAccountCookie(context: Context) {
  const value = getCookie(context, advisorCookieName);
  if (value === undefined) return null;
  return uuidPattern.test(value) ? value.toLowerCase() : "";
}

export function writeActiveAccountCookie(context: Context, clientUserId: string | null) {
  if (clientUserId === null) {
    deleteCookie(context, advisorCookieName, { path: "/", secure: isSecure() });
    return;
  }
  setCookie(context, advisorCookieName, clientUserId, {
    httpOnly: true,
    path: "/",
    sameSite: "Lax",
    secure: isSecure(),
  });
}
