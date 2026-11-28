import { randomUUID } from "node:crypto";
import {
  lobbyMessages,
  matches,
  matchPlayers,
  playerRatings,
  regionFlags,
  seasons,
  users,
  type DbClient,
} from "@rlrc/db";
import { computePartyMatchmakingElo } from "@rlrc/rating";
import {
  LAUNCH_ACTIVE_REGIONS,
  LOBBY_NO_SHOW_DEADLINE_SECONDS,
  MAX_PARTY_SIZE_PHASE1,
  READY_CHECK_TIMEOUT_SECONDS,
  STANDARD_ARENA_POOL,
  type GameMode,
  type LobbyChatChannel,
  type LobbyChatMessageDto,
  type MatchLobbyDto,
  type MatchPlayerDto,
  type PartyDto,
  type PartyInviteDto,
  type PartySize,
  type QueueCountsDto,
  type QueueTicketDto,
  type ReadyCheckStateDto,
  type RegionCode,
  type TeamSide,
  type TrustTier,
  type WsServerEvent,
} from "@rlrc/shared-types";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import type { ApiConfig } from "../config.js";
import { getActiveUserSanctions } from "../security/hwid.js";
import { issueProgressivePenalty } from "../security/penalties.js";
import type { HydrationProvider, WsGateway } from "../ws/gateway.js";
import {
  decryptRoomSecret,
  encryptRoomSecret,
  generatePartyInviteCode,
  generatePrivateMatchCredentials,
} from "./crypto.js";

// =============================================================================
// Pure Matchmaking & Party-Matched Balancing Algorithms
// =============================================================================

export const INITIAL_ELO_WINDOW = 60;
export const WINDOW_STEP_SECONDS = 15;
export const WINDOW_INITIAL_HOLD_SECONDS = 20;
export const WINDOW_STEP_ELO = 40;
export const MAX_ELO_WINDOW = 320;
export const HIGH_MMR_SPREAD_WARNING_ELO = 250;

export interface MatchmakingTicket {
  ticketId: string;
  partyId: string;
  region: RegionCode;
  mode: GameMode;
  partySize: PartySize;
  memberIds: string[];
  memberElos: Record<string, number>;
  effectiveMmr: number;
  queuedAtMs: number;
  priority: boolean;
}

export interface FormedMatchProposal {
  region: RegionCode;
  mode: GameMode;
  tickets: MatchmakingTicket[];
  blueUserIds: string[];
  orangeUserIds: string[];
  partyByUserId: Record<string, string>;
  eloByUserId: Record<string, number>;
}

/**
 * Dynamic MMR search window per IMPLEMENTATION_PLAN.md §4.2:
 * - First 20s: +/- 60 Elo
 * - Every 15s thereafter: +40 Elo, capped at +/- 320 Elo to prevent stomps.
 */
export function computeDynamicSearchWindow(waitSeconds: number): number {
  if (waitSeconds <= WINDOW_INITIAL_HOLD_SECONDS) {
    return INITIAL_ELO_WINDOW;
  }
  const steps = Math.floor(
    (waitSeconds - WINDOW_INITIAL_HOLD_SECONDS) / WINDOW_STEP_SECONDS
  );
  return Math.min(MAX_ELO_WINDOW, INITIAL_ELO_WINDOW + (steps + 1) * WINDOW_STEP_ELO);
}

/**
 * High-MMR Duo Rule (Duo Boosting Protection):
 * Uses the highest member's Elo for matchmaking, and flags wide spreads in 3v3
 * so teammates & party members are transparently warned.
 */
export function evaluatePartyMmr(
  memberElos: readonly number[],
  mode: GameMode
): { effectiveMmr: number; highMmrSpreadWarning: boolean } {
  const effectiveMmr = computePartyMatchmakingElo(memberElos);
  if (memberElos.length < 2) {
    return { effectiveMmr, highMmrSpreadWarning: false };
  }
  const minElo = Math.min(...memberElos);
  const spread = effectiveMmr - minElo;
  return {
    effectiveMmr,
    highMmrSpreadWarning: mode === "3v3" && spread >= HIGH_MMR_SPREAD_WARNING_ELO,
  };
}

function allowedWindowForGroup(
  tickets: readonly MatchmakingTicket[],
  nowMs: number
): number {
  let maxWaitSec = 0;
  for (const t of tickets) {
    const waitSec = Math.max(0, (nowMs - t.queuedAtMs) / 1000);
    if (waitSec > maxWaitSec) maxWaitSec = waitSec;
  }
  return computeDynamicSearchWindow(maxWaitSec);
}

function isSpreadWithinWindow(
  tickets: readonly MatchmakingTicket[],
  nowMs: number
): boolean {
  const mmrs = tickets.map((t) => t.effectiveMmr);
  const spread = Math.max(...mmrs) - Math.min(...mmrs);
  return spread <= allowedWindowForGroup(tickets, nowMs);
}

function sortByPriorityAndWait(tickets: readonly MatchmakingTicket[]): MatchmakingTicket[] {
  return [...tickets].sort((a, b) => {
    if (a.priority !== b.priority) return a.priority ? -1 : 1;
    return a.queuedAtMs - b.queuedAtMs;
  });
}

function buildProposal(
  region: RegionCode,
  mode: GameMode,
  tickets: MatchmakingTicket[],
  blueTickets: MatchmakingTicket[],
  orangeTickets: MatchmakingTicket[]
): FormedMatchProposal {
  const blueUserIds: string[] = [];
  const orangeUserIds: string[] = [];
  const partyByUserId: Record<string, string> = {};
  const eloByUserId: Record<string, number> = {};

  for (const t of blueTickets) {
    for (const uid of t.memberIds) {
      blueUserIds.push(uid);
      partyByUserId[uid] = t.partyId;
      eloByUserId[uid] = t.memberElos[uid] ?? t.effectiveMmr;
    }
  }
  for (const t of orangeTickets) {
    for (const uid of t.memberIds) {
      orangeUserIds.push(uid);
      partyByUserId[uid] = t.partyId;
      eloByUserId[uid] = t.memberElos[uid] ?? t.effectiveMmr;
    }
  }

  return {
    region,
    mode,
    tickets,
    blueUserIds,
    orangeUserIds,
    partyByUserId,
    eloByUserId,
  };
}

/**
 * Party-matched matchmaking per IMPLEMENTATION_PLAN.md §4.2:
 * - 2v2: Duo vs Duo OR Solo+Solo vs Solo+Solo (balanced [0,3] vs [1,2])
 * - 3v3: Duo+Solo vs Duo+Solo OR 3 Solo vs 3 Solo (balanced [0,3,4] vs [1,2,5])
 */
