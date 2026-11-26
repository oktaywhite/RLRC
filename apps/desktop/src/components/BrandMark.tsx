import { BRAND_CONFIG } from "@rlrc/shared-types";

interface BrandMarkProps {
  compact?: boolean;
}

/**
 * Pure typographic geometric SVG monogram & wordmark (Precision Pro).
 * Zero publisher/game IP assets; brand text is driven strictly by BRAND_CONFIG.
 */
export function BrandMark({ compact = false }: BrandMarkProps) {
  return (
    <div className="flex items-center gap-2.5 select-none">
      <svg
        width="32"
        height="32"
        viewBox="0 0 32 32"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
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
      {!compact && (
        <div className="flex flex-col leading-none">
          <span
            className="text-base font-bold tracking-[0.14em]"
            style={{ color: "var(--text-primary)", fontFamily: "var(--font-display)" }}
          >
            {BRAND_CONFIG.appName}
          </span>
          <span
            className="text-[11px] font-medium tracking-wide mt-0.5"
            style={{ color: "var(--text-muted)" }}
          >
            v0.1.0
          </span>
        </div>
      )}
    </div>
  );
}
