import type {
  LobbyChatChannel,
  MatchLobbyDto,
} from "@rlrc/shared-types";
import {
  Check,
  Clock,
  Copy,
  Crown,
  EyeOff,
  MapPin,
  MessageSquare,
  Send,
  ShieldCheck,
  Swords,
} from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";

interface MatchLobbyPanelProps {
  match: MatchLobbyDto | null;
  localUserId: string | null;
  streamerMode: boolean;
  onStartMatch: (matchId: string) => Promise<void>;
  onSendChat: (
    matchId: string,
    channel: LobbyChatChannel,
    body: string
  ) => Promise<void>;
  onGoPlay: () => void;
}

/**
 * Active Match Lobby Screen (Zero Ads per GEMINI.md §3.4).
 * Displays Blue vs Orange teams, Host badge, Streamer-Mode masked Private Match credentials
 * with silent 1-click clipboard copy, 5m join deadline, and live Team / All lobby chat.
 */
export function MatchLobbyPanel({
  match,
  localUserId,
  streamerMode,
  onStartMatch,
  onSendChat,
  onGoPlay,
}: MatchLobbyPanelProps) {
  const { t } = useTranslation();
  const [chatChannel, setChatChannel] = useState<LobbyChatChannel>("team");
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [starting, setStarting] = useState(false);
  const [copiedField, setCopiedField] = useState<"name" | "pass" | null>(null);
  const [deadlineLeftSec, setDeadlineLeftSec] = useState<number>(0);

  useEffect(() => {
    if (!match) return;
    const update = () => {
      const diff = Math.max(
        0,
        Math.ceil(
          (new Date(match.joinDeadlineAt).getTime() - Date.now()) / 1000
        )
      );
      setDeadlineLeftSec(diff);
    };
    update();
    const timer = window.setInterval(update, 1_000);
    return () => window.clearInterval(timer);
  }, [match]);

  if (!match) {
    return (
      <section className="rlrc-glass max-w-3xl rounded-xl p-8 space-y-4">
        <div className="flex items-center gap-3">
          <div
            className="h-11 w-11 rounded-xl border flex items-center justify-center"
            style={{
              backgroundColor: "var(--bg-subtle)",
              borderColor: "var(--border-strong)",
              color: "var(--text-secondary)",
            }}
          >
            <Swords className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight">
              {t("matchmaking.noActiveMatchTitle")}
            </h1>
            <p className="text-xs mt-0.5" style={{ color: "var(--text-secondary)" }}>
              {t("matchmaking.noActiveMatchDesc")}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onGoPlay}
          className="rounded-lg px-5 py-2.5 text-xs font-bold tracking-[0.1em] uppercase cursor-pointer"
          style={{
            backgroundColor: "var(--accent)",
            color: "var(--accent-foreground)",
          }}
        >
          {t("nav.play")}
        </button>
      </section>
    );
  }

  const localPlayer = match.players.find((p) => p.userId === localUserId);
  const isHost = match.hostUserId === localUserId;
  const bluePlayers = match.players.filter((p) => p.teamSide === "blue");
  const orangePlayers = match.players.filter((p) => p.teamSide === "orange");

  const displayNameFor = (
    userId: string,
    username: string,
    teamSide: "blue" | "orange",
    idx: number
  ): string => {
    if (
      streamerMode &&
      localPlayer &&
      localPlayer.teamSide !== teamSide &&
      userId !== localUserId
    ) {
      return `${t("matchmaking.opponentMasked")} #${idx + 1}`;
    }
    return username;
  };

  const handleCopy = async (field: "name" | "pass", value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      window.setTimeout(() => setCopiedField(null), 1_600);
    } catch {
      // Clipboard denied
    }
  };

  const handleSendChat = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed || sending) return;
    setSending(true);
    try {
      await onSendChat(match.matchId, chatChannel, trimmed);
      setDraft("");
    } finally {
      setSending(false);
    }
  };

  const handleConfirmStart = async () => {
    if (starting) return;
    setStarting(true);
    try {
      await onStartMatch(match.matchId);
    } finally {
      setStarting(false);
    }
  };

  const visibleMessages = match.messages.filter(
    (m) => m.channel === chatChannel
  );
  const mins = Math.floor(deadlineLeftSec / 60);
  const secs = deadlineLeftSec % 60;

  return (
    <div className="max-w-5xl space-y-5">
      {/* Header Banner */}
      <section className="rlrc-glass rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <h1 className="text-lg font-bold tracking-tight uppercase">
              {match.mode} RANKED · {match.region}
            </h1>
            <span
              className="rounded-md px-2.5 py-0.5 text-[11px] font-bold font-mono-num uppercase"
              style={{
                backgroundColor:
                  match.status === "IN_PROGRESS"
                    ? "var(--success-bg)"
                    : "var(--tone-blue-bg)",
                color:
                  match.status === "IN_PROGRESS"
                    ? "var(--success)"
                    : "var(--tone-blue)",
              }}
            >
              {match.status === "IN_PROGRESS"
                ? t("matchmaking.matchInProgressBadge")
                : match.status}
            </span>
          </div>
          <div
            className="flex flex-wrap items-center gap-4 text-xs"
            style={{ color: "var(--text-secondary)" }}
          >
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
              {t("matchmaking.arenaLabel")}:{" "}
              <strong style={{ color: "var(--text-primary)" }}>
                {match.arenaLabel}
              </strong>
            </span>
            {match.status === "LOBBY_ACTIVE" && (
              <span className="inline-flex items-center gap-1.5 font-mono-num">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                {t("matchmaking.joinDeadlineLabel")}:{" "}
                <strong style={{ color: "var(--tone-orange)" }}>
                  {String(mins).padStart(2, "0")}:
                  {String(secs).padStart(2, "0")}
                </strong>
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <span
            className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[11px] font-mono-num"
            style={{
              backgroundColor: "var(--bg-subtle)",
              borderColor: "var(--border)",
              color: "var(--success)",
            }}
          >
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            STANDARD MUTATORS ONLY
          </span>

          {isHost && match.status === "LOBBY_ACTIVE" && (
            <button
              type="button"
              disabled={starting}
              onClick={() => void handleConfirmStart()}
              className="rounded-lg px-4 py-2 text-xs font-bold tracking-[0.08em] uppercase cursor-pointer disabled:opacity-50"
              style={{
                backgroundColor: "var(--accent)",
                color: "var(--accent-foreground)",
              }}
            >
              {t("matchmaking.hostStartMatch")}
            </button>
          )}
        </div>
      </section>

      {/* Private Match Credentials Card (Streamer Mode Aware) */}
      <section className="rlrc-glass rounded-xl p-5 space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xs font-bold uppercase tracking-[0.1em]">
            {t("matchmaking.credentialsTitle")}
          </h2>
          {streamerMode && (
            <span
              className="inline-flex items-center gap-1.5 text-[11px] font-medium"
              style={{ color: "var(--tone-orange)" }}
            >
              <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
              {t("matchmaking.streamerMaskedHint")}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div
            className="rounded-lg border px-4 py-3 flex items-center justify-between gap-3"
            style={{
              backgroundColor: "var(--bg-subtle)",
              borderColor: "var(--border)",
            }}
          >
            <div>
              <div
                className="text-[11px] uppercase tracking-wider"
                style={{ color: "var(--text-muted)" }}
              >
                {t("matchmaking.roomNameLabel")}
              </div>
              <div className="text-sm font-bold font-mono-num mt-0.5">
                {streamerMode ? "••••••••••" : match.roomName}
              </div>
            </div>
            <button
              type="button"
              onClick={() => void handleCopy("name", match.roomName)}
              className="rounded-md border px-3 py-1.5 inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer"
              style={{
                backgroundColor: "var(--bg)",
                borderColor: "var(--border-strong)",
                color:
                  copiedField === "name"
                    ? "var(--success)"
                    : "var(--text-primary)",
              }}
            >
              {copiedField === "name" ? (
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>
                {copiedField === "name"
                  ? t("matchmaking.partyCopied")
                  : t("matchmaking.copySilent")}
              </span>
            </button>
          </div>

          <div
            className="rounded-lg border px-4 py-3 flex items-center justify-between gap-3"
            style={{
              backgroundColor: "var(--bg-subtle)",
              borderColor: "var(--border)",
            }}
          >
            <div>
              <div
                className="text-[11px] uppercase tracking-wider"
                style={{ color: "var(--text-muted)" }}
              >
                {t("matchmaking.roomPasswordLabel")}
              </div>
              <div className="text-sm font-bold font-mono-num mt-0.5">
                {streamerMode ? "••••••••" : match.roomPassword}
              </div>
            </div>
            <button
              type="button"
              onClick={() => void handleCopy("pass", match.roomPassword)}
              className="rounded-md border px-3 py-1.5 inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer"
              style={{
                backgroundColor: "var(--bg)",
                borderColor: "var(--border-strong)",
                color:
                  copiedField === "pass"
                    ? "var(--success)"
                    : "var(--text-primary)",
              }}
            >
              {copiedField === "pass" ? (
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>
                {copiedField === "pass"
                  ? t("matchmaking.partyCopied")
                  : t("matchmaking.copySilent")}
              </span>
            </button>
          </div>
        </div>
      </section>

      {/* Rosters (Blue vs Orange) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {[
          {
            side: "blue" as const,
            title: t("matchmaking.teamBlue"),
            accent: "var(--tone-blue)",
            players: bluePlayers,
          },
          {
            side: "orange" as const,
            title: t("matchmaking.teamOrange"),
            accent: "var(--tone-orange)",
            players: orangePlayers,
          },
        ].map((team) => (
          <section
            key={team.side}
            className="rlrc-glass rounded-xl overflow-hidden"
          >
            <div
              className="h-1 w-full"
              style={{ backgroundColor: team.accent }}
            />
            <div className="p-4 space-y-2.5">
              <div
                className="text-xs font-bold tracking-[0.1em] uppercase"
                style={{ color: team.accent }}
              >
                {team.title}
              </div>
              {team.players.map((p, idx) => (
                <div
                  key={p.userId}
                  className="rounded-lg border px-3.5 py-2.5 flex items-center justify-between gap-2"
                  style={{
                    backgroundColor: "var(--bg-subtle)",
                    borderColor:
                      p.userId === localUserId
                        ? "var(--border-strong)"
                        : "var(--border)",
                  }}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-sm font-semibold truncate">
                      {displayNameFor(p.userId, p.username, team.side, idx)}
                    </span>
                    {p.isHost && (
                      <span
                        className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-bold font-mono-num uppercase"
                        style={{
                          backgroundColor: "var(--tone-blue-bg)",
                          color: "var(--tone-blue)",
                        }}
                      >
                        <Crown className="h-3 w-3" aria-hidden="true" />
                        {t("matchmaking.hostBadge")}
                      </span>
                    )}
                  </div>
                  <span
                    className="text-xs font-mono-num"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    {p.eloBefore} ELO
                  </span>
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>

      {/* Live Lobby Chat (Team Chat & All Chat) */}
      <section className="rlrc-glass rounded-xl p-5 space-y-3.5">
        <div className="flex items-center justify-between gap-3">
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.1em]">
            <MessageSquare className="h-4 w-4" aria-hidden="true" />
            <span>{t("matchmaking.lobbyChatTitle")}</span>
          </div>

          <div
            className="inline-flex rounded-lg p-1 border"
            style={{
              backgroundColor: "var(--bg)",
              borderColor: "var(--border)",
            }}
          >
            {(["team", "all"] as const).map((ch) => {
              const active = chatChannel === ch;
              return (
                <button
                  key={ch}
                  type="button"
                  onClick={() => setChatChannel(ch)}
                  className="rounded-md px-3 py-1 text-xs font-semibold cursor-pointer"
                  style={{
                    backgroundColor: active
                      ? "var(--surface-elevated)"
                      : "transparent",
                    color: active
                      ? "var(--text-primary)"
                      : "var(--text-muted)",
                  }}
                >
                  {ch === "team"
                    ? t("matchmaking.chatTeamTab")
                    : t("matchmaking.chatAllTab")}
                </button>
              );
            })}
          </div>
        </div>

        <div
          className="h-48 overflow-y-auto rounded-lg border p-3.5 space-y-2"
          style={{
            backgroundColor: "var(--bg-subtle)",
            borderColor: "var(--border)",
          }}
        >
          {visibleMessages.length === 0 ? (
            <p className="text-xs" style={{ color: "var(--text-muted)" }}>
              {t("matchmaking.chatEmpty")}
            </p>
          ) : (
            visibleMessages.map((msg) => (
              <div key={msg.id} className="text-xs leading-relaxed">
                <span
                  className="font-mono-num text-[10px] mr-2"
                  style={{ color: "var(--text-muted)" }}
                >
                  {new Date(msg.createdAt).toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
                <strong
                  className="mr-1.5"
                  style={{
                    color:
                      msg.senderId === localUserId
                        ? "var(--tone-blue)"
                        : "var(--text-primary)",
                  }}
                >
                  {msg.senderUsername}:
                </strong>
                <span style={{ color: "var(--text-secondary)" }}>
                  {msg.body}
                </span>
              </div>
            ))
          )}
        </div>

        <form onSubmit={(e) => void handleSendChat(e)} className="flex gap-2">
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            maxLength={500}
            placeholder={t("matchmaking.chatPlaceholder")}
            className="flex-1 rounded-lg border px-3.5 py-2 text-xs"
            style={{
              backgroundColor: "var(--bg-subtle)",
              borderColor: "var(--border)",
              color: "var(--text-primary)",
            }}
          />
          <button
            type="submit"
            disabled={sending || !draft.trim()}
            className="rounded-lg px-4 py-2 inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider cursor-pointer disabled:opacity-50"
            style={{
              backgroundColor: "var(--accent)",
              color: "var(--accent-foreground)",
            }}
          >
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t("matchmaking.chatSend")}</span>
          </button>
        </form>
      </section>
    </div>
  );
}