export function tryFormPartyMatchedGame(
  poolTickets: readonly MatchmakingTicket[],
  region: RegionCode,
  mode: GameMode,
  nowMs: number
): FormedMatchProposal | null {
  const eligible = poolTickets.filter(
    (t) => t.region === region && t.mode === mode
  );
  if (eligible.length < 2) return null;

  const duos = sortByPriorityAndWait(eligible.filter((t) => t.partySize === 2));
  const solos = sortByPriorityAndWait(eligible.filter((t) => t.partySize === 1));

  if (mode === "2v2") {
    // 1. Try Duo vs Duo
    for (let i = 0; i < duos.length; i++) {
      const d1 = duos[i];
      if (!d1) continue;
      let bestIdx = -1;
      let bestDiff = Number.POSITIVE_INFINITY;
      for (let j = i + 1; j < duos.length; j++) {
        const d2 = duos[j];
        if (!d2) continue;
        if (!isSpreadWithinWindow([d1, d2], nowMs)) continue;
        const diff = Math.abs(d1.effectiveMmr - d2.effectiveMmr);
        if (diff < bestDiff) {
          bestDiff = diff;
          bestIdx = j;
        }
      }
      if (bestIdx !== -1) {
        const d2 = duos[bestIdx]!;
        return buildProposal(region, mode, [d1, d2], [d1], [d2]);
      }
    }

    // 2. Try 4 Solos -> Solo+Solo vs Solo+Solo (balanced snake draft [0,3] vs [1,2])
    if (solos.length >= 4) {
      const byMmr = [...solos].sort((a, b) => a.effectiveMmr - b.effectiveMmr);
      for (let i = 0; i <= byMmr.length - 4; i++) {
        const group = byMmr.slice(i, i + 4);
        if (group.length === 4 && isSpreadWithinWindow(group, nowMs)) {
          const [s0, s1, s2, s3] = group as [
            MatchmakingTicket,
            MatchmakingTicket,
            MatchmakingTicket,
            MatchmakingTicket,
          ];
          return buildProposal(region, mode, group, [s0, s3], [s1, s2]);
        }
      }
    }
    return null;
  }

  // 3v3 Mode:
  // 1. Try Duo+Solo vs Duo+Solo
  if (duos.length >= 2 && solos.length >= 2) {
    for (let i = 0; i < duos.length; i++) {
      const d1 = duos[i];
      if (!d1) continue;
      for (let j = i + 1; j < duos.length; j++) {
        const d2 = duos[j];
        if (!d2) continue;
        if (!isSpreadWithinWindow([d1, d2], nowMs)) continue;

        const targetAvg = (d1.effectiveMmr + d2.effectiveMmr) / 2;
        const matchingSolos = [...solos]
          .filter((s) => isSpreadWithinWindow([d1, d2, s], nowMs))
          .sort(
            (a, b) =>
              Math.abs(a.effectiveMmr - targetAvg) -
              Math.abs(b.effectiveMmr - targetAvg)
          );

        if (matchingSolos.length >= 2) {
          const sA = matchingSolos[0]!;
          const sB = matchingSolos[1]!;
          const all4 = [d1, d2, sA, sB];
          if (!isSpreadWithinWindow(all4, nowMs)) continue;

          // Pair higher-MMR solo with lower-MMR duo for optimal balance
          const [lowDuo, highDuo] =
            d1.effectiveMmr <= d2.effectiveMmr ? [d1, d2] : [d2, d1];
          const [lowSolo, highSolo] =
            sA.effectiveMmr <= sB.effectiveMmr ? [sA, sB] : [sB, sA];

          return buildProposal(
            region,
            mode,
            all4,
            [lowDuo, highSolo],
            [highDuo, lowSolo]
          );
        }
      }
    }
  }

  // 2. Try 6 Solos -> 3 Solo vs 3 Solo (balanced [0,3,4] vs [1,2,5])
  if (solos.length >= 6) {
    const byMmr = [...solos].sort((a, b) => a.effectiveMmr - b.effectiveMmr);
    for (let i = 0; i <= byMmr.length - 6; i++) {
      const group = byMmr.slice(i, i + 6);
      if (group.length === 6 && isSpreadWithinWindow(group, nowMs)) {
        const [s0, s1, s2, s3, s4, s5] = group as [
          MatchmakingTicket,
          MatchmakingTicket,
          MatchmakingTicket,
          MatchmakingTicket,
          MatchmakingTicket,
          MatchmakingTicket,
        ];
        return buildProposal(region, mode, group, [s0, s3, s4], [s1, s2, s5]);
      }
    }
  }

  return null;
}

// =============================================================================
// Internal State Types for Coordinator
// =============================================================================

interface InternalParty {
  partyId: string;
  inviteCode: string;
  leaderUserId: string;
  region: RegionCode;
  mode: GameMode;
  memberIds: string[];
  createdAt: string;
}

interface InternalReadyCheck {
  readyCheckId: string;
  proposal: FormedMatchProposal;
  acceptedUserIds: Set<string>;
  allUserIds: string[];
  expiresAtMs: number;
  timer: ReturnType<typeof setTimeout> | null;
}

interface InternalUserProfile {
  userId: string;
  username: string;
  trustTier: TrustTier;
  displayElo: number;
}

export class MatchmakingError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly code: string,
    message: string
  ) {
    super(message);
  }
}

export class MatchmakingCoordinator implements HydrationProvider {
  private readonly parties = new Map<string, InternalParty>();
  private readonly inviteCodeToPartyId = new Map<string, string>();
  private readonly userToPartyId = new Map<string, string>();

  private readonly queueTickets = new Map<string, MatchmakingTicket>(); // partyId -> ticket
  private readonly readyChecks = new Map<string, InternalReadyCheck>();
  private readonly userToReadyCheckId = new Map<string, string>();
  private readonly noShowTimers = new Map<string, ReturnType<typeof setTimeout>>();
  private readonly disconnectTimers = new Map<
    string,
    ReturnType<typeof setTimeout>
  >();
  private readonly disconnectGraceMs: number;

  private readonly tickTimer: ReturnType<typeof setInterval>;

  constructor(
    private readonly config: ApiConfig,
    private readonly db: DbClient | null,
    private readonly gateway: WsGateway,
    private readonly getMaintenanceMode: () => boolean,
    options?: { enableBackgroundTicker?: boolean; disconnectGraceMs?: number }
  ) {
    this.disconnectGraceMs = options?.disconnectGraceMs ?? 5_000;
    this.gateway.setHydrationProvider(this);
    const shouldTick = options?.enableBackgroundTicker ?? true;
    this.tickTimer = setInterval(() => {
      if (shouldTick) {
        void this.runMatchTick();
      }
    }, 3_000);
    this.tickTimer.unref();
  }

  shutdown(): void {
    clearInterval(this.tickTimer);
    for (const rc of this.readyChecks.values()) {
      if (rc.timer) clearTimeout(rc.timer);
    }
    for (const timer of this.noShowTimers.values()) {
      clearTimeout(timer);
    }
    this.noShowTimers.clear();
    for (const timer of this.disconnectTimers.values()) {
      clearTimeout(timer);
    }
    this.disconnectTimers.clear();
  }

  onUserConnected(userId: string): void {
    const existing = this.disconnectTimers.get(userId);
    if (existing) {
      clearTimeout(existing);
      this.disconnectTimers.delete(userId);
    }
  }

