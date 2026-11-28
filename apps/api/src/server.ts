import cors from "@fastify/cors";
import websocket from "@fastify/websocket";
import { createDbClient, createDbPool, type DbClient } from "@rlrc/db";
import {
  BRAND_CONFIG,
  HealthResponseSchema,
  LAUNCH_ACTIVE_REGIONS,
  THEMES,
} from "@rlrc/shared-types";
import Fastify, { type FastifyInstance } from "fastify";
import { Redis } from "ioredis";
import { registerAdminRoutes } from "./admin/routes.js";
import { registerAuthRoutes } from "./auth/routes.js";
import type { ApiConfig } from "./config.js";
import { MatchmakingCoordinator } from "./matchmaking/engine.js";
import { registerMatchmakingRoutes } from "./matchmaking/routes.js";
import { registerRegionRoutes } from "./regions/routes.js";
import { registerSecurityRoutes } from "./security/routes.js";
import { registerSocialRoutes } from "./social/routes.js";
import { registerWsGateway, WsGateway } from "./ws/gateway.js";

export type PgPool = ReturnType<typeof createDbPool>;

export interface ServerState {
  maintenanceMode: boolean;
}

export interface BuildServerResult {
  app: FastifyInstance;
  state: ServerState;
  redis: Redis | null;
  db: DbClient | null;
  pgPool: PgPool | null;
  wsGateway: WsGateway;
  coordinator: MatchmakingCoordinator;
}

export async function buildServer(
  config: ApiConfig,
  options?: { enableLogger?: boolean }
): Promise<BuildServerResult> {
  const app = Fastify({
    logger: options?.enableLogger ?? false,
  });

  const state: ServerState = {
    maintenanceMode: false,
  };

  let redis: Redis | null = null;
  if (config.REDIS_URL) {
    redis = new Redis(config.REDIS_URL, {
      lazyConnect: true,
      maxRetriesPerRequest: 1,
      enableOfflineQueue: false,
    });
    redis.on("error", (err) => {
      app.log.warn({ err }, "Redis connection unavailable");
    });
  }

  let pgPool: PgPool | null = null;
  let db: DbClient | null = null;
  if (config.DATABASE_URL) {
    pgPool = createDbPool(config.DATABASE_URL);
    db = createDbClient(pgPool);
  }

  const allowedOrigins = config.API_CORS_ORIGINS.split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

  await app.register(cors, {
    origin: allowedOrigins,
    credentials: true,
  });

  await app.register(websocket);

  const wsGateway = new WsGateway(redis, () => state.maintenanceMode);
  const coordinator = new MatchmakingCoordinator(
    config,
    db,
    wsGateway,
    () => state.maintenanceMode,
    { enableBackgroundTicker: config.NODE_ENV !== "test" }
  );

  registerAuthRoutes(app, config, db);
  registerSecurityRoutes(app, config, db);
  registerRegionRoutes(app, db, coordinator);
  registerSocialRoutes(app, config, db, wsGateway);
  registerMatchmakingRoutes(app, config, coordinator);
  registerAdminRoutes(app, config, db, state, wsGateway, coordinator);
  registerWsGateway(app, config, wsGateway, () => coordinator);

  app.get("/health", async () => {
    let redisStatus: "connected" | "disconnected" | "not_configured" =
      "not_configured";

    if (redis) {
      redisStatus = redis.status === "ready" ? "connected" : "disconnected";
    }

    let dbStatus: "connected" | "disconnected" | "not_configured" =
      "not_configured";
    if (pgPool) {
      try {
        await pgPool.query("SELECT 1");
        dbStatus = "connected";
      } catch {
        dbStatus = "disconnected";
      }
    }

    const payload = HealthResponseSchema.parse({
      status: state.maintenanceMode ? "maintenance" : "ok",
      service: `${BRAND_CONFIG.shortName.toLowerCase()}-api`,
      version: "0.1.0",
      timestamp: new Date().toISOString(),
      maintenanceMode: state.maintenanceMode,
      dependencies: {
        redis: redisStatus,
        database: dbStatus,
      },
    });

    return payload;
  });

  app.get("/api/v1/meta", async () => ({
    brand: BRAND_CONFIG,
    activeRegions: await coordinator.getActiveRegions().catch(() => [...LAUNCH_ACTIVE_REGIONS]),
    themes: THEMES,
    maintenanceMode: state.maintenanceMode,
  }));

  app.addHook("onClose", async () => {
    coordinator.shutdown();
    wsGateway.gracefulDrain("Server shutting down");
    if (redis) {
      redis.disconnect();
    }
    if (pgPool) {
      await pgPool.end();
    }
  });

  return { app, state, redis, db, pgPool, wsGateway, coordinator };
}
