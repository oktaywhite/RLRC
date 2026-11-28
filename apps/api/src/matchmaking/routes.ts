import {
  CreatePartyRequestSchema,
  InviteToPartyRequestSchema,
  JoinPartyByCodeRequestSchema,
  KickFromPartyRequestSchema,
  QueueJoinRequestSchema,
  ReadyCheckRespondRequestSchema,
  SendLobbyChatRequestSchema,
  UpdatePartySettingsRequestSchema,
} from "@rlrc/shared-types";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { requireAuth } from "../auth/routes.js";
import type { ApiConfig } from "../config.js";
import {
  assessNetworkRisk,
  parseAsnList,
  parseCsvList,
} from "../security/network.js";
import { MatchmakingCoordinator, MatchmakingError } from "./engine.js";

function extractRequestAsn(req: FastifyRequest): number | null {
  const header = req.headers["x-client-asn"] ?? req.headers["cf-ipasn"];
  if (typeof header !== "string") return null;
  const parsed = Number.parseInt(header.replace(/^AS/i, "").trim(), 10);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

function handleError(reply: FastifyReply, err: unknown) {
  if (err instanceof MatchmakingError) {
    return reply.code(err.statusCode).send({
      code: err.code,
      message: err.message,
    });
  }
  throw err;
}

export function registerMatchmakingRoutes(
  app: FastifyInstance,
  config: ApiConfig,
  coordinator: MatchmakingCoordinator
): void {
  // ---------------------------------------------------------------------------
  // Party Routes
  // ---------------------------------------------------------------------------

  app.get("/api/v1/party", async (req, reply) => {
    const claims = await requireAuth(req, reply, config);
    if (!claims) return;
    try {
      const party = await coordinator.getPartyForUser(claims.sub);
      return { party };
    } catch (err) {
      return handleError(reply, err);
    }
  });

  app.post("/api/v1/party", async (req, reply) => {
    const claims = await requireAuth(req, reply, config);
    if (!claims) return;
    const parsed = CreatePartyRequestSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      return reply
        .code(400)
        .send({ code: "VALIDATION_ERROR", issues: parsed.error.issues });
    }
    try {
      const party = await coordinator.createOrGetParty(
        claims.sub,
        parsed.data.region,
        parsed.data.mode
      );
      return { party };
    } catch (err) {
      return handleError(reply, err);
    }
  });

  app.patch("/api/v1/party/settings", async (req, reply) => {
    const claims = await requireAuth(req, reply, config);
    if (!claims) return;
    const parsed = UpdatePartySettingsRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply
        .code(400)
        .send({ code: "VALIDATION_ERROR", issues: parsed.error.issues });
    }
    try {
      const party = await coordinator.updatePartySettings(
        claims.sub,
        parsed.data.region,
        parsed.data.mode
      );
      return { party };
    } catch (err) {
      return handleError(reply, err);
    }
  });

  app.post("/api/v1/party/join", async (req, reply) => {
    const claims = await requireAuth(req, reply, config);
    if (!claims) return;
    const parsed = JoinPartyByCodeRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply
        .code(400)
        .send({ code: "VALIDATION_ERROR", issues: parsed.error.issues });
    }
    try {
      const party = await coordinator.joinPartyByCode(
        claims.sub,
        parsed.data.inviteCode
      );
      return { party };
    } catch (err) {
      return handleError(reply, err);
    }
  });

  app.post("/api/v1/party/invite", async (req, reply) => {
    const claims = await requireAuth(req, reply, config);
    if (!claims) return;
    const parsed = InviteToPartyRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply
        .code(400)
        .send({ code: "VALIDATION_ERROR", issues: parsed.error.issues });
    }
    try {
      const invite = await coordinator.inviteUserToParty(
        claims.sub,
        parsed.data.targetUserId
      );
      return { invite };
    } catch (err) {
      return handleError(reply, err);
    }
  });

  app.post("/api/v1/party/leave", async (req, reply) => {
    const claims = await requireAuth(req, reply, config);
    if (!claims) return;
    try {
      await coordinator.leaveParty(claims.sub);
      return { ok: true };
    } catch (err) {
      return handleError(reply, err);
    }
  });

  app.post("/api/v1/party/kick", async (req, reply) => {
    const claims = await requireAuth(req, reply, config);
    if (!claims) return;
    const parsed = KickFromPartyRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply
        .code(400)
        .send({ code: "VALIDATION_ERROR", issues: parsed.error.issues });
    }
    try {
      const party = await coordinator.kickFromParty(
        claims.sub,
        parsed.data.targetUserId
      );
      return { party };
    } catch (err) {
      return handleError(reply, err);
    }
  });

  // ---------------------------------------------------------------------------
  // Queue & Ready-Check Routes
  // ---------------------------------------------------------------------------

  app.get("/api/v1/queue/counts", async () => ({
    counts: coordinator.getQueueCounts(),
  }));

  app.post("/api/v1/queue/join", async (req, reply) => {
    const claims = await requireAuth(req, reply, config);
    if (!claims) return;

    const parsed = QueueJoinRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply
        .code(400)
        .send({ code: "VALIDATION_ERROR", issues: parsed.error.issues });
    }

    // Enforce VPN / Datacenter network gate before entering ranked queue (never auto-bans)
    const network = assessNetworkRisk({
      ipAddress: req.ip,
      asn: extractRequestAsn(req),
      blockedVpnCidrs: parseCsvList(config.BLOCKED_VPN_CIDRS),
      blockedDatacenterCidrs: parseCsvList(config.BLOCKED_DATACENTER_CIDRS),
      blockedAsns: parseAsnList(config.BLOCKED_DATACENTER_ASNS),
    });

    if (network.blockEntry) {
      return reply.code(403).send({
        code: "VPN_OR_DATACENTER_BLOCKED",
        message:
          network.reason ??
          "VPN or datacenter connection is not permitted in ranked queues",
      });
    }

    try {
      const ticket = await coordinator.joinQueue(
        claims.sub,
        parsed.data.region,
        parsed.data.mode
      );
      return { ticket };
    } catch (err) {
      return handleError(reply, err);
    }
  });

  app.post("/api/v1/queue/leave", async (req, reply) => {
    const claims = await requireAuth(req, reply, config);
    if (!claims) return;
    try {
      await coordinator.leaveQueue(claims.sub);
      return { ok: true };
    } catch (err) {
      return handleError(reply, err);
    }
  });

  app.post("/api/v1/ready-check/respond", async (req, reply) => {
    const claims = await requireAuth(req, reply, config);
    if (!claims) return;
    const parsed = ReadyCheckRespondRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply
        .code(400)
        .send({ code: "VALIDATION_ERROR", issues: parsed.error.issues });
    }
    try {
      const result = await coordinator.respondReadyCheck(
        claims.sub,
        parsed.data.readyCheckId,
        parsed.data.accept
      );
      return result;
    } catch (err) {
      return handleError(reply, err);
    }
  });

  // ---------------------------------------------------------------------------
  // Active Match Lobby & Chat Routes
  // ---------------------------------------------------------------------------

  app.get("/api/v1/matches/active", async (req, reply) => {
    const claims = await requireAuth(req, reply, config);
    if (!claims) return;
    try {
      const match = await coordinator.getActiveMatchForUser(claims.sub);
      return { match };
    } catch (err) {
      return handleError(reply, err);
    }
  });

  app.get("/api/v1/matches/:matchId", async (req, reply) => {
    const claims = await requireAuth(req, reply, config);
    if (!claims) return;
    const params = req.params as { matchId: string };
    try {
      const match = await coordinator.getMatchLobbyForUser(
        params.matchId,
        claims.sub
      );
      if (!match) {
        return reply
          .code(404)
          .send({ code: "MATCH_NOT_FOUND", message: "Match lobby not found" });
      }
      return { match };
    } catch (err) {
      return handleError(reply, err);
    }
  });

  app.post("/api/v1/matches/:matchId/start", async (req, reply) => {
    const claims = await requireAuth(req, reply, config);
    if (!claims) return;
    const params = req.params as { matchId: string };
    try {
      const match = await coordinator.markMatchStarted(
        claims.sub,
        params.matchId
      );
      return { match };
    } catch (err) {
      return handleError(reply, err);
    }
  });

  app.post("/api/v1/matches/:matchId/chat", async (req, reply) => {
    const claims = await requireAuth(req, reply, config);
    if (!claims) return;
    const params = req.params as { matchId: string };
    const parsed = SendLobbyChatRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply
        .code(400)
        .send({ code: "VALIDATION_ERROR", issues: parsed.error.issues });
    }
    try {
      const message = await coordinator.postLobbyChatMessage(
        claims.sub,
        params.matchId,
        parsed.data.channel,
        parsed.data.body
      );
      return { message };
    } catch (err) {
      return handleError(reply, err);
    }
  });
}
