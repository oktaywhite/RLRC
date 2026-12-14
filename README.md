# RLRC — Competitive PC Matchmaking & Verification Platform

> **Çalışma Adı (Placeholder):** `RLRC` (`@rlrc/*`, `gg.rlrc.desktop`). Tüm marka adı, monogram, alan adı ve destek bilgileri tek merkezden [`packages/shared-types/src/brand.config.ts`](packages/shared-types/src/brand.config.ts) üzerinden yönetilir ve ticari lansman öncesinde tek dosyadan güncellenebilir.

**RLRC**, Windows 10/11 (64-bit) üzerindeki PC oyuncuları (Steam & Epic Games) için tasarlanmış, **EAC-uyumlu (sıfır bellek müdahalesi)**, **Epic Community Tournament Guidelines uyumlu**, FACEIT tarzı profesyonel bir masaüstü rekabetçi platformdur.

---

## Temel Mimari İlkeler

- **Sıfır EAC Riski (Zero Memory Injection):** Masaüstü istemci (`apps/desktop`) oyun sürecine veya belleğine hiçbir şekilde müdahale etmez; DLL enjeksiyonu veya üçüncü parti mod bağımlılığı yoktur. Maç sonuçları yerel `.replay` dosyalarının sunucu tarafında Rust `boxcars` ile derinlemesine (**Header + 30Hz Network Frame gol olayları**) çapraz doğrulanmasıyla onaylanır.
- **Çok Katmanlı Anti-Smurf & HWID Koruması:** Steam OpenID (`>= 50 saat` doğrulanmış oynama süresi), Epic Games OAuth (kayıt anında SMS doğrulaması), tek hesapta **1 Steam + 1 Epic** Cross-Progression desteği ve **5 bileşenli double-salted SHA-256 HWID/TPM** parmak izi. Banlı bir cihazla **2 veya daha fazla** bileşen eşleştiğinde otomatik `BAN_EVASION` blokajı uygulanır; CGNAT/ortak ağ koruması gereği IP tek başına otomatik ban tetiklemez.
- **Saf Beceri Odaklı Rating (OpenSkill):** Takım tabanlı **OpenSkill (Plackett-Luce)** modeli, sıfırdan eşit başlangıç, 10 placement maçı, görünür Elo ve **Level 1–10 / Challenger** basamakları. Duo Boosting koruması gereği Duo eşleşmeleri takımın **en yüksek MMR'lı oyuncusuna** göre yapılır.
- **Ücretsiz Katılım & Yasal Uyum:** 2v2/3v3 Ranked queue ve ödüllü sezonlara katılım **herkese ücretsizdir** (etkinlik başı `<= $15.000 USD` sınırı). Sesli sohbette sunucu veya istemci tarafında **asla ses kaydı tutulmaz** (KVKK/GDPR uyumlu).
- **Precision Pro Arayüz & Sıfır Sahte Veri:** `replaycoach` DNA'sına dayalı **Obsidian Matte Glass** (`#111113`) + **Warm Alabaster Light** (`#F7F7F5`) ve 4 ek koyu palet, **WCAG AA >= 4.5:1** kontrast, SIL OFL 1.1 fontlar (*Space Grotesk*, *Inter*, *JetBrains Mono*), `en-US` / `tr-TR` i18n desteği. Henüz backend'e bağlanmamış tüm bileşenler sahte veri yerine dürüst **Ghost Loader / Skeleton Placeholder** olarak sunulur.

---

## Mevcut Proje Durumu (Faz 1.4 Tamamlandı)

