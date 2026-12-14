# RLRC — Detaylı Proje Envanteri: Yapılanlar ve Yapılacaklar (A'dan Z'ye)

> **Son Güncelleme:** 2026-12-14 · **Mevcut Aşama:** Faz 1.4 + Temel `/admin` Ops Konsolu **TAMAMLANDI** → Sıradaki Görev: **Faz 1.5 (LiveKit Takım Sesli Sohbeti)**  
> Bu doküman, `RLRC` deposundaki **kod tabanıyla birebir doğrulanmış** tüm tamamlanan bileşenleri (`[x]`), geçici placeholder/dev kapsamlarını ve lansmana kadar yapılacak tüm işleri (`[ ]`) en ince detayına kadar listeler.

---

## Genel Özet Tablosu

| Faz / Modül | Durum | İlerleme |
|---|---|---|
| **Hazırlık — Mimari, Hukuk, Yönetişim & Skills** | Tamamlandı | `%100` |
| **Faz 1.1 — Monorepo, DB Şeması (21 Tablo), Tema, i18n, CI/CD, Docker** | Tamamlandı | `%100` |
| **Faz 1.2 — Auth, Steam/Epic/Cross-Progression & Anti-Smurf Kapısı** | Tamamlandı | `%100` |
| **Faz 1.3 — 5-Bileşenli Rust HWID/TPM, OS Keyring, Ban Evasion & Ceza Motoru** | Tamamlandı | `%100` |
| **Faz 1.4 — Matchmaking, Sosyal, Duo Party, WS Hydration, Ready-Check & Lobi** | Tamamlandı | `%100` |
| **Faz 1.7 (Ön Teslim) — Temel `/admin` Ops Konsolu & Dev Test Araçları** | Tamamlandı | `%100` |
| **Faz 1.5 — LiveKit Takım Sesli Sohbeti (0 Kayıt, Global PTT)** | Bekliyor (Sıradaki) | `%0` |
| **Faz 1.6 — EAC-Güvenli Derin `.replay` Doğrulama Hattı (Watcher + R2 + Worker)** | Çekirdek Hazır (`verifier.rs`) | `%25` |
| **Faz 1.7 (Kalan) — Canlı OpenSkill Maç Sonu Akışı + Tauri Auto-Updater** | Rating Kütüphanesi Hazır | `%45` |
| **Faz 2 — Public Web Portal, Tam Mod/Dispute Suite, Avoid & Açık Beta Geçişi** | Planlandı | `%0` |
| **Faz 3 — Ticari Lansman, KVKK/GDPR, Premium SaaS, Ödül Mağazası & Prod** | Planlandı | `%0` |
| **Faz 4 — Özel Turnuvalar & Topluluk Hub'ları / Ligleri** | Planlandı | `%0` |

---

# BÖLÜM 1 — YAPILANLAR (KOD TABANINDA DOĞRULANMIŞ)

## 1. Mimari, Yönetişim, Dokümantasyon ve Skill Ekosistemi
- [x] **Kilitli Ürün & Teknik Mimari (`IMPLEMENTATION_PLAN.md`):** Windows-only PC, EAC sıfır bellek müdahalesi, Epic Community Tournament Guidelines (`<= $15.000`, ücretsiz katılım), KVKK/GDPR 0 ses kaydı, 3 aylık sezonlar, OpenSkill, Duo yüksek-MMR kuralı, HWID 2+ bileşen kuralı ve 4 fazlı yol haritası kilitlendi.
- [x] **Görsel Yol Haritası (`ROADMAP_FLOW.svg`):** 4 faz, 20 adım ve çıkış kapılarını gösteren 4K vektör akış diyagramı üretildi.
- [x] **Proje Anayasası (`GEMINI.md`):** Precision Pro tasarım ilkeleri, WCAG AA >= 4.5:1 kontrast, Sıfır Sahte Veri politikası (Ghost Loader zorunluluğu), EAC/Epic/KVKK/Reklam sınırları tanımlandı.
- [x] **AI Oturum Protokolü (`AGENTS.md` & `HANDOFF.md`):** Zorunlu oturum başlangıç/bitiş sırası, test doğrulama kapısı, manuel test bilgilendirme kuralı ve otomatik `origin/main` push akışı kuruldu.
- [x] **Dokümantasyon & Pazarlama:** Kapsamlı `README.md` ve `GEMINI.md` telif kurallarına %100 uyumlu `PROMO_VIDEO_PROMPT.md` oluşturuldu.
- [x] **Agent Skills (`.agents/skills/`):** 31 adet UI/UX ve Güvenlik/DevSecOps skill'i kuruldu ve doğrulandı.

