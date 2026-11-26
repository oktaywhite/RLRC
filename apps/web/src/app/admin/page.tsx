"use client";

import { LAUNCH_ACTIVE_REGIONS, RegionCodeSchema } from "@rlrc/shared-types";
import { Activity, FileText, Globe2, Search } from "lucide-react";
import { useTranslation } from "react-i18next";

export default function AdminOpsPage() {
  const { t } = useTranslation();
  const allRegions = RegionCodeSchema.options;

  const cards = [
    { key: "users", icon: Search, rows: 3 },
    { key: "matches", icon: Activity, rows: 3 },
    { key: "audit", icon: FileText, rows: 3 },
  ] as const;

  return (
    <div className="space-y-6">
      <section
        className="rounded-lg border p-5 sm:p-6 space-y-2"
        style={{
          backgroundColor: "var(--surface)",
          borderColor: "var(--border)",
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-xl sm:text-2xl font-bold">
            {t("web.adminTitle")}
          </h1>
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
        <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
          {t("web.adminSubtitle")}
        </p>
        <p className="text-xs" style={{ color: "var(--text-muted)" }}>
          {t("web.adminAuthRequired")}
        </p>
      </section>

      {/* Region Flags Architectural Preview (Static Configuration Only) */}
      <section
        className="rounded-lg border p-5 space-y-3"
        style={{
          backgroundColor: "var(--surface)",
          borderColor: "var(--border)",
        }}
      >
        <div className="flex items-center gap-2">
          <Globe2
            className="h-4 w-4"
            style={{ color: "var(--accent-text)" }}
            aria-hidden="true"
          />
          <h2 className="text-base font-semibold">
            {t("web.adminSections.regions")}
          </h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {allRegions.map((region) => {
            const isLaunchActive = LAUNCH_ACTIVE_REGIONS.includes(region);
            return (
              <div
                key={region}
                className="flex items-center justify-between rounded-md border px-3.5 py-2.5"
                style={{
                  backgroundColor: "var(--surface-elevated)",
                  borderColor: "var(--border)",
                }}
              >
                <span className="text-sm font-medium">
                  {t(`regions.${region}`)}
                </span>
                <span
                  className="rounded px-2 py-0.5 text-xs font-medium border"
                  style={{
                    backgroundColor: isLaunchActive
                      ? "var(--accent-subtle)"
                      : "var(--surface)",
                    borderColor: "var(--border-strong)",
                    color: isLaunchActive
                      ? "var(--accent-text)"
                      : "var(--text-muted)",
                  }}
                >
                  {isLaunchActive ? "Launch Default" : t("regions.waitlist")}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Operational Skeleton Sections (Zero Fake Records) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {cards.map(({ key, icon: Icon, rows }) => (
          <section
            key={key}
            className="rounded-lg border p-5 space-y-3"
            style={{
              backgroundColor: "var(--surface)",
              borderColor: "var(--border)",
            }}
            aria-busy="true"
          >
            <div className="flex items-center gap-2">
              <Icon
                className="h-4 w-4"
                style={{ color: "var(--accent-text)" }}
                aria-hidden="true"
              />
              <h2 className="text-sm font-semibold">
                {t(`web.adminSections.${key}`)}
              </h2>
            </div>
            <p className="text-xs" style={{ color: "var(--text-muted)" }}>
              {t("status.unwiredDescription")}
            </p>
            <div className="space-y-2" aria-hidden="true">
              {Array.from({ length: rows }).map((_, i) => (
                <div
                  key={i}
                  className="rounded-md border p-3 space-y-2"
                  style={{
                    backgroundColor: "var(--surface-elevated)",
                    borderColor: "var(--border)",
                  }}
                >
                  <div className="rlrc-skeleton h-3 w-2/3" />
                  <div className="rlrc-skeleton h-2.5 w-1/2" />
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
