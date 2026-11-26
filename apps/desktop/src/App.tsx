import {
  BRAND_CONFIG,
  DEFAULT_THEME_ID,
  LAUNCH_ACTIVE_REGIONS,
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
  Users,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { AccountPanel } from "./components/AccountPanel";
import { BrandMark } from "./components/BrandMark";
import { SkeletonPanel } from "./components/SkeletonPanel";
import { fetchHealth } from "./lib/api";

type NavSection =
  | "play"
  | "lobby"
  | "friends"
  | "stats"
  | "replays"
  | "account"
  | "settings";

export function App() {
  const { t, i18n } = useTranslation();
  const [activeNav, setActiveNav] = useState<NavSection>("account");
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

  const navItems: ReadonlyArray<{
    id: NavSection;
    label: string;
    icon: typeof Play;
  }> = [
    { id: "play", label: t("nav.play"), icon: Play },
    { id: "lobby", label: t("nav.lobby"), icon: Swords },
    { id: "friends", label: t("nav.friends"), icon: Users },
    { id: "stats", label: t("nav.stats"), icon: BarChart3 },
    { id: "replays", label: t("nav.replays"), icon: FolderSearch },
    { id: "account", label: t("auth.accountNav"), icon: UserCheck },
    { id: "settings", label: t("nav.settings"), icon: Settings },
  ];

  return (
    <div
      className="min-h-screen flex flex-col"
      style={{ backgroundColor: "var(--bg)", color: "var(--text-primary)" }}
    >
      {/* Top Bar */}
      <header
        className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3"
        style={{
          backgroundColor: "var(--surface)",
          borderColor: "var(--border)",
        }}
      >
        <BrandMark />

        <div className="flex flex-wrap items-center gap-3">
          {/* Live API Health Indicator (never faked) */}
          <div
            className="flex items-center gap-2 rounded-md border px-2.5 py-1.5 text-xs font-medium"
            style={{
              backgroundColor: "var(--surface-elevated)",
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

          {session && (
            <button
              type="button"
              onClick={() => setActiveNav("account")}
              className="rounded-md border px-2.5 py-1.5 text-xs font-semibold cursor-pointer"
              style={{
                backgroundColor: "var(--accent-subtle)",
                borderColor: "var(--border-strong)",
                color: "var(--accent-text)",
              }}
            >
              {session.user.username}
            </button>
          )}

          {/* Streamer Mode quick toggle */}
          <button
            type="button"
            onClick={() => setStreamerMode((v) => !v)}
            aria-pressed={streamerMode}
            className="flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer"
            style={{
              backgroundColor: streamerMode
                ? "var(--accent-subtle)"
                : "var(--surface-elevated)",
              borderColor: streamerMode ? "var(--accent-text)" : "var(--border)",
              color: streamerMode ? "var(--accent-text)" : "var(--text-secondary)",
            }}
          >
            <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t("desktop.streamerMode")}</span>
          </button>

          {/* Live 5 Dark + 1 Light Theme Switcher */}
          <label className="flex items-center gap-1.5 text-xs">
            <Palette
              className="h-3.5 w-3.5"
              style={{ color: "var(--text-muted)" }}
              aria-hidden="true"
            />
            <span className="sr-only">{t("themes.label")}</span>
            <select
              aria-label={t("themes.label")}
              value={theme}
              onChange={(e) => setTheme(e.target.value as ThemeId)}
              className="rounded-md border px-2 py-1.5 text-xs font-medium cursor-pointer"
              style={{
                backgroundColor: "var(--surface-elevated)",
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

          {/* Language Switcher (en-US / tr-TR) */}
          <label className="flex items-center gap-1.5 text-xs">
            <Globe
              className="h-3.5 w-3.5"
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
              className="rounded-md border px-2 py-1.5 text-xs font-medium cursor-pointer"
              style={{
                backgroundColor: "var(--surface-elevated)",
                borderColor: "var(--border)",
                color: "var(--text-primary)",
              }}
            >
              {SUPPORTED_LOCALES.map((loc) => (
                <option key={loc} value={loc}>
                  {t(`locale.${loc}`)}
                </option>
              ))}
            </select>
          </label>
        </div>
      </header>

      {/* Main Workspace */}
      <div className="flex flex-1 flex-col md:flex-row min-h-0">
        {/* Sidebar Navigation */}
        <aside
          className="w-full md:w-60 shrink-0 border-b md:border-b-0 md:border-r p-3 flex flex-col justify-between gap-4"
          style={{
            backgroundColor: "var(--surface)",
            borderColor: "var(--border)",
          }}
        >
          <nav aria-label="Main navigation" className="space-y-1">
            {navItems.map(({ id, label, icon: Icon }) => {
              const active = activeNav === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveNav(id)}
                  aria-current={active ? "page" : undefined}
                  className="w-full flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium transition-colors cursor-pointer text-left"
                  style={{
                    backgroundColor: active
                      ? "var(--accent-subtle)"
                      : "transparent",
                    color: active ? "var(--accent-text)" : "var(--text-secondary)",
                    borderLeft: active
                      ? "2px solid var(--accent-text)"
                      : "2px solid transparent",
                  }}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{label}</span>
                </button>
              );
            })}
          </nav>

          {/* EAC Compliance & Legal Footer */}
          <div
            className="rounded-md border p-3 text-xs space-y-2"
            style={{
              backgroundColor: "var(--surface-elevated)",
              borderColor: "var(--border)",
              color: "var(--text-muted)",
            }}
          >
            <div
              className="flex items-center gap-1.5 font-semibold"
              style={{ color: "var(--text-secondary)" }}
            >
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>EAC-Safe Client</span>
            </div>
            <p className="leading-relaxed">{t(BRAND_CONFIG.disclaimerKey)}</p>
          </div>
        </aside>

        {/* Primary Content Area */}
        <main className="flex-1 p-5 overflow-y-auto space-y-5">
          {activeNav === "account" && (
            <AccountPanel
              session={session}
              onSessionChange={setSession}
              onUserUpdate={handleUserUpdate}
            />
          )}

          {activeNav === "play" && (
            <>
              <section
                className="rounded-lg border p-5 space-y-4"
                style={{
                  backgroundColor: "var(--surface)",
                  borderColor: "var(--border)",
                }}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h1
                      className="text-xl font-bold"
                      style={{ color: "var(--text-primary)" }}
                    >
                      {t("desktop.queueTitle")}
                    </h1>
                    <p
                      className="text-sm mt-1"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      {t("desktop.queueSubtitle")}
                    </p>
                  </div>
                  <span
                    className="rounded px-2.5 py-1 text-xs font-medium border"
                    style={{
                      backgroundColor: "var(--accent-subtle)",
                      borderColor: "var(--border-strong)",
                      color: "var(--accent-text)",
                    }}
                  >
                    {t("status.unwiredBadge")}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <span
                      className="block text-xs font-semibold uppercase tracking-wider"
                      style={{ color: "var(--text-muted)" }}
                    >
                      {t("desktop.regionLabel")}
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {LAUNCH_ACTIVE_REGIONS.map((region) => {
                        const selected = selectedRegion === region;
                        return (
                          <button
                            key={region}
                            type="button"
                            onClick={() => setSelectedRegion(region)}
                            aria-pressed={selected}
                            className="rounded-md border px-3 py-2 text-xs font-semibold cursor-pointer"
                            style={{
                              backgroundColor: selected
                                ? "var(--accent)"
                                : "var(--surface-elevated)",
                              borderColor: selected
                                ? "var(--accent)"
                                : "var(--border)",
                              color: selected
                                ? "var(--accent-foreground)"
                                : "var(--text-primary)",
                            }}
                          >
                            {t(`regions.${region}`)}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <span
                      className="block text-xs font-semibold uppercase tracking-wider"
                      style={{ color: "var(--text-muted)" }}
                    >
                      {t("desktop.modeLabel")}
                    </span>
                    <div className="flex gap-2">
                      {(["2v2", "3v3"] as const).map((mode) => {
                        const selected = selectedMode === mode;
                        return (
                          <button
                            key={mode}
                            type="button"
                            onClick={() => setSelectedMode(mode)}
                            aria-pressed={selected}
                            className="rounded-md border px-4 py-2 text-xs font-semibold font-mono-num cursor-pointer"
                            style={{
                              backgroundColor: selected
                                ? "var(--accent)"
                                : "var(--surface-elevated)",
                              borderColor: selected
                                ? "var(--accent)"
                                : "var(--border)",
                              color: selected
                                ? "var(--accent-foreground)"
                                : "var(--text-primary)",
                            }}
                          >
                            {mode}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div
                  className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t"
                  style={{ borderColor: "var(--border)" }}
                >
                  <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                    {t("status.unwiredDescription")}
                  </p>
                  <button
                    type="button"
                    disabled
                    className="rounded-md px-4 py-2.5 text-sm font-semibold opacity-60 cursor-not-allowed"
                    style={{
                      backgroundColor: "var(--surface-elevated)",
                      color: "var(--text-secondary)",
                      border: "1px solid var(--border-strong)",
                    }}
                  >
                    {t("desktop.queueButtonPending")}
                  </button>
                </div>
              </section>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <SkeletonPanel
                  title={t("desktop.voiceTitle")}
                  description={t("desktop.voiceHint")}
                  badge={t("status.unwiredBadge")}
                  rows={2}
                />
                <SkeletonPanel
                  title={t("desktop.replayWatcherTitle")}
                  description={t("desktop.replayWatcherHint")}
                  badge={t("status.unwiredBadge")}
                  rows={2}
                />
              </div>
            </>
          )}

          {activeNav === "lobby" && (
            <SkeletonPanel
              title={t("nav.lobby")}
              description={t("status.unwiredDescription")}
              badge={t("status.unwiredBadge")}
              rows={4}
            />
          )}

          {activeNav === "friends" && (
            <SkeletonPanel
              title={t("desktop.friendsTitle")}
              description={t("desktop.friendsPending")}
              badge={t("status.unwiredBadge")}
              rows={4}
            />
          )}

          {activeNav === "stats" && (
            <SkeletonPanel
              title={t("desktop.statsTitle")}
              description={t("desktop.statsPending")}
              badge={t("status.unwiredBadge")}
              rows={4}
            />
          )}

          {activeNav === "replays" && (
            <SkeletonPanel
              title={t("desktop.replayWatcherTitle")}
              description={t("desktop.replayWatcherHint")}
              badge={t("status.unwiredBadge")}
              rows={3}
            />
          )}

          {activeNav === "settings" && (
            <section
              className="rounded-lg border p-5 space-y-4"
              style={{
                backgroundColor: "var(--surface)",
                borderColor: "var(--border)",
              }}
            >
              <h1
                className="text-lg font-bold"
                style={{ color: "var(--text-primary)" }}
              >
                {t("nav.settings")}
              </h1>

              <div className="space-y-3">
                <div
                  className="flex items-center justify-between gap-4 rounded-md border p-4"
                  style={{
                    backgroundColor: "var(--surface-elevated)",
                    borderColor: "var(--border)",
                  }}
                >
                  <div>
                    <div className="text-sm font-semibold">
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
                    className="rounded-md px-3 py-1.5 text-xs font-semibold cursor-pointer"
                    style={{
                      backgroundColor: streamerMode
                        ? "var(--accent)"
                        : "var(--surface)",
                      color: streamerMode
                        ? "var(--accent-foreground)"
                        : "var(--text-primary)",
                      border: "1px solid var(--border-strong)",
                    }}
                  >
                    {streamerMode ? "ON" : "OFF"}
                  </button>
                </div>

                <div
                  className="flex items-center justify-between gap-4 rounded-md border p-4"
                  style={{
                    backgroundColor: "var(--surface-elevated)",
                    borderColor: "var(--border)",
                  }}
                >
                  <div className="flex items-start gap-2.5">
                    <Mic
                      className="h-4 w-4 mt-0.5 shrink-0"
                      style={{ color: "var(--accent-text)" }}
                      aria-hidden="true"
                    />
                    <div>
                      <div className="text-sm font-semibold">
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
              </div>
            </section>
          )}
        </main>
      </div>
    </div>
  );
}
