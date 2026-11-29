import type {
  AdvisorAccountOutput,
  AdvisorLinkOutput,
  AdvisorOverviewOutput,
} from "@openmonetis/validators/advisors";
import { conflict, forbidden, notFound } from "../utils/errors";

type AdvisorAccountRecord = {
  linkId: string;
  userId: string;
  name: string;
  email: string;
  image: string | null;
};

type AdvisorLinkRecord = {
  id: string;
  advisorName: string;
  advisorEmail: string;
  clientName: string;
  clientEmail: string;
  createdAt: Date;
};

export type AdvisorsRepository = {
  hasLink(advisorUserId: string, clientUserId: string): Promise<boolean>;
  listClients(advisorUserId: string): Promise<AdvisorAccountRecord[]>;
  listAdvisors(clientUserId: string): Promise<AdvisorAccountRecord[]>;
  /** Removes a link only when the user is its advisor or its client. */
  removeOwnLink(userId: string, linkId: string): Promise<boolean>;
  listLinks(): Promise<AdvisorLinkRecord[]>;
  findUserIdByEmail(email: string): Promise<string | null>;
  insertLink(advisorUserId: string, clientUserId: string): Promise<string | null>;
  removeLink(id: string): Promise<boolean>;
};

// An advisor works inside the client's account with their own session. Every request checks the
// link again, so removing it ends the access immediately.
export function createAdvisorsService(repository: AdvisorsRepository) {
  return {
    canManage(advisorUserId: string, clientUserId: string) {
      return repository.hasLink(advisorUserId, clientUserId);
    },

    async getOverview(
      userId: string,
      activeClientUserId: string | null,
    ): Promise<AdvisorOverviewOutput> {
      const [clients, advisors] = await Promise.all([
        repository.listClients(userId),
        repository.listAdvisors(userId),
      ]);
      return {
        activeClientUserId: clients.some((item) => item.userId === activeClientUserId)
          ? activeClientUserId
          : null,
        clients: clients.map(toAccount),
        advisors: advisors.map(toAccount),
      };
    },

    /** Confirms that the user may open the account; null goes back to their own account. */
    async resolveSwitch(userId: string, clientUserId: string | null) {
      if (clientUserId === null || clientUserId === userId) return null;
      if (!(await repository.hasLink(userId, clientUserId))) {
        throw forbidden("You do not manage this account", "advisor_link_not_found");
      }
      return clientUserId;
    },

    async removeOwnLink(userId: string, linkId: string) {
      if (!(await repository.removeOwnLink(userId, linkId))) {
        throw notFound("Advisor link not found", "advisor_link_not_found");
      }
      return { id: linkId };
    },

    async listLinks(): Promise<AdvisorLinkOutput[]> {
      return (await repository.listLinks()).map((record) => ({
        id: record.id,
        advisor: { name: record.advisorName, email: record.advisorEmail },
        client: { name: record.clientName, email: record.clientEmail },
        createdAt: record.createdAt.toISOString(),
      }));
    },

    async createLink(input: { advisorEmail: string; clientEmail: string }) {
      const [advisorUserId, clientUserId] = await Promise.all([
        repository.findUserIdByEmail(input.advisorEmail),
        repository.findUserIdByEmail(input.clientEmail),
      ]);
      if (!advisorUserId) throw notFound("Advisor not found", "advisor_user_not_found");
      if (!clientUserId) throw notFound("Client not found", "client_user_not_found");
      const id = await repository.insertLink(advisorUserId, clientUserId);
      if (!id) throw conflict("This advisor already manages this account", "advisor_link_exists");
      const created = (await this.listLinks()).find((item) => item.id === id);
      if (!created) throw notFound("Advisor link not found", "advisor_link_not_found");
      return created;
    },

    async removeLink(id: string) {
      if (!(await repository.removeLink(id))) {
        throw notFound("Advisor link not found", "advisor_link_not_found");
      }
      return { id };
    },
  };
}

function toAccount(record: AdvisorAccountRecord): AdvisorAccountOutput {
  return { ...record };
}

export type AdvisorsService = ReturnType<typeof createAdvisorsService>;
