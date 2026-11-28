import {
  BRAND_CONFIG,
  DEFAULT_THEME_ID,
  LAUNCH_ACTIVE_REGIONS,
  THEMES,
  type AuthSessionResponse,
  type AuthUserDto,
  type FriendDto,
  type FriendListResponse,
  type GameMode,
  type HwidFingerprintPayload,
  type LobbyChatChannel,
  type MatchLobbyDto,
  type PartyDto,
  type PartyInviteDto,
  type QueueCountsDto,
  type QueueTicketDto,
  type ReadyCheckStateDto,
  type RegionCode,
  type SecurityStatusResponse,
  type ThemeId,
  type WsServerEvent,
} from "@rlrc/shared-types";
import { SUPPORTED_LOCALES, type SupportedLocale } from "@rlrc/i18n";
import {
  BarChart3,
  EyeOff,
  FolderSearch,
  Globe,
  Mic,
  Moon,
  Palette,
  Play,
  Settings,
  ShieldCheck,
  Sun,
  Swords,
  UserCheck,
  Volume2,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { AccountPanel } from "./components/AccountPanel";
import { BrandMark } from "./components/BrandMark";
import { LobbyStage } from "./components/LobbyStage";
import { MatchLobbyPanel } from "./components/MatchLobbyPanel";
import { ReadyCheckOverlay } from "./components/ReadyCheckOverlay";
import { SkeletonPanel } from "./components/SkeletonPanel";
import { SocialDock } from "./components/SocialDock";
import {
  ApiError,
  createOrGetParty,
  fetchFriends,
  fetchHealth,
  fetchQueueCounts,
  fetchSecurityStatus,
  inviteUserToParty,
  joinPartyByCode,
  joinQueue,
  kickPartyMember,
  leaveParty,
  leaveQueue,
  markMatchStarted,
  measureRegionPing,
  refreshSession,
  removeFriend,
  respondFriendRequest,
  respondReadyCheck,
  sendFriendRequest,
  sendLobbyChat,
  sendSecurityHeartbeat,
  updatePartySettings,
} from "./lib/api";
import {
  playReadyCheckAlarm,
  playSocialChime,
  triggerDesktopNotification,
} from "./lib/sound";
import {
  clearRefreshTokenKeyring,
  getDeviceHwidHashes,
  isTauriRuntime,
  loadRefreshTokenKeyring,
  requestMatchAttention,
  saveRefreshTokenKeyring,
} from "./lib/tauriBridge";
import { ReconnectingWsClient, type WsConnectionState } from "./lib/wsClient";

type NavSection =
  | "play"
  | "lobby"
  | "replays"
  | "stats"
  | "account"
  | "settings";

export function App() {
  const { t, i18n } = useTranslation();
  const [activeNav, setActiveNav] = useState<NavSection>("play");
  const [theme, setTheme] = useState<ThemeId>(DEFAULT_THEME_ID);
  const [selectedRegion, setSelectedRegion] = useState<RegionCode>("EU");
  const [selectedMode, setSelectedMode] = useState<GameMode>("2v2");
  const [streamerMode, setStreamerMode] = useState(false);
  const [alarmVolume, setAlarmVolume] = useState(0.75);

  const [apiConnected, setApiConnected] = useState<boolean>(false);
  const [wsState, setWsState] = useState<WsConnectionState>("disconnected");
  const [maintenanceMode, setMaintenanceMode] = useState<boolean>(false);
  const [session, setSession] = useState<AuthSessionResponse | null>(null);
  const [deviceHwid, setDeviceHwid] = useState<HwidFingerprintPayload | null>(
    null
  );
  const [keyringBacked, setKeyringBacked] = useState(false);
  const [securityStatus, setSecurityStatus] =
    useState<SecurityStatusResponse | null>(null);
  const [securityAlert, setSecurityAlert] = useState<string | null>(null);

  // Phase 1.4 Live Real-Time State
  const [regionPings, setRegionPings] = useState<
    Partial<Record<RegionCode, number | null>>
  >({});
  const [queueCounts, setQueueCounts] = useState<QueueCountsDto[]>([]);
  const [party, setParty] = useState<PartyDto | null>(null);
  const [queueTicket, setQueueTicket] = useState<QueueTicketDto | null>(null);
  const [readyCheck, setReadyCheck] = useState<ReadyCheckStateDto | null>(null);
  const [activeMatch, setActiveMatch] = useState<MatchLobbyDto | null>(null);
  const [friendData, setFriendData] = useState<FriendListResponse | null>(null);
  const [incomingInvite, setIncomingInvite] = useState<PartyInviteDto | null>(
    null
  );
  const [incomingFriendRequest, setIncomingFriendRequest] =
    useState<FriendDto | null>(null);
  const [socialNotice, setSocialNotice] = useState<string | null>(null);
  const [queueBusy, setQueueBusy] = useState(false);
  const [readyCheckBusy, setReadyCheckBusy] = useState(false);
  const [queueError, setQueueError] = useState<string | null>(null);
  const [socialError, setSocialError] = useState<string | null>(null);

  const alarmVolumeRef = useRef(alarmVolume);
  alarmVolumeRef.current = alarmVolume;
  const tRef = useRef(t);
  tRef.current = t;
  const wsClientRef = useRef<ReconnectingWsClient | null>(null);
  const socialNoticeTimerRef = useRef<number | null>(null);

  const showSocialNotice = useCallback((message: string) => {
    setSocialNotice(message);
    if (socialNoticeTimerRef.current !== null) {
      window.clearTimeout(socialNoticeTimerRef.current);
    }
    socialNoticeTimerRef.current = window.setTimeout(() => {
      setSocialNotice(null);
      socialNoticeTimerRef.current = null;
    }, 5_000);
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);

  // Native Tauri startup: collect locally SHA-256 hashed 5-component HWID & restore OS Keyring session
  useEffect(() => {
    let active = true;
    const bootstrapNativeSecurity = async () => {
      if (!isTauriRuntime()) return;

      try {
        const hwid = await getDeviceHwidHashes();
        if (active && hwid) {
          setDeviceHwid(hwid);
        }
      } catch {
        // Non-fatal; remains null without fake data
      }

      try {
        const storedRefreshToken = await loadRefreshTokenKeyring();
        if (!active || !storedRefreshToken) return;
        const refreshed = await refreshSession(storedRefreshToken);
        if (!active) return;
        await saveRefreshTokenKeyring(refreshed.refreshToken);
        setKeyringBacked(true);
        setSession(refreshed);
      } catch {
        await clearRefreshTokenKeyring().catch(() => undefined);
      }
    };

    void bootstrapNativeSecurity();
    return () => {
      active = false;
    };
  }, []);

  const refreshFriendsList = useCallback(async (accessToken: string) => {
    try {
      const data = await fetchFriends(accessToken);
      setFriendData(data);
    } catch {
      // Non-fatal
    }
  }, []);

  // Whenever session changes, sync OS Keyring, verify HWID/sanctions & load friends
  useEffect(() => {
    let active = true;
    if (!session) {
      setSecurityStatus(null);
      setKeyringBacked(false);
      setFriendData(null);
      setParty(null);
      setQueueTicket(null);
      setReadyCheck(null);
      setActiveMatch(null);
      setIncomingInvite(null);
      setIncomingFriendRequest(null);
      setSocialNotice(null);
      return;
    }

    const syncSecurityAndSocial = async () => {
      if (isTauriRuntime()) {
        try {
          const saved = await saveRefreshTokenKeyring(session.refreshToken);
          if (active) setKeyringBacked(saved);
        } catch {
          if (active) setKeyringBacked(false);
        }
      }

      try {
        const status = deviceHwid
          ? await sendSecurityHeartbeat(
              session.accessToken,
              deviceHwid,
              "RLRC Windows Desktop"
            )
          : await fetchSecurityStatus(session.accessToken);
        if (active) {
          setSecurityStatus(status);
          setSecurityAlert(null);
        }
      } catch (err) {
        if (!active) return;
        if (err instanceof ApiError) {
          setSecurityAlert(`${err.code}: ${err.message}`);
          if (
            err.code === "BAN_EVASION_DETECTED" ||
            err.code === "ACCOUNT_BANNED"
          ) {
            await clearRefreshTokenKeyring().catch(() => undefined);
            setSession(null);
            return;
          }
        }
      }

      if (active) {
        await refreshFriendsList(session.accessToken);
      }
    };

    void syncSecurityAndSocial();
    return () => {
      active = false;
    };
  }, [session, deviceHwid, refreshFriendsList]);

  // Health + Live Regional RTT Ping Probe + Queue Counts Polling Fallback
  useEffect(() => {
    let active = true;
    const probe = async () => {
      try {
        const health = await fetchHealth();
        if (!active) return;
        setApiConnected(health.status === "ok" || health.status === "maintenance");
        setMaintenanceMode(health.maintenanceMode);

        const [euPing, naePing, countsResp] = await Promise.all([
          measureRegionPing(LAUNCH_ACTIVE_REGIONS[0] ?? "EU"),
          measureRegionPing(LAUNCH_ACTIVE_REGIONS[1] ?? "NA-E"),
          fetchQueueCounts().catch(() => null),
        ]);
        if (!active) return;
        setRegionPings({
          EU: euPing,
          "NA-E": naePing,
        });
        if (countsResp) {
          setQueueCounts(countsResp.counts);
        }
      } catch {
        if (active) {
          setApiConnected(false);
          setRegionPings({});
        }
      }
    };
    void probe();
    const timer = window.setInterval(() => void probe(), 15_000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);

  // Auto-Reconnecting Authenticated WebSocket with Full State Hydration
  useEffect(() => {
    const accessToken = session?.accessToken ?? null;

    const handleWsEvent = (event: WsServerEvent) => {
      switch (event.type) {
        case "hydrated": {
          setMaintenanceMode(event.maintenanceMode);
          if (event.party !== undefined) {
            setParty(event.party);
            if (event.party) {
              setSelectedRegion(event.party.region);
              setSelectedMode(event.party.mode);
            }
          }
          if (event.queueTicket !== undefined) setQueueTicket(event.queueTicket);
          if (event.readyCheck !== undefined) setReadyCheck(event.readyCheck);
          if (event.activeMatch !== undefined) setActiveMatch(event.activeMatch);
          if (event.queueCounts) setQueueCounts(event.queueCounts);
          if (accessToken) {
            void refreshFriendsList(accessToken);
          }
          break;
        }
        case "queue_counts": {
          setQueueCounts(event.counts);
          break;
        }
        case "party_updated": {
          setParty(event.party);
          if (event.party) {
            setSelectedRegion(event.party.region);
            setSelectedMode(event.party.mode);
          }
          break;
        }
        case "party_invite_received": {
          setIncomingInvite(event.invite);
          playSocialChime(alarmVolumeRef.current);
          void requestMatchAttention(false);
          break;
        }
        case "friend_request_received": {
          setIncomingFriendRequest(event.request);
          playSocialChime(alarmVolumeRef.current);
          void requestMatchAttention(false);
          triggerDesktopNotification(
            `${BRAND_CONFIG.shortName} — ${tRef.current("matchmaking.friendRequestBanner")} ${event.request.username}`,
            `${event.request.username}`
          );
          if (accessToken) {
            void refreshFriendsList(accessToken);
          }
          break;
        }
        case "friends_updated": {
          if (accessToken) {
            void refreshFriendsList(accessToken);
          }
          if (event.reason === "request_accepted") {
            setIncomingFriendRequest(null);
            if (event.actorUsername) {
              showSocialNotice(
                `${event.actorUsername} ${tRef.current("matchmaking.friendAcceptedNotice")}`
              );
              playSocialChime(alarmVolumeRef.current);
            }
          }
          break;
        }
        case "queue_updated": {
          setQueueTicket(event.ticket);
          break;
        }
        case "ready_check_started": {
          setReadyCheck(event.readyCheck);
          setQueueTicket(null);
          setQueueError(null);
          playReadyCheckAlarm(alarmVolumeRef.current);
          void requestMatchAttention(true);
          triggerDesktopNotification(
            `${BRAND_CONFIG.shortName} — Match Found`,
            `${event.readyCheck.mode.toUpperCase()} Ranked (${event.readyCheck.region}) — Accept within 30s`
          );
          break;
        }
        case "ready_check_updated": {
          setReadyCheck(event.readyCheck);
          break;
        }
        case "ready_check_cancelled": {
          setReadyCheck(null);
          if (!event.requeued) {
            setQueueError(
              "Ready-check cancelled. Refreshing account sanction status."
            );
            if (accessToken) {
              void fetchSecurityStatus(accessToken)
                .then((status) => setSecurityStatus(status))
                .catch(() => undefined);
            }
          }
          break;
        }
        case "match_lobby_created": {
          setReadyCheck(null);
          setQueueTicket(null);
          setActiveMatch(event.match);
          setActiveNav("lobby");
          void requestMatchAttention(true);
          break;
        }
        case "match_lobby_updated": {
          setActiveMatch(
            event.match.status === "CANCELLED" ? null : event.match
          );
          break;
        }
        case "lobby_chat_message": {
          setActiveMatch((prev) => {
            if (!prev || prev.matchId !== event.message.matchId) return prev;
            if (prev.messages.some((m) => m.id === event.message.id)) {
              return prev;
            }
            return { ...prev, messages: [...prev.messages, event.message] };
          });
          break;
        }
        case "presence_updated": {
          setFriendData((prev) => {
            if (!prev) return prev;
            return {
              ...prev,
              friends: prev.friends.map((f) =>
                f.userId === event.userId
                  ? { ...f, presence: event.presence }
                  : f
              ),
            };
          });
          break;
        }
        case "maintenance_notice": {
          setMaintenanceMode(event.enabled);
          break;
        }
        case "pong":
        case "error":
          break;
      }
    };

    const client = new ReconnectingWsClient(
      accessToken,
      handleWsEvent,
      setWsState
    );
    wsClientRef.current = client;
    client.start();

    // Immediately close WS cleanly on tab/app exit so server starts disconnect eviction promptly
    const handlePageHide = () => {
      client.stop();
    };
    window.addEventListener("pagehide", handlePageHide);
    window.addEventListener("beforeunload", handlePageHide);

    return () => {
      window.removeEventListener("pagehide", handlePageHide);
      window.removeEventListener("beforeunload", handlePageHide);
      client.stop();
      wsClientRef.current = null;
    };
  }, [session?.accessToken, refreshFriendsList, showSocialNotice]);

  const handleLocaleChange = (nextLocale: SupportedLocale) => {
    void i18n.changeLanguage(nextLocale);
  };

  const handleSessionChange = (next: AuthSessionResponse | null) => {
    if (!next) {
      void clearRefreshTokenKeyring().catch(() => undefined);
      setSecurityStatus(null);
      setKeyringBacked(false);
    } else {
      setSecurityAlert(null);
    }
    setSession(next);
  };

  const handleUserUpdate = (user: AuthUserDto) => {
    setSession((prev) => (prev ? { ...prev, user } : null));
  };

  const toggleQuickLightDark = () => {
    setTheme((prev) =>
      prev === "warm-alabaster" ? "obsidian-matte" : "warm-alabaster"
    );
  };

  // Phase 1.4 Action Handlers
  const handleSelectMode = (nextMode: GameMode) => {
    if (party && session && party.leaderUserId !== session.user.id) {
      return;
    }
    setSelectedMode(nextMode);
    if (party && session && !queueTicket) {
      void updatePartySettings(session.accessToken, selectedRegion, nextMode)
        .then((res) => setParty(res.party))
        .catch((err) => {
          if (err instanceof ApiError) setQueueError(err.message);
        });
    }
  };

  const handleSelectRegion = (nextRegion: RegionCode) => {
    if (party && session && party.leaderUserId !== session.user.id) {
      return;
    }
    setSelectedRegion(nextRegion);
    if (party && session && !queueTicket) {
      void updatePartySettings(session.accessToken, nextRegion, selectedMode)
        .then((res) => setParty(res.party))
        .catch((err) => {
          if (err instanceof ApiError) setQueueError(err.message);
        });
    }
  };

  const handleCreateParty = async () => {
    if (!session) return;
    setQueueError(null);
    try {
      const res = await createOrGetParty(
        session.accessToken,
        selectedRegion,
        selectedMode
      );
      setParty(res.party);
    } catch (err) {
      if (err instanceof ApiError) setQueueError(err.message);
    }
  };

  const handleJoinPartyCode = async (code: string) => {
    if (!session) return;
    setQueueError(null);
    try {
      const res = await joinPartyByCode(session.accessToken, code);
      setParty(res.party);
      setIncomingInvite(null);
    } catch (err) {
      if (err instanceof ApiError) setQueueError(err.message);
    }
  };

  const handleLeaveParty = async () => {
    if (!session) return;
    setQueueError(null);
    try {
      await leaveParty(session.accessToken);
      setParty(null);
    } catch (err) {
      if (err instanceof ApiError) setQueueError(err.message);
    }
  };

  const handleKickMember = async (targetUserId: string) => {
    if (!session) return;
    setQueueError(null);
    try {
      const res = await kickPartyMember(session.accessToken, targetUserId);
      setParty(res.party);
    } catch (err) {
      if (err instanceof ApiError) setQueueError(err.message);
    }
  };

  const handleJoinQueue = async () => {
    if (!session || queueBusy) return;
    setQueueBusy(true);
    setQueueError(null);
    try {
      const res = await joinQueue(
        session.accessToken,
        selectedRegion,
        selectedMode
      );
      setQueueTicket(res.ticket);
    } catch (err) {
      if (err instanceof ApiError) setQueueError(err.message);
    } finally {
      setQueueBusy(false);
    }
  };

  const handleLeaveQueue = async () => {
    if (!session || queueBusy) return;
    setQueueBusy(true);
    try {
      await leaveQueue(session.accessToken);
      setQueueTicket(null);
    } catch (err) {
      if (err instanceof ApiError) setQueueError(err.message);
    } finally {
      setQueueBusy(false);
    }
  };

  const handleRespondReadyCheck = async (accept: boolean) => {
    if (!session || !readyCheck || readyCheckBusy) return;
    setReadyCheckBusy(true);
    try {
      const res = await respondReadyCheck(
        session.accessToken,
        readyCheck.readyCheckId,
        accept
      );
      if (res.status === "waiting") {
        setReadyCheck(res.readyCheck);
      } else if (res.status === "matched") {
        setReadyCheck(null);
        setActiveMatch(res.match);
        setActiveNav("lobby");
      } else {
        setReadyCheck(null);
      }
    } catch (err) {
      if (err instanceof ApiError) setQueueError(err.message);
    } finally {
      setReadyCheckBusy(false);
    }
  };

  const handleAddFriend = async (username: string) => {
    if (!session) return;
    setSocialError(null);
    try {
      await sendFriendRequest(session.accessToken, username);
      await refreshFriendsList(session.accessToken);
    } catch (err) {
      if (err instanceof ApiError) setSocialError(err.message);
    }
  };

  const handleRespondFriend = async (friendshipId: string, accept: boolean) => {
    if (!session) return;
    setSocialError(null);
    try {
      await respondFriendRequest(session.accessToken, friendshipId, accept);
      await refreshFriendsList(session.accessToken);
    } catch (err) {
      if (err instanceof ApiError) setSocialError(err.message);
    }
  };

  const handleRemoveFriend = async (friendshipId: string) => {
    if (!session) return;
    setSocialError(null);
    try {
      await removeFriend(session.accessToken, friendshipId);
      await refreshFriendsList(session.accessToken);
    } catch (err) {
      if (err instanceof ApiError) setSocialError(err.message);
    }
  };

  const handleInviteFriendToParty = async (userId: string) => {
    if (!session) return;
    setSocialError(null);
    try {
      await inviteUserToParty(session.accessToken, userId);
    } catch (err) {
      if (err instanceof ApiError) setSocialError(err.message);
    }
  };

  const handleStartMatch = async (matchId: string) => {
    if (!session) return;
    try {
      const res = await markMatchStarted(session.accessToken, matchId);
      setActiveMatch(res.match);
    } catch (err) {
      if (err instanceof ApiError) setQueueError(err.message);
    }
  };

  const handleSendLobbyChat = async (
    matchId: string,
    channel: LobbyChatChannel,
    body: string
  ) => {
    if (!session) return;
    const sentOverWs = wsClientRef.current?.send({
      type: "lobby_chat_send",
      matchId,
      channel,
      body,
    });
    if (!sentOverWs) {
      const res = await sendLobbyChat(session.accessToken, matchId, channel, body);
      setActiveMatch((prev) => {
        if (!prev || prev.matchId !== matchId) return prev;
        if (prev.messages.some((m) => m.id === res.message.id)) return prev;
        return { ...prev, messages: [...prev.messages, res.message] };
      });
    }
  };

  const topTabs: ReadonlyArray<{
    id: NavSection;
    label: string;
    icon: typeof Play;
  }> = [
    { id: "lobby", label: t("nav.lobby"), icon: Swords },
    { id: "replays", label: t("nav.replays"), icon: FolderSearch },
    { id: "stats", label: t("nav.stats"), icon: BarChart3 },
  ];

  const railItems: ReadonlyArray<{
    id: NavSection;
    label: string;
    icon: typeof Play;
  }> = [
    { id: "play", label: t("nav.play"), icon: Play },
    { id: "lobby", label: t("nav.lobby"), icon: Swords },
    { id: "replays", label: t("nav.replays"), icon: FolderSearch },
    { id: "stats", label: t("nav.stats"), icon: BarChart3 },
    { id: "account", label: t("auth.accountNav"), icon: UserCheck },
  ];

  const liveConnected = apiConnected && wsState === "connected";

  return (
    <div
      className="h-screen w-screen flex flex-col overflow-hidden"
      style={{ backgroundColor: "var(--bg)", color: "var(--text-primary)" }}
    >
      {/* Ready-Check Overlay (Zero Ads) */}
      {readyCheck && (
        <ReadyCheckOverlay
          readyCheck={readyCheck}
          busy={readyCheckBusy}
          onRespond={(accept) => void handleRespondReadyCheck(accept)}
        />
      )}

      {/* 1. Bold 64px Game Client Top Bar */}
      <header
        className="h-[64px] shrink-0 flex items-center justify-between gap-4 px-4 border-b"
        style={{
          backgroundColor: "var(--surface-solid)",
          borderColor: "var(--border)",
        }}
      >
        <div className="flex items-center gap-5 h-full">
          <BrandMark />

          <button
            type="button"
            onClick={() => setActiveNav("play")}
            aria-current={activeNav === "play" ? "page" : undefined}
            className="h-10 px-6 rounded-lg inline-flex items-center gap-2 text-xs font-bold tracking-[0.14em] uppercase transition-colors cursor-pointer border"
            style={{
              backgroundColor:
                activeNav === "play" ? "var(--accent)" : "var(--bg-subtle)",
              color:
                activeNav === "play"
                  ? "var(--accent-foreground)"
                  : "var(--text-primary)",
              borderColor:
                activeNav === "play" ? "transparent" : "var(--border-strong)",
            }}
          >
            <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
            <span>{t("nav.play")}</span>
          </button>

          <nav
            aria-label="Primary game navigation"
            className="hidden sm:flex items-center gap-1 h-full"
          >
            {topTabs.map(({ id, label }) => {
              const active = activeNav === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveNav(id)}
                  aria-current={active ? "page" : undefined}
                  className="h-full px-4 inline-flex items-center gap-2 text-xs font-bold tracking-[0.1em] uppercase transition-colors cursor-pointer relative"
                  style={{
                    color: active
                      ? "var(--text-primary)"
                      : "var(--text-secondary)",
                    borderBottom: active
                      ? "2px solid var(--accent)"
                      : "2px solid transparent",
                  }}
                >
                  <span>{label}</span>
                  {id === "lobby" && activeMatch && (
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: "var(--tone-blue)" }}
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Right Compact Native Utility Icons */}
        <div className="flex items-center gap-2.5 shrink-0">
          <div
            className="hidden md:flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-mono-num"
            style={{
              backgroundColor: "var(--bg-subtle)",
              borderColor: "var(--border)",
              color: "var(--text-secondary)",
            }}
          >
            <span
              className="h-2 w-2 rounded-full"
              style={{
                backgroundColor: maintenanceMode
                  ? "var(--warning)"
                  : liveConnected
                    ? "var(--success)"
                    : "var(--warning)",
              }}
              aria-hidden="true"
            />
            <span>
              {maintenanceMode
                ? t("status.maintenance")
                : liveConnected
                  ? t("status.connected")
                  : wsState === "connecting"
                    ? t("status.connecting")
                    : t("status.disconnected")}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setStreamerMode((v) => !v)}
            aria-pressed={streamerMode}
            title={t("desktop.streamerMode")}
            aria-label={t("desktop.streamerMode")}
            className="h-9 w-9 rounded-lg border flex items-center justify-center cursor-pointer transition-colors"
            style={{
              backgroundColor: streamerMode
                ? "var(--tone-orange-bg)"
                : "var(--bg-subtle)",
              borderColor: streamerMode ? "var(--tone-orange)" : "var(--border)",
              color: streamerMode ? "var(--tone-orange)" : "var(--text-secondary)",
            }}
          >
            <EyeOff className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={toggleQuickLightDark}
            title={t("themes.label")}
            aria-label={t("themes.label")}
            className="h-9 w-9 rounded-lg border flex items-center justify-center cursor-pointer transition-colors"
            style={{
              backgroundColor: "var(--bg-subtle)",
              borderColor: "var(--border)",
              color: "var(--text-secondary)",
            }}
          >
            {theme === "warm-alabaster" ? (
              <Moon className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Sun className="h-4 w-4" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveNav("settings")}
            title={t("nav.settings")}
            aria-label={t("nav.settings")}
            className="h-9 w-9 rounded-lg border flex items-center justify-center cursor-pointer transition-colors"
            style={{
              backgroundColor:
                activeNav === "settings"
                  ? "var(--surface-elevated)"
                  : "var(--bg-subtle)",
              borderColor:
                activeNav === "settings"
                  ? "var(--border-strong)"
                  : "var(--border)",
              color:
                activeNav === "settings"
                  ? "var(--text-primary)"
                  : "var(--text-secondary)",
            }}
          >
            <Settings className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* 2. Main 3-Column Viewport-Locked Client Body */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        <aside
          className="w-[60px] shrink-0 border-r py-4 flex flex-col items-center justify-between"
          style={{
            backgroundColor: "var(--surface-solid)",
            borderColor: "var(--border)",
          }}
        >
          <div className="flex flex-col items-center gap-2.5">
            {railItems.map(({ id, label, icon: Icon }) => {
              const active = activeNav === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveNav(id)}
                  title={label}
                  aria-label={label}
                  aria-current={active ? "page" : undefined}
                  className="h-10 w-10 rounded-xl flex items-center justify-center transition-colors cursor-pointer border relative"
                  style={{
                    backgroundColor: active
                      ? "var(--surface-elevated)"
                      : "transparent",
                    borderColor: active
                      ? "var(--border-strong)"
                      : "transparent",
                    color: active ? "var(--text-primary)" : "var(--text-muted)",
                  }}
                >
                  <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                  {id === "lobby" && activeMatch && (
                    <span
                      className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full"
                      style={{ backgroundColor: "var(--tone-blue)" }}
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </div>

          <div
            title="EAC-Safe Client (Zero Game Memory Access)"
            className="h-9 w-9 rounded-xl flex items-center justify-center"
            style={{ color: "var(--success)" }}
          >
            <ShieldCheck className="h-[18px] w-[18px]" aria-hidden="true" />
          </div>
        </aside>

        {/* Center Stage */}
        <main className="flex-1 min-w-0 h-full overflow-hidden">
          {activeNav === "play" && (
            <LobbyStage
              session={session}
              selectedRegion={selectedRegion}
              onSelectRegion={handleSelectRegion}
              selectedMode={selectedMode}
              onSelectMode={handleSelectMode}
              streamerMode={streamerMode}
              deviceHwid={deviceHwid}
              securityStatus={securityStatus}
              securityAlert={securityAlert}
              regionPings={regionPings}
              queueCounts={queueCounts}
              party={party}
              queueTicket={queueTicket}
              queueBusy={queueBusy}
              queueError={queueError}
              maintenanceMode={maintenanceMode}
              hasActiveMatch={Boolean(activeMatch)}
              onOpenAccount={() => setActiveNav("account")}
              onOpenMatchLobby={() => setActiveNav("lobby")}
              onCreateParty={handleCreateParty}
              onJoinPartyCode={handleJoinPartyCode}
              onLeaveParty={handleLeaveParty}
              onKickMember={handleKickMember}
              onJoinQueue={handleJoinQueue}
              onLeaveQueue={handleLeaveQueue}
            />
          )}

          {activeNav !== "play" && (
            <div className="h-full overflow-y-auto p-7">
              {activeNav === "account" && (
                <AccountPanel
                  session={session}
                  deviceHwid={deviceHwid}
                  keyringBacked={keyringBacked}
                  securityStatus={securityStatus}
                  securityAlert={securityAlert}
                  onSessionChange={handleSessionChange}
                  onUserUpdate={handleUserUpdate}
                />
              )}

              {activeNav === "lobby" && (
                <MatchLobbyPanel
                  match={activeMatch}
                  localUserId={session?.user.id ?? null}
                  streamerMode={streamerMode}
                  onStartMatch={handleStartMatch}
                  onSendChat={handleSendLobbyChat}
                  onGoPlay={() => setActiveNav("play")}
                />
              )}

              {activeNav === "replays" && (
                <div className="max-w-4xl">
                  <SkeletonPanel
                    title={t("desktop.replayWatcherTitle")}
                    description={t("desktop.replayWatcherHint")}
                    badge={t("status.unwiredBadge")}
                    rows={3}
                  />
                </div>
              )}

              {activeNav === "stats" && (
                <div className="max-w-4xl">
                  <SkeletonPanel
                    title={t("desktop.statsTitle")}
                    description={t("desktop.statsPending")}
                    badge={t("status.unwiredBadge")}
                    rows={4}
                  />
                </div>
              )}

              {activeNav === "settings" && (
                <section className="rlrc-glass max-w-2xl rounded-xl p-6 space-y-5">
                  <h1 className="text-lg font-bold tracking-tight">
                    {t("nav.settings")}
                  </h1>

                  {/* Theme Palette Grid */}
                  <div className="space-y-2.5">
                    <div
                      className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      <Palette className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{t("themes.label")}</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {THEMES.map((item) => {
                        const active = theme === item.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => setTheme(item.id)}
                            aria-pressed={active}
                            className="flex items-center justify-between rounded-lg border px-3.5 py-2.5 text-xs font-medium cursor-pointer transition-colors"
                            style={{
                              backgroundColor: active
                                ? "var(--surface-elevated)"
                                : "var(--bg-subtle)",
                              borderColor: active
                                ? "var(--border-strong)"
                                : "var(--border)",
                              color: "var(--text-primary)",
                            }}
                          >
                            <span>{t(item.labelKey)}</span>
                            <span
                              className="flex items-center gap-1"
                              aria-hidden="true"
                            >
                              <span
                                className="h-3.5 w-3.5 rounded-full border"
                                style={{
                                  backgroundColor: item.swatchBg,
                                  borderColor: "var(--border-strong)",
                                }}
                              />
                              <span
                                className="h-3.5 w-3.5 rounded-full border"
                                style={{
                                  backgroundColor: item.swatchAccent,
                                  borderColor: "var(--border-strong)",
                                }}
                              />
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Language Selector */}
                  <div
                    className="space-y-2.5 pt-2 border-t"
                    style={{ borderColor: "var(--border)" }}
                  >
                    <div
                      className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{t("locale.label")}</span>
                    </div>
                    <div className="flex gap-2">
                      {SUPPORTED_LOCALES.map((loc) => {
                        const active = i18n.language === loc;
                        return (
                          <button
                            key={loc}
                            type="button"
                            onClick={() => handleLocaleChange(loc)}
                            aria-pressed={active}
                            className="rounded-lg border px-4 py-2 text-xs font-semibold cursor-pointer"
                            style={{
                              backgroundColor: active
                                ? "var(--accent)"
                                : "var(--bg-subtle)",
                              borderColor: active
                                ? "transparent"
                                : "var(--border)",
                              color: active
                                ? "var(--accent-foreground)"
                                : "var(--text-primary)",
                            }}
                          >
                            {t(`locale.${loc}`)}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Streamer Mode, Alarm Volume & Voice Info */}
                  <div
                    className="space-y-3 pt-2 border-t"
                    style={{ borderColor: "var(--border)" }}
                  >
                    <div
                      className="flex items-center justify-between gap-4 rounded-lg border p-4"
                      style={{
                        backgroundColor: "var(--bg-subtle)",
                        borderColor: "var(--border)",
                      }}
                    >
                      <div>
                        <div className="text-xs font-semibold">
                          {t("desktop.streamerMode")}
                        </div>
                        <p
                          className="text-xs mt-0.5"
                          style={{ color: "var(--text-secondary)" }}
                        >
                          {t("desktop.streamerModeHint")}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setStreamerMode((v) => !v)}
                        aria-pressed={streamerMode}
                        className="rounded-md px-3.5 py-1.5 text-xs font-semibold cursor-pointer border"
                        style={{
                          backgroundColor: streamerMode
                            ? "var(--accent)"
                            : "var(--bg)",
                          color: streamerMode
                            ? "var(--accent-foreground)"
                            : "var(--text-primary)",
                          borderColor: "var(--border-strong)",
                        }}
                      >
                        {streamerMode ? "ON" : "OFF"}
                      </button>
                    </div>

                    <div
                      className="flex items-center justify-between gap-4 rounded-lg border p-4"
                      style={{
                        backgroundColor: "var(--bg-subtle)",
                        borderColor: "var(--border)",
                      }}
                    >
                      <div className="flex items-center gap-2.5">
                        <Volume2
                          className="h-4 w-4 shrink-0"
                          style={{ color: "var(--text-secondary)" }}
                          aria-hidden="true"
                        />
                        <label
                          htmlFor="alarm-volume-range"
                          className="text-xs font-semibold"
                        >
                          {t("matchmaking.alarmVolumeLabel")}
                        </label>
                      </div>
                      <div className="flex items-center gap-3">
                        <input
                          id="alarm-volume-range"
                          type="range"
                          min={0}
                          max={100}
                          value={Math.round(alarmVolume * 100)}
                          onChange={(e) =>
                            setAlarmVolume(Number(e.target.value) / 100)
                          }
                          className="w-28"
                        />
                        <span className="text-xs font-mono-num w-9 text-right">
                          {Math.round(alarmVolume * 100)}%
                        </span>
                      </div>
                    </div>

                    <div
                      className="flex items-start gap-2.5 rounded-lg border p-4"
                      style={{
                        backgroundColor: "var(--bg-subtle)",
                        borderColor: "var(--border)",
                      }}
                    >
                      <Mic
                        className="h-4 w-4 mt-0.5 shrink-0"
                        style={{ color: "var(--text-secondary)" }}
                        aria-hidden="true"
                      />
                      <div>
                        <div className="text-xs font-semibold">
                          {t("desktop.voiceTitle")}
                        </div>
                        <p
                          className="text-xs mt-0.5"
                          style={{ color: "var(--text-secondary)" }}
                        >
                          {t("desktop.voiceHint")}
                        </p>
                      </div>
                    </div>
                  </div>

                  <p
                    className="text-[11px] leading-relaxed pt-2 border-t"
                    style={{
                      borderColor: "var(--border)",
                      color: "var(--text-muted)",
                    }}
                  >
                    {t(BRAND_CONFIG.disclaimerKey)}
                  </p>
                </section>
              )}
            </div>
          )}
        </main>

        {/* Right Persistent 300px Social & Voice Dock */}
        <SocialDock
          session={session}
          apiConnected={liveConnected}
          friendData={friendData}
          incomingInvite={incomingInvite}
          incomingFriendRequest={incomingFriendRequest}
          socialNotice={socialNotice}
          socialError={socialError}
          onOpenAccount={() => setActiveNav("account")}
          onAddFriend={handleAddFriend}
          onRespondFriend={handleRespondFriend}
          onRemoveFriend={handleRemoveFriend}
          onInviteFriendToParty={handleInviteFriendToParty}
          onAcceptPartyInvite={handleJoinPartyCode}
          onDismissPartyInvite={() => setIncomingInvite(null)}
          onDismissFriendRequest={() => setIncomingFriendRequest(null)}
        />
      </div>
    </div>
  );
}
