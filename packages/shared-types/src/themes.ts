import { z } from "zod";

export const ThemeIdSchema = z.enum([
  "carbon-lime",
  "royal-indigo",
  "carbon-orange",
  "obsidian-volt",
  "monochrome-crimson",
  "precision-light",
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

export const DEFAULT_THEME_ID: ThemeId = "carbon-lime";

export const THEMES: readonly ThemeMeta[] = [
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
    id: "obsidian-volt",
    mode: "dark",
    labelKey: "themes.obsidianVolt",
    swatchBg: "#090A0F",
    swatchAccent: "#D4FF00",
    swatchSecondary: "#00E599",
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
    id: "precision-light",
    mode: "light",
    labelKey: "themes.precisionLight",
    swatchBg: "#F6F7FA",
    swatchAccent: "#1D4ED8",
    swatchSecondary: "#0F172A",
  },
] as const;
