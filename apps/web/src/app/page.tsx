"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useTranslation } from "react-i18next";

export default function HomePage() {
  const { t } = useTranslation();

  return (
    <div className="space-y-6">
      <section
        className="rounded-lg border p-6 sm:p-8 space-y-4"
        style={{
          backgroundColor: "var(--surface)",
          borderColor: "var(--border)",
        }}
      >
        <span
          className="inline-block rounded px-2.5 py-1 text-xs font-medium border"
          style={{
            backgroundColor: "var(--accent-subtle)",
            borderColor: "var(--border-strong)",
            color: "var(--accent-text)",
          }}
        >
          {t("status.unwiredBadge")}
        </span>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
          {t("web.heroTitle")}
        </h1>
        <p
          className="text-sm sm:text-base max-w-2xl leading-relaxed"
          style={{ color: "var(--text-secondary)" }}
        >
          {t("web.heroSubtitle")}
        </p>
        <div className="pt-2">
          <Link
            href="/admin"
            className="inline-flex items-center gap-2 rounded-md px-4 py-2.5 text-sm font-semibold"
            style={{
              backgroundColor: "var(--accent)",
              color: "var(--accent-foreground)",
            }}
          >
            <span>{t("web.openAdmin")}</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </section>

      {/* Zero Fake Data: Leaderboard Skeleton Placeholder */}
      <section
        className="rounded-lg border p-5 sm:p-6 space-y-4"
        style={{
          backgroundColor: "var(--surface)",
          borderColor: "var(--border)",
        }}
        aria-busy="true"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold">{t("web.leaderboardTitle")}</h2>
          <span
            className="text-xs font-medium"
            style={{ color: "var(--text-muted)" }}
          >
            {t("status.unwiredBadge")}
          </span>
        </div>
        <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
          {t("web.leaderboardPending")}
        </p>
        <div className="space-y-2.5" aria-hidden="true">
          {Array.from({ length: 5 }).map((_, idx) => (
            <div
              key={idx}
              className="flex items-center justify-between gap-4 rounded-md border px-4 py-3"
              style={{
                backgroundColor: "var(--surface-elevated)",
                borderColor: "var(--border)",
              }}
            >
              <div className="flex items-center gap-3 flex-1 min-w-0">
                <div className="rlrc-skeleton h-5 w-8 shrink-0" />
                <div className="rlrc-skeleton h-4 w-40 max-w-full" />
              </div>
              <div className="rlrc-skeleton h-5 w-16 shrink-0" />
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
