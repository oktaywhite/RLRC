interface SkeletonPanelProps {
  title: string;
  description: string;
  badge: string;
  rows?: number;
}

/**
 * Enforces GEMINI.md Zero Fake Data Policy using replaycoach Ghost Skeleton style:
 * Hairline dashed container + calm shimmer bars + honest phase status badge.
 */
export function SkeletonPanel({
  title,
  description,
  badge,
  rows = 3,
}: SkeletonPanelProps) {
  return (
    <section className="rlrc-glass rounded-xl p-5" aria-busy="true">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b" style={{ borderColor: "var(--border)" }}>
        <h2
          className="text-sm font-semibold tracking-tight"
          style={{ color: "var(--text-primary)" }}
        >
          {title}
        </h2>
        <span
          className="rounded-full px-2.5 py-0.5 text-[11px] font-medium border"
          style={{
            backgroundColor: "var(--bg-subtle)",
            borderColor: "var(--border)",
            color: "var(--text-muted)",
          }}
        >
          {badge}
        </span>
      </div>
      <p
        className="text-xs leading-relaxed mb-4"
        style={{ color: "var(--text-secondary)" }}
      >
        {description}
      </p>
      <div className="space-y-2.5" aria-hidden="true">
        {Array.from({ length: rows }).map((_, index) => (
          <div
            key={index}
            className="rlrc-ghost-surface flex items-center justify-between gap-4 px-3.5 py-3"
          >
            <div className="flex items-center gap-3 flex-1 min-w-0">
              <div className="rlrc-skeleton h-7 w-7 shrink-0" />
              <div className="space-y-1.5 flex-1">
                <div className="rlrc-skeleton h-2.5 w-2/5" />
                <div className="rlrc-skeleton h-2 w-3/5" />
              </div>
            </div>
            <div className="rlrc-skeleton h-5 w-14 shrink-0" />
          </div>
        ))}
      </div>
    </section>
  );
}
