# HANDOFF.md — RLRC Oturum Devir Teslim Dosyası

> **Yeni Oturum Kuralı:** Çalışmaya başlamadan önce sırasıyla `HANDOFF.md` → `AGENTS.md` → `GEMINI.md` dosyalarını oku.

---

## Project Snapshot

- **Proje / Çalışma Adı:** `RLRC` (`@rlrc/*`, `gg.rlrc.desktop` — placeholder; lansmanda `packages/shared-types/src/brand.config.ts` üzerinden değişecek)
- **Amaç:** Rocket League (Windows 10/11 64-bit — Steam & Epic Games) için **EAC-uyumlu**, **Epic Community Tournament Guidelines uyumlu**, FACEIT tarzı profesyonel masaüstü rekabetçi platformu (2v2/3v3 Solo & Duo Queue, LiveKit Sesli Sohbet, Derin `.replay` Doğrulama, OpenSkill MMR, Çok Katmanlı Anti-Smurf/HWID Ban, Ops/Mod Admin Paneli, SaaS Premium & Dijital Ödül Mağazası).
- **Mevcut Aşama:** **Faz 1.4 (Matchmaking, Sosyal, Party & Lobby Motoru) TAMAMLANDI** — **Sıradaki Görev: Faz 1.5 (LiveKit Takım Sesli Sohbeti)**.
- **Depo / Git Durumu:** `main` dalında `origin` → `https://github.com/oktaywhite/RLRC.git` bağlı; doğrulanmış kilometre taşlarında **otomatik `git push origin main` aktif** (`AGENTS.md` §3).
- **Kullanıcı Tercihi (Kalıcı Kural — `AGENTS.md` §2.4):** Manuel test edilmesi gereken adımlarda veya `apps/desktop` / `apps/web` görsel olarak incelenebilir yeni bir kilometre taşına ulaştığında kullanıcıya **mutlaka haber ver ve adım adım açma/test tarifini paylaş**.
- **Temel Dosyalar:**
  - `README.md` — Proje özeti, mimari, kurulum ve mevcut durum dokümantasyonu
  - `PROJECT_STATUS_DETAILED.md` — Kod tabanıyla doğrulanmış, A'dan Z'ye yapılanlar ve yapılacaklar kontrol listesi
  - `PROMO_VIDEO_PROMPT.md` — Gemini / Veo için IP-güvenli reklam videosu üretim prompt paketi
  - `IMPLEMENTATION_PLAN.md` — v2 Tam Kapsam teknik, ürün, güvenlik, hukuk, reklam ve 4 fazlı yol haritası
  - `ROADMAP_FLOW.svg` — 4 fazlı, 20 adımlı 4K vektör akış diyagramı
  - `GEMINI.md` — Proje anayasası (WCAG AA >= 4.5:1, Sıfır Sahte Veri, EAC/Epic/KVKK kuralları)
  - `AGENTS.md` — Zorunlu AI oturum başlangıç, bitiş/commit, manuel test yönlendirme ve Context Hygiene protokolü
  - `.agents/skills/` — Kurulu **31 skill** (`ui-ux-pro-max-skill` 7 UI/UX + `gemini-security-skills` 24 Güvenlik/DevSecOps)

---

## Current State (Working vs Placeholder)

