import type { AuthSessionResponse } from "@rlrc/shared-types";
import { Headphones, MicOff, Users } from "lucide-react";
import { useTranslation } from "react-i18next";

interface SocialDockProps {
  session: AuthSessionResponse | null;
  apiConnected: boolean;
  onOpenAccount: () => void;
}

/**
 * Persistent 300px Right Social & Team Voice Panel (LoL / Valorant / FACEIT style).
 * Generous desktop proportions, zero fake friends, clean Voice dock at bottom.
 */
export function SocialDock({
  session,
  apiConnected,
  onOpenAccount,
}: SocialDockProps) {
  const { t } = useTranslation();

  return (
    <aside
      className="hidden lg:flex w-[300px] shrink-0 border-l flex-col h-full overflow-hidden"
      style={{
        backgroundColor: "var(--surface-solid)",
        borderColor: "var(--border)",
      }}
      aria-label={t("lobby.socialTitle")}
    >
      {/* Top Player Identity Header */}
      <button
        type="button"
        onClick={onOpenAccount}
        className="shrink-0 w-full text-left px-5 py-4 border-b flex items-center gap-3.5 transition-colors cursor-pointer"
        style={{ borderColor: "var(--border)" }}
      >
        <div
          className="h-11 w-11 rounded-xl border flex items-center justify-center text-sm font-bold shrink-0"
          style={{
            backgroundColor: "var(--bg-subtle)",
            borderColor: "var(--border-strong)",
            fontFamily: "var(--font-display)",
          }}
        >
          {session ? session.user.username.slice(0, 2).toUpperCase() : "RL"}
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-sm font-semibold truncate">
            {session ? session.user.username : t("auth.signInButton")}
          </div>
          <div className="flex items-center gap-1.5 text-xs mt-0.5">
            <span
              className="h-2 w-2 rounded-full"
              style={{
                backgroundColor:
                  session && apiConnected
                    ? "var(--success)"
                    : "var(--text-muted)",
              }}
              aria-hidden="true"
            />
            <span style={{ color: "var(--text-secondary)" }}>
              {session && apiConnected
                ? t("lobby.socialOnline")
                : t("lobby.socialOffline")}
            </span>
          </div>
        </div>
        <span
          className="text-xs font-mono-num font-semibold rounded-md border px-2 py-1"
          style={{
            backgroundColor: "var(--bg-subtle)",
            borderColor: "var(--border)",
            color: "var(--text-secondary)",
          }}
        >
          {session ? `T${session.user.trustTier}` : "—"}
        </span>
      </button>

      {/* Friends & Presence List (Ghost Skeleton until Phase 1.4) */}
      <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-3.5" aria-busy="true">
        <div className="flex items-center justify-between px-1">
          <span
            className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.08em]"
            style={{ color: "var(--text-secondary)" }}
          >
            <Users className="h-4 w-4" aria-hidden="true" />
            {t("lobby.socialTitle")}
          </span>
          <span
            className="text-[11px] font-mono-num"
            style={{ color: "var(--text-muted)" }}
          >
            PHASE 1.4
          </span>
        </div>

        <p
          className="text-xs leading-relaxed px-1"
          style={{ color: "var(--text-muted)" }}
        >
          {t("desktop.friendsPending")}
        </p>

        <div className="space-y-2.5" aria-hidden="true">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="rlrc-ghost-surface px-3.5 py-3 flex items-center gap-3"
            >
              <div className="rlrc-skeleton h-9 w-9 rounded-lg shrink-0" />
              <div className="flex-1 space-y-2 min-w-0">
                <div className="rlrc-skeleton h-3 w-28" />
                <div className="rlrc-skeleton h-2.5 w-16" />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Bottom Compact Team Voice Dock */}
      <div
        className="shrink-0 h-[92px] border-t px-5 flex items-center justify-between gap-3"
        style={{
          backgroundColor: "var(--bg-subtle)",
          borderColor: "var(--border)",
        }}
      >
        <div className="min-w-0">
          <div className="text-xs font-semibold truncate">
            {t("desktop.voiceTitle")}
          </div>
          <div
            className="text-[11px] font-mono-num mt-0.5 truncate"
            style={{ color: "var(--text-muted)" }}
          >
            PHASE 1.5 · 0 RECORDING
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled
            aria-label="Microphone disabled until Phase 1.5"
            className="h-9 w-9 rounded-lg border flex items-center justify-center opacity-50 cursor-not-allowed"
            style={{
              backgroundColor: "var(--bg)",
              borderColor: "var(--border)",
              color: "var(--text-muted)",
            }}
          >
            <MicOff className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            disabled
            aria-label="Audio output disabled until Phase 1.5"
            className="h-9 w-9 rounded-lg border flex items-center justify-center opacity-50 cursor-not-allowed"
            style={{
              backgroundColor: "var(--bg)",
              borderColor: "var(--border)",
              color: "var(--text-muted)",
            }}
          >
            <Headphones className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </aside>
  );
}