  onUserDisconnected(userId: string): void {
    const partyId = this.userToPartyId.get(userId);
    if (!partyId) return;

    const existing = this.disconnectTimers.get(userId);
    if (existing) {
      clearTimeout(existing);
    }

    const timer = setTimeout(() => {
      this.disconnectTimers.delete(userId);
      if (this.gateway.hasActiveConnection(userId)) return;
      if (this.userToReadyCheckId.has(userId)) return;
      void (async () => {
        const activeMatch = await this.getActiveMatchForUser(userId).catch(
          () => null
        );
        if (activeMatch) return;
        await this.leaveParty(userId);
      })();
    }, this.disconnectGraceMs);
    timer.unref();
    this.disconnectTimers.set(userId, timer);
  }

  private requireDb(): DbClient {
    if (!this.db) {
      throw new MatchmakingError(
        503,
        "DATABASE_NOT_CONFIGURED",
        "PostgreSQL database is not configured"
      );
    }
    return this.db;
  }

  async getActiveRegions(): Promise<RegionCode[]> {
    if (!this.db) return [...LAUNCH_ACTIVE_REGIONS];
    try {
      const rows = await this.db
        .select({ region: regionFlags.region })
        .from(regionFlags)
        .where(eq(regionFlags.enabled, true));
      if (rows.length === 0) return [...LAUNCH_ACTIVE_REGIONS];
      return rows.map((r) => r.region);
    } catch {
      return [...LAUNCH_ACTIVE_REGIONS];
    }
  }

  async ensureActiveSeason(db: DbClient): Promise<string> {
    const existing = await db
      .select({ id: seasons.id })
      .from(seasons)
      .where(eq(seasons.active, true))
      .limit(1);

    if (existing[0]) return existing[0].id;

    const now = new Date();
    const endsAt = new Date(now.getTime() + 90 * 24 * 60 * 60 * 1000);
    const [inserted] = await db
      .insert(seasons)
      .values({
        code: "S0-BETA",
        name: "Season 0 — Closed Beta",
        startsAt: now,
        endsAt,
        prizePoolUsdCap: 15000,
        minMatchesForRewards: 30,
        active: true,
      })
      .onConflictDoNothing({ target: seasons.code })
      .returning({ id: seasons.id });

    if (inserted) return inserted.id;

    const fallback = await db
      .select({ id: seasons.id })
      .from(seasons)
      .where(eq(seasons.code, "S0-BETA"))
      .limit(1);

    if (!fallback[0]) {
      throw new MatchmakingError(500, "SEASON_INIT_FAILED", "Could not initialize active season");
    }
    return fallback[0].id;
  }

  private async loadUserProfiles(
    db: DbClient,
    userIds: readonly string[],
    mode: GameMode
  ): Promise<Map<string, InternalUserProfile>> {
    const uniqueIds = [...new Set(userIds)];
    const map = new Map<string, InternalUserProfile>();
    if (uniqueIds.length === 0) return map;

    const userRows = await db
      .select({
        id: users.id,
        username: users.username,
        trustTier: users.trustTier,
      })
      .from(users)
      .where(inArray(users.id, uniqueIds));

    const seasonId = await this.ensureActiveSeason(db);
    const ratingRows = await db
      .select({
        userId: playerRatings.userId,
        displayElo: playerRatings.displayElo,
      })
      .from(playerRatings)
      .where(
        and(
          inArray(playerRatings.userId, uniqueIds),
          eq(playerRatings.seasonId, seasonId),
          eq(playerRatings.mode, mode)
        )
      );

    const eloByUser = new Map<string, number>();
    for (const r of ratingRows) {
      eloByUser.set(r.userId, r.displayElo);
    }

    for (const u of userRows) {
      map.set(u.id, {
        userId: u.id,
        username: u.username,
        trustTier: (u.trustTier === 1 || u.trustTier === 2 ? u.trustTier : 0) as TrustTier,
        displayElo: eloByUser.get(u.id) ?? 1000,
      });
    }
    return map;
  }

  private async serializeParty(
    db: DbClient,
    party: InternalParty
  ): Promise<PartyDto> {
    const profiles = await this.loadUserProfiles(db, party.memberIds, party.mode);
    const memberElos: number[] = [];
    const members = party.memberIds.map((uid) => {
      const profile = profiles.get(uid);
      const displayElo = profile?.displayElo ?? 1000;
      memberElos.push(displayElo);
      return {
        userId: uid,
        username: profile?.username ?? "player",
        trustTier: profile?.trustTier ?? (0 as TrustTier),
        isLeader: uid === party.leaderUserId,
        displayElo,
        presence: this.gateway.getUserPresence(uid),
      };
    });

    const { effectiveMmr, highMmrSpreadWarning } = evaluatePartyMmr(
      memberElos,
      party.mode
    );

    return {
      partyId: party.partyId,
      inviteCode: party.inviteCode,
      leaderUserId: party.leaderUserId,
      region: party.region,
      mode: party.mode,
      members,
      effectiveMmr,
      highMmrSpreadWarning,
      createdAt: party.createdAt,
    };
  }

  private serializeTicket(ticket: MatchmakingTicket, nowMs = Date.now()): QueueTicketDto {
    const waitSeconds = Math.max(0, (nowMs - ticket.queuedAtMs) / 1000);
    return {
      ticketId: ticket.ticketId,
      partyId: ticket.partyId,
      region: ticket.region,
      mode: ticket.mode,
      partySize: ticket.partySize,
      effectiveMmr: ticket.effectiveMmr,
      queuedAt: new Date(ticket.queuedAtMs).toISOString(),
      expandedWindowElo: computeDynamicSearchWindow(waitSeconds),
    };
  }

  private serializeReadyCheckForUser(
    rc: InternalReadyCheck,
    userId: string
  ): ReadyCheckStateDto {
    return {
      readyCheckId: rc.readyCheckId,
      region: rc.proposal.region,
      mode: rc.proposal.mode,
      totalPlayers: rc.allUserIds.length,
      acceptedCount: rc.acceptedUserIds.size,
      acceptedUserIds: [...rc.acceptedUserIds],
      userAccepted: rc.acceptedUserIds.has(userId),
      expiresAt: new Date(rc.expiresAtMs).toISOString(),
      timeoutSeconds: READY_CHECK_TIMEOUT_SECONDS,
    };
  }

  // ===========================================================================
  // Duo Party Management (Solo & Duo — max 2 in Phase 1)
  // ===========================================================================

  async getPartyForUser(userId: string): Promise<PartyDto | null> {
    const db = this.requireDb();
    const partyId = this.userToPartyId.get(userId);
    if (!partyId) return null;
    const party = this.parties.get(partyId);
    if (!party) return null;
    return this.serializeParty(db, party);
  }