| Bileşen / Modül | Durum | Detay |
|---|---|---|
| Mimari, Ürün, Hukuk & 4 Fazlı Plan (`IMPLEMENTATION_PLAN.md`) | **Working (Done)** | Tüm kararlar kilitli, açık soru yok |
| Görsel Yol Haritası (`ROADMAP_FLOW.svg`) | **Working (Done)** | 4 faz + 20 adım + çıkış kapıları hazır |
| Yönetişim (`GEMINI.md`, `AGENTS.md`, `HANDOFF.md`) | **Working (Done)** | Anayasa, oturum protokolü, manuel test kuralı ve devir-teslim aktif |
| Agent Skill Ekosistemi (`.agents/skills/`) | **Working (Done)** | 31/31 geçerli `SKILL.md` doğrulandı |
| Monorepo, Rust MSVC & CI (`pnpm`, `turbo`, `Cargo.toml`, `.github/workflows/ci.yml`) | **Working (Verified)** | 7 TS paketi (`38/38` test) + 2 Rust crate (`12/12` MSVC native test) yeşil |
| Paylaşılan Paketler (`@rlrc/shared-types`, `@rlrc/i18n`, `@rlrc/rating`, `@rlrc/db`) | **Working (Verified)** | `brand.config.ts`, Auth, Security/HWID/Sanction, Matchmaking/Party/Lobby/WS & Admin DTO şemaları, 6 WCAG AA tema (`tokens.css`), EN/TR çeviri, OpenSkill Plackett-Luce, 21 tablolu Drizzle PostgreSQL şeması |
| Yerel Altyapı (`infra/docker-compose.yml`, `.env`) | **Working (Running)** | Postgres 16 (healthy, 21 tablo migrated), Redis 7 (healthy), RustFS S3/R2 (`9000`/`9001`), LiveKit dev ayakta |
| API, Auth, Güvenlik, Matchmaking & Ops Admin (`apps/api` — Fastify) | **Working (Phase 1.4 + Basic Ops Admin)** | `/health`, Authenticated `/ws` Gateway (auto-reconnect + Redis/in-memory hydration + presence + disconnect eviction + graceful drain), Argon2id + HS256 JWT + Rotating Refresh + Steam ≥50sa / Epic Sandbox / Mock SMS, Double-Salted 5-Bileşenli HWID + 2+ Bileşen Oto `BAN_EVASION`, VPN/ASN Engeli, Ceza Motoru, `region_flags` + `/api/v1/regions/ping` RTT, Canlı Arkadaş/Presence WS, Duo Party + Lider Kilidi, 2v2/3v3 Party-Matched Kuyruk + Ready-Check + AES-256-GCM Maç Lobisi & Chat, **RBAC `admin` `/api/v1/admin/*` (kullanıcı arama, ban/unban, bölge/bakım toggle, maç iptal/remake, `audit_logs`, dev-only 1-tık admin bootstrap & toplu test user oluşturucu)** |
| Desktop App (`apps/desktop` — Tauri v2 + React/TS/Tailwind) | **Working Auth + HWID/Keyring + Live Matchmaking/Party/Lobby** | **`replaycoach` Obsidian Matte Glass** (`#111113` / `#F7F7F5` Warm Alabaster) **`100vh` 4 bölgeli FACEIT / Valorant / LoL lobi mimarisi**. Canlı `/health`, Auto-Reconnecting WS + Hydration, Account Auth/Cross-Progression, Rust 5-bileşenli HWID/TPM + Windows Credential Manager Keyring, Windows Taskbar Attention + Web Audio Alarm, Gerçek Bölgesel RTT Ping, Canlı Arkadaş/Presence + Bildirim Bandı + F5'siz Güncelleme, Duo Parti Daveti/Kodu + Lider Mod/Bölge Kilidi, Canlı 2v2/3v3 Kuyruk & Ready-Check Overlay, Streamer Mode Maskeli Özel Maç Lobisi & Team/All Chat çalışıyor. LiveKit Voice (Faz 1.5), Replay Watcher (Faz 1.6) ve OpenSkill Stats (Faz 1.7) **Ghost Skeleton Placeholder** durumundadır |
| Web Portal & Ops Admin (`apps/web` — Next.js App Router) | **Working Ops Admin (`/admin`) + Public Shell** | Responsive (`375px`–`1440px`), 6 tema & EN/TR seçicili üst bar, yasal feragatname. **`/admin` Canlı Temel Ops Konsolu çalışıyor** (Admin girişi + Dev 1-tık bootstrap, toplu Dev test kullanıcısı oluşturucu, kullanıcı arama/Elo/HWID/ban tablosu, bölge & bakım anahtarları, maç iptal/remake, `audit_logs`). Ana sayfa Season Leaderboard (Faz 1.7 / Faz 2.1) **Ghost Loader / Skeleton Placeholder** durumundadır |
| Rust `.replay` Worker (`services/replay-worker` — `boxcars`) | **Working (Skeleton)** | `boxcars` + SHA-256 + Header vs. 30Hz Network Frame forgery çapraz doğrulama çekirdeği (`4/4` Rust testi yeşil). R2 indirme + tam frame yürütme Faz 1.6'da |

---

