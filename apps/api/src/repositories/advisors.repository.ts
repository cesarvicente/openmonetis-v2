import { advisorLinks, db, user } from "@openmonetis/db";
import { and, asc, eq, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import type { AdvisorsRepository } from "../services/advisors.service";

const advisor = alias(user, "advisor");
const client = alias(user, "client");

export const advisorsRepository: AdvisorsRepository = {
  async hasLink(advisorUserId, clientUserId) {
    const [record] = await db
      .select({ id: advisorLinks.id })
      .from(advisorLinks)
      .where(
        and(
          eq(advisorLinks.advisorUserId, advisorUserId),
          eq(advisorLinks.clientUserId, clientUserId),
        ),
      )
      .limit(1);
    return Boolean(record);
  },

  async listClients(advisorUserId) {
    return db
      .select({
        linkId: advisorLinks.id,
        userId: user.id,
        name: user.name,
        email: user.email,
        image: user.image,
      })
      .from(advisorLinks)
      .innerJoin(user, eq(user.id, advisorLinks.clientUserId))
      .where(eq(advisorLinks.advisorUserId, advisorUserId))
      .orderBy(asc(user.name));
  },

  async listAdvisors(clientUserId) {
    return db
      .select({
        linkId: advisorLinks.id,
        userId: user.id,
        name: user.name,
        email: user.email,
        image: user.image,
      })
      .from(advisorLinks)
      .innerJoin(user, eq(user.id, advisorLinks.advisorUserId))
      .where(eq(advisorLinks.clientUserId, clientUserId))
      .orderBy(asc(user.name));
  },

  async removeOwnLink(userId, linkId) {
    const [record] = await db
      .delete(advisorLinks)
      .where(
        and(
          eq(advisorLinks.id, linkId),
          sql`(${advisorLinks.clientUserId} = ${userId} or ${advisorLinks.advisorUserId} = ${userId})`,
        ),
      )
      .returning({ id: advisorLinks.id });
    return Boolean(record);
  },

  async listLinks() {
    return db
      .select({
        id: advisorLinks.id,
        advisorName: advisor.name,
        advisorEmail: advisor.email,
        clientName: client.name,
        clientEmail: client.email,
        createdAt: advisorLinks.createdAt,
      })
      .from(advisorLinks)
      .innerJoin(advisor, eq(advisor.id, advisorLinks.advisorUserId))
      .innerJoin(client, eq(client.id, advisorLinks.clientUserId))
      .orderBy(asc(advisor.name), asc(client.name));
  },

  async findUserIdByEmail(email) {
    const [record] = await db
      .select({ id: user.id })
      .from(user)
      .where(eq(sql`lower(${user.email})`, email))
      .limit(1);
    return record?.id ?? null;
  },

  async insertLink(advisorUserId, clientUserId) {
    const [record] = await db
      .insert(advisorLinks)
      .values({ advisorUserId, clientUserId })
      .onConflictDoNothing()
      .returning({ id: advisorLinks.id });
    return record?.id ?? null;
  },

  async removeLink(id) {
    const [record] = await db
      .delete(advisorLinks)
      .where(eq(advisorLinks.id, id))
      .returning({ id: advisorLinks.id });
    return Boolean(record);
  },
};
