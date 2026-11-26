import {
  BRAND_CONFIG,
  DEFAULT_THEME_ID,
  THEMES,
  type AuthSessionResponse,
  type AuthUserDto,
  type GameMode,
  type HwidFingerprintPayload,
  type RegionCode,
  type SecurityStatusResponse,
  type ThemeId,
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
} from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { AccountPanel } from "./components/AccountPanel";
import { BrandMark } from "./components/BrandMark";
import { LobbyStage } from "./components/LobbyStage";
import { SkeletonPanel } from "./components/SkeletonPanel";
import { SocialDock } from "./components/SocialDock";
import {
  ApiError,
  fetchHealth,
  fetchSecurityStatus,
  refreshSession,
  sendSecurityHeartbeat,
} from "./lib/api";
import {
  clearRefreshTokenKeyring,
  getDeviceHwidHashes,
  isTauriRuntime,
  loadRefreshTokenKeyring,
  saveRefreshTokenKeyring,
} from "./lib/tauriBridge";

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
  const [apiConnected, setApiConnected] = useState<boolean>(false);
  const [session, setSession] = useState<AuthSessionResponse | null>(null);
  const [deviceHwid, setDeviceHwid] = useState<HwidFingerprintPayload | null>(
    null
  );
  const [keyringBacked, setKeyringBacked] = useState(false);
  const [securityStatus, setSecurityStatus] =
    useState<SecurityStatusResponse | null>(null);
  const [securityAlert, setSecurityAlert] = useState<string | null>(null);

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
        // Non-fatal if OS probe fails; remains null without fake data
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

  // Whenever session changes, sync OS Keyring & verify HWID/sanctions against live API
  useEffect(() => {
    let active = true;
    if (!session) {
      setSecurityStatus(null);
      setKeyringBacked(false);
      return;
    }

    const syncSecurity = async () => {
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
          }
        }
      }
    };

    void syncSecurity();
    return () => {
      active = false;
    };
  }, [session, deviceHwid]);

  useEffect(() => {
    let active = true;
    const probe = async () => {
      try {
        const health = await fetchHealth();
        if (active) {
          setApiConnected(health.status === "ok");
        }
      } catch {
        if (active) {
          setApiConnected(false);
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

  return (
    <div
      className="h-screen w-screen flex flex-col overflow-hidden"
      style={{ backgroundColor: "var(--bg)", color: "var(--text-primary)" }}
    >
      {/* 1. Bold 64px Game Client Top Bar (Zero web <select> clutter) */}
      <header
        className="h-[64px] shrink-0 flex items-center justify-between gap-4 px-4 border-b"
        style={{
          backgroundColor: "var(--surface-solid)",
          borderColor: "var(--border)",
        }}
      >
        <div className="flex items-center gap-5 h-full">
          <BrandMark />

          {/* Iconic Prominent PLAY Button (LoL / Valorant / FACEIT client feel) */}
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

          {/* Full-Height Uppercase Game Tabs with Bottom Active Indicator */}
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
                  className="h-full px-4 inline-flex items-center text-xs font-bold tracking-[0.1em] uppercase transition-colors cursor-pointer relative"
                  style={{
                    color: active
                      ? "var(--text-primary)"
                      : "var(--text-secondary)",
                    borderBottom: active
                      ? "2px solid var(--accent)"
                      : "2px solid transparent",
                  }}
                >
                  {label}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Right Compact Native Utility Icons (Zero dropdown clutter) */}
        <div className="flex items-center gap-2.5 shrink-0">
          {/* Live API Status Pill */}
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
                backgroundColor: apiConnected
                  ? "var(--success)"
                  : "var(--warning)",
              }}
              aria-hidden="true"
            />
            <span>
              {apiConnected ? t("status.connected") : t("status.disconnected")}
            </span>
          </div>

          {/* Streamer Mode Icon Button */}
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

          {/* Quick Obsidian Matte / Warm Alabaster Light Toggle */}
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

          {/* Settings Gear */}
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
        {/* Left Compact Icon Rail (60px — FACEIT style) */}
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
                  className="h-10 w-10 rounded-xl flex items-center justify-center transition-colors cursor-pointer border"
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
              onSelectRegion={setSelectedRegion}
              selectedMode={selectedMode}
              onSelectMode={setSelectedMode}
              streamerMode={streamerMode}
              deviceHwid={deviceHwid}
              securityStatus={securityStatus}
              securityAlert={securityAlert}
              onOpenAccount={() => setActiveNav("account")}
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
                <div className="max-w-4xl">
                  <SkeletonPanel
                    title={t("nav.lobby")}
                    description={t("status.unwiredDescription")}
                    badge={t("status.unwiredBadge")}
                    rows={4}
                  />
                </div>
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

                  {/* Theme Palette Grid (All 5 Dark + 1 Warm Alabaster Light) */}
                  <div className="space-y-2.5">
                    <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--text-secondary)" }}>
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
                            <span className="flex items-center gap-1" aria-hidden="true">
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
                  <div className="space-y-2.5 pt-2 border-t" style={{ borderColor: "var(--border)" }}>
                    <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--text-secondary)" }}>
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

                  {/* Streamer Mode & Voice Info */}
                  <div className="space-y-3 pt-2 border-t" style={{ borderColor: "var(--border)" }}>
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

                  {/* Clean Legal Disclaimer Footer */}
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
          apiConnected={apiConnected}
          onOpenAccount={() => setActiveNav("account")}
        />
      </div>
    </div>
  );
}