## Known Issues / Fake Data

- **Sahte Veri Durumu:** **0 sahte veri.** Tüm backend'siz veri alanları `GEMINI.md` gereği dürüst durum rozeti ve **Ghost Loader / Skeleton Placeholder** olarak render edilir:
  - `apps/desktop/src/App.tsx`: LiveKit Voice dock (Faz 1.5), Replay Watcher sekmesi (Faz 1.6), Ratings & Stats sekmesi (Faz 1.7). Boş kuyrukta tahmini bekleme süresi (`null`) gizlenir; sunucu çevrimdışıyken ping `-- ms` gösterilir.
  - `apps/web/src/app/page.tsx`: Season Leaderboard tablosu (Faz 1.7 / Faz 2.1).
- **Faz 1.2 / 1.3 / Ops Admin Bilinen Geçici Kapsam Notları:**
  - `POST /api/v1/auth/dev/sandbox-onboard`, `POST /api/v1/admin/dev/bootstrap` ve `POST /api/v1/admin/dev/test-users` yalnızca `NODE_ENV !== "production"` iken aktiftir (canlı üretimde otomatik `404` döner).
  - Tarayıcı Vite önizlemesinde (`http://localhost:1420`) Tauri native runtime bulunmadığı için HWID ve Windows Credential Manager Keyring devre dışı kalır ve sahte veri üretmeden `Browser Preview (No HWID)` durumu gösterilir; tam HWID + Keyring testi için `cargo run -p rlrc-desktop` ile yerel Tauri penceresi açılır.
  - Email doğrulama linki (Resend) prod SMTP/API anahtarı bağlandığında aktive edilecektir.
