# HANDOFF.md — RLRC Oturum Devir Teslim Dosyası

> **Yeni Oturum Kuralı:** Çalışmaya başlamadan önce sırasıyla `HANDOFF.md` → `AGENTS.md` → `GEMINI.md` dosyalarını oku.

---

## Project Snapshot

- **Proje / Çalışma Adı:** `RLRC` (`@rlrc/*`, `gg.rlrc.desktop` — placeholder; lansmanda `packages/shared-types/src/brand.config.ts` üzerinden değişecek)
- **Amaç:** Rocket League (Windows 10/11 64-bit — Steam & Epic Games) için **EAC-uyumlu**, **Epic Community Tournament Guidelines uyumlu**, FACEIT tarzı profesyonel masaüstü rekabetçi platformu (2v2/3v3 Solo & Duo Queue, LiveKit Sesli Sohbet, Derin `.replay` Doğrulama, OpenSkill MMR, Çok Katmanlı Anti-Smurf/HWID Ban, Ops/Mod Admin Paneli, SaaS Premium & Dijital Ödül Mağazası).
- **Mevcut Aşama:** **Faz 1.1 (Monorepo, Paylaşılan Paketler, Uygulama/Servis İskeletleri & CI) TAMAMLANDI** — **Sıradaki Görev: Faz 1.2 (Auth, Cross-Progression & Smurf Giriş Kapısı)** *(+ yerel ortamda Docker Desktop ve Visual Studio C++ Build Tools kurulumu)*.
- **Depo / Git Durumu:** `main` dalında `git init` yapıldı; Faz 1.1 kodu + güncel `HANDOFF.md` yerel commit'te.
- **Temel Dosyalar:**
  - `IMPLEMENTATION_PLAN.md` — v2 Tam Kapsam teknik, ürün, güvenlik, hukuk, reklam ve 4 fazlı yol haritası
  - `ROADMAP_FLOW.svg` — 4 fazlı, 20 adımlı 4K vektör akış diyagramı
  - `GEMINI.md` — Proje anayasası (WCAG AA >= 4.5:1, Sıfır Sahte Veri, EAC/Epic/KVKK kuralları)
  - `AGENTS.md` — Zorunlu AI oturum başlangıç, bitiş/commit ve Context Hygiene protokolü
  - `.agents/skills/` — Kurulu **31 skill** (`ui-ux-pro-max-skill` 7 UI/UX + `gemini-security-skills` 24 Güvenlik/DevSecOps)

---

## Current State (Working vs Placeholder)

| Bileşen / Modül | Durum | Detay |
|---|---|---|
| Mimari, Ürün, Hukuk & 4 Fazlı Plan (`IMPLEMENTATION_PLAN.md`) | **Working (Done)** | Tüm kararlar kilitli, açık soru yok |
| Görsel Yol Haritası (`ROADMAP_FLOW.svg`) | **Working (Done)** | 4 faz + 20 adım + çıkış kapıları hazır |
| Yönetişim (`GEMINI.md`, `AGENTS.md`, `HANDOFF.md`) | **Working (Done)** | Anayasa, oturum protokolü ve devir-teslim aktif |
| Agent Skill Ekosistemi (`.agents/skills/`) | **Working (Done)** | 31/31 geçerli `SKILL.md` doğrulandı |
| Monorepo & CI (`pnpm`, `turbo`, `Cargo.toml`, `eslint.config.mjs`, `.github/workflows/ci.yml`) | **Working (Done)** | 7 TS paketi + 2 Rust crate; TS build/typecheck/lint/test ve CI workflow hazır |
| Paylaşılan Paketler (`@rlrc/shared-types`, `@rlrc/i18n`, `@rlrc/rating`, `@rlrc/db`) | **Working (Done)** | `brand.config.ts`, 6 WCAG AA tema (`tokens.css`), EN/TR çeviri + parite testi, OpenSkill Plackett-Luce + Duo High-MMR + Soft Reset, 21 tablolu Drizzle şeması & `infra/migrations/0000_exotic_peter_parker.sql` |
| Yerel Altyapı (`infra/docker-compose.yml`, `.env.example`) | **Working (Config Ready)** | Postgres 16, Redis 7, MinIO + bucket init, LiveKit dev tanımlı (makinede Docker Desktop kurulunca `docker compose up -d` ile kalkar) |
| API & WS Gateway (`apps/api` — Fastify) | **Working (Skeleton)** | `GET /health`, `GET /api/v1/meta`, `GET /ws` (`ping/pong`, `hydrate_request`), graceful shutdown/maintenance flag ve testler çalışıyor; Auth/Queue/Lobby iş mantığı Faz 1.2–1.4'te |
| Desktop App (`apps/desktop` — Tauri v2 + React/TS/Tailwind) | **Placeholder (UI Shell)** | `RLRC` tipografik SVG monogram, SIL OFL 1.1 `@fontsource` fontları, canlı 5 Dark + 1 Light (`precision-light`) tema, EN/TR dil seçici, Streamer Mode anahtarı ve EAC-safe `src-tauri` iskeleti hazır. **Play / Lobby / Friends / Stats / Replays panelleri Ghost Loader / Skeleton Placeholder durumundadır** |
| Web Portal & Ops Admin (`apps/web` — Next.js App Router) | **Placeholder (UI Shell)** | Responsive (`375px`–`1440px`), 6 tema & EN/TR seçicili üst bar, yasal feragatname. **Ana sayfa Leaderboard ve `/admin` Ops Konsolu (Kullanıcı/HWID, Aktif Lobiler, Denetim Günlüğü) Ghost Loader / Skeleton Placeholder durumundadır** |
| Rust `.replay` Worker (`services/replay-worker` — `boxcars`) | **Working (Skeleton)** | `boxcars` + SHA-256 + Header vs. 30Hz Network Frame forgery çapraz doğrulama çekirdeği (`src/verifier.rs`) ve Redis Streams iskeleti hazır (`cargo fmt` + `cargo clippy -p rlrc-replay-worker --all-targets -- -D warnings` yeşil). R2 indirme + tam frame yürütme Faz 1.6'da |

