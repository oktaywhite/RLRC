import type { NetworkRiskLevel } from "@rlrc/shared-types";

export interface NetworkRiskAssessment {
  risk: NetworkRiskLevel;
  blockEntry: boolean;
  /**
   * GEMINI.md §3.3 invariant: IP address alone NEVER triggers an automatic ban
   * (protects CGNAT, university dorms, and internet cafes).
   */
  autoBan: false;
  flagForModReview: boolean;
  reason: string | null;
}

/**
 * Curated well-known hosting/datacenter ASNs (extensible via BLOCKED_DATACENTER_ASNS env).
 * Never auto-bans users; blocks VPN/datacenter tunnel usage at signup/queue entry.
 */
export const DEFAULT_BLOCKED_DATACENTER_ASNS: readonly number[] = [
  14061, // DigitalOcean
  16509, // Amazon AWS
  14618, // Amazon AWS
  15169, // Google Cloud
  24940, // Hetzner
  16276, // OVHcloud
  20473, // Vultr / Choopa
  63949, // Akamai / Linode
  9009, // M247 (common commercial VPN exit)
  212238, // Datacamp Limited (common VPN exit)
];

export function normalizeIpAddress(rawIp: string | undefined | null): string {
  if (!rawIp) return "";
  const trimmed = rawIp.trim();
  if (trimmed.startsWith("::ffff:")) {
    return trimmed.slice("::ffff:".length);
  }
  return trimmed;
}

export function ipv4ToUint32(ip: string): number | null {
  const parts = ip.split(".");
  if (parts.length !== 4) return null;
  let value = 0;
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const octet = Number.parseInt(part, 10);
    if (octet < 0 || octet > 255) return null;
    value = ((value << 8) | octet) >>> 0;
  }
  return value;
}

export function isIpInCidr(ip: string, cidr: string): boolean {
  const [rangeIp, prefixStr] = cidr.trim().split("/");
  if (!rangeIp || !prefixStr) return false;
  const ipNum = ipv4ToUint32(ip);
  const rangeNum = ipv4ToUint32(rangeIp);
  const prefix = Number.parseInt(prefixStr, 10);
  if (ipNum === null || rangeNum === null || Number.isNaN(prefix) || prefix < 0 || prefix > 32) {
    return false;
  }
  if (prefix === 0) return true;
  const mask = (~((1 << (32 - prefix)) - 1)) >>> 0;
  return (ipNum & mask) === (rangeNum & mask);
}

export function isLoopbackOrPrivateIp(ip: string): boolean {
  if (ip === "::1" || ip === "localhost") return true;
  return (
    isIpInCidr(ip, "127.0.0.0/8") ||
    isIpInCidr(ip, "10.0.0.0/8") ||
    isIpInCidr(ip, "172.16.0.0/12") ||
    isIpInCidr(ip, "192.168.0.0/16")
  );
}

export function parseCsvList(raw: string | undefined): string[] {
  if (!raw) return [];
  return raw
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

export function parseAsnList(raw: string | undefined): number[] {
  return parseCsvList(raw)
    .map((item) => Number.parseInt(item.replace(/^AS/i, ""), 10))
    .filter((num) => Number.isInteger(num) && num > 0);
}

export function assessNetworkRisk(params: {
  ipAddress: string | undefined | null;
  asn?: number | null;
  blockedVpnCidrs?: readonly string[];
  blockedDatacenterCidrs?: readonly string[];
  blockedAsns?: readonly number[];
  recentlyBannedIps?: ReadonlySet<string>;
}): NetworkRiskAssessment {
  const ip = normalizeIpAddress(params.ipAddress);

  if (!ip) {
    return {
      risk: "clean",
      blockEntry: false,
      autoBan: false,
      flagForModReview: false,
      reason: null,
    };
  }

  // 1. Check explicit VPN CIDR blocks
  for (const cidr of params.blockedVpnCidrs ?? []) {
    if (isIpInCidr(ip, cidr)) {
      return {
        risk: "vpn_blocked",
        blockEntry: true,
        autoBan: false,
        flagForModReview: false,
        reason: "Connection originates from a blocked VPN network range",
      };
    }
  }

  // 2. Check explicit Datacenter CIDR blocks
  for (const cidr of params.blockedDatacenterCidrs ?? []) {
    if (isIpInCidr(ip, cidr)) {
      return {
        risk: "datacenter_blocked",
        blockEntry: true,
        autoBan: false,
        flagForModReview: false,
        reason: "Connection originates from a blocked datacenter/proxy network range",
      };
    }
  }

  // 3. Check Datacenter/VPN ASN (if provided by edge proxy e.g. Cloudflare cf-ipcountry / ASN header)
  if (typeof params.asn === "number" && Number.isInteger(params.asn)) {
    const blockedAsnSet = new Set([
      ...DEFAULT_BLOCKED_DATACENTER_ASNS,
      ...(params.blockedAsns ?? []),
    ]);
    if (blockedAsnSet.has(params.asn)) {
      return {
        risk: "datacenter_blocked",
        blockEntry: true,
        autoBan: false,
        flagForModReview: false,
        reason: `Connection ASN AS${params.asn} is classified as datacenter/VPN infrastructure`,
      };
    }
  }

  // 4. Shared IP with recently banned account -> Mod review risk flag ONLY (NEVER auto-ban!)
  if (
    !isLoopbackOrPrivateIp(ip) &&
    params.recentlyBannedIps &&
    params.recentlyBannedIps.has(ip)
  ) {
    return {
      risk: "shared_ip_review",
      blockEntry: false,
      autoBan: false,
      flagForModReview: true,
      reason:
        "IP matches a recently banned account (CGNAT-safe: flagged for moderator review only, no automatic ban)",
    };
  }

  return {
    risk: "clean",
    blockEntry: false,
    autoBan: false,
    flagForModReview: false,
    reason: null,
  };
}