  async createOrGetParty(
    userId: string,
    region: RegionCode,
    mode: GameMode
  ): Promise<PartyDto> {
    const db = this.requireDb();
    const existingId = this.userToPartyId.get(userId);
    if (existingId) {
      const existing = this.parties.get(existingId);
      if (existing) {
        if (
          existing.leaderUserId === userId &&
          !this.queueTickets.has(existing.partyId)
        ) {
          existing.region = region;
          existing.mode = mode;
        }
        const dto = await this.serializeParty(db, existing);
        this.gateway.broadcastToUsers(existing.memberIds, {
          type: "party_updated",
          party: dto,
        });
        return dto;
      }
    }

    const partyId = randomUUID();
    let inviteCode = generatePartyInviteCode();
    while (this.inviteCodeToPartyId.has(inviteCode)) {
      inviteCode = generatePartyInviteCode();
    }

    const party: InternalParty = {
      partyId,
      inviteCode,
      leaderUserId: userId,
      region,
      mode,
      memberIds: [userId],
      createdAt: new Date().toISOString(),
    };

    this.parties.set(partyId, party);
    this.inviteCodeToPartyId.set(inviteCode, partyId);
    this.userToPartyId.set(userId, partyId);

    const dto = await this.serializeParty(db, party);
    this.gateway.sendToUser(userId, { type: "party_updated", party: dto });
    await this.syncHydrationForUsers([userId]);
    return dto;
  }

  async updatePartySettings(
    leaderUserId: string,
    region: RegionCode,
    mode: GameMode
  ): Promise<PartyDto> {
    const db = this.requireDb();
    const partyId = this.userToPartyId.get(leaderUserId);
    if (!partyId) {
      return this.createOrGetParty(leaderUserId, region, mode);
    }
    const party = this.parties.get(partyId);
    if (!party) {
      throw new MatchmakingError(404, "PARTY_NOT_FOUND", "Party not found");
    }
    if (party.leaderUserId !== leaderUserId) {
      throw new MatchmakingError(
        403,
        "NOT_PARTY_LEADER",
        "Only the party leader can change playlist mode or region"
      );
    }
    if (this.queueTickets.has(party.partyId)) {
      throw new MatchmakingError(
        409,
        "PARTY_IN_QUEUE",
        "Cancel matchmaking queue before changing mode or region"
      );
    }

    party.region = region;
    party.mode = mode;

    const dto = await this.serializeParty(db, party);
    this.gateway.broadcastToUsers(party.memberIds, {
      type: "party_updated",
      party: dto,
    });
    await this.syncHydrationForUsers(party.memberIds);
    return dto;
  }

  async inviteUserToParty(
    leaderUserId: string,
    targetUserId: string
  ): Promise<PartyInviteDto> {
    const db = this.requireDb();
    if (leaderUserId === targetUserId) {
      throw new MatchmakingError(400, "INVALID_TARGET", "Cannot invite yourself");
    }

    let partyId = this.userToPartyId.get(leaderUserId);
    if (!partyId) {
      const created = await this.createOrGetParty(leaderUserId, "EU", "2v2");
      partyId = created.partyId;
    }

    const party = this.parties.get(partyId);
    if (!party) {
      throw new MatchmakingError(404, "PARTY_NOT_FOUND", "Party not found");
    }
    if (party.leaderUserId !== leaderUserId) {
      throw new MatchmakingError(
        403,
        "NOT_PARTY_LEADER",
        "Only the party leader can invite teammates"
      );
    }
    if (party.memberIds.length >= MAX_PARTY_SIZE_PHASE1) {
      throw new MatchmakingError(
        409,
        "PARTY_FULL",
        "Phase 1 ranked supports Solo and Duo parties (max 2 players)"
      );
    }
    if (party.memberIds.includes(targetUserId)) {
      throw new MatchmakingError(
        409,
        "ALREADY_IN_PARTY",
        "Player is already in this party"
      );
    }

    const [leaderRow] = await db
      .select({ username: users.username })
      .from(users)
      .where(eq(users.id, leaderUserId))
      .limit(1);

    const invite: PartyInviteDto = {
      partyId: party.partyId,
      inviteCode: party.inviteCode,
      fromUserId: leaderUserId,
      fromUsername: leaderRow?.username ?? "player",
      region: party.region,
      mode: party.mode,
      createdAt: new Date().toISOString(),
    };

    this.gateway.sendToUser(targetUserId, {
      type: "party_invite_received",
      invite,
    });

    return invite;
  }

  async joinPartyByCode(userId: string, rawCode: string): Promise<PartyDto> {
    const db = this.requireDb();
    const inviteCode = rawCode.trim().toUpperCase();
    const partyId = this.inviteCodeToPartyId.get(inviteCode);
    if (!partyId) {
      throw new MatchmakingError(
        404,
        "INVALID_INVITE_CODE",
        "Party invite code not found or expired"
      );
    }

    const party = this.parties.get(partyId);
    if (!party) {
      throw new MatchmakingError(404, "PARTY_NOT_FOUND", "Party no longer exists");
    }

    if (party.memberIds.includes(userId)) {
      return this.serializeParty(db, party);
    }

    if (this.queueTickets.has(party.partyId)) {
      throw new MatchmakingError(
        409,
        "PARTY_IN_QUEUE",
        "Cannot join a party while it is actively searching in queue"
      );
    }

    if (party.memberIds.length >= MAX_PARTY_SIZE_PHASE1) {
      throw new MatchmakingError(
        409,
        "PARTY_FULL",
        "Party is full (Duo max 2 players)"
      );
    }

    if (this.userToReadyCheckId.has(userId)) {
      throw new MatchmakingError(
        409,
        "IN_READY_CHECK",
        "Cannot join party during an active ready-check"
      );
    }

    const activeMatch = await this.getActiveMatchForUser(userId);
    if (activeMatch) {
      throw new MatchmakingError(
        409,
        "IN_ACTIVE_MATCH",
        "Cannot join a party while in an active match lobby"
      );
    }

    // Leave previous party if user had one
    if (this.userToPartyId.has(userId)) {
      await this.leaveParty(userId);
    }

    party.memberIds.push(userId);
    this.userToPartyId.set(userId, party.partyId);

    const dto = await this.serializeParty(db, party);
    this.gateway.broadcastToUsers(party.memberIds, {
      type: "party_updated",
      party: dto,
    });
    await this.syncHydrationForUsers(party.memberIds);
    return dto;
  }

  async leaveParty(userId: string): Promise<void> {
    const partyId = this.userToPartyId.get(userId);
    if (!partyId) return;
    const party = this.parties.get(partyId);
    this.userToPartyId.delete(userId);
    if (!party) return;

    // Cancel queue if party was queued
    if (this.queueTickets.has(partyId)) {
      this.removePartyFromQueue(partyId);
    }

    party.memberIds = party.memberIds.filter((id) => id !== userId);
    this.gateway.sendToUser(userId, { type: "party_updated", party: null });
    await this.syncHydrationForUsers([userId]);

    if (party.memberIds.length === 0) {
      this.parties.delete(partyId);
      this.inviteCodeToPartyId.delete(party.inviteCode);
      return;
    }

    if (party.leaderUserId === userId) {
      party.leaderUserId = party.memberIds[0]!;
    }

    if (this.db) {
      const dto = await this.serializeParty(this.db, party);
      this.gateway.broadcastToUsers(party.memberIds, {
        type: "party_updated",
        party: dto,
      });
    }
    await this.syncHydrationForUsers(party.memberIds);
  }