| Modül / Katman | Paket / Konum | Durum | Özet |
|---|---|---|---|
| **Monorepo & CI/CD** | `pnpm`, `turbo`, `Cargo.toml`, `.github/workflows/ci.yml` | **Çalışıyor (Doğrulandı)** | 7 TS paketi (`38/38` test) + 2 Rust crate (`12/12` MSVC native test) |
| **Paylaşılan Paketler** | `packages/shared-types`, `i18n`, `rating`, `db` | **Çalışıyor (Doğrulandı)** | Zod DTO şemaları, 6 WCAG AA tema (`tokens.css`), EN/TR çeviri, OpenSkill, 21 tablolu Drizzle PostgreSQL şeması |
| **Yerel Altyapı** | `infra/docker-compose.yml` | **Çalışıyor** | PostgreSQL 16 (21 tablo), Redis 7, RustFS (S3/R2 emülatörü), LiveKit Dev |
| **Backend API & WS** | `apps/api` (Fastify) | **Çalışıyor (Faz 1.4 + Ops Admin)** | Argon2id + HS256 JWT + Rotating Refresh, Steam/Epic/Mock SMS, 5-bileşenli HWID & Ban Evasion, VPN/ASN koruması, Ceza Motoru, Authenticated `/ws` Gateway (auto-reconnect + Redis hydration), Canlı Arkadaş/Presence, Duo Party + Lider Kilidi, 2v2/3v3 Queue + Ready-Check + AES-256-GCM Lobi/Chat, RBAC `/api/v1/admin/*` + `audit_logs` |
| **Masaüstü İstemci** | `apps/desktop` (Tauri v2 + React/TS) | **Çalışıyor (Faz 1.4)** | `100vh` 4 bölgeli FACEIT/Valorant/LoL lobi mimarisi, OS Keyring (Windows Credential Manager), Rust 5-bileşenli HWID/TPM, Windows Taskbar Attention + Web Audio Alarm, Gerçek Bölgesel RTT Ping, Canlı Arkadaş/Presence & Duo Parti, 2v2/3v3 Kuyruk, Ready-Check Overlay, Streamer Mode Maskeli Özel Maç Lobisi & Team/All Chat |
| **Web Portal & Admin** | `apps/web` (Next.js App Router) | **Çalışıyor (`/admin`) + Shell** | Responsive (`375px`–`1440px`), 6 tema & EN/TR seçici, canlı `/admin` Ops Konsolu (kullanıcı arama/düzenleme/silme, HWID/hesap ban-unban, bölge/bakım toggle, maç iptal, `audit_logs`, dev test-user oluşturucu). Ana sayfa Leaderboard **Ghost Placeholder** (Faz 1.7 / 2.1) |
| **Rust Replay Worker** | `services/replay-worker` (`boxcars`) | **Çekirdek Hazır (Faz 1.6 Bekliyor)** | `boxcars` + SHA-256 + Header vs. 30Hz Network Frame forgery çapraz doğrulama çekirdeği (`4/4` Rust testi yeşil). R2 indirme + tam frame pipeline Faz 1.6'da |
| **LiveKit Takım Sesi** | `apps/api` + `apps/desktop` | **Sıradaki Görev (Faz 1.5)** | Otomatik takım odaları (`match-<id>-blue`/`orange`), global PTT hotkey (Rust), Local Mute, 0 ses kaydı |

Detaylı 4 fazlı yol haritası için [`IMPLEMENTATION_PLAN.md`](IMPLEMENTATION_PLAN.md) ve [`ROADMAP_FLOW.svg`](ROADMAP_FLOW.svg) dosyalarına, güncel oturum devir-teslim durumuna ise [`HANDOFF.md`](HANDOFF.md) üzerinden ulaşabilirsiniz.

---

## Sistem Mimarisi

```mermaid
flowchart TB
    subgraph Client["Oyuncu Bilgisayari (Windows 10/11 64-bit)"]
        Game["Oyun Istemcisi (EAC Aktif — Sifir Bellek Mudahalesi)"]
        Demos["Yerel .replay Klasoru (Steam / Epic)"]
        Tauri["Tauri v2 Desktop App (React + i18n + Rust HWID/Keyring)"]
        Game -- ".replay kaydi" --> Demos
        Demos -- "notify watcher (Faz 1.6)" --> Tauri
    end

    subgraph Edge["Web, Auth & Ses Katmani"]
        Web["Next.js Web Portal & /admin Ops Konsolu"]
        LiveKit["LiveKit WebRTC (Takim Sesli Sohbeti — 0 Kayit)"]
        OAuth["Steam OpenID + Epic OAuth + SMS/Resend"]
    end

    subgraph Backend["Backend Servisleri"]
        API["Fastify REST API & Authenticated WS Gateway"]
        MM["Matchmaking, Party, Lobby & Penalty Engine"]
        Worker["Rust Replay Verification Worker (boxcars 30Hz Frame Check)"]
    end

    subgraph Data["Veri & Depolama"]
        PG[("PostgreSQL 16 (Drizzle — 21 Tablo)")]
        Redis[("Redis 7 (Queue, Hydration, Presence, Streams)")]
        S3[("Cloudflare R2 / Yerelde RustFS (.replay)")]
    end

    Tauri <-- "HTTPS + WSS (Auto-Reconnect)" --> API
    Web <-- "HTTPS" --> API
    Tauri <-- "WebRTC Voice" --> LiveKit
    Tauri -- "Presigned PUT (.replay)" --> S3
    API <--> OAuth
    API <--> MM
    API <--> PG
    API <--> Redis
    API -- "Verify Job" --> Redis
    Redis -- "Consume" --> Worker
    Worker -- "GET .replay" --> S3
    Worker -- "Sonuc & Forgery Check" --> PG
```

