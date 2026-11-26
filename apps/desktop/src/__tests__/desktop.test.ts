import { BRAND_CONFIG, THEMES } from "@rlrc/shared-types";
import { describe, expect, it } from "vitest";

describe("@rlrc/desktop configuration", () => {
  it("uses centralized brand config and 6 accessible themes", () => {
    expect(BRAND_CONFIG.appName).toBe("RLRC");
    expect(THEMES).toHaveLength(6);
  });
});