---

## Known Issues / Fake Data

- **Sahte Veri Durumu:** **0 sahte veri.** Tüm backend'siz veri alanları `GEMINI.md` gereği dürüst durum rozeti ve **Ghost Loader / Skeleton Placeholder** olarak render edilir:
  - `apps/desktop/src/App.tsx`: Queue başlatma (devre dışı, Faz 1.4), LiveKit Voice kartı (Faz 1.5), Replay Watcher kartı (Faz 1.6), Match Lobby / Friends & Party / Ratings & Stats ekranları.
  - `apps/web/src/app/page.tsx`: Season Leaderboard tablosu (Faz 1.7 / Faz 2.1).
  - `apps/web/src/app/admin/page.tsx`: User & HWID Lookup, Active Lobbies & Stuck Matches, Immutable Audit Log kartları (Faz 1.2 & Faz 1.7; yalnızca `LAUNCH_ACTIVE_REGIONS` sabit mimari konfigürasyonu gösterilir).
- **Yerel Windows Geliştirme Ortamı Eksikleri (Kullanıcı Kurulumu Gereken):**
  1. **Visual Studio Build Tools ("Desktop development with C++"):** Makinede `link.exe` bulunmadığı için `stable-x86_64-pc-windows-msvc` ile native `.exe` linkleme (`cargo test --workspace` ve `tauri dev/build`) henüz lokal olarak çalıştırılamadı. *(Not: `stable-x86_64-pc-windows-gnu` tarafında da `dlltool.exe` için MinGW `as.exe` yok; Tauri v2 Windows için resmi önerilen yol **VS Build Tools C++ + `rustup default stable-x86_64-pc-windows-msvc`**.)*
  2. **Docker Desktop:** `docker` komutu makinede kurulu değil; `infra/docker-compose.yml` hazır, Docker Desktop kurulunca yerel Postgres/Redis/MinIO/LiveKit ayağa kaldırılabilir.
  3. **Türkçe Klasör Yolu Notu (`Masaüstü`):** `x86_64-pc-windows-gnu` bağlayıcısı `ü` içeren `target/` yollarında sorun çıkarabildiği için lokalde `CARGO_TARGET_DIR` değişkenini ASCII bir yola (ör. `%LOCALAPPDATA%\rlrc-cargo-target`) ayarlamak veya MSVC'ye geçmek gerekir.
