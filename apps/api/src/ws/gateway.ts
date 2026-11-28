import {
  LAUNCH_ACTIVE_REGIONS,
  WsClientEventSchema,
  type LobbyChatChannel,
  type PresenceStatus,
  type RegionCode,
  type WsServerEvent,
} from "@rlrc/shared-types";
import type { FastifyInstance } from "fastify";
import type { Redis } from "ioredis";
import { verifyAccessToken } from "../auth/crypto.js";
import type { ApiConfig } from "../config.js";

export interface MinimalWebSocket {
  readyState: number;
  send(data: string): void;
  close(code?: number, reason?: string): void;
  on(event: "message", listener: (data: Buffer | string) => void): void;
  on(event: "close", listener: () => void): void;
  on(event: "error", listener: (err: Error) => void): void;
}

export interface HydrationProvider {
  getHydrationPayload(userId: string | null): Promise<WsServerEvent>;
  handleWsLobbyChat(
    userId: string,
    matchId: string,
    channel: LobbyChatChannel,
    body: string
  ): Promise<void>;
  getActiveRegions(): Promise<RegionCode[]>;
  onUserConnected?(userId: string): void;
  onUserDisconnected?(userId: string): void;
}

const WS_OPEN = 1;
const PRESENCE_KEY_PREFIX = "rlrc:presence:";
const HYDRATION_KEY_PREFIX = "rlrc:hydration:";
const PRESENCE_TTL_SECONDS = 300;
const HYDRATION_TTL_SECONDS = 3600;

export class WsGateway {
  private readonly userSockets = new Map<string, Set<MinimalWebSocket>>();
  private readonly allSockets = new Set<MinimalWebSocket>();
  private readonly userStatusOverrides = new Map<string, PresenceStatus>();
  private readonly inMemoryHydration = new Map<string, string>();
  private hydrationProvider: HydrationProvider | null = null;

  constructor(
    private readonly redis: Redis | null,
    private readonly getMaintenanceMode: () => boolean
  ) {}

  setHydrationProvider(provider: HydrationProvider): void {
    this.hydrationProvider = provider;
  }

  private isRedisReady(): boolean {
    return this.redis !== null && this.redis.status === "ready";
  }

  registerConnection(userId: string | null, socket: MinimalWebSocket): void {
    this.allSockets.add(socket);
    if (userId) {
      let set = this.userSockets.get(userId);
      const wasOffline = !set || set.size === 0;
      if (!set) {
        set = new Set();
        this.userSockets.set(userId, set);
      }
      set.add(socket);

      this.hydrationProvider?.onUserConnected?.(userId);

      if (wasOffline) {
        const effective = this.getUserPresence(userId);
        void this.persistPresence(userId, effective);
        this.broadcastAll({
          type: "presence_updated",
          userId,
          presence: effective,
        });
      }
    }
  }

  unregisterConnection(userId: string | null, socket: MinimalWebSocket): void {
    this.allSockets.delete(socket);
    if (!userId) return;

    const set = this.userSockets.get(userId);
    if (!set) return;
    set.delete(socket);
    if (set.size === 0) {
      this.userSockets.delete(userId);
      this.hydrationProvider?.onUserDisconnected?.(userId);
      const effective = this.getUserPresence(userId);
      void this.persistPresence(userId, effective);
      this.broadcastAll({
        type: "presence_updated",
        userId,
        presence: effective,
      });
    }
  }

  hasActiveConnection(userId: string): boolean {
    const sockets = this.userSockets.get(userId);
    return Boolean(sockets && sockets.size > 0);
  }

  setUserActivityStatus(userId: string, status: PresenceStatus | null): void {
    if (status === null || status === "online" || status === "offline") {
      this.userStatusOverrides.delete(userId);
    } else {
      this.userStatusOverrides.set(userId, status);
    }
    const effective = this.getUserPresence(userId);
    void this.persistPresence(userId, effective);
    this.broadcastAll({
      type: "presence_updated",
      userId,
      presence: effective,
    });
  }

