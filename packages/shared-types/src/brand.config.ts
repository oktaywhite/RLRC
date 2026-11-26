/**
 * Single source of truth for platform branding.
 * Replace placeholder values here before commercial launch.
 * Never use trademarked game/publisher names (Psyonix, Epic Games, RLCS, etc.).
 */
export interface BrandConfig {
  readonly appName: string;
  readonly shortName: string;
  readonly monogramLetter: string;
  readonly appId: string;
  readonly packageScope: string;
  readonly domain: string;
  readonly supportEmail: string;
  readonly taglineKey: string;
  readonly disclaimerKey: string;
}

export const BRAND_CONFIG: BrandConfig = {
  appName: "RLRC",
  shortName: "RLRC",
  monogramLetter: "R",
  appId: "gg.rlrc.desktop",
  packageScope: "@rlrc",
  domain: "rlrc.local",
  supportEmail: "support@rlrc.local",
  taglineKey: "brand.tagline",
  disclaimerKey: "brand.legalDisclaimer",
} as const;