  async kickFromParty(
    leaderUserId: string,
    targetUserId: string
  ): Promise<PartyDto | null> {
    const db = this.requireDb();
    const partyId = this.userToPartyId.get(leaderUserId);
    if (!partyId) {
      throw new MatchmakingError(404, "PARTY_NOT_FOUND", "Not in a party");
    }
    const party = this.parties.get(partyId);
    if (!party || party.leaderUserId !== leaderUserId) {
      throw new MatchmakingError(
        403,
        "NOT_PARTY_LEADER",
        "Only the party leader can remove members"
      );
    }
    if (leaderUserId === targetUserId) {
      throw new MatchmakingError(400, "INVALID_TARGET", "Use leaveParty instead");
    }
    if (!party.memberIds.includes(targetUserId)) {
      throw new MatchmakingError(404, "MEMBER_NOT_FOUND", "Player is not in your party");
    }

    await this.leaveParty(targetUserId);
    const updated = this.parties.get(partyId);
    return updated ? this.serializeParty(db, updated) : null;
  }

  // ===========================================================================
  // Queue Management & Live Counts
  // ===========================================================================

  getQueueCounts(): QueueCountsDto[] {
    const modes: GameMode[] = ["2v2", "3v3"];
    const regions: RegionCode[] = ["EU", "NA-E", "NA-W", "ME", "SAM", "OCE"];
    const result: QueueCountsDto[] = [];

    for (const region of regions) {
      for (const mode of modes) {
        let playersInQueue = 0;
        let partiesInQueue = 0;
        for (const ticket of this.queueTickets.values()) {
          if (ticket.region === region && ticket.mode === mode) {
            playersInQueue += ticket.memberIds.length;
            partiesInQueue += 1;
          }
        }

        const playersNeeded = mode === "2v2" ? 4 : 6;
        // Honest wait estimation: null when queue is empty (Zero Fake Data)
        const estimatedWaitSeconds =
          playersInQueue === 0
            ? null
            : playersInQueue >= playersNeeded
              ? 15
              : Math.min(180, (playersNeeded - playersInQueue) * 30);

        result.push({
          region,
          mode,
          playersInQueue,
          partiesInQueue,
          estimatedWaitSeconds,
        });
      }
    }

    return result;
  }

  private broadcastQueueCounts(): void {
    this.gateway.broadcastAll({
      type: "queue_counts",
      counts: this.getQueueCounts(),
    });
  }

  async joinQueue(
    userId: string,
    region: RegionCode,
    mode: GameMode
  ): Promise<QueueTicketDto> {
    const db = this.requireDb();

    if (this.getMaintenanceMode()) {
      throw new MatchmakingError(
        503,
        "MAINTENANCE_MODE",
        "New matchmaking queues are paused during scheduled maintenance"
      );
    }

    const activeRegions = await this.getActiveRegions();
    if (!activeRegions.includes(region)) {
      throw new MatchmakingError(
        400,
        "REGION_DISABLED",
        `Region ${region} is currently in waitlist mode`
      );
    }

    // Ensure party exists (solo user gets a 1-player implicit party)
    let partyId = this.userToPartyId.get(userId);
    if (!partyId) {
      const created = await this.createOrGetParty(userId, region, mode);
      partyId = created.partyId;
    }

    const party = this.parties.get(partyId);
    if (!party) {
      throw new MatchmakingError(500, "PARTY_STATE_ERROR", "Party state missing");
    }

    if (party.leaderUserId !== userId) {
      throw new MatchmakingError(
        403,
        "NOT_PARTY_LEADER",
        "Only the party leader can start matchmaking"
      );
    }

    if (this.queueTickets.has(party.partyId)) {
      return this.serializeTicket(this.queueTickets.get(party.partyId)!);
    }

    // Verify every party member is eligible (no active sanctions, ready-check, or active match)
    for (const memberId of party.memberIds) {
      const sanctions = await getActiveUserSanctions(db, memberId);
      if (!sanctions.allowedToQueue) {
        const first = sanctions.activeSanctions[0];
        throw new MatchmakingError(
          403,
          "QUEUE_SANCTION_ACTIVE",
          first
            ? `Player has an active sanction (${first.banType}): ${first.reason}`
            : "A party member has an active matchmaking sanction"
        );
      }

      if (this.userToReadyCheckId.has(memberId)) {
        throw new MatchmakingError(
          409,
          "READY_CHECK_ACTIVE",
          "A party member is currently in an active ready-check"
        );
      }

      const activeMatch = await this.getActiveMatchForUser(memberId);
      if (activeMatch) {
        throw new MatchmakingError(
          409,
          "ACTIVE_MATCH_EXISTS",
          "Finish your active match lobby before queueing again"
        );
      }
    }

    party.region = region;
    party.mode = mode;

    const profiles = await this.loadUserProfiles(db, party.memberIds, mode);
    const memberElos: Record<string, number> = {};
    const eloList: number[] = [];
    for (const memberId of party.memberIds) {
      const elo = profiles.get(memberId)?.displayElo ?? 1000;
      memberElos[memberId] = elo;
      eloList.push(elo);
    }

    const { effectiveMmr } = evaluatePartyMmr(eloList, mode);
    const ticket: MatchmakingTicket = {
      ticketId: randomUUID(),
      partyId: party.partyId,
      region,
      mode,
      partySize: (party.memberIds.length === 2 ? 2 : 1) as PartySize,
      memberIds: [...party.memberIds],
      memberElos,
      effectiveMmr,
      queuedAtMs: Date.now(),
      priority: false,
    };

    this.queueTickets.set(party.partyId, ticket);
    const ticketDto = this.serializeTicket(ticket);

    for (const memberId of party.memberIds) {
      this.gateway.setUserActivityStatus(memberId, "in_queue");
    }
    this.gateway.broadcastToUsers(party.memberIds, {
      type: "queue_updated",
      ticket: ticketDto,
    });
    this.broadcastQueueCounts();
    await this.syncHydrationForUsers(party.memberIds);

    // Attempt immediate match formation
    await this.runMatchTick();

    return ticketDto;
  }

  async leaveQueue(userId: string): Promise<void> {
    const partyId = this.userToPartyId.get(userId);
    if (!partyId) return;
    const ticket = this.queueTickets.get(partyId);
    if (!ticket) return;

    this.removePartyFromQueue(partyId);
    await this.syncHydrationForUsers(ticket.memberIds);
  }

  private removePartyFromQueue(partyId: string): void {
    const ticket = this.queueTickets.get(partyId);
    if (!ticket) return;
    this.queueTickets.delete(partyId);
    for (const memberId of ticket.memberIds) {
      this.gateway.setUserActivityStatus(memberId, null);
    }
    this.gateway.broadcastToUsers(ticket.memberIds, {
      type: "queue_updated",
      ticket: null,
    });
    this.broadcastQueueCounts();
  }