  getUserPresence(userId: string): PresenceStatus {
    const override = this.userStatusOverrides.get(userId);
    if (override) return override;
    const sockets = this.userSockets.get(userId);
    if (sockets && sockets.size > 0) {
      return "online";
    }
    return "offline";
  }

  async persistHydrationSnapshot(
    userId: string,
    payload: Record<string, unknown>
  ): Promise<void> {
    const serialized = JSON.stringify(payload);
    this.inMemoryHydration.set(userId, serialized);
    if (this.isRedisReady() && this.redis) {
      await this.redis
        .set(
          `${HYDRATION_KEY_PREFIX}${userId}`,
          serialized,
          "EX",
          HYDRATION_TTL_SECONDS
        )
        .catch(() => undefined);
    }
  }

  async readHydrationSnapshot(
    userId: string
  ): Promise<Record<string, unknown> | null> {
    if (this.isRedisReady() && this.redis) {
      const fromRedis = await this.redis
        .get(`${HYDRATION_KEY_PREFIX}${userId}`)
        .catch(() => null);
      if (fromRedis) {
        try {
          return JSON.parse(fromRedis) as Record<string, unknown>;
        } catch {
          return null;
        }
      }
    }
    const local = this.inMemoryHydration.get(userId);
    if (!local) return null;
    try {
      return JSON.parse(local) as Record<string, unknown>;
    } catch {
      return null;
    }
  }

  private async persistPresence(
    userId: string,
    presence: PresenceStatus
  ): Promise<void> {
    if (!this.isRedisReady() || !this.redis) return;
    if (presence === "offline") {
      await this.redis
        .del(`${PRESENCE_KEY_PREFIX}${userId}`)
        .catch(() => undefined);
      return;
    }
    await this.redis
      .set(
        `${PRESENCE_KEY_PREFIX}${userId}`,
        presence,
        "EX",
        PRESENCE_TTL_SECONDS
      )
      .catch(() => undefined);
  }

  sendToSocket(socket: MinimalWebSocket, event: WsServerEvent): void {
    if (socket.readyState !== WS_OPEN) return;
    try {
      socket.send(JSON.stringify(event));
    } catch {
      // Ignore broken pipes; close handler cleans up
    }
  }

  sendToUser(userId: string, event: WsServerEvent): void {
    const sockets = this.userSockets.get(userId);
    if (!sockets) return;
    const payload = JSON.stringify(event);
    for (const sock of sockets) {
      if (sock.readyState === WS_OPEN) {
        try {
          sock.send(payload);
        } catch {
          // Ignore send errors on closing sockets
        }
      }
    }
  }

  broadcastToUsers(userIds: readonly string[], event: WsServerEvent): void {
    const unique = new Set(userIds);
    for (const userId of unique) {
      this.sendToUser(userId, event);
    }
  }

  broadcastAll(event: WsServerEvent): void {
    const payload = JSON.stringify(event);
    for (const sock of this.allSockets) {
      if (sock.readyState === WS_OPEN) {
        try {
          sock.send(payload);
        } catch {
          // Ignore
        }
      }
    }
  }

  /**
   * Graceful shutdown drain: notifies connected clients of maintenance/restart
   * and closes sockets cleanly with code 1001 (Going Away) so auto-reconnect triggers.
   */
  gracefulDrain(message: string): void {
    this.broadcastAll({
      type: "maintenance_notice",
      enabled: true,
      message,
    });
    for (const sock of [...this.allSockets]) {
      try {
        sock.close(1001, "Server draining for maintenance");
      } catch {
        // Ignore already-closed sockets
      }
    }
    this.allSockets.clear();
    this.userSockets.clear();
  }

  getConnectedUserCount(): number {
    return this.userSockets.size;
  }

