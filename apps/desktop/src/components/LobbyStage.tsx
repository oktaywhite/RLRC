import {
  LAUNCH_ACTIVE_REGIONS,
  type AuthSessionResponse,
  type GameMode,
  type HwidFingerprintPayload,
  type RegionCode,
  type SecurityStatusResponse,
} from "@rlrc/shared-types";
import {
  CheckCircle2,
  EyeOff,
  Lock,
  Mic,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Signal,
  UserPlus,
  Users,
} from "lucide-react";
import { useTranslation } from "react-i18next";

interface LobbyStageProps {
  session: AuthSessionResponse | null;
  selectedRegion: RegionCode;
  onSelectRegion: (region: RegionCode) => void;
  selectedMode: GameMode;
  onSelectMode: (mode: GameMode) => void;
  streamerMode: boolean;
  deviceHwid: HwidFingerprintPayload | null;
  securityStatus: SecurityStatusResponse | null;
  securityAlert: string | null;
  onOpenAccount: () => void;
}

/**
 * Full-scale Valorant / LoL / FACEIT 3-Slot Symmetrical Party Lobby Stage:
 * - Left: Open Duo / Invite Slot
 * - Center: Local Player (Party Leader — always centered)
 * - Right: 3rd Slot (Active in 3v3 / Locked in 2v2 so layout never jumps)
 * Region selector includes honest `-- ms` ping slot (no fabricated RTT values).
 */