---

## Teknoloji Yığını

- **Masaüstü İstemci:** Tauri v2, Rust (MSVC), React 19, TypeScript, Tailwind CSS, `keyring` (Windows Credential Manager)
- **Web & Ops Admin:** Next.js (App Router), React, TypeScript
- **Backend API & Realtime:** Fastify, `@fastify/websocket`, Zod, `@node-rs/argon2`, `jose` (HS256 JWT + Rotating Refresh)
- **Replay Doğrulama Servisi:** Rust, `boxcars`, `sha2`, `tokio`
- **Veri & Altyapı:** PostgreSQL 16 + Drizzle ORM, Redis 7 (`ioredis`), RustFS / Cloudflare R2, LiveKit Server, Docker Compose
- **Rating & i18n:** `openskill` (Plackett-Luce), `i18next` (`en-US`, `tr-TR`)
- **Monorepo & Kalite:** `pnpm` workspaces, Turborepo, ESLint 9, Vitest, Rust `rustfmt` & `clippy`, GitHub Actions CI

---

## Monorepo Yapısı

```text
rlrc/
├── apps/
│   ├── api/                  # Fastify REST API, Authenticated WS Gateway, Auth, Security/HWID, Social, Matchmaking, Admin
│   ├── desktop/              # Tauri v2 masaüstü istemcisi (React UI + Rust HWID/TPM, OS Keyring, Taskbar Attention)
│   └── web/                  # Next.js Web Portalı ve canlı /admin Ops Konsolu
├── packages/
│   ├── db/                   # Drizzle ORM PostgreSQL şeması (21 tablo) ve migration'lar
│   ├── i18n/                 # Ortak en-US ve tr-TR dil paketleri
│   ├── rating/               # OpenSkill (Plackett-Luce), Elo, Level 1–10 ve Sezon Soft Reset kütüphanesi
│   └── shared-types/         # Zod DTO'ları, WS olay şemaları, brand.config.ts ve tokens.css (6 WCAG AA tema)
├── services/
│   └── replay-worker/        # Rust boxcars derin .replay doğrulama ve forgery tespit servisi
├── infra/
│   └── docker-compose.yml    # Yerel PostgreSQL 16, Redis 7, RustFS (S3/R2) ve LiveKit dev ortamı
├── .github/workflows/ci.yml  # TS (typecheck/lint/test/build) + Rust (fmt/clippy/test) + Windows Tauri CI
├── IMPLEMENTATION_PLAN.md    # Tam kapsamlı teknik, ürün, güvenlik ve 4 fazlı mimari plan
├── ROADMAP_FLOW.svg          # 4 fazlı, 20 adımlı vektör yol haritası diyagramı
├── GEMINI.md                 # Proje anayasası (tasarım, sıfır sahte veri, EAC/Epic/KVKK kuralları)
├── AGENTS.md                 # AI ajan oturum, doğrulama ve commit protokolü
├── HANDOFF.md                # Canlı proje durumu ve oturum devir-teslim kaydı
└── PROMO_VIDEO_PROMPT.md     # Gemini / Veo tanıtım videosu üretim prompt paketi
```

---

## Yerel Geliştirme Kurulumu

### Gereksinimler

- **OS:** Windows 10/11 (64-bit) *(Tauri native masaüstü istemcisi ve Windows HWID/Keyring için)*
- **Node.js:** `>= 22.0.0`
- **pnpm:** `>= 10.0.0`
- **Rust Toolchain:** `stable-x86_64-pc-windows-msvc` + Visual Studio C++ Build Tools
- **Docker Desktop:** PostgreSQL 16, Redis 7, RustFS ve LiveKit yerel servisleri için

### 1. Ortam Değişkenleri ve Altyapı Servisleri

```powershell
# 1. Ortam şablonunu kopyalayın
Copy-Item .env.example .env

# 2. Yerel altyapıyı (Postgres, Redis, RustFS S3, LiveKit) başlatın
docker compose -f infra/docker-compose.yml up -d

# 3. Bağımlılıkları kurun
pnpm install

# 4. PostgreSQL şemasını (21 tablo) uygulayın
pnpm db:migrate
```