---

## 2. Monorepo, Altyapı, CI/CD ve Paylaşılan Paketler (Faz 1.1)

### Monorepo & CI/CD
- [x] `pnpm@10.34.9` workspaces + `Turborepo` (`turbo.json`) + ortak `tsconfig.base.json` + ESLint 9 (`eslint.config.mjs`) + Vitest kuruldu.
- [x] Rust Cargo workspace (`Cargo.toml`): `apps/desktop/src-tauri` ve `services/replay-worker` tek workspace altında toplandı (`stable-x86_64-pc-windows-msvc`).
- [x] **GitHub Actions CI (`.github/workflows/ci.yml`):**
  - [x] `typescript` job: `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build` (Ubuntu).
  - [x] `rust-worker` job: `cargo fmt --check`, `cargo clippy -D warnings`, `cargo test` (Ubuntu).
  - [x] `tauri-windows-check` job: Windows runner üzerinde desktop build + `cargo clippy` + `cargo test`.
- [x] **Yerel Altyapı (`infra/docker-compose.yml` & `.env.example`):**
  - [x] PostgreSQL 16 (`5432`) + healthcheck.
  - [x] Redis 7 AOF (`6379`) + healthcheck.
  - [x] RustFS S3/R2 emülatörü (`9000` API / `9001` Console).
  - [x] LiveKit dev server (`7880` / `7881` / `7882/udp`).

