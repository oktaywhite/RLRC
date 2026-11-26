"use client";

import {
  createI18nInstance,
  DEFAULT_LOCALE,
  SUPPORTED_LOCALES,
  type SupportedLocale,
} from "@rlrc/i18n";
import {
  BRAND_CONFIG,
  DEFAULT_THEME_ID,
  THEMES,
  type ThemeId,
} from "@rlrc/shared-types";
import { Globe, Palette, Shield } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { I18nextProvider, useTranslation } from "react-i18next";

const webI18n = createI18nInstance(DEFAULT_LOCALE);

function ShellInner({ children }: { children: ReactNode }) {
  const { t, i18n } = useTranslation();
  const pathname = usePathname();
  const [theme, setTheme] = useState<ThemeId>(DEFAULT_THEME_ID);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);

  return (
    <div className="min-h-screen flex flex-col">
      <header
        className="border-b px-4 sm:px-6 py-3"
        style={{
          backgroundColor: "var(--surface)",
          borderColor: "var(--border)",
        }}
      >
        <div className="mx-auto max-w-7xl flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-6">
            <Link
              href="/"
              className="flex items-center gap-2.5 font-bold tracking-[0.14em]"
              style={{
                color: "var(--text-primary)",
                fontFamily: "var(--font-display)",
              }}
            >
              <svg
                width="28"
                height="28"
                viewBox="0 0 32 32"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M4 2H26L30 6V26L26 30H4L2 28V4L4 2Z"
                  fill="var(--surface-elevated)"
                  stroke="var(--border-strong)"
                  strokeWidth="1.5"
                />
                <path
                  d="M10 8H18.5C21.5 8 23.5 9.8 23.5 12.6C23.5 14.8 22.2 16.4 20 17L24 24H19.6L16.1 17.6H13.6V24H10V8ZM13.6 11V14.7H18C19.3 14.7 20 14 20 12.8C20 11.6 19.3 11 18 11H13.6Z"
                  fill="var(--accent)"
                />
              </svg>
              <span>{BRAND_CONFIG.appName}</span>
            </Link>

            <nav aria-label="Portal navigation" className="flex items-center gap-2">
              <Link
                href="/"
                className="rounded-md px-3 py-1.5 text-sm font-medium"
                style={{
                  backgroundColor:
                    pathname === "/" ? "var(--accent-subtle)" : "transparent",
                  color:
                    pathname === "/"
                      ? "var(--accent-text)"
                      : "var(--text-secondary)",
                }}
              >
                {t("web.leaderboardTitle")}
              </Link>
              <Link
                href="/admin"
                className="flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium"
                style={{
                  backgroundColor:
                    pathname === "/admin"
                      ? "var(--accent-subtle)"
                      : "transparent",
                  color:
                    pathname === "/admin"
                      ? "var(--accent-text)"
                      : "var(--text-secondary)",
                }}
              >
                <Shield className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t("nav.admin")}</span>
              </Link>
            </nav>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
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
                onChange={(e) => void i18n.changeLanguage(e.target.value)}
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
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-7xl px-4 sm:px-6 py-6 sm:py-8">
        {children}
      </main>

      <footer
        className="border-t px-4 sm:px-6 py-4 text-xs"
        style={{
          backgroundColor: "var(--surface)",
          borderColor: "var(--border)",
          color: "var(--text-muted)",
        }}
      >
        <div className="mx-auto max-w-7xl flex flex-wrap items-center justify-between gap-2">
          <span>
            {BRAND_CONFIG.appName} — {BRAND_CONFIG.supportEmail}
          </span>
          <span>{t(BRAND_CONFIG.disclaimerKey)}</span>
        </div>
      </footer>
    </div>
  );
}

export function WebShell({ children }: { children: ReactNode }) {
  return (
    <I18nextProvider i18n={webI18n}>
      <ShellInner>{children}</ShellInner>
    </I18nextProvider>
  );
}
