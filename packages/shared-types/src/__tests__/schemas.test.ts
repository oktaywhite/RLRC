import { describe, expect, it } from "vitest";
import {
  BRAND_CONFIG,
  DEFAULT_THEME_ID,
  HealthResponseSchema,
  LAUNCH_ACTIVE_REGIONS,
  THEMES,
  WsServerEventSchema,
} from "../index.js";

describe("@rlrc/shared-types", () => {
  it("exports single-source brand configuration without trademarked terms", () => {
    expect(BRAND_CONFIG.appName).toBe("RLRC");
    expect(BRAND_CONFIG.appId).toBe("gg.rlrc.desktop");
    const forbidden = ["psyonix", "epic games", "rlcs", "octane", "fennec"];
    for (const term of forbidden) {
      expect(BRAND_CONFIG.appName.toLowerCase()).not.toContain(term);
    }
  });

  it("defines 5 dark debug palettes and 1 WCAG AA light palette", () => {
    const dark = THEMES.filter((t) => t.mode === "dark");
    const light = THEMES.filter((t) => t.mode === "light");
    expect(dark).toHaveLength(5);
    expect(light).toHaveLength(1);
    expect(DEFAULT_THEME_ID).toBe("obsidian-matte");
  });

  it("activates only EU and NA-E at cold-start launch", () => {
    expect(LAUNCH_ACTIVE_REGIONS).toEqual(["EU", "NA-E"]);
  });

  it("validates health and WebSocket hydration payloads", () => {
    const health = HealthResponseSchema.parse({
      status: "ok",
      service: "rlrc-api",
      version: "0.1.0",
      timestamp: new Date().toISOString(),
      maintenanceMode: false,
      dependencies: {
        redis: "not_configured",
        database: "not_configured",
      },
    });
    expect(health.status).toBe("ok");

    const wsEvent = WsServerEventSchema.parse({
      type: "hydrated",
      maintenanceMode: false,
      activeRegions: ["EU", "NA-E"],
      queueState: "idle",
    });
    expect(wsEvent.type).toBe("hydrated");
  });
});
