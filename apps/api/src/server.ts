import cors from "@fastify/cors";
import websocket from "@fastify/websocket";
import {
  BRAND_CONFIG,
  HealthResponseSchema,
  LAUNCH_ACTIVE_REGIONS,
  THEMES,
  WsClientEventSchema,
  type WsServerEvent,
} from "@rlrc/shared-types";
import Fastify, { type FastifyInstance } from "fastify";
import { Redis } from "ioredis";
import type { ApiConfig } from "./config.js";

export interface ServerState {
  maintenanceMode: boolean;
}

export interface BuildServerResult {
  app: FastifyInstance;
  state: ServerState;
  redis: Redis | null;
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

  const allowedOrigins = config.API_CORS_ORIGINS.split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

  await app.register(cors, {
    origin: allowedOrigins,
    credentials: true,
  });

  await app.register(websocket);

  app.get("/health", async () => {
    let redisStatus: "connected" | "disconnected" | "not_configured" =
      "not_configured";

    if (redis) {
      redisStatus = redis.status === "ready" ? "connected" : "disconnected";
    }

    const dbStatus: "connected" | "disconnected" | "not_configured" =
      config.DATABASE_URL ? "disconnected" : "not_configured";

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
    activeRegions: LAUNCH_ACTIVE_REGIONS,
    themes: THEMES,
    maintenanceMode: state.maintenanceMode,
  }));

  app.get("/ws", { websocket: true }, (socket) => {
    const sendEvent = (event: WsServerEvent) => {
      socket.send(JSON.stringify(event));
    };

    socket.on("message", (rawMessage: Buffer) => {
      try {
        const parsed = WsClientEventSchema.safeParse(
          JSON.parse(rawMessage.toString("utf8"))
        );

        if (!parsed.success) {
          sendEvent({
            type: "error",
            code: "INVALID_EVENT",
            message: "Malformed WebSocket payload",
          });
          return;
        }

        if (parsed.data.type === "ping") {
          sendEvent({
            type: "pong",
            ts: parsed.data.ts,
            serverTs: Date.now(),
          });
          return;
        }

        if (parsed.data.type === "hydrate_request") {
          sendEvent({
            type: "hydrated",
            maintenanceMode: state.maintenanceMode,
            activeRegions: [...LAUNCH_ACTIVE_REGIONS],
            queueState: "idle",
          });
        }
      } catch {
        sendEvent({
          type: "error",
          code: "INVALID_JSON",
          message: "Could not parse WebSocket JSON message",
        });
      }
    });
  });

  app.addHook("onClose", async () => {
    if (redis) {
      redis.disconnect();
    }
  });

  return { app, state, redis };
}
