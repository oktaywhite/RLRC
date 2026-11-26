import {
  LAUNCH_ACTIVE_REGIONS,
  type AuthSessionResponse,
  type GameMode,
  type RegionCode,
} from "@rlrc/shared-types";
import {
  CheckCircle2,
  EyeOff,
  Mic,
  Plus,
  ShieldCheck,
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
  onOpenAccount: () => void;
}

/**
 * FACEIT / Valorant / LoL-inspired viewport-locked competitive Party Lobby Stage
 * styled with replaycoach's Obsidian Matte Glass visual language.
 * Strictly zero fake players or fabricated queue numbers.
 */
export function LobbyStage({
  session,
  selectedRegion,
  onSelectRegion,
  selectedMode,
  onSelectMode,
  streamerMode,
  onOpenAccount,
}: LobbyStageProps) {
  const { t } = useTranslation();

  return (
    <div className="h-full flex flex-col overflow-hidden">
      {/* Top Mode & Region Control Bar */}
      <div
        className="shrink-0 flex flex-wrap items-center justify-between gap-3 px-6 py-3.5 border-b"
        style={{
          backgroundColor: "var(--bg-subtle)",
          borderColor: "var(--border)",
        }}
      >
        <div className="flex flex-wrap items-center gap-4">
          {/* Mode Segmented Control */}
          <div
            className="inline-flex rounded-lg p-0.5 border"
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
                  className="rounded-md px-4 py-1.5 text-xs font-semibold font-mono-num transition-colors cursor-pointer"
                  style={{
                    backgroundColor: active ? "var(--accent)" : "transparent",
                    color: active
                      ? "var(--accent-foreground)"
                      : "var(--text-secondary)",
                  }}
                >
                  {mode} RANKED
                </button>
              );
            })}
          </div>

          {/* Region Pills */}
          <div
            className="inline-flex items-center gap-1.5"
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
                  className="rounded-md border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer"
                  style={{
                    backgroundColor: active
                      ? "var(--surface-elevated)"
                      : "transparent",
                    borderColor: active
                      ? "var(--border-strong)"
                      : "var(--border)",
                    color: active
                      ? "var(--text-primary)"
                      : "var(--text-muted)",
                  }}
                >
                  {region}
                </button>
              );
            })}
          </div>
        </div>

        {/* Honest Live Queue Telemetry Placeholder (Phase 1.4) */}
        <div
          className="flex items-center gap-2.5 rounded-md border px-3 py-1.5 text-[11px]"
          style={{
            backgroundColor: "var(--bg)",
            borderColor: "var(--border)",
            color: "var(--text-muted)",
          }}
          aria-busy="true"
        >
          <span className="rlrc-skeleton h-2.5 w-12 inline-block" aria-hidden="true" />
          <span>{t("lobby.queueInfoPending")}</span>
        </div>
      </div>

      {/* Center Party Pedestal Arena (Valorant / LoL / FACEIT Player Cards) */}
      <div className="flex-1 min-h-0 flex flex-col items-center justify-center px-6 py-6 overflow-y-auto">
        <div className="w-full max-w-4xl space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <p
                className="text-[11px] font-medium uppercase tracking-[0.08em]"
                style={{ color: "var(--text-muted)" }}
              >
                {t("lobby.partyHeader")} · {selectedMode} · {t(`regions.${selectedRegion}`)}
              </p>
              <h1 className="text-lg font-semibold tracking-tight mt-0.5">
                {t("lobby.stageTitle")}
              </h1>
            </div>
            <span
              className="rounded-full border px-2.5 py-1 text-[11px] font-medium"
              style={{
                backgroundColor: "var(--bg-subtle)",
                borderColor: "var(--border)",
                color: "var(--text-muted)",
              }}
            >
              {t("status.unwiredBadge")}
            </span>
          </div>

          {/* Vertical Player Slot Pedestals */}
          <div
            className={`grid gap-4 ${
              selectedMode === "3v3"
                ? "grid-cols-1 md:grid-cols-3"
                : "grid-cols-1 sm:grid-cols-2 max-w-2xl mx-auto"
            }`}
          >
            {/* Slot 1: Local Player (Real Auth State) */}
            <article
              className="rlrc-glass rounded-xl overflow-hidden flex flex-col justify-between min-h-[290px]"
              style={{ borderColor: "var(--border-strong)" }}
            >
              {/* Subtle Muted Team Accent Hairline */}
              <div
                className="h-1 w-full"
                style={{ backgroundColor: "var(--tone-blue)" }}
              />

              <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                <div className="flex items-center justify-between">
                  <span
                    className="text-[10.5px] font-semibold uppercase tracking-[0.08em]"
                    style={{ color: "var(--tone-blue)" }}
                  >
                    {t("lobby.slotLeader")}
                  </span>
                  {session ? (
                    <span
                      className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-medium"
                      style={{
                        backgroundColor: "var(--success-bg)",
                        color: "var(--success)",
                      }}
                    >
                      <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                      Tier {session.user.trustTier}
                    </span>
                  ) : (
                    <span
                      className="text-[10.5px]"
                      style={{ color: "var(--text-muted)" }}
                    >
                      {t("lobby.socialOffline")}
                    </span>
                  )}
                </div>

                {session ? (
                  <div className="flex flex-col items-center text-center gap-3 my-auto">
                    <div
                      className="h-16 w-16 rounded-xl border flex items-center justify-center text-xl font-bold tracking-wider"
                      style={{
                        backgroundColor: "var(--bg-subtle)",
                        borderColor: "var(--border-strong)",
                        fontFamily: "var(--font-display)",
                      }}
                    >
                      {session.user.username.slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <div className="text-base font-semibold">
                        {session.user.username}
                      </div>
                      <div
                        className="text-xs mt-0.5 font-mono-num"
                        style={{ color: "var(--text-muted)" }}
                      >
                        OpenSkill · Phase 1.7
                      </div>
                    </div>

                    {/* Real Linked Steam / Epic Badges */}
                    <div className="flex flex-wrap justify-center gap-1.5 pt-1">
                      {session.user.linkedAccounts.map((acc) => (
                        <span
                          key={acc.id}
                          className="rounded-md border px-2 py-0.5 text-[10.5px] font-mono-num uppercase"
                          style={{
                            backgroundColor: "var(--bg-subtle)",
                            borderColor: "var(--border)",
                            color: "var(--text-secondary)",
                          }}
                        >
                          {acc.provider}
                        </span>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col items-center text-center gap-3 my-auto py-4">
                    <div
                      className="h-14 w-14 rounded-xl border border-dashed flex items-center justify-center"
                      style={{
                        backgroundColor: "var(--bg-subtle)",
                        borderColor: "var(--border-strong)",
                        color: "var(--text-muted)",
                      }}
                    >
                      <Users className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <p
                      className="text-xs leading-relaxed max-w-[200px]"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      {t("lobby.signInToPlay")}
                    </p>
                    <button
                      type="button"
                      onClick={onOpenAccount}
                      className="rounded-lg px-4 py-2 text-xs font-semibold cursor-pointer transition-colors"
                      style={{
                        backgroundColor: "var(--accent)",
                        color: "var(--accent-foreground)",
                      }}
                    >
                      {t("lobby.openAccount")}
                    </button>
                  </div>
                )}

                {/* Bottom Slot Telemetry Strip */}
                <div
                  className="pt-3 border-t flex items-center justify-between text-[11px] font-mono-num"
                  style={{
                    borderColor: "var(--border)",
                    color: "var(--text-muted)",
                  }}
                >
                  <span>MMR</span>
                  <span className="rlrc-skeleton h-3 w-12 inline-block" aria-hidden="true" />
                </div>
              </div>
            </article>

            {/* Slot 2: Open Duo Partner Pedestal (Honest Phase 1.4 Placeholder) */}
            <article className="rlrc-ghost-surface min-h-[290px] p-5 flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span
                  className="text-[10.5px] font-semibold uppercase tracking-[0.08em]"
                  style={{ color: "var(--text-muted)" }}
                >
                  {t("lobby.slotOpenDuo")}
                </span>
                <span
                  className="text-[10.5px] font-mono-num"
                  style={{ color: "var(--text-muted)" }}
                >
                  DUO
                </span>
              </div>

              <div className="flex flex-col items-center text-center gap-3 my-auto py-4">
                <div
                  className="h-12 w-12 rounded-xl border border-dashed flex items-center justify-center"
                  style={{
                    borderColor: "var(--border-strong)",
                    color: "var(--text-muted)",
                  }}
                >
                  <UserPlus className="h-5 w-5" aria-hidden="true" />
                </div>
                <p
                  className="text-xs max-w-[190px] leading-relaxed"
                  style={{ color: "var(--text-muted)" }}
                >
                  {t("lobby.invitePending")}
                </p>
              </div>

              <div
                className="pt-3 border-t flex items-center justify-between text-[11px]"
                style={{
                  borderColor: "var(--border)",
                  color: "var(--text-muted)",
                }}
              >
                <span>High-MMR Duo Rule</span>
                <Plus className="h-3.5 w-3.5 opacity-50" aria-hidden="true" />
              </div>
            </article>

            {/* Slot 3 (Only in 3v3 mode) */}
            {selectedMode === "3v3" && (
              <article className="rlrc-ghost-surface min-h-[290px] p-5 flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span
                    className="text-[10.5px] font-semibold uppercase tracking-[0.08em]"
                    style={{ color: "var(--text-muted)" }}
                  >
                    {t("lobby.slotMatchmade")}
                  </span>
                  <span
                    className="text-[10.5px] font-mono-num"
                    style={{ color: "var(--text-muted)" }}
                  >
                    SOLO
                  </span>
                </div>

                <div className="flex flex-col items-center text-center gap-3 my-auto py-4">
                  <div className="rlrc-skeleton h-12 w-12 rounded-xl" aria-hidden="true" />
                  <p
                    className="text-xs max-w-[180px] leading-relaxed"
                    style={{ color: "var(--text-muted)" }}
                  >
                    {t("lobby.matchmadeHint")}
                  </p>
                </div>

                <div
                  className="pt-3 border-t flex items-center justify-between text-[11px] font-mono-num"
                  style={{
                    borderColor: "var(--border)",
                    color: "var(--text-muted)",
                  }}
                >
                  <span>3v3 FILL</span>
                  <span className="rlrc-skeleton h-3 w-10 inline-block" aria-hidden="true" />
                </div>
              </article>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Anchored Game Client Queue Action Dock */}
      <div
        className="shrink-0 h-[76px] px-6 border-t flex items-center justify-between gap-4"
        style={{
          backgroundColor: "var(--surface-solid)",
          borderColor: "var(--border)",
        }}
      >
        <div className="hidden sm:flex flex-col gap-0.5 min-w-0">
          <div className="flex items-center gap-2 text-xs font-medium">
            <ShieldCheck
              className="h-3.5 w-3.5 shrink-0"
              style={{ color: "var(--success)" }}
              aria-hidden="true"
            />
            <span className="truncate">{t("lobby.formatSummary")}</span>
          </div>
          <div
            className="flex items-center gap-3 text-[11px]"
            style={{ color: "var(--text-muted)" }}
          >
            <span className="inline-flex items-center gap-1">
              <Mic className="h-3 w-3" aria-hidden="true" />
              {t("lobby.voiceZeroRecording")}
            </span>
            {streamerMode && (
              <span
                className="inline-flex items-center gap-1 font-medium"
                style={{ color: "var(--tone-orange)" }}
              >
                <EyeOff className="h-3 w-3" aria-hidden="true" />
                {t("desktop.streamerMode")}
              </span>
            )}
          </div>
        </div>

        <button
          type="button"
          disabled
          title={t("desktop.queueButtonPending")}
          className="ml-auto sm:ml-0 rounded-lg px-7 py-2.5 text-xs font-semibold tracking-[0.08em] uppercase border opacity-60 cursor-not-allowed"
          style={{
            backgroundColor: "var(--accent)",
            color: "var(--accent-foreground)",
            borderColor: "transparent",
          }}
        >
          {t("lobby.findMatch")} · Phase 1.4
        </button>
      </div>
    </div>
  );
}