### 2. Uygulamaları Çalıştırma

```powershell
# Tüm TypeScript uygulamalarını paralel başlat (API: 4000, Web/Admin: 3000, Desktop Vite: 1420)
pnpm dev
```

Yerel Windows HWID/TPM ve Windows Credential Manager Keyring özelliklerini tam test etmek için Tauri masaüstü penceresini native olarak başlatabilirsiniz:

```powershell
cargo run -p rlrc-desktop
```

- **API Health:** `http://localhost:4000/health`
- **Web Portal:** `http://localhost:3000`
- **Ops Admin Konsolu:** `http://localhost:3000/admin` *(yalnızca `NODE_ENV !== "production"` iken 1-tık yerel admin bootstrap ve toplu test kullanıcısı oluşturucu aktiftir)*
- **Desktop Vite Önizleme:** `http://localhost:1420`

### 3. Doğrulama ve Test Komutları

```powershell
# TypeScript doğrulamaları
pnpm typecheck
pnpm lint
pnpm test
pnpm build

# Rust doğrulamaları (desktop/src-tauri + services/replay-worker)
pnpm rust:fmt
pnpm rust:clippy
pnpm rust:test
```

---

## Yol Haritası Özeti

- **Faz 1 (Kapalı Beta MVP — Devam Ediyor):**
  - [x] **1.1** Monorepo, Docker/RustFS, CI/CD, 6 WCAG AA Tema, EN/TR i18n
  - [x] **1.2** Auth & Anti-Smurf Kapısı (Steam OpenID ≥50sa, Epic Sandbox, Cross-Progression, Argon2id/JWT)
  - [x] **1.3** 5-Bileşenli Rust HWID/TPM, Windows Keyring, 2+ Bileşen Ban Evasion, VPN/ASN & Ceza Motoru
  - [x] **1.4** 2v2/3v3 Party-Matched Matchmaking, Duo Lider Kilidi, Ready-Check, AES-256-GCM Lobi/Chat, Canlı Arkadaş/Presence + Temel `/admin` Ops Konsolu
  - [ ] **1.5** LiveKit Takım Sesli Sohbeti (Otomatik takım odaları, global PTT, 0 ses kaydı)
  - [ ] **1.6** EAC-Güvenli Derin `.replay` Doğrulama Hattı (`notify` watcher + R2 upload + 30Hz frame `boxcars` worker)
  - [ ] **1.7** Canlı OpenSkill Rating Akışı + Tauri Auto-Updater
- **Faz 2 (Açık Beta Hazırlığı):** Public SEO Leaderboard & Oyuncu Profilleri, Tam Mod/Dispute Suite (HWID çakışma grafiği, MMR rollback), Smurf Anomali & Win-Trade tespiti, Avoid as Teammate, Twilio Verify + Cloudflare Turnstile, Azure Trusted Signing.
- **Faz 3 (Ticari Lansman):** KVKK/GDPR hukuki paketi, Tek Katman SaaS Premium (bölgesel fiyatlandırma, gelişmiş `.replay` analitiği, 1 yıl+ R2 arşivi, reklamsız), 3 aylık ücretsiz ödüllü sezonlar ve `point_ledger` Dijital Ödül Mağazası.
- **Faz 4 (Ekosistem):** Özel Turnuvalar (BO1/3/5/7, Swiss/Elimination) ve Topluluk Hub'ları / Ligleri.

---

## Güvenlik, Gizlilik ve Yasal Feragatname

- **Hassas Veri Koruması:** Donanım bileşenleri (`motherboard`, `disk`, `cpu`, `machine_guid`, `tpm`) ve telefon numaraları yalnızca **salted SHA-256 hash** olarak saklanır; şifreler **Argon2id** ile hashlenir.
- **Ses Gizliliği:** Takım içi sesli sohbette hiçbir ses kaydı tutulmaz.
- **Fikri Mülkiyet Feragatnamesi:** `RLRC`, bağımsız bir topluluk rekabet platformudur; Epic Games, Inc. veya bağlı kuruluşları ile resmi bir ortaklığı, sponsorluğu veya onayı bulunmamaktadır. Platform içinde üçüncü taraf oyun/yayıncı logoları veya tescilli görsel varlıkları kullanılmaz.
