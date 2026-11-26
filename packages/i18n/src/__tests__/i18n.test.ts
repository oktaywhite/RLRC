import { describe, expect, it } from "vitest";
import { createI18nInstance, enUS, trTR } from "../index.js";

function collectLeafKeys(obj: Record<string, unknown>, prefix = ""): string[] {
  const keys: string[] = [];
  for (const [k, v] of Object.entries(obj)) {
    const next = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === "object" && !Array.isArray(v)) {
      keys.push(...collectLeafKeys(v as Record<string, unknown>, next));
    } else {
      keys.push(next);
    }
  }
  return keys.sort();
}

describe("@rlrc/i18n", () => {
  it("maintains strict key parity between en-US and tr-TR", () => {
    const enKeys = collectLeafKeys(enUS as unknown as Record<string, unknown>);
    const trKeys = collectLeafKeys(trTR as unknown as Record<string, unknown>);
    expect(trKeys).toEqual(enKeys);
  });

  it("contains zero forbidden publisher trademarks or UI emojis", () => {
    const serialized = JSON.stringify({ enUS, trTR }).toLowerCase();
    const forbidden = ["psyonix", "epic games", "rlcs", "octane", "fennec"];
    for (const term of forbidden) {
      expect(serialized).not.toContain(term);
    }
    const emojiPattern = /\p{Extended_Pictographic}/u;
    expect(emojiPattern.test(serialized)).toBe(false);
  });

  it("translates keys cleanly in both locales", () => {
    const en = createI18nInstance("en-US");
    const tr = createI18nInstance("tr-TR");
    expect(en.t("nav.play")).toBe("Play");
    expect(tr.t("nav.play")).toBe("Oyna");
  });
});