  async buildDefaultHydration(): Promise<WsServerEvent> {
    const activeRegions = this.hydrationProvider
      ? await this.hydrationProvider.getActiveRegions()
      : [...LAUNCH_ACTIVE_REGIONS];

    return {
      type: "hydrated",
      maintenanceMode: this.getMaintenanceMode(),
      activeRegions,
      queueState: "idle",
      party: null,
      queueTicket: null,
      readyCheck: null,
      activeMatch: null,
      queueCounts: [],
    };
  }
}

export function registerWsGateway(
  app: FastifyInstance,
  config: ApiConfig,
  gateway: WsGateway,
  getProvider: () => HydrationProvider | null
): void {
  app.get("/ws", { websocket: true }, (rawSocket, req) => {
    const socket = rawSocket as unknown as MinimalWebSocket;
    const query = req.query as Record<string, string | undefined> | undefined;
    const authHeader = req.headers.authorization;
    const bearerToken =
      typeof authHeader === "string" && authHeader.startsWith("Bearer ")
        ? authHeader.slice(7).trim()
        : null;
    const rawToken = query?.["token"] ?? bearerToken;

    let authenticatedUserId: string | null = null;
    let authResolved = false;

    const authPromise = (async () => {
      if (rawToken) {
        const claims = await verifyAccessToken(
          rawToken,
          config.JWT_ACCESS_SECRET
        );
        if (claims) {
          authenticatedUserId = claims.sub;
        }
      }
      authResolved = true;
      gateway.registerConnection(authenticatedUserId, socket);
    })();

    socket.on("close", () => {
      gateway.unregisterConnection(authenticatedUserId, socket);
    });

    socket.on("error", () => {
      gateway.unregisterConnection(authenticatedUserId, socket);
    });

    socket.on("message", (rawMessage: Buffer | string) => {
      void (async () => {
        if (!authResolved) {
          await authPromise;
        }
        try {
          const text =
            typeof rawMessage === "string"
              ? rawMessage
              : rawMessage.toString("utf8");
          const parsed = WsClientEventSchema.safeParse(JSON.parse(text));

          if (!parsed.success) {
            gateway.sendToSocket(socket, {
              type: "error",
              code: "INVALID_EVENT",
              message: "Malformed WebSocket payload",
            });
            return;
          }

          if (parsed.data.type === "ping") {
            gateway.sendToSocket(socket, {
              type: "pong",
              ts: parsed.data.ts,
              serverTs: Date.now(),
            });
            return;
          }

          if (parsed.data.type === "hydrate_request") {
            const provider = getProvider();
            const event = provider
              ? await provider.getHydrationPayload(authenticatedUserId)
              : await gateway.buildDefaultHydration();
            gateway.sendToSocket(socket, event);
            return;
          }

          if (parsed.data.type === "lobby_chat_send") {
            if (!authenticatedUserId) {
              gateway.sendToSocket(socket, {
                type: "error",
                code: "UNAUTHORIZED",
                message: "Authentication required for lobby chat",
              });
              return;
            }
            const provider = getProvider();
            if (!provider) {
              gateway.sendToSocket(socket, {
                type: "error",
                code: "SERVICE_UNAVAILABLE",
                message: "Matchmaking coordinator unavailable",
              });
              return;
            }
            try {
              await provider.handleWsLobbyChat(
                authenticatedUserId,
                parsed.data.matchId,
                parsed.data.channel,
                parsed.data.body
              );
            } catch (err) {
              gateway.sendToSocket(socket, {
                type: "error",
                code: "LOBBY_CHAT_FAILED",
                message:
                  err instanceof Error
                    ? err.message
                    : "Failed to send lobby chat message",
              });
            }
          }
        } catch {
          gateway.sendToSocket(socket, {
            type: "error",
            code: "INVALID_JSON",
            message: "Could not parse WebSocket JSON message",
          });
        }
      })();
    });
  });
}