  async runMatchTick(nowMs = Date.now()): Promise<boolean> {
    if (this.queueTickets.size < 2 || this.getMaintenanceMode()) {
      return false;
    }

    const activeRegions = await this.getActiveRegions();
    const modes: GameMode[] = ["2v2", "3v3"];
    let formedAny = false;

    for (const region of activeRegions) {
      for (const mode of modes) {
        let keepScanning = true;
        while (keepScanning) {
          const allTickets = [...this.queueTickets.values()];
          const proposal = tryFormPartyMatchedGame(
            allTickets,
            region,
            mode,
            nowMs
          );
          if (!proposal) {
            keepScanning = false;
            break;
          }
          formedAny = true;
          await this.startReadyCheck(proposal);
        }
      }
    }

    if (formedAny) {
      this.broadcastQueueCounts();
    }
    return formedAny;
  }

  // ===========================================================================
  // Ready-Check State Machine (30s Timeout + Dodge Cooldown + Innocent Requeue)
  // ===========================================================================

  private async startReadyCheck(proposal: FormedMatchProposal): Promise<void> {
    for (const t of proposal.tickets) {
      this.queueTickets.delete(t.partyId);
    }

    const readyCheckId = randomUUID();
    const allUserIds = [...proposal.blueUserIds, ...proposal.orangeUserIds];
    const expiresAtMs = Date.now() + READY_CHECK_TIMEOUT_SECONDS * 1000;

    const rc: InternalReadyCheck = {
      readyCheckId,
      proposal,
      acceptedUserIds: new Set<string>(),
      allUserIds,
      expiresAtMs,
      timer: null,
    };

    rc.timer = setTimeout(() => {
      void this.cancelReadyCheck(readyCheckId, "timeout");
    }, READY_CHECK_TIMEOUT_SECONDS * 1000);
    rc.timer.unref();

    this.readyChecks.set(readyCheckId, rc);
    for (const uid of allUserIds) {
      this.userToReadyCheckId.set(uid, readyCheckId);
      this.gateway.setUserActivityStatus(uid, "ready_check");
      this.gateway.sendToUser(uid, { type: "queue_updated", ticket: null });
      this.gateway.sendToUser(uid, {
        type: "ready_check_started",
        readyCheck: this.serializeReadyCheckForUser(rc, uid),
      });
    }

    await this.syncHydrationForUsers(allUserIds);
  }

  async respondReadyCheck(
    userId: string,
    readyCheckId: string,
    accept: boolean
  ): Promise<
    | { status: "waiting"; readyCheck: ReadyCheckStateDto }
    | { status: "matched"; match: MatchLobbyDto }
    | { status: "cancelled"; dodgerUserIds: string[] }
  > {
    const rc = this.readyChecks.get(readyCheckId);
    if (!rc || !rc.allUserIds.includes(userId)) {
      throw new MatchmakingError(
        404,
        "READY_CHECK_NOT_FOUND",
        "Active ready-check not found for this player"
      );
    }

    if (!accept) {
      const dodgers = await this.cancelReadyCheck(readyCheckId, "declined", [
        userId,
      ]);
      return { status: "cancelled", dodgerUserIds: dodgers };
    }

    rc.acceptedUserIds.add(userId);

    if (rc.acceptedUserIds.size >= rc.allUserIds.length) {
      const match = await this.finalizeReadyCheckToMatchLobby(rc);
      return { status: "matched", match };
    }

    for (const uid of rc.allUserIds) {
      this.gateway.sendToUser(uid, {
        type: "ready_check_updated",
        readyCheck: this.serializeReadyCheckForUser(rc, uid),
      });
    }
    await this.syncHydrationForUsers(rc.allUserIds);

    return {
      status: "waiting",
      readyCheck: this.serializeReadyCheckForUser(rc, userId),
    };
  }

  async cancelReadyCheck(
    readyCheckId: string,
    reason: "declined" | "timeout" | "maintenance",
    explicitDodgers?: string[]
  ): Promise<string[]> {
    const rc = this.readyChecks.get(readyCheckId);
    if (!rc) return [];

    if (rc.timer) {
      clearTimeout(rc.timer);
      rc.timer = null;
    }
    this.readyChecks.delete(readyCheckId);
    for (const uid of rc.allUserIds) {
      this.userToReadyCheckId.delete(uid);
    }

    const dodgerSet = new Set<string>(
      explicitDodgers ??
        (reason === "timeout"
          ? rc.allUserIds.filter((uid) => !rc.acceptedUserIds.has(uid))
          : [])
    );
    const dodgerUserIds = [...dodgerSet];

    // Apply Phase 1.3 progressive ready_check_dodge cooldown (5m -> 15m -> 1h -> 24h)
    if (this.db && reason !== "maintenance") {
      for (const dodgerId of dodgerUserIds) {
        await issueProgressivePenalty(this.db, {
          userId: dodgerId,
          trigger: "ready_check_dodge",
        }).catch(() => undefined);
      }
    }

    // Requeue innocent parties with priority so they get the next match immediately
    const requeuedUserIds = new Set<string>();
    for (const ticket of rc.proposal.tickets) {
      const hasDodger = ticket.memberIds.some((uid) => dodgerSet.has(uid));
      if (!hasDodger && reason !== "maintenance") {
        const requeuedTicket: MatchmakingTicket = {
          ...ticket,
          priority: true,
        };
        this.queueTickets.set(ticket.partyId, requeuedTicket);
        const dto = this.serializeTicket(requeuedTicket);
        for (const uid of ticket.memberIds) {
          requeuedUserIds.add(uid);
          this.gateway.setUserActivityStatus(uid, "in_queue");
          this.gateway.sendToUser(uid, {
            type: "queue_updated",
            ticket: dto,
          });
        }
      } else {
        for (const uid of ticket.memberIds) {
          this.gateway.setUserActivityStatus(uid, null);
        }
      }
    }

    for (const uid of rc.allUserIds) {
      this.gateway.sendToUser(uid, {
        type: "ready_check_cancelled",
        readyCheckId,
        reason,
        dodgerUserIds,
        requeued: requeuedUserIds.has(uid),
      });
    }

    this.broadcastQueueCounts();
    await this.syncHydrationForUsers(rc.allUserIds);
    return dodgerUserIds;
  }

  // ===========================================================================
  // Match Lobby Creation, Encrypted Credentials, 5m No-Show Watchdog & Chat
  // ===========================================================================

