import { friendships, users, type DbClient } from "@rlrc/db";
import {
  FriendListResponseSchema,
  RespondFriendRequestSchema,
  SendFriendRequestSchema,
  type FriendDto,
  type TrustTier,
} from "@rlrc/shared-types";
import { and, eq, ilike, inArray, or } from "drizzle-orm";
import type { FastifyInstance, FastifyReply } from "fastify";
import { requireAuth } from "../auth/routes.js";
import type { ApiConfig } from "../config.js";
import type { WsGateway } from "../ws/gateway.js";

export function registerSocialRoutes(
  app: FastifyInstance,
  config: ApiConfig,
  db: DbClient | null,
  gateway: WsGateway
): void {
  const ensureDb = async (reply: FastifyReply): Promise<DbClient | null> => {
    if (!db) {
      await reply.code(503).send({
        code: "DATABASE_NOT_CONFIGURED",
        message: "PostgreSQL database is not configured",
      });
      return null;
    }
    return db;
  };

  app.get("/api/v1/social/friends", async (req, reply) => {
    const activeDb = await ensureDb(reply);
    if (!activeDb) return;

    const claims = await requireAuth(req, reply, config);
    if (!claims) return;

    const rows = await activeDb
      .select()
      .from(friendships)
      .where(
        or(
          eq(friendships.requesterId, claims.sub),
          eq(friendships.addresseeId, claims.sub)
        )
      );

    const otherIds = rows
      .filter((r) => r.status !== "blocked")
      .map((r) =>
        r.requesterId === claims.sub ? r.addresseeId : r.requesterId
      );

    const uniqueOtherIds = [...new Set(otherIds)];
    const userMap = new Map<
      string,
      { username: string; trustTier: TrustTier }
    >();

    if (uniqueOtherIds.length > 0) {
      const userRows = await activeDb
        .select({
          id: users.id,
          username: users.username,
          trustTier: users.trustTier,
        })
        .from(users)
        .where(inArray(users.id, uniqueOtherIds));

      for (const u of userRows) {
        userMap.set(u.id, {
          username: u.username,
          trustTier: (u.trustTier === 1 || u.trustTier === 2
            ? u.trustTier
            : 0) as TrustTier,
        });
      }
    }

    const friends: FriendDto[] = [];
    const incomingRequests: FriendDto[] = [];
    const outgoingRequests: FriendDto[] = [];

    for (const row of rows) {
      if (row.status === "blocked") continue;
      const isRequester = row.requesterId === claims.sub;
      const otherUserId = isRequester ? row.addresseeId : row.requesterId;
      const other = userMap.get(otherUserId);
      if (!other) continue;

      const dto: FriendDto = {
        friendshipId: row.id,
        userId: otherUserId,
        username: other.username,
        trustTier: other.trustTier,
        presence: gateway.getUserPresence(otherUserId),
        status: row.status,
        direction:
          row.status === "accepted"
            ? "mutual"
            : isRequester
              ? "outgoing"
              : "incoming",
      };

      if (row.status === "accepted") {
        friends.push(dto);
      } else if (isRequester) {
        outgoingRequests.push(dto);
      } else {
        incomingRequests.push(dto);
      }
    }

    return FriendListResponseSchema.parse({
      friends,
      incomingRequests,
      outgoingRequests,
    });
  });

  app.post("/api/v1/social/friends/request", async (req, reply) => {
    const activeDb = await ensureDb(reply);
    if (!activeDb) return;

    const claims = await requireAuth(req, reply, config);
    if (!claims) return;

    const parsed = SendFriendRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({
        code: "VALIDATION_ERROR",
        issues: parsed.error.issues,
      });
    }

    const [target] = await activeDb
      .select({
        id: users.id,
        username: users.username,
        trustTier: users.trustTier,
      })
      .from(users)
      .where(ilike(users.username, parsed.data.username))
      .limit(1);

    if (!target) {
      return reply.code(404).send({
        code: "USER_NOT_FOUND",
        message: "No player found with that username",
      });
    }

    if (target.id === claims.sub) {
      return reply.code(400).send({
        code: "CANNOT_ADD_SELF",
        message: "You cannot send a friend request to yourself",
      });
    }

    const existing = await activeDb
      .select()
      .from(friendships)
      .where(
        or(
          and(
            eq(friendships.requesterId, claims.sub),
            eq(friendships.addresseeId, target.id)
          ),
          and(
            eq(friendships.requesterId, target.id),
            eq(friendships.addresseeId, claims.sub)
          )
        )
      )
      .limit(1);

    const match = existing[0];
    if (match) {
      if (match.status === "blocked") {
        return reply.code(403).send({
          code: "USER_BLOCKED",
          message: "Unable to send friend request",
        });
      }
      if (match.status === "accepted") {
        return reply.code(409).send({
          code: "ALREADY_FRIENDS",
          message: "You are already friends with this player",
        });
      }
      // If the target had already sent us a pending request, auto-accept
      if (match.requesterId === target.id && match.status === "pending") {
        const [updated] = await activeDb
          .update(friendships)
          .set({ status: "accepted", updatedAt: new Date() })
          .where(eq(friendships.id, match.id))
          .returning();

        gateway.sendToUser(target.id, {
          type: "friends_updated",
          reason: "request_accepted",
          actorUsername: claims.username,
        });
        gateway.sendToUser(claims.sub, {
          type: "friends_updated",
          reason: "request_accepted",
          actorUsername: target.username,
        });

        return reply.code(200).send({
          friendshipId: updated?.id ?? match.id,
          status: "accepted",
          userId: target.id,
          username: target.username,
        });
      }
      return reply.code(409).send({
        code: "REQUEST_ALREADY_SENT",
        message: "Friend request already pending",
      });
    }

    const [created] = await activeDb
      .insert(friendships)
      .values({
        requesterId: claims.sub,
        addresseeId: target.id,
        status: "pending",
      })
      .returning();

    const [requesterRow] = await activeDb
      .select({
        username: users.username,
        trustTier: users.trustTier,
      })
      .from(users)
      .where(eq(users.id, claims.sub))
      .limit(1);

    if (created) {
      const incomingDto: FriendDto = {
        friendshipId: created.id,
        userId: claims.sub,
        username: requesterRow?.username ?? claims.username,
        trustTier: (requesterRow?.trustTier === 1 ||
        requesterRow?.trustTier === 2
          ? requesterRow.trustTier
          : 0) as TrustTier,
        presence: gateway.getUserPresence(claims.sub),
        status: "pending",
        direction: "incoming",
      };

      gateway.sendToUser(target.id, {
        type: "friend_request_received",
        request: incomingDto,
      });
      gateway.sendToUser(target.id, {
        type: "friends_updated",
        reason: "request_sent",
        actorUsername: incomingDto.username,
      });
      gateway.sendToUser(claims.sub, {
        type: "friends_updated",
        reason: "request_sent",
      });
    }

    return reply.code(201).send({
      friendshipId: created?.id,
      status: "pending",
      userId: target.id,
      username: target.username,
    });
  });

  app.post(
    "/api/v1/social/friends/:friendshipId/respond",
    async (req, reply) => {
      const activeDb = await ensureDb(reply);
      if (!activeDb) return;

      const claims = await requireAuth(req, reply, config);
      if (!claims) return;

      const parsed = RespondFriendRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        return reply.code(400).send({
          code: "VALIDATION_ERROR",
          issues: parsed.error.issues,
        });
      }

      const params = req.params as { friendshipId: string };
      const [row] = await activeDb
        .select()
        .from(friendships)
        .where(eq(friendships.id, params.friendshipId))
        .limit(1);

      if (!row || row.addresseeId !== claims.sub || row.status !== "pending") {
        return reply.code(404).send({
          code: "FRIEND_REQUEST_NOT_FOUND",
          message: "Pending incoming friend request not found",
        });
      }

      if (!parsed.data.accept) {
        await activeDb
          .delete(friendships)
          .where(eq(friendships.id, row.id));
        gateway.broadcastToUsers([row.requesterId, row.addresseeId], {
          type: "friends_updated",
          reason: "request_declined",
        });
        return { ok: true, status: "declined" };
      }

      await activeDb
        .update(friendships)
        .set({ status: "accepted", updatedAt: new Date() })
        .where(eq(friendships.id, row.id));

      const [requesterRow] = await activeDb
        .select({ username: users.username })
        .from(users)
        .where(eq(users.id, row.requesterId))
        .limit(1);

      gateway.sendToUser(row.requesterId, {
        type: "friends_updated",
        reason: "request_accepted",
        actorUsername: claims.username,
      });
      gateway.sendToUser(row.addresseeId, {
        type: "friends_updated",
        reason: "request_accepted",
        actorUsername: requesterRow?.username,
      });

      return { ok: true, status: "accepted" };
    }
  );

  app.delete("/api/v1/social/friends/:friendshipId", async (req, reply) => {
    const activeDb = await ensureDb(reply);
    if (!activeDb) return;

    const claims = await requireAuth(req, reply, config);
    if (!claims) return;

    const params = req.params as { friendshipId: string };
    const [row] = await activeDb
      .select()
      .from(friendships)
      .where(eq(friendships.id, params.friendshipId))
      .limit(1);

    if (
      !row ||
      (row.requesterId !== claims.sub && row.addresseeId !== claims.sub)
    ) {
      return reply.code(404).send({
        code: "FRIENDSHIP_NOT_FOUND",
        message: "Friendship record not found",
      });
    }

    await activeDb.delete(friendships).where(eq(friendships.id, row.id));
    gateway.broadcastToUsers([row.requesterId, row.addresseeId], {
      type: "friends_updated",
      reason: "friend_removed",
    });
    return { ok: true };
  });
}
