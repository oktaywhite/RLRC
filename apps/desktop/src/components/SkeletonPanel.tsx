interface SkeletonPanelProps {
  title: string;
  description: string;
  badge: string;
  rows?: number;
}

/**
 * Enforces GEMINI.md Zero Fake Data Policy:
 * Unwired backend views render clean skeleton placeholders + honest status text.
 */
export function SkeletonPanel({
  title,
  description,
  badge,
  rows = 3,
}: SkeletonPanelProps) {
  return (
    <section
      className="rounded-lg border p-5"
      style={{
        backgroundColor: "var(--surface)",
        borderColor: "var(--border)",
      }}
      aria-busy="true"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <h2
          className="text-base font-semibold"
          style={{ color: "var(--text-primary)" }}
        >
          {title}
        </h2>
        <span
          className="rounded px-2 py-0.5 text-xs font-medium border"
          style={{
            backgroundColor: "var(--accent-subtle)",
            borderColor: "var(--border-strong)",
            color: "var(--accent-text)",
          }}
        >
          {badge}
        </span>
      </div>
      <p
        className="text-sm leading-relaxed mb-4"
        style={{ color: "var(--text-secondary)" }}
      >
        {description}
      </p>
      <div className="space-y-2.5" aria-hidden="true">
        {Array.from({ length: rows }).map((_, index) => (
          <div
            key={index}
            className="flex items-center justify-between gap-4 rounded-md border px-3 py-3"
            style={{
              backgroundColor: "var(--surface-elevated)",
              borderColor: "var(--border)",
            }}
          >
            <div className="flex items-center gap-3 flex-1 min-w-0">
              <div className="rlrc-skeleton h-7 w-7 shrink-0" />
              <div className="space-y-1.5 flex-1">
                <div className="rlrc-skeleton h-3 w-2/5" />
                <div className="rlrc-skeleton h-2.5 w-3/5" />
              </div>
            </div>
            <div className="rlrc-skeleton h-6 w-16 shrink-0" />
          </div>
        ))}
      </div>
    </section>
  );
}
