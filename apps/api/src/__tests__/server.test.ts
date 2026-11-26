import { HealthResponseSchema } from "@rlrc/shared-types";
import { describe, expect, it } from "vitest";
import { loadConfig } from "../config.js";
import { buildServer } from "../server.js";

describe("@rlrc/api server skeleton", () => {
  it("returns valid health payload and reflects maintenance mode", async () => {
    const config = loadConfig({});
    const { app, state } = await buildServer(config);

    const res1 = await app.inject({ method: "GET", url: "/health" });
    expect(res1.statusCode).toBe(200);
    const body1 = HealthResponseSchema.parse(res1.json());
    expect(body1.status).toBe("ok");
    expect(body1.maintenanceMode).toBe(false);

    state.maintenanceMode = true;
    const res2 = await app.inject({ method: "GET", url: "/health" });
    const body2 = HealthResponseSchema.parse(res2.json());
    expect(body2.status).toBe("maintenance");
    expect(body2.maintenanceMode).toBe(true);

    await app.close();
  });

  it("exposes brand metadata and cold-start active regions", async () => {
    const config = loadConfig({});
    const { app } = await buildServer(config);

    const res = await app.inject({ method: "GET", url: "/api/v1/meta" });
    expect(res.statusCode).toBe(200);
    const json = res.json() as {
      brand: { appName: string };
      activeRegions: string[];
    };
    expect(json.brand.appName).toBe("RLRC");
    expect(json.activeRegions).toEqual(["EU", "NA-E"]);

    await app.close();
  });
});
