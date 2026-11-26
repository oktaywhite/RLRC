import { describe, expect, it } from "vitest";
import {
  INITIAL_MU,
  INITIAL_SIGMA,
  applySeasonSoftReset,
  computeDisplayElo,
  computeLevel,
  computePartyMatchmakingElo,
  createInitialSkill,
  updateTeamMatchRatings,
} from "../index.js";

describe("@rlrc/rating", () => {
  it("starts fresh players at baseline mu/sigma and 1000 display Elo", () => {
    const fresh = createInitialSkill();
    expect(fresh.mu).toBeCloseTo(INITIAL_MU, 5);
    expect(fresh.sigma).toBeCloseTo(INITIAL_SIGMA, 5);
    expect(computeDisplayElo(fresh.mu)).toBe(1000);
    expect(computeLevel(1000)).toBe(4);
  });

  it("updates winners upward and losers downward using pure win/loss", () => {
    const p1 = createInitialSkill();
    const p2 = createInitialSkill();
    const p3 = createInitialSkill();
    const p4 = createInitialSkill();

    const updated = updateTeamMatchRatings([p1, p2], [p3, p4], "blue");
    expect(updated.blue[0]!.mu).toBeGreaterThan(p1.mu);
    expect(updated.orange[0]!.mu).toBeLessThan(p3.mu);
    expect(updated.blue[0]!.sigma).toBeLessThan(p1.sigma);
  });

  it("enforces high-MMR Duo matchmaking rule", () => {
    expect(computePartyMatchmakingElo([980, 1850])).toBe(1850);
  });

  it("applies 3-month season soft reset toward baseline with higher sigma", () => {
    const veteran = { mu: 45, sigma: 2.2 };
    const reset = applySeasonSoftReset(veteran);
    expect(reset.mu).toBeLessThan(veteran.mu);
    expect(reset.mu).toBeGreaterThan(INITIAL_MU);
    expect(reset.sigma).toBeGreaterThan(veteran.sigma);
    expect(reset.sigma).toBeLessThanOrEqual(INITIAL_SIGMA);
  });
});
