import { useQuery } from "@tanstack/react-query";
import { authClient } from "@/lib/auth-client";
import { advisorOverviewQueryOptions } from "./advisors.queries";

/**
 * The account on screen: the signed-in user's own or, for an advisor, the client being managed.
 * `user` keeps the session shape so menus and greetings work the same in both cases.
 */
export function useActiveAccount() {
  const session = authClient.useSession();
  const sessionUser = session.data?.user;
  const overviewQuery = useQuery(advisorOverviewQueryOptions(Boolean(sessionUser)));
  const overview = overviewQuery.data;
  const activeClient = overview?.clients.find(
    (client) => client.userId === overview.activeClientUserId,
  );
  const user =
    sessionUser && activeClient
      ? {
          ...sessionUser,
          id: activeClient.userId,
          name: activeClient.name,
          email: activeClient.email,
          image: activeClient.image,
          role: "member",
        }
      : sessionUser;

  return { activeClient, overview, session, sessionUser, user };
}
