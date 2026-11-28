import type { ReadyCheckStateDto } from "@rlrc/shared-types";
import { Check, Swords, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

interface ReadyCheckOverlayProps {
  readyCheck: ReadyCheckStateDto;
  busy: boolean;
  onRespond: (accept: boolean) => void;
}

/**
 * High-contrast, ZERO-AD Ready-Check Modal (GEMINI.md §3.4).
 * Tabular-nums 30s countdown + live accepted slots indicator.
 */
export function ReadyCheckOverlay({
  readyCheck,
  busy,
  onRespond,
}: ReadyCheckOverlayProps) {
  const { t } = useTranslation();
  const [remainingSec, setRemainingSec] = useState<number>(() =>
    Math.max(
      0,
      Math.ceil((new Date(readyCheck.expiresAt).getTime() - Date.now()) / 1000)
    )
  );

  useEffect(() => {
    const update = () => {
      const diff = Math.max(
        0,
        Math.ceil((new Date(readyCheck.expiresAt).getTime() - Date.now()) / 1000)
      );
      setRemainingSec(diff);
    };
    update();
    const timer = window.setInterval(update, 250);
    return () => window.clearInterval(timer);
  }, [readyCheck.expiresAt]);

  const progressPct = Math.max(
    0,
    Math.min(100, (remainingSec / readyCheck.timeoutSeconds) * 100)
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="ready-check-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-6"
      style={{ backgroundColor: "rgba(9, 9, 11, 0.84)" }}
    >
      <div
        className="rlrc-glass w-full max-w-md rounded-2xl overflow-hidden border"
        style={{
          backgroundColor: "var(--surface-solid)",
          borderColor: "var(--border-strong)",
        }}
      >
        {/* Countdown Progress Bar */}
        <div
          className="h-1.5 w-full"
          style={{ backgroundColor: "var(--bg-subtle)" }}
        >
          <div
            className="h-full transition-all duration-200"
            style={{
              width: `${progressPct}%`,
              backgroundColor:
                remainingSec <= 8 ? "var(--danger)" : "var(--success)",
            }}
          />
        </div>

        <div className="p-7 text-center space-y-6">
          <div className="flex flex-col items-center gap-3">
            <div
              className="h-14 w-14 rounded-2xl border flex items-center justify-center"
              style={{
                backgroundColor: "var(--bg-subtle)",
                borderColor: "var(--border-strong)",
                color: "var(--text-primary)",
              }}
            >
              <Swords className="h-6 w-6" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="ready-check-title"
                className="text-xl font-bold tracking-[0.14em] uppercase"
              >
                {t("matchmaking.readyCheckTitle")}
              </h2>
              <div
                className="text-xs font-mono-num uppercase mt-1 tracking-wider"
                style={{ color: "var(--text-secondary)" }}
              >
                {readyCheck.mode.toUpperCase()} RANKED · {readyCheck.region}
              </div>
            </div>
          </div>

          {/* Large Tabular Countdown */}
          <div
            className="text-4xl font-bold font-mono-num tracking-tight"
            style={{
              color: remainingSec <= 8 ? "var(--danger)" : "var(--text-primary)",
            }}
          >
            {String(remainingSec).padStart(2, "0")}s
          </div>

          {/* Player Confirmation Pips */}
          <div className="flex items-center justify-center gap-2">
            {Array.from({ length: readyCheck.totalPlayers }).map((_, idx) => {
              const confirmed = idx < readyCheck.acceptedCount;
              return (
                <div
                  key={idx}
                  className="h-8 w-8 rounded-lg border flex items-center justify-center transition-colors"
                  style={{
                    backgroundColor: confirmed
                      ? "var(--success-bg)"
                      : "var(--bg-subtle)",
                    borderColor: confirmed
                      ? "var(--success)"
                      : "var(--border)",
                    color: confirmed ? "var(--success)" : "var(--text-muted)",
                  }}
                >
                  <Check className="h-4 w-4" aria-hidden="true" />
                </div>
              );
            })}
          </div>

          <p
            className="text-xs leading-relaxed"
            style={{ color: "var(--text-secondary)" }}
          >
            {t("matchmaking.readyCheckSubtitle")}
          </p>

          {readyCheck.userAccepted ? (
            <div
              className="rounded-xl border px-4 py-3.5 text-xs font-bold font-mono-num tracking-[0.1em] uppercase"
              style={{
                backgroundColor: "var(--success-bg)",
                borderColor: "var(--success)",
                color: "var(--success)",
              }}
            >
              {t("matchmaking.readyCheckAccepted")} ({readyCheck.acceptedCount}/
              {readyCheck.totalPlayers})
            </div>
          ) : (
            <div className="grid grid-cols-[1fr_auto] gap-3">
              <button
                type="button"
                disabled={busy}
                onClick={() => onRespond(true)}
                className="h-12 rounded-xl text-xs font-bold tracking-[0.14em] uppercase cursor-pointer transition-opacity disabled:opacity-50"
                style={{
                  backgroundColor: "var(--accent)",
                  color: "var(--accent-foreground)",
                }}
              >
                {t("matchmaking.readyCheckAccept")}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => onRespond(false)}
                className="h-12 px-5 rounded-xl border inline-flex items-center justify-center gap-1.5 text-xs font-bold tracking-[0.1em] uppercase cursor-pointer transition-opacity disabled:opacity-50"
                style={{
                  backgroundColor: "var(--danger-bg)",
                  borderColor: "var(--danger)",
                  color: "var(--danger)",
                }}
              >
                <X className="h-4 w-4" aria-hidden="true" />
                <span>{t("matchmaking.readyCheckDecline")}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
