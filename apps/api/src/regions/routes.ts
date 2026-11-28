import { regionFlags, type DbClient } from "@rlrc/db";
import {
  LAUNCH_ACTIVE_REGIONS,
  RegionCodeSchema,
  type RegionCode,
  type RegionStatusDto,
} from "@rlrc/shared-types";
import { eq, sql } from "drizzle-orm";
import type { FastifyInstance } from "fastify";
import type { MatchmakingCoordinator } from "../matchmaking/engine.js";

const ALL_REGIONS: readonly RegionCode[] = [
  "EU",
  "NA-E",
  "NA-W",
  "ME",
  "SAM",
  "OCE",
];

export async function ensureRegionFlagsSeeded(db: DbClient): Promise<void> {
  const values = ALL_REGIONS.map((region) => ({
    region,
    enabled: LAUNCH_ACTIVE_REGIONS.includes(region),
    waitlistCount: 0,
  }));

  await db
    .insert(regionFlags)
    .values(values)
    .onConflictDoNothing({ target: regionFlags.region });
}

export function registerRegionRoutes(
  app: FastifyInstance,
  db: DbClient | null,
  coordinator: MatchmakingCoordinator
): void {
  /**
   * Lightweight zero-DB regional RTT ping probe endpoint.
   * Clients measure real round-trip latency against this endpoint.
   */
  app.get("/api/v1/regions/ping", async (req, reply) => {
    const query = req.query as Record<string, string | undefined> | undefined;
    const parsedRegion = RegionCodeSchema.safeParse(query?.["region"] ?? "EU");
    reply.header("Cache-Control", "no-store");
    return {
      region: parsedRegion.success ? parsedRegion.data : "EU",
      serverTs: Date.now(),
    };
  });

  app.get("/api/v1/regions", async () => {
    const counts = coordinator.getQueueCounts();
    const queuedFor = (region: RegionCode, mode: "2v2" | "3v3"): number =>
      counts.find((c) => c.region === region && c.mode === mode)
        ?.playersInQueue ?? 0;

    if (!db) {
      const fallback: RegionStatusDto[] = ALL_REGIONS.map((region) => ({
        region,
        enabled: LAUNCH_ACTIVE_REGIONS.includes(region),
        waitlistCount: 0,
        queued2v2: queuedFor(region, "2v2"),
        queued3v3: queuedFor(region, "3v3"),
      }));
      return { regions: fallback };
    }

    await ensureRegionFlagsSeeded(db);
    const rows = await db.select().from(regionFlags);
    const byRegion = new Map(rows.map((r) => [r.region, r]));

    const regions: RegionStatusDto[] = ALL_REGIONS.map((region) => {
      const row = byRegion.get(region);
      return {
        region,
        enabled: row?.enabled ?? LAUNCH_ACTIVE_REGIONS.includes(region),
        waitlistCount: row?.waitlistCount ?? 0,
        queued2v2: queuedFor(region, "2v2"),
        queued3v3: queuedFor(region, "3v3"),
      };
    });

    return { regions };
  });

  app.post("/api/v1/regions/:region/waitlist", async (req, reply) => {
    if (!db) {
      return reply.code(503).send({
        code: "DATABASE_NOT_CONFIGURED",
        message: "PostgreSQL database is not configured",
      });
    }

    const params = req.params as { region?: string };
    const parsedRegion = RegionCodeSchema.safeParse(params.region);
    if (!parsedRegion.success) {
      return reply.code(400).send({
        code: "INVALID_REGION",
        message: "Unsupported region code",
      });
    }

    await ensureRegionFlagsSeeded(db);
    const [updated] = await db
      .update(regionFlags)
      .set({
        waitlistCount: sql`${regionFlags.waitlistCount} + 1`,
        updatedAt: new Date(),
      })
      .where(eq(regionFlags.region, parsedRegion.data))
      .returning();

    return {
      region: parsedRegion.data,
      enabled: updated?.enabled ?? false,
      waitlistCount: updated?.waitlistCount ?? 1,
    };
  });
}