### Paylaşılan Paketler (`packages/*`)
- [x] **`packages/shared-types`:**
  - [x] Tek merkezli marka dosyası (`src/brand.config.ts` — `RLRC`, `gg.rlrc.desktop`, `@rlrc`).
  - [x] Zod DTO ve kontrat şemaları: `schemas.ts` (Health/Meta), `auth.ts`, `security.ts` (HWID/Sanction/Penalty), `matchmaking.ts` (Presence/Friends/Party/Queue/Ready-Check/Lobby/Chat/WS Events), `admin.ts`.
  - [x] **6 WCAG AA >= 4.5:1 Tema (`tokens.css` & `themes.ts`):** `obsidian-matte` (varsayılan `replaycoach` DNA'sı `#111113`), `carbon-lime`, `royal-indigo`, `carbon-orange`, `monochrome-crimson`, `warm-alabaster` (Light `#F7F7F5`). SIL OFL 1.1 font tanımları (*Space Grotesk*, *Inter*, *JetBrains Mono*), `tabular-nums`, `.rlrc-glass`, `.rlrc-skeleton` (Ghost Shimmer).
- [x] **`packages/i18n`:** `en-US` ve `tr-TR` eksiksiz dil paketleri (Auth, HWID/Security, Matchmaking, Party, Lobby, Social, Admin, Legal).
- [x] **`packages/rating`:**
  - [x] OpenSkill (Plackett-Luce) çekirdeği (`INITIAL_MU = 25`, `INITIAL_SIGMA = 8.333`, `PLACEMENT_MATCHES_REQUIRED = 10`, `SEASON_RE_PLACEMENTS_REQUIRED = 5`, `SEASON_REWARD_MIN_MATCHES = 30`).
  - [x] Görünür Elo formülü (`round(1000 + (mu - 25) * 40)`), Level 1–10 + Challenger eşikleri.
  - [x] Saf Win/Loss `updateTeamMatchRatings()`, Duo Boosting koruması `computePartyMatchmakingElo()` (en yüksek MMR), 3 aylık sezon `applySeasonSoftReset()`.
- [x] **`packages/db` (Drizzle ORM — 21 Tablo Tam Şema & Migration):**
  1. `users`
  2. `auth_sessions`
  3. `linked_accounts`
  4. `device_fingerprints`
  5. `bans`
  6. `friendships`
  7. `avoid_list`
  8. `region_flags`
  9. `seasons`
  10. `player_ratings`
  11. `matches`
  12. `match_players`
  13. `lobby_messages`
  14. `match_replays`
  15. `disputes`
  16. `point_ledger`
  17. `missions`
  18. `reward_redemptions`
  19. `voice_reports`
  20. `ad_campaigns`
  21. `audit_logs`

---

## 3. Backend API & Gerçek Zamanlı Motor (`apps/api` — Fastify)

### Sistem & Altyapı
- [x] `GET /health` — DB, Redis, bakım modu, aktif bölgeler ve servis sürümü raporu.
- [x] `GET /api/v1/meta` — Marka, tema ve bölge meta verisi.
- [x] `WS /ws` (`src/ws/gateway.ts`) — JWT kimlik doğrulamalı WebSocket Gateway, Redis + in-memory durum hidrasyonu (`hydrate`), canlı presence (`online` / `in_queue` / `in_match` / `offline`), 5sn F5-güvenli disconnect grace timer (parti/kuyruk temizliği + liderlik devri) ve graceful shutdown/drain.

### Auth & Anti-Smurf Kapısı (Faz 1.2 — `src/auth/`)
- [x] `@node-rs/argon2` (Argon2id) şifre hashleme ve `jose` HS256 JWT + audience ayrımı + 30 günlük Rotating Refresh Token + token reuse tespiti (`auth/crypto.ts`).
- [x] `GET /api/v1/auth/steam/start` & `GET /api/v1/auth/steam/callback` — Steam OpenID + `IPlayerService/GetOwnedGames` (`appid=252950`, `>= 50 saat` playtime kapısı).
- [x] `GET /api/v1/auth/epic/start` — Epic Games OAuth 2.0 (EAS Sandbox modu).
- [x] `POST /api/v1/auth/dev/sandbox-onboard` — Yalnızca dev ortamında (`NODE_ENV !== "production"`, prod'da `404`) hızlı Steam/Epic onboarding.
- [x] `POST /api/v1/auth/register`, `POST /api/v1/auth/login`, `POST /api/v1/auth/refresh`, `POST /api/v1/auth/logout`, `GET /api/v1/auth/me`.
- [x] `POST /api/v1/auth/link-account` — Cross-Progression (tek RLRC hesabına 1 Steam + 1 Epic, global UNIQUE).
- [x] `POST /api/v1/auth/sms/verify` — Salted SHA-256 `phone_hash` + Kapalı Beta Mock/Whitelist (`000000`).

### Güvenlik, HWID, Ban Evasion & Ceza Motoru (Faz 1.3 — `src/security/`)
- [x] Double-salted (server pepper) 5 bileşenli HWID doğrulama (`motherboard`, `disk`, `cpu`, `machine_guid`, `tpm`) + banlı cihazla **2 veya daha fazla bileşen** eşleşmesinde otomatik `BAN_EVASION` blokajı (`security/hwid.ts`).
- [x] CGNAT-güvenli ağ koruması (`security/network.ts`): Bilinen VPN/Datacenter CIDR & ASN engeli + paylaşımlı IP moderatör risk sinyali (IP tek başına oto-ban yapmaz).
- [x] Kademeli ceza motoru (`security/penalties.ts`): Ready-Check dodge (`5dk → 15dk → 1sa → 24sa`), No-Show/Leaver (`30dk → 2sa → 12sa → 72sa`), ilk 60sn 0–0 `REMAKE` ve yanlış mutator host cezası.
- [x] `POST /api/v1/security/heartbeat` & `GET /api/v1/security/status` + Auth register/login/refresh ban kapısı entegrasyonu.

### Bölge, Sosyal, Party, Matchmaking & Lobi (Faz 1.4 — `src/regions/`, `src/social/`, `src/matchmaking/`)
- [x] `GET /api/v1/regions`, `GET /api/v1/regions/ping` (gerçek RTT ölçümü), `POST /api/v1/regions/:region/waitlist` (`EU` + `NA-E` aktif, 6 bölgeye hazır `region_flags`).
- [x] `GET /api/v1/social/friends`, `POST /api/v1/social/friends/request`, `POST /api/v1/social/friends/:id/respond`, `DELETE /api/v1/social/friends/:friendshipId` + anlık WS `friend_request_received` / `friends_updated` bildirimleri.
- [x] `GET/POST /api/v1/party`, `PATCH /api/v1/party/settings` (parti lideri 2v2/3v3 & bölge kilidi + canlı `party_updated`), `POST /api/v1/party/join` (davet kodu), `POST /api/v1/party/invite`, `POST /api/v1/party/leave`, `POST /api/v1/party/kick`.
- [x] `GET /api/v1/queue/counts`, `POST /api/v1/queue/join`, `POST /api/v1/queue/leave` — 2v2 (`Duo vs Duo` / `Solo+Solo`) & 3v3 (`Duo+Solo` / `3 Solo`) party-matched kuyruk + Yüksek-MMR Duo kuralı + dinamik MMR genişlemesi.
- [x] `POST /api/v1/ready-check/respond` — 30sn Ready-Check, dodge yapan oyuncuya otomatik kademeli cooldown + masum oyunculara öncelikli requeue.
- [x] `GET /api/v1/matches/active`, `GET /api/v1/matches/:matchId`, `POST /api/v1/matches/:matchId/start`, `POST /api/v1/matches/:matchId/chat` — AES-256-GCM şifreli oda adı/şifre üretimi (`matchmaking/crypto.ts`), 5dk No-Show Watchdog, Team/All lobi yazılı sohbeti.

### Temel Ops Admin API (`src/admin/routes.ts`)
- [x] RBAC `admin` korumalı uç noktalar (tümü zorunlu `audit_logs` kayıtlı):
  - [x] `GET /api/v1/admin/overview` (canlı sistem/kuyruk/maç/audit özeti)
  - [x] `GET /api/v1/admin/users` (arama: username/email/UID/HWID)
  - [x] `PATCH /api/v1/admin/users/:userId` (kullanıcı adı, email, rol, trust tier, 2v2/3v3 Elo, opsiyonel şifre sıfırlama)
  - [x] `DELETE /api/v1/admin/users/:userId` (kendi hesabını ve audit aktörünü koruyan güvenli cascade silme)
  - [x] `POST /api/v1/admin/users/:userId/ban` & `POST /api/v1/admin/users/:userId/unban`
  - [x] `PATCH /api/v1/admin/regions/:region` (bölge aç/kapa)
  - [x] `PATCH /api/v1/admin/maintenance` (bakım modu)
  - [x] `POST /api/v1/admin/matches/:matchId/cancel` (takılan maç iptal/remake)
- [x] Dev-only yardımcılar (`NODE_ENV !== "production"`, prod'da `404`): `POST /api/v1/admin/dev/bootstrap` (1-tık yerel admin) & `POST /api/v1/admin/dev/test-users` (1–10 hazır test hesabı oluşturucu).

---

## 4. Masaüstü İstemci (`apps/desktop` — Tauri v2 + React/TS + Rust)
- [x] **Mimari & Tasarım:** `100vh` 4 bölgeli FACEIT / Valorant / LoL oyun istemcisi yerleşimi (Üst Oyun Barı + Sol İkon Rayı + Merkez `LobbyStage` & Alt Queue Dock + Sağ Sabit `SocialDock`). 6 tema canlı değiştirici + EN/TR dil seçici.
- [x] **Tauri Rust Native Çekirdeği (`src-tauri/src/`):**
  - [x] `get_client_runtime_info` — EAC-safe mod ve istemci sürüm bildirimi.
  - [x] `get_device_hwid_hashes` (`hwid.rs`) — Salt okunur 5 bileşenli yerel SHA-256 HWID/TPM toplayıcı (ham seri numaraları asla IPC dışına çıkmaz).
  - [x] `save_refresh_token`, `load_refresh_token`, `clear_refresh_token` (`keystore.rs`) — Windows Credential Manager OS Keyring entegrasyonu.
  - [x] `request_match_attention` — Maç bulunduğunda EAC-güvenli Windows görev çubuğu uyarısı (yanıp sönme).
  - [x] `replay_paths.rs` — Steam (`Demos`) ve Epic (`DemosEpic`) yerel `.replay` dizin tespiti.
- [x] **Canlı UI Bileşenleri (`src/components/` & `src/lib/`):**
  - [x] `ReconnectingWsClient` (`wsClient.ts`) — Exponential backoff auto-reconnect + durum hidrasyonu + sekme kapanışında temiz WS kapanışı.
  - [x] `sound.ts` — Ayarlanabilir Web Audio Ready-Check ve arkadaşlık bildirimi alarmı.
  - [x] `AccountPanel.tsx` — Kayıt/Giriş, Cross-Progression Steam/Epic bağlama, Mock SMS doğrulama, cihaz HWID bütünlük kartı.
  - [x] `LobbyStage.tsx` — Gerçek bölgesel RTT ping, 2v2/3v3 & EU/NA-E seçici (parti lideri kilidiyle), dikey parti kartları, davet kodu, yaptırım/cooldown uyarı bandı, `FIND MATCH / CANCEL QUEUE`.
  - [x] `ReadyCheckOverlay.tsx` — 30sn geri sayımlı tam odak kabul/reddet ekranı.
  - [x] `MatchLobbyPanel.tsx` — **Streamer Mode** maskeli (`••••••••`) oda adı/şifre + ekranda açmadan sessiz panoya kopyalama, maç başlatma, Team/All lobi chat.
  - [x] `SocialDock.tsx` — Canlı arkadaş listesi, presence, gelen arkadaşlık isteği canlı Kabul/Reddet bandı, 1-tık parti daveti, iki aşamalı onaylı arkadaş silme.
- [x] **Dürüst Ghost Placeholder Alanları (`SkeletonPanel.tsx` — 0 Sahte Veri):**
  - LiveKit Voice Dock (Faz 1.5), Replay Watcher sekmesi (Faz 1.6), Ratings & Stats sekmesi (Faz 1.7).

---

## 5. Web Portalı & Ops Admin (`apps/web` — Next.js App Router)
- [x] Responsive (`375px`–`1440px`) `WebShell.tsx` (6 tema seçici, EN/TR dil seçici, yasal feragatname).
- [x] **Canlı `/admin` Ops Konsolu (`src/app/admin/page.tsx`):**
  - [x] Admin girişi + dev 1-tık admin bootstrap.
  - [x] Toplu dev test kullanıcısı oluşturucu (tek tıkla kopyalama).
  - [x] Kullanıcı arama, Elo/HWID/ban tablosu, **Düzenleme Modalı** (rol, trust tier, 2v2/3v3 Elo, şifre sıfırlama) ve **iki aşamalı Silme onayı**.
  - [x] Hesap/HWID Ban & Unban, bölge (`region_flags`) & bakım modu anahtarları, aktif maç iptal/remake, değiştirilemez `audit_logs` görüntüleyici.
- [x] **Dürüst Ghost Placeholder (`src/app/page.tsx`):** Ana sayfa Season Leaderboard tablosu (Faz 1.7 / Faz 2.1).

---

## 6. Rust Replay Worker (`services/replay-worker`) & Test Doğrulaması
- [x] `boxcars` + `sha2` çekirdek doğrulayıcı (`src/verifier.rs`):
  - [x] `compute_sha256_hex` (deduplication & kanıt bütünlüğü).
  - [x] `parse_replay_bytes` (`must_parse_network_data()`).
  - [x] `extract_header_summary` (`MatchGuid`, `Team0Score`, `Team1Score`, `MapName`).
  - [x] `verify_header_against_frames` — Header skorlarını 30Hz network frame gol sayılarıyla çapraz kontrol eder; hex-edit uyuşmazlığında `ForgerySuspected` döner.
- [x] **Otomatik Testler (Tamamı Yeşil):**
  - [x] 7 TypeScript paketi: **38/38 Vitest testi** (`shared-types`, `i18n`, `rating`, `db`, `api` [server/auth/security/matchmaking/admin], `desktop`, `web`).
  - [x] 2 Rust crate: **12/12 Cargo testi** (`rlrc-replay-worker`: 4 test, `rlrc-desktop`: 8 test — canlı Windows HWID dahil).

---

# BÖLÜM 2 — YAPILACAKLAR (DETAYLI YOL HARİTASI)

## Faz 1.5 — LiveKit Takım Sesli Sohbeti `[SIRADAKİ — P0]`
- [ ] **Backend (`apps/api`):**
  - [ ] LiveKit SDK entegrasyonu: Maç lobisi oluştuğunda otomatik 2 takım odası (`match-<id>-blue` ve `match-<id>-orange`) üretimi.
  - [ ] `POST /api/v1/matches/:matchId/voice-token` — Kısa ömürlü, yalnızca oyuncunun kendi takım odasına izin veren LiveKit JWT token üretimi (ban/voice_mute kontrolü dahil).
  - [ ] `POST /api/v1/matches/:matchId/voice-report` — Sesli toksisite raporlama ucu (`voice_reports` tablosu) + farklı maçlarda tekrarlayan rapor eşiğinde otomatik kademeli `voice_chat_mute` tetikleyicisi (**0 ses kaydı**).
  - [ ] Maç bittiğinde / iptal edildiğinde LiveKit odalarının otomatik kapatılması + WS hydration'a aktif voice token yenileme desteği.
- [ ] **Masaüstü İstemci (`apps/desktop` & `src-tauri`):**
  - [ ] `livekit-client` WebRTC bağlantısı (lobi açılınca otomatik takım odasına giriş, maç bitince otomatik çıkış).
  - [ ] Rust global **Push-to-Talk (PTT)** hotkey dinleyicisi (oyun tam ekrandayken EAC-güvenli global tuş yakalama) + Voice Activity / PTT mod geçişi.
  - [ ] Voice Dock UI (Ghost Placeholder kaldırılır): Konuşan oyuncu göstergesi, mikrofon/kulaklık seçimi, kişi bazlı ses seviyesi & tek tıkla **Local Mute**, tek tıkla **Sesli Toksisite Raporu**.
- [ ] **Doğrulama:** İki yerel istemci ile canlı LiveKit dev container (`ws://localhost:7880`) üzerinden takım izolasyon testi + `voice_chat_mute` birim testleri.

---

## Faz 1.6 — EAC-Güvenli Derin `.replay` Doğrulama Hattı `[P1]`
- [ ] **Tauri Yerel İzleyici (`apps/desktop/src-tauri`):**
  - [ ] `notify` dosya sistemi izleyicisi: Aktif maç varken Steam (`TAGame/Demos`) ve Epic (`TAGame/DemosEpic`) klasörlerini EAC-güvenli izleme.
  - [ ] Upload öncesi yerel `boxcars` hızlı header ön-kontrolü (bozuk/alakasız dosyayı yüklemeden eleme).
  - [ ] "Save Replay" unutulursa maç süresi sonrası tek cümlelik *Match History → Save Replay* yönlendirmesi ve manuel dosya seçici fallback'i.
- [ ] **API & R2/RustFS Depolama (`apps/api`):**
  - [ ] S3/R2 Presigned `PUT` URL ucu (`POST /api/v1/matches/:matchId/replays/presign`) + boyut/MIME/hız sınırı.
  - [ ] Upload tamamlandı bildirimi (`POST /api/v1/matches/:matchId/replays/complete`) → Redis Streams'e (`replay:verify`) doğrulama işi bırakma.
  - [ ] Akıllı kapanış durum makinesi: 2 karşıt takımdan eşleşen replay → `AUTO_VERIFIED`; 1 takımdan geçerli replay → `AWAITING_CONFIRMATION` (karşı takıma onay/itiraz penceresi); çelişkili skor/hex-edit → `FORGERY_SUSPECTED` + otomatik `disputes` kaydı + Permanent Ban inceleme bayrağı.
- [ ] **Rust Replay Worker (`services/replay-worker`):**
  - [ ] Redis Streams consumer döngüsü + S3/RustFS/R2'den `.replay` indirme.
  - [ ] Tam 30Hz network frame yürütmesi: Gerçek gol event'leri, gol zaman damgaları, skor atan `UniqueId` (`SteamID64`/`EpicAccountId`) dizisi, oyuncu hareket telemetrisi, `match_guid` tekillik kontrolü, `timestamp` maç penceresi kontrolü, `Private` playlist + standart arena + varsayılan mutator kontrolü.
  - [ ] İlk 60sn `0–0` eksik oyuncu tespiti → otomatik `REMAKE` olayı; yanlış mutator → otomatik iptal + host cezası.
  - [ ] Sonuç ve JSONB telemetriyi PostgreSQL (`match_replays`) + Redis event (`match:verified`) üzerinden API'ye yazma.
- [ ] **Desktop UI:** Replay Watcher sekmesindeki Ghost Placeholder kaldırılır; canlı izleme, yükleme ilerleme çubuğu, doğrulama sonucu ve onay/itiraz ekranı bağlanır.

---

## Faz 1.7 (Kalan) — Canlı OpenSkill Rating Döngüsü & Tauri Auto-Updater `[P1]`
- [ ] **Canlı Rating & Sezon Akışı (`apps/api` + `packages/rating`):**
  - [ ] Maç `AUTO_VERIFIED` veya onaylandığında `updateTeamMatchRatings()` ile `player_ratings` güncelleme, `match_players.elo_delta` yazma ve WS ile oyunculara anlık Elo/Level değişimi yayınlama.
  - [ ] 10 Placement maçı takibi (`Unranked` → `Level 1–10` / Top 100 `Challenger`) ve aktif sezon (min 30 maç ödül uygunluğu sayacı) seed/yönetimi.
  - [ ] `GET /api/v1/ratings/me`, `GET /api/v1/matches/history` ve `GET /api/v1/leaderboard` (bölge/mod/sezon filtreli) uç noktaları.
- [ ] **Desktop & Web UI:**
  - [ ] `apps/desktop`: Ratings & Stats sekmesindeki Ghost Placeholder kaldırılır; gerçek Elo, Level 1–10 rozeti, placement ilerlemesi ve maç geçmişi bağlanır.
  - [ ] `apps/web`: Ana sayfadaki Season Leaderboard Ghost Placeholder'ı canlı `GET /api/v1/leaderboard` verisine bağlanır.
- [ ] **Tauri Auto-Updater (`apps/desktop`):**
  - [ ] `tauri-plugin-updater` kurulumu + GitHub Releases (kapalı beta imzasız) güncelleme manifesti + uygulama açılışında otomatik sürüm kontrolü.

---

## Faz 2 — Public Web Portalı, Tam Mod/Dispute Suite, Avoid & Açık Beta Hazırlığı

### 2.1 Public Web Portalı (SEO — `apps/web`)
- [ ] Global ve bölgesel canlı **Sezon Leaderboard** sayfaları (filtreleme, arama, pagination).
- [ ] **Oyuncu Profil Sayfaları** (`/u/[username]`): Level 1–10, Elo geçmişi grafiği, Win/Loss oranı, son maçlar.
- [ ] **Paylaşılabilir Maç & `.replay` İstatistik Sayfaları** (`/m/[matchId]`): Skor, takımlar, Elo değişimleri, gol zaman çizelgesi, OpenGraph önizleme kartları.

### 2.2 Tam Mod / Dispute Suite (`/admin` Genişlemesi)
- [ ] Çok katmanlı RBAC (`mod` / `senior_mod` / `admin`) yetki matrisi.
- [ ] **Dispute Kuyruğu:** Oyuncuların tek tıkla itiraz açması (sebep + replay + ekran görüntüsü), Premium öncelikli sıralama.
- [ ] **Mod Karar Araçları:** `.replay` zaman çizelgesi ve forgery kanıt inceleme ekranı, tek tıkla *"Sonucu Onayla / Maçı İptal Et / MMR Geri Al (Rollback) / Kalıcı HWID Banla"* (`audit_logs` zorunlu).
- [ ] **HWID Çakışma Grafiği:** 5 bileşen bazında ilişkili/yan hesapları görselleştiren ban evasion inceleme ekranı.

### 2.3 Anti-Smurf Anomali, Win-Trade & Avoid as Teammate
- [ ] `.replay` Smurf Anomali Skoru: Yeni hesaplarda (`<20 maç`) olağanüstü hız/boost/mekanik ve seri galibiyetlerde otomatik **Tier 1 SMS + Mod İnceleme Kuyruğu**.
- [ ] Win-Trading graf tespiti (aynı oyuncular arasında tekrarlayan anormal skor / erken forfeit).
- [ ] **Engelleme & "Avoid as Teammate"** (`avoid_list`): Son 30 günde eşleşilen oyuncuları 7 gün boyunca takım arkadaşı havuzundan çıkarma (**Free: 2 slot**, **Premium: 5 slot**).

### 2.4 Açık Beta Güvenlik, Dağıtım & Gözlemlenebilirlik Geçişi
- [ ] **Twilio Verify (VoIP engelli)** + **Cloudflare Turnstile** + IP/HWID OTP rate-limit + Twilio günlük harcama tavanı (Mock SMS'in prod'da tamamen kapanması).
- [ ] **Resend** gerçek email doğrulama & şifre sıfırlama akışları + opsiyonel **TOTP 2FA**.
- [ ] **Epic Developer Portal Brand Review** (Sandbox → Production EAS OAuth).
- [ ] **Azure Trusted Signing** imzalı Windows `.msi`/`.exe` (SmartScreen uyarısız dağıtım).
- [ ] **Staging** ortamı kurulumu + **Sentry** hata takibi (Desktop/Web/API/Worker) + **Prometheus / Better Stack** alarm eşikleri (p95 API, queue süresi, replay parse süresi, WS kopma oranı).

---

## Faz 3 — Ticari Lansman, Hukuk, SaaS Premium & Ödül Mağazası

### 3.1 Hukuki & KVKK/GDPR Lansman Paketi
- [ ] Kullanım Koşulları (ToS), Gizlilik Politikası, KVKK/GDPR Aydınlatma Metni (HWID/telefon/IP/replay açık rızası), Epic feragatnamesi, 13+/16+ yaş uyumu.
- [ ] Self-servis **Hesap Silme** ve **Veri Dışa Aktarma (Data Export)** akışları.

### 3.2 Tek Katman SaaS Premium (Pay-to-Win / Pay-to-Compete YOK)
- [ ] **Paddle / Stripe MoR** entegrasyonu (Aylık/Yıllık tek katman, TR/LATAM bölgesel fiyatlandırma + ödeme kartı ülke kontrolüyle VPN fiyat suistimali engeli).
- [ ] **Gelişmiş `.replay` Analitiği:** Boost yönetimi, pad toplama, hız/supersonic oranı, pozisyon/rotasyon ısı haritası, kickoff analizi.
- [ ] **Uzun Süreli Bulut `.replay` Arşivi:** Cloudflare R2 `premium-archive/` prefix'inde **1 yıl+** saklama & toplu indirme (Free maçlar 30 gün lifecycle ile otomatik silinir; Dispute/Forgery `evidence/` 1–2 yıl saklanır).
- [ ] Öncelikli dispute/destek, 5 Avoid slotu, profil çerçeveleri, özel istatistik kartları ve **%0 reklam**.

### 3.3 3 Aylık Ücretsiz Ödüllü Sezonlar, Görevler & Ödül Mağazası
- [ ] Yılda 4 sezon otomasyonu: Sezon sonu `applySeasonSoftReset()` + 5 Re-Placement maçı + min 30 maç + Tier 1 SMS ödül uygunluk kontrolü.
- [ ] Haftalık/sezonluk görevler (`missions`) + çift kayıtlı anti-fraud puan defteri (`point_ledger`).
- [ ] **Dijital Ödül Mağazası (`reward_redemptions`):** Dijital hediye kartı, oyun içi kredi ve donanım ödülleri (etkinlik başı `<= $15.000 USD`, 13–17 yaş erişilebilir, OFAC ülke filtresi, yüksek değerli fiziksel ödüller için Tier 2 doğrulama).

### 3.4 Reklam, Sponsorluk & Üretim Ölçeklendirme
- [ ] **Desktop Sponsor / House Ad Sunucusu (`ad_campaigns`):** Yalnızca izinli slotlar (`queue_wait_card`, `sidebar_footer`, `post_match_strip`, `season_sponsor_badge`), Ready-Check ve Aktif Lobi'de **0 reklam**, Premium'da `<AdSlot>` render edilmez, yasaklı kategoriler (bahis/kumar/boosting/hile/+18) engelli.
- [ ] **Web Reklam Entegrasyonu:** Trafik eşiği (~50k+ PV) sonrası NitroPay / Venatus.
- [ ] **Üretim Altyapısı:** EU-Central (Frankfurt) Managed PostgreSQL (günlük backup + PITR + PgBouncer) + Managed Redis + Cloudflare R2 + Cloudflare WAF + EU/NA API dağıtımı ve waitlist eşiğine göre diğer 4 bölgenin (`NA-W`, `ME`, `SAM`, `OCE`) tek tıkla açılması.

---

## Faz 4 — Rekabetçi Ekosistem Genişlemesi
- [ ] **Özel Turnuvalar:** Single Elimination, Double Elimination ve Swiss bracket motoru; turnuva kurulumunda yapılandırılabilir BO1 / BO3 / BO5 / BO7 seri formatları.
- [ ] **Topluluk Ligleri & Hub'lar:** İçerik üreticileri ve organizatörler için özel kurallı, kendi leaderboard, moderatör ve davet yönetimine sahip Hub'lar.
