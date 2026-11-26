import { rate, rating } from "openskill";

export const INITIAL_MU = 25.0;
export const INITIAL_SIGMA = 25.0 / 3.0;
export const PLACEMENT_MATCHES_REQUIRED = 10;
export const SEASON_RE_PLACEMENTS_REQUIRED = 5;
export const SEASON_REWARD_MIN_MATCHES = 30;

export interface PlayerSkill {
  readonly mu: number;
  readonly sigma: number;
}

export interface PlayerRatingSnapshot extends PlayerSkill {
  readonly displayElo: number;
  readonly level: number;
  readonly isChallenger: boolean;
}

export type MatchWinner = "blue" | "orange";

export function createInitialSkill(): PlayerSkill {
  const initial = rating({ mu: INITIAL_MU, sigma: INITIAL_SIGMA });
  return { mu: initial.mu, sigma: initial.sigma };
}

/**
 * Visible Elo projection defined in IMPLEMENTATION_PLAN.md:
 * display_elo = round(1000 + (mu - 25) * 40)
 */
export function computeDisplayElo(mu: number): number {
  return Math.max(100, Math.round(1000 + (mu - INITIAL_MU) * 40));
}

/**
 * FACEIT-style Level 1-10 scale derived from visible Elo.
 */
export function computeLevel(displayElo: number): number {
  if (displayElo < 650) return 1;
  if (displayElo < 800) return 2;
  if (displayElo < 950) return 3;
  if (displayElo < 1100) return 4;
  if (displayElo < 1250) return 5;
  if (displayElo < 1400) return 6;
  if (displayElo < 1550) return 7;
  if (displayElo < 1750) return 8;
  if (displayElo < 2000) return 9;
  return 10;
}

export function toRatingSnapshot(
  skill: PlayerSkill,
  isChallenger = false
): PlayerRatingSnapshot {
  const displayElo = computeDisplayElo(skill.mu);
  return {
    mu: skill.mu,
    sigma: skill.sigma,
    displayElo,
    level: computeLevel(displayElo),
    isChallenger: isChallenger && computeLevel(displayElo) === 10,
  };
}

/**
 * Pure Win/Loss Plackett-Luce team rating update (zero stat-padding).
 */
export function updateTeamMatchRatings(
  blueTeam: readonly PlayerSkill[],
  orangeTeam: readonly PlayerSkill[],
  winner: MatchWinner
): { blue: PlayerSkill[]; orange: PlayerSkill[] } {
  const blueRatings = blueTeam.map((p) => rating({ mu: p.mu, sigma: p.sigma }));
  const orangeRatings = orangeTeam.map((p) =>
    rating({ mu: p.mu, sigma: p.sigma })
  );

  const ranks: [number, number] = winner === "blue" ? [1, 2] : [2, 1];
  const [nextBlue, nextOrange] = rate([blueRatings, orangeRatings], {
    rank: ranks,
  });

  return {
    blue: (nextBlue ?? []).map((r) => ({ mu: r.mu, sigma: r.sigma })),
    orange: (nextOrange ?? []).map((r) => ({ mu: r.mu, sigma: r.sigma })),
  };
}

/**
 * Duo Boosting Protection: Duo matchmaking MMR uses the highest-MMR player.
 */
export function computePartyMatchmakingElo(memberElos: readonly number[]): number {
  if (memberElos.length === 0) {
    throw new Error("Party must have at least one member");
  }
  return Math.max(...memberElos);
}

/**
 * 3-month season soft reset: pulls mu 25% toward baseline and restores sigma for 5 re-placements.
 */
export function applySeasonSoftReset(skill: PlayerSkill): PlayerSkill {
  const nextMu = INITIAL_MU + (skill.mu - INITIAL_MU) * 0.75;
  const nextSigma = Math.min(INITIAL_SIGMA, Math.max(skill.sigma * 1.4, 5.5));
  return { mu: nextMu, sigma: nextSigma };
}
