import { BRAND_CONFIG, type AuthSessionResponse } from "@rlrc/shared-types";
import { Headphones, MicOff, ShieldCheck, Users } from "lucide-react";
import { useTranslation } from "react-i18next";

interface SocialDockProps {
  session: AuthSessionResponse | null;
  apiConnected: boolean;
  onOpenAccount: () => void;
}

/**
 * Persistent Right Social & Team Voice Dock (LoL / Valorant / FACEIT client pattern).
 * Displays real user session header + honest Ghost Skeleton rows for Friends & Voice.
 */
export function SocialDock({
  session,
  apiConnected,
  onOpenAccount,
}: SocialDockProps) {
  const { t } = useTranslation();

  return (
    <aside
      className="hidden lg:flex w-[272px] shrink-0 border-l flex-col h-full overflow-hidden"
      style={{
        backgroundColor: "var(--surface-solid)",
        borderColor: "var(--border)",
      }}
      aria-label={t("lobby.socialTitle")}
    >
      {/* Top Mini-Profile Strip */}
      <button
        type="button"
        onClick={onOpenAccount}
        className="shrink-0 w-full text-left px-4 py-3.5 border-b flex items-center gap-3 transition-colors cursor-pointer"
        style={{ borderColor: "var(--border)" }}
      >
        <div
          className="h-9 w-9 rounded-lg border flex items-center justify-center text-xs font-bold shrink-0"
          style={{
            backgroundColor: "var(--bg-subtle)",
            borderColor: "var(--border-strong)",
            fontFamily: "var(--font-display)",
          }}
        >
          {session ? session.user.username.slice(0, 2).toUpperCase() : "RL"}
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-xs font-semibold truncate">
            {session ? session.user.username : t("auth.signInButton")}
          </div>
          <div className="flex items-center gap-1.5 text-[11px] mt-0.5">
            <span
              className="h-1.5 w-1.5 rounded-full"
              style={{
                backgroundColor:
                  session && apiConnected
                    ? "var(--success)"
                    : "var(--text-muted)",
              }}
              aria-hidden="true"
            />
            <span style={{ color: "var(--text-muted)" }}>
              {session && apiConnected
                ? t("lobby.socialOnline")
                : t("lobby.socialOffline")}
            </span>
          </div>
        </div>
        <span
          className="text-[10.5px] font-mono-num rounded border px-1.5 py-0.5"
          style={{
            borderColor: "var(--border)",
            color: "var(--text-muted)",
          }}
        >
          {session ? `T${session.user.trustTier}` : "—"}
        </span>
      </button>

      {/* Friends & Presence List (Ghost Skeleton until Phase 1.4) */}
      <div className="flex-1 min-h-0 overflow-y-auto p-3.5 space-y-3" aria-busy="true">
        <div className="flex items-center justify-between px-1">
          <span
            className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.07em]"
            style={{ color: "var(--text-muted)" }}
          >
            <Users className="h-3.5 w-3.5" aria-hidden="true" />
            {t("lobby.socialTitle")}
          </span>
          <span
            className="text-[10px] font-mono-num"
            style={{ color: "var(--text-muted)" }}
          >
            Phase 1.4
          </span>
        </div>

        <p
          className="text-[11px] leading-relaxed px-1"
          style={{ color: "var(--text-muted)" }}
        >
          {t("desktop.friendsPending")}
        </p>

        <div className="space-y-2" aria-hidden="true">
          {Array.from({ length: 5 }).map((_, i) => (
            <div
              key={i}
              className="rlrc-ghost-surface px-3 py-2.5 flex items-center gap-2.5"
            >
              <div className="rlrc-skeleton h-7 w-7 rounded-md shrink-0" />
              <div className="flex-1 space-y-1.5 min-w-0">
                <div className="rlrc-skeleton h-2.5 w-24" />
                <div className="rlrc-skeleton h-2 w-14" />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Bottom Compact Team Voice & EAC Compliance Dock */}
      <div
        className="shrink-0 border-t p-3.5 space-y-3"
        style={{
          backgroundColor: "var(--bg-subtle)",
          borderColor: "var(--border)",
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[11px] font-semibold truncate">
              {t("desktop.voiceTitle")}
            </div>
            <div
              className="text-[10.5px] truncate"
              style={{ color: "var(--text-muted)" }}
            >
              Phase 1.5 · 0 Recording
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled
              aria-label="Microphone disabled until Phase 1.5"
              className="h-7 w-7 rounded-md border flex items-center justify-center opacity-50 cursor-not-allowed"
              style={{
                backgroundColor: "var(--bg)",
                borderColor: "var(--border)",
                color: "var(--text-muted)",
              }}
            >
              <MicOff className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              disabled
              aria-label="Audio output disabled until Phase 1.5"
              className="h-7 w-7 rounded-md border flex items-center justify-center opacity-50 cursor-not-allowed"
              style={{
                backgroundColor: "var(--bg)",
                borderColor: "var(--border)",
                color: "var(--text-muted)",
              }}
            >
              <Headphones className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div
          className="pt-2.5 border-t flex items-start gap-1.5 text-[10px] leading-relaxed"
          style={{
            borderColor: "var(--border)",
            color: "var(--text-muted)",
          }}
        >
          <ShieldCheck className="h-3.5 w-3.5 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{t(BRAND_CONFIG.disclaimerKey)}</span>
        </div>
      </div>
    </aside>
  );
}
