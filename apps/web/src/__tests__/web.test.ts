import { BRAND_CONFIG, LAUNCH_ACTIVE_REGIONS } from "@rlrc/shared-types";
import { describe, expect, it } from "vitest";

describe("@rlrc/web configuration", () => {
  it("binds single-source brand config and cold-start launch regions", () => {
    expect(BRAND_CONFIG.appName).toBe("RLRC");
    expect(LAUNCH_ACTIVE_REGIONS).toEqual(["EU", "NA-E"]);
  });
});
