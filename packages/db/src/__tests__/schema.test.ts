import { getTableName } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import {
  adCampaigns,
  auditLogs,
  authSessions,
  avoidList,
  bans,
  deviceFingerprints,
  disputes,
  friendships,
  linkedAccounts,
  lobbyMessages,
  matches,
  matchPlayers,
  matchReplays,
  missions,
  playerRatings,
  pointLedger,
  regionFlags,
  rewardRedemptions,
  seasons,
  users,
  voiceReports,
} from "../schema.js";

describe("@rlrc/db schema", () => {
  it("defines all 21 planned RLRC tables", () => {
    const tables = [
      users,
      authSessions,
      linkedAccounts,
      deviceFingerprints,
      bans,
      friendships,
      avoidList,
      lobbyMessages,
      regionFlags,
      seasons,
      playerRatings,
      matches,
      matchPlayers,
      matchReplays,
      disputes,
      pointLedger,
      missions,
      rewardRedemptions,
      voiceReports,
      adCampaigns,
      auditLogs,
    ];
    const names = tables.map((t) => getTableName(t));
    expect(names).toHaveLength(21);
    expect(new Set(names).size).toBe(21);
  });

  it("enforces mandatory reason on audit_logs and forgery flag on match_replays", () => {
    expect(auditLogs.reason.notNull).toBe(true);
    expect(matchReplays.forgerySuspected.notNull).toBe(true);
    expect(seasons.prizePoolUsdCap.default).toBe(15000);
    expect(seasons.minMatchesForRewards.default).toBe(30);
  });
});