- **Harici Onay Bağımlılıkları (Faz 2'ye Kadar Bekleyen):**
  - Epic Account Services (EAS) Production OAuth için **Epic Developer Portal Brand Review** gerekecek (Faz 1 kapalı betada Sandbox + Steam OpenID ile ilerlenecek).
  - Windows SmartScreen uyarısız dağıtım için **Azure Trusted Signing** (Açık Beta / Faz 2.4).

---

## Next Up (Öncelik Sırası)

1. **[P0 — Faz 1.5] LiveKit Takım Sesli Sohbeti:**
   - Otomatik takım odası (`match-<id>-blue` / `match-<id>-orange`) + LiveKit JWT token ucu + Desktop WebRTC bağlantısı + global PTT hotkey (Rust) + Local Mute + çoklu maç rapor eşiğiyle oto `voice_chat_mute` (**0 ses kaydı**).
2. **[P1 — Faz 1.6] EAC-Güvenli Derin `.replay` Doğrulama Hattı:**
   - Tauri `notify` watcher + `boxcars` ön-kontrol + RustFS/R2 presigned upload + Rust `replay-worker` (**Header + 30Hz Network Frame gol doğrulaması**, GUID, `UniqueId`, mutator, forgery alarmı).
3. **[P1 — Faz 1.7] OpenSkill Rating + Temel Ops Admin Panel (`/admin`) + Tauri Auto-Updater.**

---

## Decisions Locked

- **OS & Platform:** Sadece **Windows 10/11 (64-bit)**, PC-only (Steam & Epic Games), masaüstü istemci zorunlu.
- **Tech Stack:** Tauri v2 (Rust + React/TS) · Fastify (TS API/WS) · Rust `replay-worker` (`boxcars`) · Next.js (Web/Admin) · PostgreSQL (Drizzle) · Redis · Cloudflare R2 (lokalde RustFS) · LiveKit Cloud · Paddle/Stripe MoR.
- **EAC & Replay Doğrulama:** Sıfır bellek erişimi (BakkesMod yok). Tauri `notify` ile yerel `.replay` izleme + Rust worker **Header + 30Hz Network Frame gol doğrulaması** + forgery tespitinde kalıcı ban bayrağı + *Match History* fallback.
- **Oyun & Sezon:** Faz 1 ana mod **2v2 & 3v3** (BO1, Solo & Duo, Party-matched). Duo fark sınırı yok ama eşleşme **en yüksek MMR'lı oyuncuya** göre. OpenSkill (saf Win/Loss), sıfırdan başlangıç + 10 placement, Level 1–10. **3 aylık sezonlar** (yılda 4) + Soft Reset + **5 Re-Placement**; ödül için **min 30 maç**.
- **Cold Start:** Mimari 6 bölgeye hazır (`region_flags`), lansmanda **EU + NA-E** aktif + canlı kuyruk sayacı.
- **Auth & Anti-Smurf:** Steam OpenID (≥50 saat RL playtime) veya Epic OAuth → Username/Email(Resend)/`Argon2id`. Tek hesapta **1 Steam + 1 Epic** (Cross-Progression). Epic'te kayıt anında SMS zorunlu (Faz 1 kapalı beta Mock/Whitelist → Açık Beta Twilio Verify VoIP engelli + Cloudflare Turnstile + günlük harcama tavanı).
- **Banlama:** Hesap + UID + Telefon Hash + **5 bileşenli HWID/TPM** (**2+ bileşen eşleşmesinde Ban Evasion blokajı**). IP oto-ban yok (CGNAT koruması); VPN/ASN engeli + risk sinyali.
- **Ses & Sosyal:** LiveKit takım sesli sohbeti (global PTT, **ses kaydı YOK**, Local Mute + çoklu maç rapor eşiğiyle oto Voice Mute). Faz 1: Arkadaşlık, Party Daveti, Lobi Chat, Streamer Mode, Windows Toast/Alarm. Faz 2: Avoid as Teammate (Free 2 / Premium 5 slot).
- **Admin Panel:** Faz 1 Temel Ops `/admin` → Faz 2 Tam Mod/Dispute Suite (RBAC, replay timeline, MMR rollback, HWID grafiği).
- **Hukuk, Ödül, Gelir & Reklam:** Epic Guidelines uyumlu (**ücretsiz katılım, ≤ \$15k/etkinlik**). Sezon + Görev Puanları (`point_ledger`) → Dijital Hediye Kartı/Donanım/Kredi Ödül Mağazası (13–17 yaş erişilebilir, OFAC). Tek katman **Premium** (Paddle/Stripe MoR bölgesel fiyatlandırma + kart ülke kontrolü, yalnızca SaaS değeri). Reklam: Desktop'ta AdSense yok → kendi hafif sponsor/house ad sunucumuz (Ready-Check/Lobi 0, Premium 0, bahis/kumar/boosting/hile yasak); Web'de trafik oturunca NitroPay/Venatus.
- **Altyapı & Kalite:** EU-Central (Frankfurt) Managed Postgres (PITR) + Managed Redis + Cloudflare R2 (30g Free / 1y+ Premium & Evidence lifecycle). Faz 1'den itibaren WS Auto-Reconnect + Redis State Hydration + Graceful Shutdown, GitHub Actions CI, 3 ortam (Local/Staging/Prod), Sentry + Prometheus/Better Stack, `i18next` (`en-US`, `tr-TR`), Faz 2'de Azure Trusted Signing.
- **Tasarım:** **`replaycoach` Obsidian Matte Glass** (`#111113` / hairline `rgba(255,255,255,0.08)` / monokrom `#ECECEC` aksiyonlar / düşük doygunluklu `#7C98B3`, `#C89D66`, `#6B9E78`, `#C97064` + **Warm Alabaster Light** `#F7F7F5` + 4 ek koyu palet) + Masaüstünde **`100vh` 4 bölgeli FACEIT / Valorant / LoL lobi mimarisi**, WCAG AA >= 4.5:1, SIL OFL 1.1 fontlar, Saf Tipografik Logo (`RLRC`), AI klişesi ve sahte veri yasak.

---

## Session Log

- **2026-11-26 (Oturum 1 — Mimari, Ürün, Hukuk, Marka & Yönetişim Kurulumu):**
  - `/grill-me` süreciyle 7 turda tüm ürün, EAC-uyumlu teknik mimari, Epic Games hukuki uyumu, Steam/Epic Auth & Playtime/SMS smurf kapısı, çok katmanlı HWID ban, iki aşamalı Admin Panel, EU-Central veritabanı/R2 lifecycle, reklam/sponsorluk, 3 aylık sezon/puan mağazası ve marka/tema kararları kilitlendi.
  - `.agents/skills/` altına 31 skill kuruldu; `IMPLEMENTATION_PLAN.md`, `ROADMAP_FLOW.svg`, `GEMINI.md`, `AGENTS.md` ve `HANDOFF.md` oluşturuldu.
- **2026-11-26 (Oturum 2 — Faz 1.1 Monorepo, Docker/RustFS & Faz 1.2 Auth/Smurf Kapısı):**
  - Faz 1.1 monorepo, paylaşılan 4 paket, `apps/api`, `apps/desktop` (Tauri v2), `apps/web` (Next.js), `services/replay-worker` (`boxcars`) ve `.github/workflows/ci.yml` kuruldu; `https://github.com/oktaywhite/RLRC.git` reposuna pushlandı.
  - Docker Desktop + RustFS S3/R2 + Postgres 16 + Redis 7 + LiveKit dev ayağa kaldırıldı ve `pnpm db:migrate` (21 tablo) uygulandı.
  - Visual Studio C++ Build Tools + `stable-x86_64-pc-windows-msvc` doğrulandı (`cargo fmt`, `cargo clippy --workspace --all-targets -- -D warnings`, `cargo test --workspace` 6/6 yeşil).
  - **Faz 1.2 tamamlandı:** `@node-rs/argon2` (Argon2id), `jose` (HS256 JWT + audience ayrımı + 30g Rotating Refresh Token + reuse tespiti), Steam OpenID + ≥50 saat RL playtime kapısı, Epic OAuth Sandbox, Cross-Progression (1 Steam + 1 Epic), Mock SMS (`000000`) ve `apps/desktop` canlı Auth/Hesap UI bağlandı.
  - **Doğrulama:** `pnpm build` (7/7), `pnpm typecheck` (7/7), `pnpm lint` (7/7), `pnpm test` (**22/22 test**), `cargo test --workspace` (**6/6 test**) **YEŞİL**.
- **2026-11-26 (Oturum 2b — Tasarım Dili & FACEIT/Valorant/LoL Masaüstü Lobi Mimarisi):**
  - `https://github.com/oktaywhite/replaycoach` reposunun tasarım dili (`Obsidian Matte Glass` + `Warm Alabaster Light`, hairline kenarlıklar, monokrom aksiyonlar, düşük doygunluklu semantik tonlar, Ghost Shimmer) `@rlrc/shared-types/tokens.css` varsayılan teması yapıldı.
  - `apps/desktop` web sitesi hissiyatından çıkarılıp **`100vh` sabit 4 bölgeli oyun istemcisi mimarisine** (Üst Oyun Barı + Sol İkon Rayı + Dikey Parti Kartlı `LobbyStage` & Alt Queue Dock + Sağ Sabit `SocialDock`) geçirildi.
  - **Doğrulama:** `pnpm build`, `typecheck`, `lint`, `test` (22/22) yeşil → `origin/main` pushlandı.
- **2026-11-26 (Oturum 3 — Faz 1.3 HWID/TPM, OS Keyring, Ban Evasion & Ceza Motoru):**
  - `packages/shared-types/src/security.ts` & `packages/i18n`: HWID/Sanction/Penalty Zod şemaları ve EN/TR çeviri anahtarları eklendi.
  - `apps/desktop/src-tauri`: EAC-güvenli read-only 5 bileşenli yerel SHA-256 HWID/TPM toplayıcısı (`src/hwid.rs` — ham seri numaraları asla IPC dışına çıkmaz) ve Windows Credential Manager Keyring (`src/keystore.rs`, `keyring` crate) eklendi.
  - `apps/api/src/security/`: Server-peppered double-salted HWID + **2+ bileşen eşleşmesinde otomatik `BAN_EVASION`** (`hwid.ts`), CGNAT-güvenli VPN/Datacenter CIDR+ASN engeli + paylaşımlı IP moderatör inceleme bayrağı (`network.ts`), kademeli Dodge (`5dk→15dk→1sa→24sa`), No-Show/Leaver (`30dk→2sa→12sa→72sa`), 0–0 ≤60sn `REMAKE` ve yanlış mutator host ceza motoru (`penalties.ts`), `/api/v1/security/heartbeat` & `/api/v1/security/status` uç noktaları (`routes.ts`) ve Auth kayıt/giriş/refresh ban kapıları tamamlandı.
  - `apps/desktop`: `tauriBridge.ts` üzerinden açılışta OS Keyring otomatik oturum yenileme, HWID heartbeat, `AccountPanel` cihaz bütünlüğü kartı ve `LobbyStage` canlı yaptırım uyarı bandı bağlandı.
  - **Doğrulama:** `pnpm build` (7/7), `pnpm typecheck` (7/7), `pnpm lint` (7/7), `pnpm test` (**27/27 test**), `cargo fmt --all -- --check`, `cargo clippy --workspace --all-targets -- -D warnings`, `cargo test --workspace` (**12/12 Rust testi**, canlı Windows HWID testi dahil) **YEŞİL** → `origin/main` pushlandı.
- **2026-11-28 (Oturum 4 — Faz 1.4 Matchmaking, Sosyal, Party, Lobby Motoru & WS Gateway):**
  - `packages/shared-types/src/matchmaking.ts` & `packages/i18n`: Presence, Friends, Duo Party, Queue Counts/Tickets, Ready-Check, Active Match Lobby/Chat ve genişletilmiş typed WS olay şemaları + EN/TR çeviri anahtarları eklendi.
  - `apps/api`: Authenticated WS Gateway + Redis state hydration + presence + graceful drain (`src/ws/gateway.ts`), AES-256-GCM oda/şifre şifrelemesi (`src/matchmaking/crypto.ts`), `region_flags` seed + `/api/v1/regions/ping` gerçek RTT ucu (`src/regions/routes.ts`), Arkadaşlık API (`src/social/routes.ts`), 2v2/3v3 Party-Matched Kuyruk + Yüksek-MMR Duo kuralı + 30sn Ready-Check (Faz 1.3 dodge cezası + masum öncelikli requeue) + 5dk No-Show Watchdog + Team/All Lobi Chat motoru (`src/matchmaking/engine.ts`, `routes.ts`) tamamlandı.
  - `apps/desktop` & `src-tauri`: EAC-güvenli Windows görev çubuğu uyarısı (`request_match_attention`), exponential backoff `ReconnectingWsClient`, ayarlanabilir Web Audio Ready-Check alarmı (`sound.ts`), `ReadyCheckOverlay`, `MatchLobbyPanel` (Streamer Mode maskeli sessiz kopyalama + Team/All chat), canlı `LobbyStage` (gerçek ping, Duo kod/slot, FIND MATCH/CANCEL QUEUE) ve canlı `SocialDock` bağlandı.
  - **Doğrulama:** `pnpm build` (7/7), `pnpm typecheck` (7/7), `pnpm lint` (7/7), `pnpm test` (**34/34 TS testi**, 7 yeni Faz 1.4 testi dahil), `cargo fmt --all -- --check`, `cargo clippy --workspace --all-targets -- -D warnings`, `cargo test --workspace` (**12/12 Rust testi**) **YEŞİL** → `origin/main` pushlandı.
- **2026-11-28 (Oturum 4b — Faz 1.4 Canlı Bug Fix Paketi #1):**
  - Parti lideri modu/bölge kilidi (`PATCH /api/v1/party/settings` + lider dışındaki üyelerde `2v2/3v3` & `EU/NA-E` kilidi + lider değiştirince canlı `party_updated` senkronizasyonu) eklendi.
  - Sekme/uygulama kapanışında (`pagehide`/`beforeunload` temiz WS kapanışı + sunucu tarafı 5sn F5-güvenli disconnect grace timer) oyuncunun partiden ve kuyruktan otomatik düşmesi, kalan üyeye liderlik devri ve anlık `party_updated` yayını eklendi.
  - Arkadaşlık akışına gerçek zamanlı WS olayları (`friend_request_received`, `friends_updated`) eklendi: F5 atmadan anlık arkadaş listesi güncellemesi, gelen arkadaşlık isteğinde canlı Kabul/Reddet bildirim bandı + bildirim sesi + kabulde canlı onay bildirimi bağlandı.
  - **Doğrulama:** `pnpm build` (7/7), `pnpm typecheck` (7/7), `pnpm lint` (7/7), `pnpm test` (**35/35 TS testi**) **YEŞİL** → `origin/main` pushlandı.
- **2026-11-28 (Oturum 4c — Temel Ops Admin Paneli `/admin` & Dev Test Kullanıcısı Oluşturucu):**
  - `packages/shared-types/src/admin.ts` & `packages/i18n`: Admin overview, user summary, test user batch generator, ban/unban, region/maintenance toggle ve audit log şemaları + EN/TR anahtarları eklendi.
  - `apps/api/src/admin/routes.ts`: `admin` RBAC korumalı `/api/v1/admin/overview`, `/users`, `/users/:id/ban`, `/users/:id/unban`, `/regions/:region`, `/maintenance`, `/matches/:id/cancel` (tümü zorunlu `audit_logs` kayıtlı) + sadece dev ortamında aktif (`NODE_ENV !== "production"`, prod'da `404`) `/dev/bootstrap` ve `/dev/test-users` (1–10 hazır test hesabı) uçları kuruldu.
  - `apps/web/src/app/admin/page.tsx` & `apps/web/src/lib/adminApi.ts`: Canlı Ops Admin Konsolu bağlandı (1-tık yerel admin girişi, toplu test kullanıcısı oluşturucu & kopyalama, kullanıcı/Elo/HWID/ban tablosu, bölge & bakım anahtarları, maç iptal/remake, immutable audit log).
  - **Doğrulama:** `pnpm build` (7/7), `pnpm typecheck` (7/7), `pnpm lint` (7/7), `pnpm test` (**38/38 TS testi**, `admin.test.ts` 3 yeni test dahil) **YEŞİL** → `origin/main` pushlandı.
- **2026-11-28 (Oturum 4d — Admin Kullanıcı Düzenleme/Silme & İstemci Arkadaş Silme Düzeltmesi):**
  - `apps/api/src/admin/routes.ts` & `apps/web/src/app/admin/page.tsx`: `PATCH /api/v1/admin/users/:id` (kullanıcı adı, e-posta, rol, trust tier, 2v2/3v3 Elo, opsiyonel şifre sıfırlama + `audit_logs`) ve `DELETE /api/v1/admin/users/:id` (kendi hesabını ve denetim kaydı olan aktörleri koruyarak cascade silme + `audit_logs`) + `/admin` üzerinde düzenleme modalı ve iki aşamalı silme onayı eklendi.
  - `apps/desktop/src/lib/api.ts`, `apps/web/src/lib/adminApi.ts` & `apps/desktop/src/components/SocialDock.tsx`: Boş gövdeli `DELETE` isteklerinde Fastify `FST_ERR_CTP_EMPTY_JSON_BODY` (400) hatasına yol açan `Content-Type: application/json` başlığı yalnızca `body` mevcutken gönderilecek şekilde düzeltildi; `SocialDock` arkadaş silme aksiyonu belirgin, yüksek kontrastlı ve iki aşamalı onaylı hale getirildi.
  - **Doğrulama:** `pnpm build` (7/7), `pnpm typecheck` (7/7), `pnpm lint` (7/7), `pnpm test` (**38/38 TS testi**) **YEŞİL** → `origin/main` pushlandı.
- **2026-12-14 (Oturum 5 — Repo Klonlama, Kapsamlı Analiz, `README.md` & Gemini Reklam Videosu Promptu):**
  - Git kuruldu, `https://github.com/oktaywhite/RLRC.git` klonlandı, commit kimliği ve GitHub push yetkisi doğrulandı.
  - Tüm monorepo (`apps/*`, `packages/*`, `services/replay-worker`, `infra/`, `.github/workflows/ci.yml`) analiz edilerek `GEMINI.md` kurallarına uygun (sıfır sahte veri, IP/telif güvenli) kapsamlı `README.md` oluşturuldu.
  - Gemini / Veo reklam videosu üretimi için Obsidian Matte Glass tasarım diline ve `GEMINI.md` telif kurallarına %100 uyumlu `PROMO_VIDEO_PROMPT.md` (EN/TR tek parça master prompt, 6×8sn sahne promptu, TR/EN seslendirme ve ses tasarımı) eklendi.
  - **Doğrulama:** Yalnızca dokümantasyon dosyaları (`README.md`, `PROMO_VIDEO_PROMPT.md`, `HANDOFF.md`) eklendi/güncellendi; kod değişikliği yok → `origin/main` pushlandı.