- **Harici Onay Bağımlılıkları (Faz 2'ye Kadar Bekleyen):**
  - Epic Account Services (EAS) Production OAuth için **Epic Developer Portal Brand Review** gerekecek (Faz 1 kapalı betada Sandbox + Steam OpenID ile ilerlenecek).
  - Windows SmartScreen uyarısız dağıtım için **Azure Trusted Signing** (Açık Beta / Faz 2.4).

---

## Next Up (Öncelik Sırası)

1. **[P0 — Lokal Ortam Önkoşulu] Docker Desktop & MSVC C++ Build Tools:**
   - Makinede **Docker Desktop** ve **Visual Studio Build Tools ("Desktop development with C++")** kurulduktan sonra `rustup default stable-x86_64-pc-windows-msvc` ile `cargo test --workspace` (6 Rust birim testi) ve `docker compose -f infra/docker-compose.yml up -d` + `pnpm db:migrate` doğrulanır.
2. **[P0 — Faz 1.2] Auth, Cross-Progression & Smurf Giriş Kapısı:**
   - `apps/api` içinde Steam OpenID + `IPlayerService/GetOwnedGames` (`appid=252950`, `≥50 saat` RL playtime zorunluluğu).
   - Epic Games OAuth 2.0 (Sandbox) + tek RLRC hesabında **1 Steam + 1 Epic** Cross-Progression bağlama (`linked_accounts`).
   - 2. Adım hesap tamamlama: unique `username` + Email doğrulama (**Resend**) + `Argon2id` şifre hash + 15dk Access JWT / 30g Rotating Refresh Token (`auth_sessions`) + Tauri Keyring entegrasyonu + Kapalı Beta Mock/Whitelist SMS doğrulama servisi.
   - `apps/desktop` login/onboarding akışı (backend'e gerçek bağlanarak).
3. **[P1 — Faz 1.3] Çok Katmanlı HWID/TPM Ban & Ceza Motoru:**
   - Tauri Rust 5 bileşenli salted SHA-256 HWID/TPM modülü (`motherboard`, `disk`, `cpu`, `machine_guid`, `tpm`), `2+` bileşen eşleşmesinde otomatik `BAN_EVASION` blokajı, VPN/Datacenter ASN engeli + risk bayrağı, dodge/no-show/remake otomasyonu.
4. **[P1 — Faz 1.4–1.7] Çekirdek Oyun Döngüsü & Ops Admin:**
   - Queue/Sosyal/Party/Lobby/Streamer UX/Toast → LiveKit Team Voice (0 kayıt) → Tauri `.replay` watcher + R2/MinIO presigned upload + Rust `boxcars` 30Hz network frame derin doğrulama → OpenSkill MMR + `/admin` Ops Panel + Tauri Auto-Updater.

---

## Decisions Locked

- **OS & Platform:** Sadece **Windows 10/11 (64-bit)**, PC-only (Steam & Epic Games), masaüstü istemci zorunlu.
- **Tech Stack:** Tauri v2 (Rust + React/TS) · Fastify (TS API/WS) · Rust `replay-worker` (`boxcars`) · Next.js (Web/Admin) · PostgreSQL (Drizzle) · Redis · Cloudflare R2 · LiveKit Cloud · Paddle/Stripe MoR.
- **EAC & Replay Doğrulama:** Sıfır bellek erişimi (BakkesMod yok). Tauri `notify` ile yerel `.replay` izleme + Rust worker **Header + 30Hz Network Frame gol doğrulaması** + forgery tespitinde kalıcı ban bayrağı + *Match History* fallback.
- **Oyun & Sezon:** Faz 1 ana mod **2v2 & 3v3** (BO1, Solo & Duo, Party-matched). Duo fark sınırı yok ama eşleşme **en yüksek MMR'lı oyuncuya** göre. OpenSkill (saf Win/Loss), sıfırdan başlangıç + 10 placement, Level 1–10. **3 aylık sezonlar** (yılda 4) + Soft Reset + **5 Re-Placement**; ödül için **min 30 maç**.
- **Cold Start:** Mimari 6 bölgeye hazır (`region_flags`), lansmanda **EU + NA-E** aktif + canlı kuyruk sayacı.
- **Auth & Anti-Smurf:** Steam OpenID (≥50 saat RL playtime) veya Epic OAuth → Username/Email(Resend)/`Argon2id`. Tek hesapta **1 Steam + 1 Epic** (Cross-Progression). Epic'te kayıt anında SMS zorunlu (Faz 1 kapalı beta Mock/Whitelist → Açık Beta Twilio Verify VoIP engelli + Cloudflare Turnstile + günlük harcama tavanı).
- **Banlama:** Hesap + UID + Telefon Hash + **5 bileşenli HWID/TPM** (**2+ bileşen eşleşmesinde Ban Evasion blokajı**). IP oto-ban yok (CGNAT koruması); VPN/ASN engeli + risk sinyali.
- **Ses & Sosyal:** LiveKit takım sesli sohbeti (global PTT, **ses kaydı YOK**, Local Mute + çoklu maç rapor eşiğiyle oto Voice Mute). Faz 1: Arkadaşlık, Party Daveti, Lobi Chat, Streamer Mode, Windows Toast/Alarm. Faz 2: Avoid as Teammate (Free 2 / Premium 5 slot).
- **Admin Panel:** Faz 1 Temel Ops `/admin` → Faz 2 Tam Mod/Dispute Suite (RBAC, replay timeline, MMR rollback, HWID grafiği).
- **Hukuk, Ödül, Gelir & Reklam:** Epic Guidelines uyumlu (**ücretsiz katılım, ≤ \$15k/etkinlik**). Sezon + Görev Puanları (`point_ledger`) → Dijital Hediye Kartı/Donanım/Kredi Ödül Mağazası (13–17 yaş erişilebilir, OFAC). Tek katman **Premium** (Paddle/Stripe MoR bölgesel fiyatlandırma + kart ülke kontrolü, yalnızca SaaS değeri). Reklam: Desktop'ta AdSense yok → kendi hafif sponsor/house ad sunucumuz (Ready-Check/Lobi 0, Premium 0, bahis/kumar/boosting/hile yasak); Web'de trafik oturunca NitroPay/Venatus.
- **Altyapı & Kalite:** EU-Central (Frankfurt) Managed Postgres (PITR) + Managed Redis + Cloudflare R2 (30g Free / 1y+ Premium & Evidence lifecycle). Faz 1'den itibaren WS Auto-Reconnect + Redis State Hydration + Graceful Shutdown, GitHub Actions CI, 3 ortam (Local/Staging/Prod), Sentry + Prometheus/Better Stack, `i18next` (`en-US`, `tr-TR`), Faz 2'de Azure Trusted Signing.
- **Tasarım:** Precision Pro (Linear + FACEIT), WCAG AA >= 4.5:1, SIL OFL 1.1 fontlar, Saf Tipografik Logo (`RLRC`), 5 Dark Debug Paleti + Light Mode (`precision-light`), AI klişesi ve sahte veri yasak.

---

## Session Log

- **2026-11-26 (Oturum 1 — Mimari, Ürün, Hukuk, Marka & Yönetişim Kurulumu):**
  - `/grill-me` süreciyle 7 turda tüm ürün, EAC-uyumlu teknik mimari, Epic Games hukuki uyumu, Steam/Epic Auth & Playtime/SMS smurf kapısı, çok katmanlı HWID ban, iki aşamalı Admin Panel, EU-Central veritabanı/R2 lifecycle, reklam/sponsorluk, 3 aylık sezon/puan mağazası ve marka/tema kararları kilitlendi.
  - `.agents/skills/` altına 31 skill (`ui-ux-pro-max-skill` + `gemini-security-skills`) kuruldu ve doğrulandı.
  - `IMPLEMENTATION_PLAN.md` (v2), `ROADMAP_FLOW.svg`, `GEMINI.md`, `AGENTS.md` ve `HANDOFF.md` oluşturuldu.
- **2026-11-26 (Oturum 2 — Faz 1.1 Monorepo, Paylaşılan Paketler, Uygulama/Servis İskeletleri & CI):**
  - Yerel ortam kontrol edildi (`node v24.21.0`, `pnpm 10.34.9` kuruldu, `rustc/cargo 1.100.0`, `git 2.55.0`, `WebView2 158.x`; `docker` ve MSVC `link.exe` eksik olarak belgelendi). `git init -b main`, `.gitignore`, `.env.example`, `pnpm-workspace.yaml`, `turbo.json`, `Cargo.toml`, `eslint.config.mjs`, `infra/docker-compose.yml` ve `.github/workflows/ci.yml` oluşturuldu.
  - Paylaşılan paketler kuruldu: `@rlrc/shared-types` (`brand.config.ts`, 6 WCAG AA tema `tokens.css`, Zod API/WS şemaları), `@rlrc/i18n` (`en-US` + `tr-TR`), `@rlrc/rating` (OpenSkill Plackett-Luce, High-MMR Duo, Level 1–10, Soft Reset), `@rlrc/db` (21 tablolu Drizzle şeması + `infra/migrations/0000_exotic_peter_parker.sql`).
  - Uygulama ve servis iskeletleri kuruldu: `apps/api` (Fastify `/health`, `/api/v1/meta`, `/ws` hydration, graceful shutdown), `apps/desktop` (Tauri v2 + React/TS/Tailwind Precision Pro 6 tema + EN/TR + Ghost Loader / Skeleton Placeholder ekranlar + `src-tauri` EAC-safe replay path resolver & ikonlar), `apps/web` (Next.js App Router + `/admin` Ops Skeleton), `services/replay-worker` (Rust `boxcars` + Header vs. 30Hz Network Frame forgery çapraz doğrulama + Redis Streams iskeleti).
  - **Doğrulama:** `pnpm build` (7/7), `pnpm typecheck` (7/7), `pnpm lint` (7/7), `pnpm test` (7 dosya / 17/17 test), `pnpm db:generate`, `cargo fmt --all -- --check` ve `cargo clippy -p rlrc-replay-worker --all-targets -- -D warnings` **YEŞİL**. Native `.exe` Rust linkleme (`cargo test --workspace`) makinede MSVC C++ Build Tools kurulduğunda çalıştırılacak.
