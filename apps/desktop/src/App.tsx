import {
  DEFAULT_THEME_ID,
  THEMES,
  type AuthSessionResponse,
  type AuthUserDto,
  type GameMode,
  type RegionCode,
  type ThemeId,
} from "@rlrc/shared-types";
import { SUPPORTED_LOCALES, type SupportedLocale } from "@rlrc/i18n";
import {
  BarChart3,
  EyeOff,
  FolderSearch,
  Globe,
  Mic,
  Palette,
  Play,
  Settings,
  ShieldCheck,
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
import { fetchHealth } from "./lib/api";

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

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);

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

  const handleUserUpdate = (user: AuthUserDto) => {
    setSession((prev) => (prev ? { ...prev, user } : null));
  };

  const topTabs: ReadonlyArray<{
    id: NavSection;
    label: string;
    icon: typeof Play;
    primary?: boolean;
  }> = [
    { id: "play", label: t("nav.play"), icon: Play, primary: true },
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
      {/* 1. Fixed Native Game Client Top Bar (52px) */}
      <header
        className="h-[52px] shrink-0 flex items-center justify-between gap-3 px-3.5 border-b"
        style={{
          backgroundColor: "var(--surface-solid)",
          borderColor: "var(--border)",
        }}
      >
        <div className="flex items-center gap-4 min-w-0">
          <BrandMark compact />

          {/* Primary Horizontal Game Tabs (LoL / Valorant / FACEIT style) */}
          <nav aria-label="Primary game navigation" className="flex items-center gap-1">
            {topTabs.map(({ id, label, icon: Icon, primary }) => {
              const active = activeNav === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveNav(id)}
                  aria-current={active ? "page" : undefined}
                  className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold tracking-wide transition-colors cursor-pointer"
                  style={
                    primary
                      ? {
                          backgroundColor: active
                            ? "var(--accent)"
                            : "var(--surface-elevated)",
                          color: active
                            ? "var(--accent-foreground)"
                            : "var(--text-primary)",
                          border: "1px solid var(--border-strong)",
                        }
                      : {
                          backgroundColor: active
                            ? "var(--accent-subtle)"
                            : "transparent",
                          color: active
                            ? "var(--text-primary)"
                            : "var(--text-secondary)",
                        }
                  }
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Right Utility Strip */}
        <div className="flex items-center gap-2 shrink-0">
          {/* Live API Status Dot */}
          <div
            className="hidden sm:flex items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] font-medium"
            style={{
              backgroundColor: "var(--bg-subtle)",
              borderColor: "var(--border)",
              color: "var(--text-secondary)",
            }}
          >
            <span
              className="h-1.5 w-1.5 rounded-full"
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

          {/* Streamer Mode Quick Toggle */}
          <button
            type="button"
            onClick={() => setStreamerMode((v) => !v)}
            aria-pressed={streamerMode}
            title={t("desktop.streamerMode")}
            className="inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium cursor-pointer"
            style={{
              backgroundColor: streamerMode
                ? "var(--tone-orange-bg)"
                : "var(--bg-subtle)",
              borderColor: streamerMode ? "var(--tone-orange)" : "var(--border)",
              color: streamerMode ? "var(--tone-orange)" : "var(--text-secondary)",
            }}
          >
            <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden md:inline">{t("desktop.streamerMode")}</span>
          </button>

          {/* Theme Switcher */}
          <label className="flex items-center gap-1 text-[11px]">
            <Palette
              className="h-3.5 w-3.5 hidden sm:block"
              style={{ color: "var(--text-muted)" }}
              aria-hidden="true"
            />
            <span className="sr-only">{t("themes.label")}</span>
            <select
              aria-label={t("themes.label")}
              value={theme}
              onChange={(e) => setTheme(e.target.value as ThemeId)}
              className="rounded-md border px-2 py-1 text-[11px] font-medium cursor-pointer"
              style={{
                backgroundColor: "var(--bg-subtle)",
                borderColor: "var(--border)",
                color: "var(--text-primary)",
              }}
            >
              {THEMES.map((item) => (
                <option key={item.id} value={item.id}>
                  {t(item.labelKey)}
                </option>
              ))}
            </select>
          </label>

          {/* Language Switcher */}
          <label className="flex items-center gap-1 text-[11px]">
            <Globe
              className="h-3.5 w-3.5 hidden sm:block"
              style={{ color: "var(--text-muted)" }}
              aria-hidden="true"
            />
            <span className="sr-only">{t("locale.label")}</span>
            <select
              aria-label={t("locale.label")}
              value={i18n.language as SupportedLocale}
              onChange={(e) =>
                handleLocaleChange(e.target.value as SupportedLocale)
              }
              className="rounded-md border px-1.5 py-1 text-[11px] font-medium cursor-pointer"
              style={{
                backgroundColor: "var(--bg-subtle)",
                borderColor: "var(--border)",
                color: "var(--text-primary)",
              }}
            >
              {SUPPORTED_LOCALES.map((loc) => (
                <option key={loc} value={loc}>
                  {loc === "en-US" ? "EN" : "TR"}
                </option>
              ))}
            </select>
          </label>

          {/* Account Trigger Pill */}
          <button
            type="button"
            onClick={() => setActiveNav("account")}
            className="rounded-md border px-2.5 py-1 text-[11px] font-semibold cursor-pointer"
            style={{
              backgroundColor:
                activeNav === "account"
                  ? "var(--accent)"
                  : "var(--bg-subtle)",
              borderColor: "var(--border-strong)",
              color:
                activeNav === "account"
                  ? "var(--accent-foreground)"
                  : "var(--text-primary)",
            }}
          >
            {session ? session.user.username : t("auth.signInButton")}
          </button>
        </div>
      </header>

      {/* 2. Main 3-Column Native App Body (Locked to remaining viewport height) */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        {/* Left Compact Icon Rail (56px — FACEIT style) */}
        <aside
          className="w-14 shrink-0 border-r py-3 flex flex-col items-center justify-between"
          style={{
            backgroundColor: "var(--surface-solid)",
            borderColor: "var(--border)",
          }}
        >
          <div className="flex flex-col items-center gap-2">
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
                  className="h-9 w-9 rounded-lg flex items-center justify-center transition-colors cursor-pointer border"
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
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </button>
              );
            })}
          </div>

          <div className="flex flex-col items-center gap-2">
            <div
              title="EAC-Safe Client (Zero Game Memory Access)"
              className="h-8 w-8 rounded-lg flex items-center justify-center"
              style={{ color: "var(--success)" }}
            >
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            </div>
            <button
              type="button"
              onClick={() => setActiveNav("settings")}
              title={t("nav.settings")}
              aria-label={t("nav.settings")}
              className="h-9 w-9 rounded-lg flex items-center justify-center transition-colors cursor-pointer border"
              style={{
                backgroundColor:
                  activeNav === "settings"
                    ? "var(--surface-elevated)"
                    : "transparent",
                borderColor:
                  activeNav === "settings"
                    ? "var(--border-strong)"
                    : "transparent",
                color:
                  activeNav === "settings"
                    ? "var(--text-primary)"
                    : "var(--text-muted)",
              }}
            >
              <Settings className="h-4 w-4" aria-hidden="true" />
            </button>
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
              onOpenAccount={() => setActiveNav("account")}
            />
          )}

          {activeNav !== "play" && (
            <div className="h-full overflow-y-auto p-6">
              {activeNav === "account" && (
                <AccountPanel
                  session={session}
                  onSessionChange={setSession}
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
                <section className="rlrc-glass max-w-2xl rounded-xl p-5 space-y-4">
                  <h1 className="text-base font-semibold">
                    {t("nav.settings")}
                  </h1>

                  <div className="space-y-3">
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
                        className="rounded-md px-3 py-1.5 text-xs font-semibold cursor-pointer border"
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
                </section>
              )}
            </div>
          )}
        </main>

        {/* Right Persistent Social & Voice Dock (272px — LoL / Valorant / FACEIT style) */}
        <SocialDock
          session={session}
          apiConnected={apiConnected}
          onOpenAccount={() => setActiveNav("account")}
        />
      </div>
    </div>
  );
}
