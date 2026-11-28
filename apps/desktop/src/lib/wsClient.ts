import {
  WsServerEventSchema,
  type WsClientEvent,
  type WsServerEvent,
} from "@rlrc/shared-types";

const API_BASE_URL =
  (import.meta.env["VITE_API_URL"] as string | undefined) ??
  "http://localhost:4000";

function buildWsUrl(accessToken: string | null): string {
  const url = new URL(API_BASE_URL);
  url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
  url.pathname = "/ws";
  if (accessToken) {
    url.searchParams.set("token", accessToken);
  }
  return url.toString();
}

export type WsConnectionState = "disconnected" | "connecting" | "connected";

export class ReconnectingWsClient {
  private socket: WebSocket | null = null;
  private reconnectTimer: number | null = null;
  private pingTimer: number | null = null;
  private attempt = 0;
  private stopped = false;

  constructor(
    private readonly accessToken: string | null,
    private readonly onEvent: (event: WsServerEvent) => void,
    private readonly onStateChange: (state: WsConnectionState) => void
  ) {}

  start(): void {
    this.stopped = false;
    this.connect();
  }

  stop(): void {
    this.stopped = true;
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.pingTimer !== null) {
      window.clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
    if (this.socket) {
      this.socket.close(1000, "Client disconnecting");
      this.socket = null;
    }
    this.onStateChange("disconnected");
  }

  send(event: WsClientEvent): boolean {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN) {
      return false;
    }
    this.socket.send(JSON.stringify(event));
    return true;
  }

  private connect(): void {
    if (this.stopped) return;
    this.onStateChange("connecting");

    const ws = new WebSocket(buildWsUrl(this.accessToken));
    this.socket = ws;

    ws.onopen = () => {
      if (this.stopped) {
        ws.close();
        return;
      }
      this.attempt = 0;
      this.onStateChange("connected");
      // Always hydrate full authoritative state immediately upon (re)connect
      this.send({ type: "hydrate_request" });

      if (this.pingTimer !== null) {
        window.clearInterval(this.pingTimer);
      }
      this.pingTimer = window.setInterval(() => {
        this.send({ type: "ping", ts: Date.now() });
      }, 20_000);
    };

    ws.onmessage = (evt) => {
      if (typeof evt.data !== "string") return;
      try {
        const parsed = WsServerEventSchema.safeParse(JSON.parse(evt.data));
        if (parsed.success) {
          this.onEvent(parsed.data);
        }
      } catch {
        // Ignore malformed server payload
      }
    };

    ws.onerror = () => {
      // onclose handles backoff reconnect cleanly
    };

    ws.onclose = () => {
      if (this.pingTimer !== null) {
        window.clearInterval(this.pingTimer);
        this.pingTimer = null;
      }
      this.socket = null;
      if (this.stopped) return;

      this.onStateChange("disconnected");
      // Exponential backoff: 1s -> 2s -> 4s -> 8s -> max 15s
      const delayMs = Math.min(15_000, 1_000 * Math.pow(2, this.attempt));
      this.attempt += 1;
      this.reconnectTimer = window.setTimeout(() => {
        this.connect();
      }, delayMs);
    };
  }
}