  private async finalizeReadyCheckToMatchLobby(
    rc: InternalReadyCheck
  ): Promise<MatchLobbyDto> {
    const db = this.requireDb();
    if (rc.timer) {
      clearTimeout(rc.timer);
      rc.timer = null;
    }
    this.readyChecks.delete(rc.readyCheckId);
    for (const uid of rc.allUserIds) {
      this.userToReadyCheckId.delete(uid);
    }

    const seasonId = await this.ensureActiveSeason(db);
    const { roomName, roomPassword } = generatePrivateMatchCredentials();
    const arena =
      STANDARD_ARENA_POOL[
        Math.floor(Math.random() * STANDARD_ARENA_POOL.length)
      ] ?? STANDARD_ARENA_POOL[0];
    const hostUserId = rc.proposal.blueUserIds[0] ?? rc.allUserIds[0]!;

    const [createdMatch] = await db
      .insert(matches)
      .values({
        seasonId,
        region: rc.proposal.region,
        mode: rc.proposal.mode,
        status: "LOBBY_ACTIVE",
        hostUserId,
        arenaCode: arena.code,
        roomNameEnc: encryptRoomSecret(roomName, this.config.JWT_ACCESS_SECRET),
        roomPasswordEnc: encryptRoomSecret(
          roomPassword,
          this.config.JWT_ACCESS_SECRET
        ),
      })
      .returning();

    if (!createdMatch) {
      throw new MatchmakingError(
        500,
        "MATCH_CREATE_FAILED",
        "Failed to persist match lobby"
      );
    }

    const playerValues = [
      ...rc.proposal.blueUserIds.map((uid) => ({
        matchId: createdMatch.id,
        userId: uid,
        teamSide: "blue" as TeamSide,
        partyId: rc.proposal.partyByUserId[uid] ?? null,
        eloBefore: rc.proposal.eloByUserId[uid] ?? 1000,
      })),
      ...rc.proposal.orangeUserIds.map((uid) => ({
        matchId: createdMatch.id,
        userId: uid,
        teamSide: "orange" as TeamSide,
        partyId: rc.proposal.partyByUserId[uid] ?? null,
        eloBefore: rc.proposal.eloByUserId[uid] ?? 1000,
      })),
    ];

    await db.insert(matchPlayers).values(playerValues);

    // Schedule 5-minute no-show watchdog
    const watchdog = setTimeout(() => {
      void this.handleLobbyNoShowDeadline(createdMatch.id);
    }, LOBBY_NO_SHOW_DEADLINE_SECONDS * 1000);
    watchdog.unref();
    this.noShowTimers.set(createdMatch.id, watchdog);

    let firstDto: MatchLobbyDto | null = null;
    for (const uid of rc.allUserIds) {
      this.gateway.setUserActivityStatus(uid, "in_match");
      const dto = await this.getMatchLobbyForUser(createdMatch.id, uid);
      if (dto) {
        if (!firstDto) firstDto = dto;
        this.gateway.sendToUser(uid, {
          type: "match_lobby_created",
          match: dto,
        });
      }
    }

    await this.syncHydrationForUsers(rc.allUserIds);
    if (!firstDto) {
      throw new MatchmakingError(500, "MATCH_LOAD_FAILED", "Could not load created match");
    }
    return firstDto;
  }

  private async handleLobbyNoShowDeadline(matchId: string): Promise<void> {
    this.noShowTimers.delete(matchId);
    if (!this.db) return;

    const [match] = await this.db
      .select()
      .from(matches)
      .where(eq(matches.id, matchId))
      .limit(1);

    if (!match || match.status !== "LOBBY_ACTIVE") return;

    await this.db
      .update(matches)
      .set({ status: "CANCELLED", finishedAt: new Date() })
      .where(eq(matches.id, matchId));

    const participants = await this.db
      .select({ userId: matchPlayers.userId })
      .from(matchPlayers)
      .where(eq(matchPlayers.matchId, matchId));

    // Host failed to confirm lobby launch within 5 minutes -> progressive no_show penalty
    if (match.hostUserId) {
      await issueProgressivePenalty(this.db, {
        userId: match.hostUserId,
        trigger: "no_show",
      }).catch(() => undefined);
    }

    const userIds = participants.map((p) => p.userId);
    for (const uid of userIds) {
      this.gateway.setUserActivityStatus(uid, null);
      const updated = await this.getMatchLobbyForUser(matchId, uid);
      if (updated) {
        this.gateway.sendToUser(uid, {
          type: "match_lobby_updated",
          match: updated,
        });
      }
    }
    await this.syncHydrationForUsers(userIds);
  }

  async getActiveMatchForUser(userId: string): Promise<MatchLobbyDto | null> {
    if (!this.db) return null;

    const rows = await this.db
      .select({
        matchId: matches.id,
      })
      .from(matchPlayers)
      .innerJoin(matches, eq(matchPlayers.matchId, matches.id))
      .where(
        and(
          eq(matchPlayers.userId, userId),
          inArray(matches.status, ["LOBBY_ACTIVE", "IN_PROGRESS", "AWAITING_REPLAY"])
        )
      )
      .orderBy(desc(matches.createdAt))
      .limit(1);

    const active = rows[0];
    if (!active) return null;
    return this.getMatchLobbyForUser(active.matchId, userId);
  }

  async getMatchLobbyForUser(
    matchId: string,
    userId: string
  ): Promise<MatchLobbyDto | null> {
    const db = this.requireDb();

    const [match] = await db
      .select()
      .from(matches)
      .where(eq(matches.id, matchId))
      .limit(1);
    if (!match) return null;

    const playerRows = await db
      .select({
        userId: matchPlayers.userId,
        teamSide: matchPlayers.teamSide,
        partyId: matchPlayers.partyId,
        eloBefore: matchPlayers.eloBefore,
        username: users.username,
      })
      .from(matchPlayers)
      .innerJoin(users, eq(matchPlayers.userId, users.id))
      .where(eq(matchPlayers.matchId, matchId));

    const viewer = playerRows.find((p) => p.userId === userId);
    if (!viewer) {
      throw new MatchmakingError(
        403,
        "NOT_MATCH_PARTICIPANT",
        "You are not a participant of this match lobby"
      );
    }

    const msgRows = await db
      .select({
        id: lobbyMessages.id,
        matchId: lobbyMessages.matchId,
        senderId: lobbyMessages.senderId,
        senderUsername: users.username,
        channel: lobbyMessages.channel,
        teamSide: lobbyMessages.teamSide,
        body: lobbyMessages.body,
        createdAt: lobbyMessages.createdAt,
      })
      .from(lobbyMessages)
      .innerJoin(users, eq(lobbyMessages.senderId, users.id))
      .where(eq(lobbyMessages.matchId, matchId))
      .orderBy(asc(lobbyMessages.createdAt))
      .limit(100);

    // Filter out opponent team chat strictly server-side
    const visibleMessages: LobbyChatMessageDto[] = msgRows
      .filter(
        (m) => m.channel === "all" || m.teamSide === viewer.teamSide
      )
      .map((m) => ({
        id: m.id,
        matchId: m.matchId,
        senderId: m.senderId,
        senderUsername: m.senderUsername,
        channel: m.channel,
        teamSide: m.teamSide,
        body: m.body,
        createdAt: m.createdAt.toISOString(),
      }));

    const arenaMeta =
      STANDARD_ARENA_POOL.find((a) => a.code === match.arenaCode) ??
      STANDARD_ARENA_POOL[0];

    const playersDto: MatchPlayerDto[] = playerRows.map((p) => ({
      userId: p.userId,
      username: p.username,
      teamSide: p.teamSide,
      partyId: p.partyId,
      eloBefore: p.eloBefore,
      isHost: match.hostUserId === p.userId,
    }));

    return {
      matchId: match.id,
      region: match.region,
      mode: match.mode,
      status: match.status,
      arenaCode: match.arenaCode,
      arenaLabel: arenaMeta.label,
      hostUserId: match.hostUserId,
      roomName: decryptRoomSecret(
        match.roomNameEnc,
        this.config.JWT_ACCESS_SECRET
      ),
      roomPassword: decryptRoomSecret(
        match.roomPasswordEnc,
        this.config.JWT_ACCESS_SECRET
      ),
      createdAt: match.createdAt.toISOString(),
      startedAt: match.startedAt ? match.startedAt.toISOString() : null,
      joinDeadlineAt: new Date(
        match.createdAt.getTime() + LOBBY_NO_SHOW_DEADLINE_SECONDS * 1000
      ).toISOString(),
      players: playersDto,
      messages: visibleMessages,
    };
  }

