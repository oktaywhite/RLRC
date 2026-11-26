import { z } from "zod";

export const ThemeIdSchema = z.enum([
  "obsidian-matte",
  "carbon-lime",
  "royal-indigo",
  "carbon-orange",
  "monochrome-crimson",
  "warm-alabaster",
]);

export type ThemeId = z.infer<typeof ThemeIdSchema>;

export interface ThemeMeta {
  readonly id: ThemeId;
  readonly mode: "dark" | "light";
  readonly labelKey: string;
  readonly swatchBg: string;
  readonly swatchAccent: string;
  readonly swatchSecondary: string;
}

export const DEFAULT_THEME_ID: ThemeId = "obsidian-matte";

export const THEMES: readonly ThemeMeta[] = [
  {
    id: "obsidian-matte",
    mode: "dark",
    labelKey: "themes.obsidianMatte",
    swatchBg: "#111113",
    swatchAccent: "#ECECEC",
    swatchSecondary: "#7C98B3",
  },
  {
    id: "carbon-lime",
    mode: "dark",
    labelKey: "themes.carbonLime",
    swatchBg: "#0B0D12",
    swatchAccent: "#B8FF2C",
    swatchSecondary: "#25B6FF",
  },
  {
    id: "royal-indigo",
    mode: "dark",
    labelKey: "themes.royalIndigo",
    swatchBg: "#0B0E17",
    swatchAccent: "#6E56CF",
    swatchSecondary: "#F5B82E",
  },
  {
    id: "carbon-orange",
    mode: "dark",
    labelKey: "themes.carbonOrange",
    swatchBg: "#0B0D12",
    swatchAccent: "#FF5A1F",
    swatchSecondary: "#25B6FF",
  },
  {
    id: "monochrome-crimson",
    mode: "dark",
    labelKey: "themes.monochromeCrimson",
    swatchBg: "#0A0A0C",
    swatchAccent: "#FF2E4C",
    swatchSecondary: "#FFFFFF",
  },
  {
    id: "warm-alabaster",
    mode: "light",
    labelKey: "themes.warmAlabaster",
    swatchBg: "#F7F7F5",
    swatchAccent: "#18181B",
    swatchSecondary: "#4A6B82",
  },
] as const;
