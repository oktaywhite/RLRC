import { bans, type DbClient } from "@rlrc/db";
import type { BanType, PenaltyTrigger } from "@rlrc/shared-types";
import { and, eq, gte, isNull } from "drizzle-orm";

/**
 * Progressive escalation ladders (minutes) within a rolling 7-day window.
 * Matches HANDOFF.md & IMPLEMENTATION_PLAN.md:
 * - Ready-Check Dodge: 5m -> 15m -> 1h -> 24h (`queue_cooldown`)
 * - 5m No-Show / Post-60s Leaver: 30m -> 2h -> 12h -> 72h (`leaver_cooldown`)
 */
export const DODGE_LADDER_MINUTES = [5, 15, 60, 1440] as const;
export const LEAVER_LADDER_MINUTES = [30, 120, 720, 4320] as const;
export const WRONG_MUTATOR_HOST_COOLDOWN_MINUTES = 15;
export const PENALTY_ROLLING_WINDOW_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
export const EARLY_REMAKE_MAX_ELAPSED_SECONDS = 60;

export interface ComputedPenalty {
  action: "ISSUE_COOLDOWN" | "REMAKE" | "CANCEL_MATCH";
  banType: BanType | null;
  durationMinutes: number;
  mmrLoss: boolean;
  issueBan: boolean;
  reason: string;
}

export function computeProgressiveCooldownMinutes(
  ladder: readonly number[],
  priorOffenseCount: number
): number {
  const safeIndex = Math.max(0, Math.min(priorOffenseCount, ladder.length - 1));
  return ladder[safeIndex] ?? ladder[ladder.length - 1] ?? 5;
}

/**
 * Evaluates a match disconnect:
 * - First 60s at 0-0 -> REMAKE (zero MMR loss, no leaver ban)
 * - After 60s or after any goal -> progressive leaver_cooldown + MMR loss
 */
export function evaluateDisconnectOutcome(params: {
  elapsedSeconds: number;
  blueScore: number;
  orangeScore: number;
  priorLeaverOffenses: number;
}): ComputedPenalty {
  const isZeroZero = params.blueScore === 0 && params.orangeScore === 0;
  if (
    params.elapsedSeconds >= 0 &&
    params.elapsedSeconds <= EARLY_REMAKE_MAX_ELAPSED_SECONDS &&
    isZeroZero
  ) {
    return {
      action: "REMAKE",
      banType: null,
      durationMinutes: 0,
      mmrLoss: false,
      issueBan: false,
      reason: "Early disconnect within first 60s at 0-0 triggers clean match remake",
    };
  }

  const durationMinutes = computeProgressiveCooldownMinutes(
    LEAVER_LADDER_MINUTES,
    params.priorLeaverOffenses
  );
  return {
    action: "ISSUE_COOLDOWN",
    banType: "leaver_cooldown",
    durationMinutes,
    mmrLoss: true,
    issueBan: true,
    reason: `Match abandonment after ${params.elapsedSeconds}s (${durationMinutes}m progressive leaver cooldown)`,
  };
}

export function computePenaltyForTrigger(params: {
  trigger: PenaltyTrigger;
  priorOffenseCount: number;
  elapsedSeconds?: number;
  blueScore?: number;
  orangeScore?: number;
}): ComputedPenalty {
  switch (params.trigger) {
    case "ready_check_dodge": {
      const durationMinutes = computeProgressiveCooldownMinutes(
        DODGE_LADDER_MINUTES,
        params.priorOffenseCount
      );
      return {
        action: "ISSUE_COOLDOWN",
        banType: "queue_cooldown",
        durationMinutes,
        mmrLoss: false,
        issueBan: true,
        reason: `Ready-check dodge (${durationMinutes}m progressive queue cooldown)`,
      };
    }

    case "no_show": {
      const durationMinutes = computeProgressiveCooldownMinutes(
        LEAVER_LADDER_MINUTES,
        params.priorOffenseCount
      );
      return {
        action: "ISSUE_COOLDOWN",
        banType: "leaver_cooldown",
        durationMinutes,
        mmrLoss: false,
        issueBan: true,
        reason: `Match lobby 5-minute no-show (${durationMinutes}m progressive cooldown)`,
      };
    }

    case "leaver_post_60s":
    case "early_dc_remake": {
      return evaluateDisconnectOutcome({
        elapsedSeconds:
          params.elapsedSeconds ??
          (params.trigger === "early_dc_remake" ? 30 : 120),
        blueScore: params.blueScore ?? 0,
        orangeScore: params.orangeScore ?? 0,
        priorLeaverOffenses: params.priorOffenseCount,
      });
    }

    case "wrong_mutator_host": {
      return {
        action: "CANCEL_MATCH",
        banType: "queue_cooldown",
        durationMinutes: WRONG_MUTATOR_HOST_COOLDOWN_MINUTES,
        mmrLoss: false,
        issueBan: true,
        reason: `Non-standard private match mutators hosted (${WRONG_MUTATOR_HOST_COOLDOWN_MINUTES}m host cooldown)`,
      };
    }
  }
}

/**
 * Counts prior offenses of the corresponding banType within the 7-day rolling window
 * and persists the progressive cooldown in the `bans` table when `issueBan` is true.
 */
export async function issueProgressivePenalty(
  db: DbClient,
  params: {
    userId: string;
    trigger: PenaltyTrigger;
    elapsedSeconds?: number;
    blueScore?: number;
    orangeScore?: number;
    now?: Date;
  }
): Promise<{
  penalty: ComputedPenalty;
  banId: string | null;
  expiresAt: Date | null;
}> {
  const now = params.now ?? new Date();
  const windowStart = new Date(now.getTime() - PENALTY_ROLLING_WINDOW_MS);

  const targetBanType: BanType =
    params.trigger === "ready_check_dodge" ||
    params.trigger === "wrong_mutator_host"
      ? "queue_cooldown"
      : "leaver_cooldown";

  const priorRows = await db
    .select({ id: bans.id })
    .from(bans)
    .where(
      and(
        eq(bans.userId, params.userId),
        eq(bans.banType, targetBanType),
        isNull(bans.revokedAt),
        gte(bans.createdAt, windowStart)
      )
    );

  const penalty = computePenaltyForTrigger({
    trigger: params.trigger,
    priorOffenseCount: priorRows.length,
    elapsedSeconds: params.elapsedSeconds,
    blueScore: params.blueScore,
    orangeScore: params.orangeScore,
  });

  if (!penalty.issueBan || !penalty.banType) {
    return { penalty, banId: null, expiresAt: null };
  }

  const expiresAt = new Date(now.getTime() + penalty.durationMinutes * 60_000);
  const [inserted] = await db
    .insert(bans)
    .values({
      userId: params.userId,
      banType: penalty.banType,
      reason: penalty.reason,
      expiresAt,
    })
    .returning({ id: bans.id });

  return {
    penalty,
    banId: inserted?.id ?? null,
    expiresAt,
  };
}