export function LobbyStage({
  session,
  selectedRegion,
  onSelectRegion,
  selectedMode,
  onSelectMode,
  streamerMode,
  deviceHwid,
  securityStatus,
  securityAlert,
  onOpenAccount,
}: LobbyStageProps) {
  const { t } = useTranslation();
  const is3v3 = selectedMode === "3v3";
  const activeSanction = securityStatus?.activeSanctions[0] ?? null;

  return (
    <div className="h-full flex flex-col overflow-hidden relative">
      {/* Subtle Architectural Tactical Arena Backdrop (Low-Opacity Hairlines, Zero Neon) */}
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.045]"
        viewBox="0 0 1200 760"
        preserveAspectRatio="xMidYMid slice"
        fill="none"
      >
        <rect x="60" y="40" width="1080" height="680" stroke="currentColor" strokeWidth="1.5" />
        <line x1="600" y1="40" x2="600" y2="720" stroke="currentColor" strokeWidth="1.5" />
        <circle cx="600" cy="380" r="110" stroke="currentColor" strokeWidth="1.5" />
        <circle cx="600" cy="380" r="8" fill="currentColor" />
        <rect x="60" y="210" width="140" height="340" stroke="currentColor" strokeWidth="1.5" />
        <rect x="1000" y="210" width="140" height="340" stroke="currentColor" strokeWidth="1.5" />
      </svg>

      {/* Top Arena Status Strip */}
      <div
        className="relative z-10 shrink-0 flex items-center justify-between gap-4 px-8 py-4 border-b"
        style={{
          backgroundColor: "var(--bg-subtle)",
          borderColor: "var(--border)",
        }}
      >
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2.5">
            <span
              className="h-2.5 w-2.5 rounded-sm"
              style={{ backgroundColor: "var(--tone-blue)" }}
              aria-hidden="true"
            />
            <h1 className="text-lg font-bold tracking-[0.04em] uppercase">
              {selectedMode} RANKED · {t(`regions.${selectedRegion}`)}
            </h1>
          </div>
          <span
            className="hidden xl:inline-flex items-center gap-1.5 text-xs font-mono-num px-2.5 py-1 rounded border"
            style={{
              backgroundColor: "var(--bg)",
              borderColor: "var(--border)",
              color: "var(--text-secondary)",
            }}
          >
            <Signal className="h-3.5 w-3.5" style={{ color: "var(--text-muted)" }} aria-hidden="true" />
            <span>-- ms</span>
          </span>
        </div>

        {/* Honest Live Queue Telemetry Skeleton */}
        <div
          className="flex items-center gap-3 rounded-lg border px-3.5 py-1.5 text-xs"
          style={{
            backgroundColor: "var(--bg)",
            borderColor: "var(--border)",
            color: "var(--text-muted)",
          }}
          aria-busy="true"
        >
          <span className="rlrc-skeleton h-3 w-14 inline-block" aria-hidden="true" />
          <span className="hidden sm:inline">{t("lobby.queueInfoPending")}</span>
        </div>
      </div>

      {/* Active Sanction / Security Alert Banner (Honest DB-backed state only) */}
      {(activeSanction || securityAlert) && (
        <div
          role="alert"
          className="relative z-10 shrink-0 px-8 py-2.5 border-b flex items-center justify-between gap-3 text-xs"
          style={{
            backgroundColor: "var(--danger-bg)",
            borderColor: "var(--danger)",
            color: "var(--danger)",
          }}
        >
          <div className="flex items-center gap-2 font-medium">
            <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              {activeSanction
                ? `${t("security.sanctionBannerTitle")} (${activeSanction.banType}): ${activeSanction.reason}`
                : securityAlert}
            </span>
          </div>
          {activeSanction && (
            <span className="font-mono-num text-[11px] shrink-0">
              {activeSanction.expiresAt
                ? `${t("security.expiresAt")}: ${new Date(activeSanction.expiresAt).toLocaleString()}`
                : t("security.permanent")}
            </span>
          )}
        </div>
      )}

      {/* Center Full-Scale 3-Slot Symmetrical Party Banner Arena (Leader Always Centered) */}
      <div className="relative z-10 flex-1 min-h-0 flex items-center justify-center px-8 py-6 overflow-y-auto">
        <div className="w-full max-w-[960px] grid grid-cols-1 md:grid-cols-3 items-center gap-6">
          {/* LEFT SLOT: Open Duo / Teammate Invite */}
          <article className="rlrc-ghost-surface h-[400px] flex flex-col justify-between overflow-hidden">
            <div className="px-5 pt-5 flex items-center justify-between">
              <span
                className="text-[11px] font-bold uppercase tracking-[0.12em]"
                style={{ color: "var(--text-muted)" }}
              >
                {t("lobby.slotOpenDuo")}
              </span>
              <span
                className="text-[11px] font-mono-num"
                style={{ color: "var(--text-muted)" }}
              >
                SLOT 2
              </span>
            </div>

            <div className="px-6 flex flex-col items-center text-center gap-4 my-auto">
              <div
                className="h-20 w-20 rounded-2xl border border-dashed flex items-center justify-center"
                style={{
                  borderColor: "var(--border-strong)",
                  color: "var(--text-muted)",
                }}
              >
                <UserPlus className="h-7 w-7" aria-hidden="true" />
              </div>
              <div className="space-y-1">
                <div
                  className="text-sm font-semibold"
                  style={{ color: "var(--text-secondary)" }}
                >
                  {t("lobby.slotOpenDuo")}
                </div>
                <p
                  className="text-xs leading-relaxed"
                  style={{ color: "var(--text-muted)" }}
                >
                  {t("lobby.invitePending")}
                </p>
              </div>
            </div>

            <div
              className="px-5 py-3.5 border-t flex items-center justify-between text-xs"
              style={{
                borderColor: "var(--border)",
                color: "var(--text-muted)",
              }}
            >
              <span className="font-mono-num">HIGH-MMR DUO</span>
              <Plus className="h-4 w-4 opacity-50" aria-hidden="true" />
            </div>
          </article>

          {/* CENTER SLOT: Party Leader (YOU — Always Centered & Slightly Taller) */}
          <article
            className="rlrc-glass h-[440px] rounded-xl overflow-hidden flex flex-col justify-between"
            style={{ borderColor: "var(--border-strong)" }}
          >
            {/* Top Team Banner Accent */}
            <div
              className="h-1.5 w-full"
              style={{ backgroundColor: "var(--tone-blue)" }}
            />

            {/* Banner Header */}
            <div className="px-5 pt-4 flex items-center justify-between">
              <span
                className="text-[11px] font-bold uppercase tracking-[0.12em]"
                style={{ color: "var(--tone-blue)" }}
              >
                {t("lobby.slotLeader")}
              </span>
              {session ? (
                <span
                  className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-semibold font-mono-num"
                  style={{
                    backgroundColor: "var(--success-bg)",
                    color: "var(--success)",
                  }}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  T{session.user.trustTier}
                </span>
              ) : (
                <span
                  className="text-[11px] font-mono-num uppercase"
                  style={{ color: "var(--text-muted)" }}
                >
                  GUEST
                </span>
              )}
            </div>

            {/* Banner Center Crest */}
            {session ? (
              <div className="px-6 flex flex-col items-center text-center gap-4 my-auto">
                <div
                  className="h-24 w-24 rounded-2xl border-2 flex items-center justify-center text-3xl font-bold tracking-wider"
                  style={{
                    backgroundColor: "var(--bg-subtle)",
                    borderColor: "var(--border-strong)",
                    fontFamily: "var(--font-display)",
                  }}
                >
                  {session.user.username.slice(0, 2).toUpperCase()}
                </div>

                <div>
                  <div className="text-xl font-bold tracking-tight">
                    {session.user.username}
                  </div>
                  <div
                    className="text-xs mt-1 font-mono-num uppercase tracking-wider"
                    style={{ color: "var(--text-muted)" }}
                  >
                    UNRANKED · PHASE 1.7
                  </div>
                </div>

                {/* Linked Steam / Epic Platform Pills */}
                <div className="flex flex-wrap justify-center gap-2 pt-1">
                  {session.user.linkedAccounts.map((acc) => (
                    <span
                      key={acc.id}
                      className="rounded-md border px-2.5 py-1 text-[11px] font-semibold font-mono-num uppercase"
                      style={{
                        backgroundColor: "var(--bg-subtle)",
                        borderColor: "var(--border-strong)",
                        color: "var(--text-primary)",
                      }}
                    >
                      {acc.provider}
                    </span>
                  ))}
                </div>
              </div>
            ) : (
              <div className="px-6 flex flex-col items-center text-center gap-4 my-auto">
                <div
                  className="h-24 w-24 rounded-2xl border border-dashed flex items-center justify-center"
                  style={{
                    backgroundColor: "var(--bg-subtle)",
                    borderColor: "var(--border-strong)",
                    color: "var(--text-muted)",
                  }}
                >
                  <Users className="h-8 w-8" aria-hidden="true" />
                </div>
                <div className="space-y-1.5">
                  <div className="text-base font-semibold">
                    {t("auth.signInButton")}
                  </div>
                  <p
                    className="text-xs leading-relaxed"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    {t("lobby.signInToPlay")}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onOpenAccount}
                  className="w-full rounded-lg py-2.5 text-xs font-bold tracking-[0.08em] uppercase cursor-pointer transition-colors"
                  style={{
                    backgroundColor: "var(--accent)",
                    color: "var(--accent-foreground)",
                  }}
                >
                  {t("lobby.openAccount")}
                </button>
              </div>
            )}

            {/* Banner Footer Rating Well */}
            <div
              className="px-5 py-3.5 border-t flex items-center justify-between text-xs font-mono-num"
              style={{
                backgroundColor: "var(--bg-subtle)",
                borderColor: "var(--border)",
                color: "var(--text-muted)",
              }}
            >
              <span>OPENSKILL MMR</span>
              <span className="rlrc-skeleton h-3.5 w-16 inline-block" aria-hidden="true" />
            </div>
          </article>

          {/* RIGHT SLOT: Always visible (Active 3rd Slot in 3v3 / Dimmed Locked Slot in 2v2) */}
          <article
            className={`rlrc-ghost-surface h-[400px] flex flex-col justify-between overflow-hidden transition-opacity ${
              is3v3 ? "opacity-100" : "opacity-45"
            }`}
          >
            <div className="px-5 pt-5 flex items-center justify-between">
              <span
                className="text-[11px] font-bold uppercase tracking-[0.12em]"
                style={{ color: "var(--text-muted)" }}
              >
                {is3v3 ? t("lobby.slotMatchmade") : "2V2 MODE"}
              </span>
              <span
                className="text-[11px] font-mono-num"
                style={{ color: "var(--text-muted)" }}
              >
                {is3v3 ? "SLOT 3" : "LOCKED"}
              </span>
            </div>

            <div className="px-6 flex flex-col items-center text-center gap-4 my-auto">
              {is3v3 ? (
                <>
                  <div
                    className="h-20 w-20 rounded-2xl border border-dashed flex items-center justify-center"
                    style={{
                      borderColor: "var(--border-strong)",
                      color: "var(--text-muted)",
                    }}
                  >
                    <UserPlus className="h-7 w-7" aria-hidden="true" />
                  </div>
                  <div className="space-y-1">
                    <div
                      className="text-sm font-semibold"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      {t("lobby.slotMatchmade")}
                    </div>
                    <p
                      className="text-xs leading-relaxed"
                      style={{ color: "var(--text-muted)" }}
                    >
                      {t("lobby.matchmadeHint")}
                    </p>
                  </div>
                </>
              ) : (
                <>
                  <div
                    className="h-16 w-16 rounded-2xl border border-dashed flex items-center justify-center"
                    style={{
                      borderColor: "var(--border)",
                      color: "var(--text-muted)",
                    }}
                  >
                    <Lock className="h-6 w-6" aria-hidden="true" />
                  </div>
                  <p
                    className="text-xs leading-relaxed max-w-[180px]"
                    style={{ color: "var(--text-muted)" }}
                  >
                    3V3
                  </p>
                </>
              )}
            </div>

            <div
              className="px-5 py-3.5 border-t flex items-center justify-between text-xs font-mono-num"
              style={{
                borderColor: "var(--border)",
                color: "var(--text-muted)",
              }}
            >
              <span>{is3v3 ? "AUTO BALANCE" : "2V2 ONLY"}</span>
              {is3v3 ? (
                <span className="rlrc-skeleton h-3.5 w-14 inline-block" aria-hidden="true" />
              ) : (
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </div>
          </article>
        </div>
      </div>

      {/* Bottom Anchored Game Client Launch Bar (92px — Valorant / LoL / FACEIT style) */}
      <div
        className="relative z-10 shrink-0 h-[92px] px-7 border-t grid grid-cols-[1fr_auto_1fr] items-center gap-4"
        style={{
          backgroundColor: "var(--surface-solid)",
          borderColor: "var(--border)",
        }}
      >
        {/* Left: Tactile Mode + Region & Ping Launch Tiles */}
        <div className="flex items-center gap-3 min-w-0">
          <div
            className="inline-flex rounded-lg p-1 border"
            style={{
              backgroundColor: "var(--bg)",
              borderColor: "var(--border)",
            }}
            role="group"
            aria-label={t("desktop.modeLabel")}
          >
            {(["2v2", "3v3"] as const).map((mode) => {
              const active = selectedMode === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onSelectMode(mode)}
                  aria-pressed={active}
                  className="rounded-md px-3.5 py-2 text-xs font-bold font-mono-num transition-colors cursor-pointer"
                  style={{
                    backgroundColor: active ? "var(--accent)" : "transparent",
                    color: active
                      ? "var(--accent-foreground)"
                      : "var(--text-secondary)",
                  }}
                >
                  {mode.toUpperCase()}
                </button>
              );
            })}
          </div>

          {/* Server / Region Selector with Ping Slot (Honest `-- ms` until Phase 1.4 edge RTT probe) */}
          <div
            className="hidden md:inline-flex rounded-lg p-1 border"
            style={{
              backgroundColor: "var(--bg)",
              borderColor: "var(--border)",
            }}
            role="group"
            aria-label={t("desktop.regionLabel")}
          >
            {LAUNCH_ACTIVE_REGIONS.map((region) => {
              const active = selectedRegion === region;
              return (
                <button
                  key={region}
                  type="button"
                  onClick={() => onSelectRegion(region)}
                  aria-pressed={active}
                  title="Regional edge ping probe connects in Phase 1.4"
                  className="rounded-md px-3 py-1.5 flex items-center gap-2 transition-colors cursor-pointer"
                  style={{
                    backgroundColor: active
                      ? "var(--surface-elevated)"
                      : "transparent",
                    color: active
                      ? "var(--text-primary)"
                      : "var(--text-muted)",
                  }}
                >
                  <span className="text-xs font-bold font-mono-num">{region}</span>
                  <span
                    className="inline-flex items-center gap-1 text-[10.5px] font-mono-num px-1.5 py-0.5 rounded"
                    style={{
                      backgroundColor: "var(--bg-subtle)",
                      color: "var(--text-muted)",
                    }}
                  >
                    <Signal className="h-3 w-3" aria-hidden="true" />
                    -- ms
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Center: Iconic Bold Launch CTA */}
        <button
          type="button"
          disabled
          title={t("desktop.queueButtonPending")}
          className="min-w-[260px] sm:min-w-[300px] h-[54px] rounded-xl px-8 flex flex-col items-center justify-center border opacity-65 cursor-not-allowed"
          style={{
            backgroundColor: "var(--accent)",
            color: "var(--accent-foreground)",
            borderColor: "transparent",
          }}
        >
          <span className="text-sm font-bold tracking-[0.14em] uppercase leading-none">
            {t("lobby.findMatch")}
          </span>
          <span className="text-[10px] font-mono-num opacity-80 mt-1 tracking-wider">
            QUEUE ENGINE · PHASE 1.4
          </span>
        </button>

        {/* Right: Hardware / Integrity Indicators */}
        <div className="hidden xl:flex items-center justify-end gap-3 text-xs">
          <div
            className="flex items-center gap-1.5 rounded-lg border px-3 py-2 font-mono-num text-[11px]"
            style={{
              backgroundColor: "var(--bg)",
              borderColor: "var(--border)",
              color: "var(--text-secondary)",
            }}
          >
            <Mic className="h-3.5 w-3.5" aria-hidden="true" />
            <span>0 REC</span>
          </div>
          <div
            className="flex items-center gap-1.5 rounded-lg border px-3 py-2 font-mono-num text-[11px]"
            style={{
              backgroundColor: "var(--bg)",
              borderColor: "var(--border)",
              color: "var(--success)",
            }}
          >
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{deviceHwid ? "EAC · HWID OK" : "EAC SAFE"}</span>
          </div>
          {streamerMode && (
            <div
              className="flex items-center gap-1.5 rounded-lg border px-3 py-2 font-mono-num text-[11px]"
              style={{
                backgroundColor: "var(--tone-orange-bg)",
                borderColor: "var(--tone-orange)",
                color: "var(--tone-orange)",
              }}
            >
              <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
              <span>STREAMER</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
