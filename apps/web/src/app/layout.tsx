import { BRAND_CONFIG } from "@rlrc/shared-types";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { WebShell } from "../components/WebShell";
import "./globals.css";

export const metadata: Metadata = {
  title: `${BRAND_CONFIG.appName} — Competitive Web Portal & Ops Console`,
  description:
    "Independent EAC-safe competitive platform with OpenSkill ratings, free-entry prize seasons, and transparent moderation.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" data-theme="obsidian-matte">
      <body>
        <WebShell>{children}</WebShell>
      </body>
    </html>
  );
}