  async markMatchStarted(
    userId: string,
    matchId: string
  ): Promise<MatchLobbyDto> {
    const db = this.requireDb();
    const [match] = await db
      .select()
      .from(matches)
      .where(eq(matches.id, matchId))
      .limit(1);

    if (!match) {
      throw new MatchmakingError(404, "MATCH_NOT_FOUND", "Match not found");
    }
    if (match.hostUserId !== userId) {
      throw new MatchmakingError(
        403,
        "ONLY_HOST_CAN_START",
        "Only the assigned room host can confirm match start"
      );
    }
    if (match.status !== "LOBBY_ACTIVE") {
      throw new MatchmakingError(
        409,
        "INVALID_MATCH_STATE",
        `Cannot start match from status ${match.status}`
      );
    }

    const existingTimer = this.noShowTimers.get(matchId);
    if (existingTimer) {
      clearTimeout(existingTimer);
      this.noShowTimers.delete(matchId);
    }

    await db
      .update(matches)
      .set({ status: "IN_PROGRESS", startedAt: new Date() })
      .where(eq(matches.id, matchId));

    const participants = await db
      .select({ userId: matchPlayers.userId })
      .from(matchPlayers)
      .where(eq(matchPlayers.matchId, matchId));

    let hostDto: MatchLobbyDto | null = null;
    for (const p of participants) {
      const dto = await this.getMatchLobbyForUser(matchId, p.userId);
      if (dto) {
        if (p.userId === userId) hostDto = dto;
        this.gateway.sendToUser(p.userId, {
          type: "match_lobby_updated",
          match: dto,
        });
      }
    }

    await this.syncHydrationForUsers(participants.map((p) => p.userId));
    return hostDto!;
  }

  async postLobbyChatMessage(
    userId: string,
    matchId: string,
    channel: LobbyChatChannel,
    rawBody: string
  ): Promise<LobbyChatMessageDto> {
    const db = this.requireDb();
    const body = rawBody.trim();
    if (!body || body.length > 500) {
      throw new MatchmakingError(
        400,
        "INVALID_MESSAGE",
        "Message must be between 1 and 500 characters"
      );
    }

    const participants = await db
      .select({
        userId: matchPlayers.userId,
        teamSide: matchPlayers.teamSide,
        username: users.username,
      })
      .from(matchPlayers)
      .innerJoin(users, eq(matchPlayers.userId, users.id))
      .where(eq(matchPlayers.matchId, matchId));

    const sender = participants.find((p) => p.userId === userId);
    if (!sender) {
      throw new MatchmakingError(
        403,
        "NOT_MATCH_PARTICIPANT",
        "Only match participants can post in lobby chat"
      );
    }

    const [inserted] = await db
      .insert(lobbyMessages)
      .values({
        matchId,
        senderId: userId,
        channel,
        teamSide: channel === "team" ? sender.teamSide : null,
        body,
      })
      .returning();

    if (!inserted) {
      throw new MatchmakingError(500, "CHAT_SAVE_FAILED", "Could not persist message");
    }

    const dto: LobbyChatMessageDto = {
      id: inserted.id,
      matchId: inserted.matchId,
      senderId: inserted.senderId,
      senderUsername: sender.username,
      channel: inserted.channel,
      teamSide: inserted.teamSide,
      body: inserted.body,
      createdAt: inserted.createdAt.toISOString(),
    };

    const recipientIds =
      channel === "all"
        ? participants.map((p) => p.userId)
        : participants
            .filter((p) => p.teamSide === sender.teamSide)
            .map((p) => p.userId);

    this.gateway.broadcastToUsers(recipientIds, {
      type: "lobby_chat_message",
      message: dto,
    });

    return dto;
  }

  // ===========================================================================
  // HydrationProvider Implementation (Redis + In-Memory Reconnect Recovery)
  // ===========================================================================

  async handleWsLobbyChat(
    userId: string,
    matchId: string,
    channel: LobbyChatChannel,
    body: string
  ): Promise<void> {
    await this.postLobbyChatMessage(userId, matchId, channel, body);
  }

  private async syncHydrationForUsers(userIds: readonly string[]): Promise<void> {
    for (const uid of userIds) {
      const partyId = this.userToPartyId.get(uid) ?? null;
      const ticket = partyId ? this.queueTickets.get(partyId) ?? null : null;
      const rcId = this.userToReadyCheckId.get(uid) ?? null;
      await this.gateway.persistHydrationSnapshot(uid, {
        partyId,
        queued: ticket !== null,
        readyCheckId: rcId,
        updatedAt: new Date().toISOString(),
      });
    }
  }

  async getHydrationPayload(userId: string | null): Promise<WsServerEvent> {
    const activeRegions = await this.getActiveRegions();
    const queueCounts = this.getQueueCounts();

    if (!userId || !this.db) {
      return {
        type: "hydrated",
        maintenanceMode: this.getMaintenanceMode(),
        activeRegions,
        queueState: "idle",
        party: null,
        queueTicket: null,
        readyCheck: null,
        activeMatch: null,
        queueCounts,
      };
    }

    const party = await this.getPartyForUser(userId);
    const partyId = this.userToPartyId.get(userId);
    const rawTicket = partyId ? this.queueTickets.get(partyId) ?? null : null;
    const queueTicket = rawTicket ? this.serializeTicket(rawTicket) : null;

    const rcId = this.userToReadyCheckId.get(userId);
    const rawRc = rcId ? this.readyChecks.get(rcId) ?? null : null;
    const readyCheck = rawRc
      ? this.serializeReadyCheckForUser(rawRc, userId)
      : null;

    const activeMatch = await this.getActiveMatchForUser(userId);

    const queueState = activeMatch
      ? "in_lobby"
      : readyCheck
        ? "ready_check"
        : queueTicket
          ? "queued"
          : "idle";

    return {
      type: "hydrated",
      maintenanceMode: this.getMaintenanceMode(),
      activeRegions,
      queueState,
      party,
      queueTicket,
      readyCheck,
      activeMatch,
      queueCounts,
    };
  }
}
