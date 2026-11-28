import {
  LAUNCH_ACTIVE_REGIONS,
  type AuthSessionResponse,
  type GameMode,
  type HwidFingerprintPayload,
  type PartyDto,
  type QueueCountsDto,
  type QueueTicketDto,
  type RegionCode,
  type SecurityStatusResponse,
} from "@rlrc/shared-types";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  EyeOff,
  Lock,
  LogOut,
  Mic,
  ShieldAlert,
  ShieldCheck,
  Signal,
  UserMinus,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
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
  regionPings: Partial<Record<RegionCode, number | null>>;
  queueCounts: QueueCountsDto[];
  party: PartyDto | null;
  queueTicket: QueueTicketDto | null;
  queueBusy: boolean;
  queueError: string | null;
  maintenanceMode: boolean;
  hasActiveMatch: boolean;
  onOpenAccount: () => void;
  onOpenMatchLobby: () => void;
  onCreateParty: () => Promise<void>;
  onJoinPartyCode: (code: string) => Promise<void>;
  onLeaveParty: () => Promise<void>;
  onKickMember: (userId: string) => Promise<void>;
  onJoinQueue: () => Promise<void>;
  onLeaveQueue: () => Promise<void>;
}

/**
 * Full-scale Valorant / LoL / FACEIT 3-Slot Symmetrical Party Lobby Stage:
 * - Left: Live Duo Slot (shows real duo teammate OR create/join invite code controls)
 * - Center: Local Player (always centered)
 * - Right: 3rd Slot (Active in 3v3 / Locked in 2v2 so layout never jumps)
 * Real measured RTT ping (or honest `-- ms` offline) and live Queue Engine controls.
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
  regionPings,
  queueCounts,
  party,
  queueTicket,
  queueBusy,
  queueError,
  maintenanceMode,
  hasActiveMatch,
  onOpenAccount,
  onOpenMatchLobby,
  onCreateParty,
  onJoinPartyCode,
  onLeaveParty,
  onKickMember,
  onJoinQueue,
  onLeaveQueue,
}: LobbyStageProps) {
  const { t } = useTranslation();
  const is3v3 = selectedMode === "3v3";
  const activeSanction = securityStatus?.activeSanctions[0] ?? null;
  const [joinCodeInput, setJoinCodeInput] = useState("");
  const [partyBusy, setPartyBusy] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [elapsedQueueSec, setElapsedQueueSec] = useState(0);

  useEffect(() => {
    if (!queueTicket) {
      setElapsedQueueSec(0);
      return;
    }
    const update = () => {
      const diff = Math.max(
        0,
        Math.floor((Date.now() - new Date(queueTicket.queuedAt).getTime()) / 1000)
      );
      setElapsedQueueSec(diff);
    };
    update();
    const timer = window.setInterval(update, 1_000);
    return () => window.clearInterval(timer);
  }, [queueTicket]);

  const currentCount = queueCounts.find(
    (c) => c.region === selectedRegion && c.mode === selectedMode
  );
  const selectedPing = regionPings[selectedRegion] ?? null;

  const localUserId = session?.user.id ?? null;
  const duoPartner =
    party?.members.find((m) => m.userId !== localUserId) ?? null;
  const localPartyMember =
    party?.members.find((m) => m.userId === localUserId) ?? null;
  const isLocalLeader = !party || party.leaderUserId === localUserId;

  const canQueue =
    Boolean(session) &&
    !maintenanceMode &&
    !activeSanction &&
    !hasActiveMatch &&
    isLocalLeader &&
    !queueBusy;

  const handleCopyInviteCode = async () => {
    if (!party) return;
    try {
      await navigator.clipboard.writeText(party.inviteCode);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1_500);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleJoinCodeSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const code = joinCodeInput.trim().toUpperCase();
    if (!code || partyBusy) return;
    setPartyBusy(true);
    try {
      await onJoinPartyCode(code);
      setJoinCodeInput("");
    } finally {
      setPartyBusy(false);
    }
  };

  const handleCreatePartyClick = async () => {
    if (partyBusy) return;
    setPartyBusy(true);
    try {
      await onCreateParty();
    } finally {
      setPartyBusy(false);
    }
  };

  const handleLeavePartyClick = async () => {
    if (partyBusy) return;
    setPartyBusy(true);
    try {
      await onLeaveParty();
    } finally {
      setPartyBusy(false);
    }
  };

  const formatDuration = (totalSec: number) => {
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };

  const pingColor = (ms: number | null) => {
    if (ms === null) return "var(--text-muted)";
    if (ms <= 55) return "var(--success)";
    if (ms <= 110) return "var(--warning)";
    return "var(--danger)";
  };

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
              color: pingColor(selectedPing),
            }}
          >
            <Signal className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{selectedPing !== null ? `${selectedPing} ms` : "-- ms"}</span>
          </span>
        </div>

        {/* Live Queue Telemetry Pill (Honest real counts, zero fake estimates) */}
        <div
          className="flex items-center gap-3 rounded-lg border px-3.5 py-1.5 text-xs font-mono-num"
          style={{
            backgroundColor: "var(--bg)",
            borderColor: "var(--border)",
            color: "var(--text-secondary)",
          }}
        >
          <span>
            <strong style={{ color: "var(--text-primary)" }}>
              {currentCount ? currentCount.playersInQueue : 0}
            </strong>{" "}
            {t("matchmaking.playersInQueue")}
          </span>
          {currentCount?.estimatedWaitSeconds !== null &&
            currentCount?.estimatedWaitSeconds !== undefined && (
              <span style={{ color: "var(--text-muted)" }}>
                · {t("matchmaking.estimatedWait")}{" "}
                ~{currentCount.estimatedWaitSeconds}s
              </span>
            )}
        </div>
      </div>

      {/* Active Sanction / Security / Queue Error / High-MMR Spread Banners */}
      {(activeSanction || securityAlert || queueError || party?.highMmrSpreadWarning) && (
        <div
          role="alert"
          className="relative z-10 shrink-0 px-8 py-2.5 border-b flex items-center justify-between gap-3 text-xs"
          style={{
            backgroundColor:
              activeSanction || securityAlert || queueError
                ? "var(--danger-bg)"
                : "var(--tone-orange-bg)",
            borderColor:
              activeSanction || securityAlert || queueError
                ? "var(--danger)"
                : "var(--tone-orange)",
            color:
              activeSanction || securityAlert || queueError
                ? "var(--danger)"
                : "var(--tone-orange)",
          }}
        >
          <div className="flex items-center gap-2 font-medium">
            {activeSanction || securityAlert || queueError ? (
              <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span>
              {activeSanction
                ? `${t("security.sanctionBannerTitle")} (${activeSanction.banType}): ${activeSanction.reason}`
                : securityAlert ??
                  queueError ??
                  t("matchmaking.partySpreadWarning")}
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
          {/* LEFT SLOT: Live Duo Teammate OR Party Invite / Code Controls */}
          <article
            className={`${
              duoPartner ? "rlrc-glass rounded-xl" : "rlrc-ghost-surface"
            } h-[400px] flex flex-col justify-between overflow-hidden`}
            style={duoPartner ? { borderColor: "var(--border-strong)" } : undefined}
          >
            {duoPartner && (
              <div
                className="h-1.5 w-full"
                style={{ backgroundColor: "var(--tone-blue)" }}
              />
            )}

            <div className="px-5 pt-4 flex items-center justify-between">
              <span
                className="text-[11px] font-bold uppercase tracking-[0.12em]"
                style={{
                  color: duoPartner ? "var(--tone-blue)" : "var(--text-muted)",
                }}
              >
                {duoPartner
                  ? duoPartner.isLeader
                    ? t("lobby.slotLeader")
                    : "DUO PARTNER"
                  : t("lobby.slotOpenDuo")}
              </span>
              <span
                className="text-[11px] font-mono-num"
                style={{ color: "var(--text-muted)" }}
              >
                SLOT 2
              </span>
            </div>

            {duoPartner ? (
              <div className="px-6 flex flex-col items-center text-center gap-4 my-auto">
                <div
                  className="h-20 w-20 rounded-2xl border-2 flex items-center justify-center text-2xl font-bold tracking-wider"
                  style={{
                    backgroundColor: "var(--bg-subtle)",
                    borderColor: "var(--border-strong)",
                    fontFamily: "var(--font-display)",
                  }}
                >
                  {duoPartner.username.slice(0, 2).toUpperCase()}
                </div>
                <div>
                  <div className="text-lg font-bold tracking-tight">
                    {duoPartner.username}
                  </div>
                  <div
                    className="text-xs mt-1 font-mono-num uppercase"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    T{duoPartner.trustTier} · {duoPartner.displayElo} ELO
                  </div>
                </div>
                {isLocalLeader && !queueTicket && (
                  <button
                    type="button"
                    onClick={() => void onKickMember(duoPartner.userId)}
                    className="rounded-lg border px-3 py-1.5 inline-flex items-center gap-1.5 text-[11px] font-semibold cursor-pointer"
                    style={{
                      backgroundColor: "var(--bg-subtle)",
                      borderColor: "var(--border)",
                      color: "var(--text-secondary)",
                    }}
                  >
                    <UserMinus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{t("matchmaking.friendsRemove")}</span>
                  </button>
                )}
              </div>
            ) : (
              <div className="px-5 flex flex-col items-center text-center gap-3.5 my-auto">
                <div
                  className="h-16 w-16 rounded-2xl border border-dashed flex items-center justify-center"
                  style={{
                    borderColor: "var(--border-strong)",
                    color: "var(--text-muted)",
                  }}
                >
                  <UserPlus className="h-6 w-6" aria-hidden="true" />
                </div>

                {session ? (
                  party ? (
                    <div className="w-full space-y-2.5">
                      <div
                        className="rounded-lg border px-3 py-2 flex items-center justify-between gap-2"
                        style={{
                          backgroundColor: "var(--bg-subtle)",
                          borderColor: "var(--border-strong)",
                        }}
                      >
                        <div className="text-left">
                          <div
                            className="text-[10px] uppercase tracking-wider"
                            style={{ color: "var(--text-muted)" }}
                          >
                            {t("matchmaking.partyCodeLabel")}
                          </div>
                          <div className="text-sm font-bold font-mono-num tracking-widest">
                            {streamerMode ? "••••••••" : party.inviteCode}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleCopyInviteCode()}
                          className="rounded-md border px-2.5 py-1.5 inline-flex items-center gap-1 text-[11px] font-semibold cursor-pointer"
                          style={{
                            backgroundColor: "var(--bg)",
                            borderColor: "var(--border)",
                            color: copiedCode
                              ? "var(--success)"
                              : "var(--text-primary)",
                          }}
                        >
                          {copiedCode ? (
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                          <span>
                            {copiedCode
                              ? t("matchmaking.partyCopied")
                              : t("matchmaking.partyCopyCode")}
                          </span>
                        </button>
                      </div>

                      <form
                        onSubmit={(e) => void handleJoinCodeSubmit(e)}
                        className="flex gap-1.5"
                      >
                        <input
                          type="text"
                          value={joinCodeInput}
                          onChange={(e) => setJoinCodeInput(e.target.value)}
                          placeholder={t("matchmaking.partyJoinPlaceholder")}
                          maxLength={12}
                          className="flex-1 min-w-0 rounded-lg border px-2.5 py-1.5 text-xs font-mono-num uppercase"
                          style={{
                            backgroundColor: "var(--bg-subtle)",
                            borderColor: "var(--border)",
                            color: "var(--text-primary)",
                          }}
                        />
                        <button
                          type="submit"
                          disabled={partyBusy || !joinCodeInput.trim()}
                          className="rounded-lg px-3 py-1.5 text-xs font-bold uppercase cursor-pointer disabled:opacity-50"
                          style={{
                            backgroundColor: "var(--surface-elevated)",
                            color: "var(--text-primary)",
                          }}
                        >
                          {t("matchmaking.partyJoinButton")}
                        </button>
                      </form>
                    </div>
                  ) : (
                    <div className="w-full space-y-2.5">
                      <button
                        type="button"
                        disabled={partyBusy}
                        onClick={() => void handleCreatePartyClick()}
                        className="w-full rounded-lg border py-2 text-xs font-bold uppercase tracking-wider cursor-pointer disabled:opacity-50"
                        style={{
                          backgroundColor: "var(--surface-elevated)",
                          borderColor: "var(--border-strong)",
                          color: "var(--text-primary)",
                        }}
                      >
                        {t("matchmaking.partyCreate")}
                      </button>

                      <form
                        onSubmit={(e) => void handleJoinCodeSubmit(e)}
                        className="flex gap-1.5"
                      >
                        <input
                          type="text"
                          value={joinCodeInput}
                          onChange={(e) => setJoinCodeInput(e.target.value)}
                          placeholder={t("matchmaking.partyJoinPlaceholder")}
                          maxLength={12}
                          className="flex-1 min-w-0 rounded-lg border px-2.5 py-1.5 text-xs font-mono-num uppercase"
                          style={{
                            backgroundColor: "var(--bg-subtle)",
                            borderColor: "var(--border)",
                            color: "var(--text-primary)",
                          }}
                        />
                        <button
                          type="submit"
                          disabled={partyBusy || !joinCodeInput.trim()}
                          className="rounded-lg px-3 py-1.5 text-xs font-bold uppercase cursor-pointer disabled:opacity-50"
                          style={{
                            backgroundColor: "var(--bg-subtle)",
                            color: "var(--text-primary)",
                          }}
                        >
                          {t("matchmaking.partyJoinButton")}
                        </button>
                      </form>
                    </div>
                  )
                ) : (
                  <p
                    className="text-xs leading-relaxed"
                    style={{ color: "var(--text-muted)" }}
                  >
                    {t("lobby.signInToPlay")}
                  </p>
                )}
              </div>
            )}

            <div
              className="px-5 py-3.5 border-t flex items-center justify-between text-xs"
              style={{
                borderColor: "var(--border)",
                color: "var(--text-muted)",
              }}
            >
              <span className="font-mono-num">
                {party ? `PARTY MMR ${party.effectiveMmr}` : "HIGH-MMR DUO"}
              </span>
              {party && !queueTicket && (
                <button
                  type="button"
                  onClick={() => void handleLeavePartyClick()}
                  title={t("matchmaking.partyLeave")}
                  aria-label={t("matchmaking.partyLeave")}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold cursor-pointer"
                  style={{ color: "var(--text-secondary)" }}
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          </article>

          {/* CENTER SLOT: Local Player (YOU — Always Centered & Slightly Taller) */}
          <article
            className="rlrc-glass h-[440px] rounded-xl overflow-hidden flex flex-col justify-between"
            style={{ borderColor: "var(--border-strong)" }}
          >
            <div
              className="h-1.5 w-full"
              style={{ backgroundColor: "var(--tone-blue)" }}
            />

            <div className="px-5 pt-4 flex items-center justify-between">
              <span
                className="text-[11px] font-bold uppercase tracking-[0.12em]"
                style={{ color: "var(--tone-blue)" }}
              >
                {isLocalLeader ? t("lobby.slotLeader") : "PARTY MEMBER"}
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
                    {localPartyMember
                      ? `${localPartyMember.displayElo} ELO`
                      : "UNRANKED · 1000 BASE"}
                  </div>
                </div>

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

            <div
              className="px-5 py-3.5 border-t flex items-center justify-between text-xs font-mono-num"
              style={{
                backgroundColor: "var(--bg-subtle)",
                borderColor: "var(--border)",
                color: "var(--text-muted)",
              }}
            >
              <span>OPENSKILL MMR</span>
              {localPartyMember ? (
                <span style={{ color: "var(--text-primary)" }}>
                  {localPartyMember.displayElo}
                </span>
              ) : (
                <span className="rlrc-skeleton h-3.5 w-16 inline-block" aria-hidden="true" />
              )}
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
                <span>SOLO / DUO</span>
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
        {/* Left: Tactile Mode + Region & Live RTT Ping Tiles */}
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
              const locked = Boolean(queueTicket) || !isLocalLeader;
              return (
                <button
                  key={mode}
                  type="button"
                  disabled={locked}
                  onClick={() => onSelectMode(mode)}
                  aria-pressed={active}
                  title={
                    !isLocalLeader
                      ? t("matchmaking.leaderOnlySettingsHint")
                      : undefined
                  }
                  className="rounded-md px-3.5 py-2 text-xs font-bold font-mono-num transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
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
              const rtt = regionPings[region] ?? null;
              const locked = Boolean(queueTicket) || !isLocalLeader;
              return (
                <button
                  key={region}
                  type="button"
                  disabled={locked}
                  onClick={() => onSelectRegion(region)}
                  aria-pressed={active}
                  title={
                    !isLocalLeader
                      ? t("matchmaking.leaderOnlySettingsHint")
                      : undefined
                  }
                  className="rounded-md px-3 py-1.5 flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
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
                      color: pingColor(rtt),
                    }}
                  >
                    <Signal className="h-3 w-3" aria-hidden="true" />
                    {rtt !== null ? `${rtt} ms` : "-- ms"}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Center: Live FIND MATCH / CANCEL QUEUE / RETURN TO MATCH LOBBY CTA */}
        {hasActiveMatch ? (
          <button
            type="button"
            onClick={onOpenMatchLobby}
            className="min-w-[260px] sm:min-w-[300px] h-[54px] rounded-xl px-8 flex flex-col items-center justify-center border cursor-pointer transition-opacity"
            style={{
              backgroundColor: "var(--tone-blue-bg)",
              color: "var(--tone-blue)",
              borderColor: "var(--tone-blue)",
            }}
          >
            <span className="text-sm font-bold tracking-[0.14em] uppercase leading-none">
              {t("matchmaking.activeMatchTitle")}
            </span>
            <span className="text-[10px] font-mono-num opacity-90 mt-1 tracking-wider">
              OPEN LOBBY & CREDENTIALS
            </span>
          </button>
        ) : queueTicket ? (
          <button
            type="button"
            disabled={queueBusy}
            onClick={() => void onLeaveQueue()}
            className="min-w-[260px] sm:min-w-[300px] h-[54px] rounded-xl px-8 flex flex-col items-center justify-center border cursor-pointer transition-opacity disabled:opacity-50"
            style={{
              backgroundColor: "var(--danger-bg)",
              color: "var(--danger)",
              borderColor: "var(--danger)",
            }}
          >
            <span className="text-sm font-bold tracking-[0.14em] uppercase leading-none inline-flex items-center gap-2">
              <X className="h-4 w-4" aria-hidden="true" />
              {t("matchmaking.cancelQueue")}
            </span>
            <span className="text-[10.5px] font-mono-num mt-1 tracking-wider">
              {t("matchmaking.searching")} · {formatDuration(elapsedQueueSec)} · ±
              {queueTicket.expandedWindowElo} ELO
            </span>
          </button>
        ) : (
          <button
            type="button"
            disabled={!canQueue}
            onClick={() => void onJoinQueue()}
            className="min-w-[260px] sm:min-w-[300px] h-[54px] rounded-xl px-8 flex flex-col items-center justify-center border transition-opacity cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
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
              {session
                ? `${selectedMode.toUpperCase()} · ${selectedRegion} · ${party?.members.length ?? 1}P`
                : t("auth.signInButton").toUpperCase()}
            </span>
          </button>
        )}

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
