# RLRC — Rocket League Rekabetçi Masaüstü Platformu Teknik & Ürün Mimari Planı (v2 — Tam Kapsam)

Bu doküman, Rocket League (PC — Steam & Epic Games) için **EAC-uyumlu**, **Epic Games kurallarına uyumlu**, global ölçekli, ödüllü sezonlara ve SaaS abonelik modeline sahip FACEIT tarzı masaüstü rekabetçi platformunun (çalışma adı: **`RLRC`**) uçtan uca teknik, ürün, güvenlik, hukuk, dağıtım ve operasyon planını tanımlar.

---

## 1. Onaylanan Ürün, Teknik ve Operasyonel Kararlar

| Alan | Karar |
|---|---|
| **Çalışma Adı (Placeholder)** | `RLRC` (`@rlrc/*`, `gg.rlrc.desktop`) — tek merkezli `brand.config.ts` ile lansmanda değiştirilebilir |
| **Platform & Dağıtım** | **Sadece Windows 10/11 (64-bit)** (Steam & Epic Games), masaüstü istemci zorunlu. Faz 1 kapalı betada GitHub Release + Tauri Auto-Updater; açık beta/lansmanda **Azure Trusted Signing** imzalı `.msi`/`.exe` (SmartScreen uyarısız) |
| **Çoklu Dil (i18n)** | Faz 1'den itibaren `i18next` kurulu: **İngilizce (`en-US`, varsayılan) + Türkçe (`tr-TR`)** hazır; lansmanda DE/FR/ES/PT kolayca eklenir |
| **Bölge & Cold Start** | Mimari 6 bölgeye hazır (`EU`, `NA-E`, `NA-W`, `ME`, `SAM`, `OCE`). Lansmanda **EU + NA-E** aktif açılır; diğerleri oyuncu/waitlist eşiğine göre Admin Panel'den tek tıkla açılır + canlı kuyruk sayacı gösterilir |
| **Oyun Modları** | **Faz 1 (Ana):** 2v2 ve 3v3 — Solo & Duo Party (Party-matched: Duo↔Duo, Solo↔Solo) · **Faz 4:** Özel Turnuvalar (BO1/3/5/7 yapılandırılabilir) & Topluluk Ligleri / Hub'lar |
| **Maç Formatı** | Standart Ranked: BO1 (5dk + OT), otomatik MMR dengeli takımlar, bölgeye göre standart arena havuzu |
| **Maç Doğrulama (EAC-Güvenli)** | Bellek enjeksiyonu (BakkesMod) **yok**. Otomatik yerel `.replay` izleyici + sunucu tarafı **derin `boxcars` doğrulaması** (Header + **30Hz ağ kareleri / network frame gol olayları çapraz kontrolü** — hex-edit sahteciliğinde otomatik Dispute + Forgery Permanent Ban bayrağı) + akıllı 1/2 replay kapanışı + *Match History* fallback |
| **Sesli & Yazılı İletişim** | Uygulama içi gömülü takım sesli sohbeti (**LiveKit Cloud / WebRTC**, global PTT, **ses kaydı YOK — KVKK/GDPR temiz**, Local Mute + farklı maçlarda tekrarlayan rapor eşiğiyle otomatik artan `voice_chat_mute`) + Faz 1'de **Arkadaşlık, Online Presence, Tek Tıkla Party Daveti / Davet Kodu, Lobi Chat (Takım + All)** + **Streamer Mode** + **Windows Native Toast / Görev Çubuğu Yanıp Sönmesi / Ready-Check Alarmı** · Faz 2'de **Avoid as Teammate** (Free: 2, Premium: 5 slot) |
| **Kayıt & Giriş (Auth)** | **Faz 1:** 2 adımlı akış — (1) **Steam OpenID** veya **Epic Games OAuth 2.0 (EAS)** → (2) Kullanıcı adı + doğrulanmış Email (Resend) + Şifre (`Argon2id` + JWT/Refresh + opsiyonel 2FA). Tek RLRC hesabına **hem 1 Steam hem 1 Epic** bağlanabilir (Cross-Progression desteği, ikisi de global UNIQUE) |
| **Smurf Giriş Kapısı & SMS** | **Steam:** `IPlayerService/GetOwnedGames` (`appid=252950`) ile **min 50 saat RL playtime** zorunlu · **Epic:** Playtime API olmadığı için kayıt anında SMS doğrulaması (Faz 1 kapalı betada **Mock/Whitelist**, açık beta/lansmanda **Twilio Verify VoIP engelli + Cloudflare Turnstile + OTP rate-limit + günlük harcama tavanı**) |
| **Banlama Mimarisi** | **Çok Katmanlı Ban (FACEIT modeli):** Hesap + `EpicAccountId`/`SteamID64` + Telefon Hash + Çoklu-Bileşen HWID (Anakart/Disk/TPM/MachineGuid — 2+ bileşen eşleşmesinde Ban Evasion engeli). **IP tek başına oto-ban yapmaz** (CGNAT/kafe koruması); VPN/ASN engeli ve risk sinyali olarak kullanılır |
| **Admin Panel Zamanlaması** | **İki Aşamalı:** **Faz 1** Temel Ops Admin Panel (arama, HWID/hesap ban-unban, takılan maç iptal/onay, canlı queue/bölge anahtarı) + **Faz 2** Tam Mod/Dispute Suite (dispute kuyruğu, replay inceleme, HWID çakışma grafiği, RBAC, audit log) |
| **MMR / Boosting / Sezon** | **OpenSkill (Plackett-Luce)** (saf Win/Loss) + görünür **Elo & Level 1–10**. Sıfırdan eşit başlangıç + 10 placement. **3 Aylık Sezonlar (yılda 4)** + Sezon Sonu **Soft Reset** (`mu` ortalamaya çekilir, `sigma` artar, **5 Re-Placement**). **Duo Boosting Koruması:** Fark sınırı yok ama eşleşme takımın **en yüksek MMR'lı oyuncusuna** göre yapılır. Ödül sıralaması için **min 30 maç** şartı |
| **Ceza / Dodge Politikası** | Katı otomasyon: Ready-check dodge artan cooldown (`5dk→15dk→1sa→24sa`), 5dk No-Show cezası, ilk 60sn/0-0 DC'de Remake, yanlış mutator'da otomatik iptal + host cezası |
| **Hukuki Uyum, Ödüller & Monetizasyon** | **Epic Community Tournament Guidelines uyumlu:** Queue ve ödüllü sezon/turnuva katılımı **HERKESE ÜCRETSİZ** (etkinlik başı ≤ \$15.000 USD, sponsor destekli). **Ödül Ekonomisi:** Sezon Sıralama Ödülleri + **FACEIT Points tarzı Haftalık/Sezonluk Görev Puanları** → Dijital Hediye Kartı / Donanım / Oyun İçi Kredi Mağazası (13–17 yaş erişilebilir, OFAC filtresi). **Premium:** Tek katman (Aylık/Yıllık), **Paddle/Stripe MoR Bölgesel Fiyatlandırma** (kart ülke kontrolüyle VPN suistimali engelli), yalnızca SaaS katma değeri (gelişmiş `.replay` analitiği, 1 yıl+ R2 arşivi, öncelikli destek, 5 Avoid slotu, kozmetik, reklamsız) |
| **Veritabanı, Dayanıklılık & CI/CD** | **EU-Central (Frankfurt — GDPR/KVKK):** Managed PostgreSQL (günlük backup + PITR) + Managed Redis + Cloudflare R2 (Free `.replay` 30g, Dispute/Premium 1y+, JSON süresiz) + EU/NA API. Faz 1'den itibaren **WS auto-reconnect + Redis state hydration + Graceful Shutdown/Bakım Modu**, **GitHub Actions CI**, **3 ortam (Local / Staging / Prod)**, **Sentry + Prometheus/Better Stack** |
| **Teknoloji Yığını & Skills** | Monorepo · **Tauri v2** (Rust + React/TS) · **Fastify** (TS API/WS) · **Rust Worker** (`boxcars`) · **Next.js** (Web/Admin) · PostgreSQL (Drizzle) · Redis · Cloudflare R2 · LiveKit Cloud · Paddle/Stripe MoR · `.agents/skills/` (31 UI/UX & Güvenlik skill'i) |

---

## 2. Sistem Mimarisi

```mermaid
flowchart TB
    subgraph Client["Oyuncu Bilgisayarı (PC - Steam / Epic)"]
        RL["Rocket League (EAC Aktif)"]
        Demos["Yerel Klasör: TAGame/Demos & DemosEpic"]
        Tauri["Tauri v2 Desktop App (React + i18n + Rust Core)"]
        RL -- ".replay kaydı" --> Demos
        Demos -- "notify watcher" --> Tauri
    end

    subgraph Edge["Edge, Web, Auth & Ses Katmanı"]
        CF["Cloudflare WAF + Turnstile + Rate Limit"]
        Web["Next.js Web Portal (Public Profiller, Leaderboard, Ops/Mod Admin)"]
        LiveKit["LiveKit Cloud (Takım İçi WebRTC Voice)"]
        OAuth["Steam OpenID/Web API + Epic OAuth + Twilio Verify + Resend"]
    end

    subgraph Backend["Backend Servisleri (EU-Central + NA)"]
        API["Fastify API & WebSocket Gateway (Graceful Drain)"]
        MM["Matchmaking Engine (Region Flags + Party + High-MMR Duo)"]
        Worker["Rust Deep .replay Verification & Analytics Worker (boxcars)"]
    end

    subgraph Data["Veri & Depolama (EU-Central Frankfurt)"]
        PG[("Managed PostgreSQL + Daily Backup & PITR")]
        Redis[("Managed Redis (Queue, Lobby State Hydration, Presence, Streams)")]
        R2[("Cloudflare R2 (.replay 30g/1y Lifecycle + Signed Updates)")]
    end

    Tauri <-- "HTTPS + WSS (Auto-Reconnect)" --> CF
    Web <-- "HTTPS" --> CF
    CF <--> API
    Tauri <-- "WebRTC Voice" --> LiveKit
    Tauri -- "Presigned PUT (.replay)" --> R2
    API <--> OAuth
    API <--> MM
    API <--> PG
    API <--> Redis
    API -- "Verify Job" --> Redis
    Redis -- "Consume Job" --> Worker
    Worker -- "GET .replay" --> R2
    Worker -- "Sonuç, Forgery Check & Telemetri" --> PG
    Worker -- "Match Verified Event" --> Redis
```

### Neden Bu Mimari?
- **Sıfır EAC Riski:** Masaüstü istemci Rocket League belleğine veya sürecine **hiçbir şekilde** müdahale etmez. Yalnızca yerel `.replay` klasörünü izler, Streamer Mode / pano kolaylığı, masaüstü alarmı ve donanım hash'i sağlar.
- **Düşük Oyun İçi Kaynak Tüketimi:** Tauri v2 (~35–60 MB RAM), 240+ FPS oynanan Rocket League oturumlarında frame-time veya bellek baskısı yaratmaz.
- **Native `boxcars` Hızı:** Hem Tauri Rust çekirdeğinde (upload öncesi hızlı header ön-kontrolü) hem de Backend Rust Worker'ında (30Hz ağ karesi + tam telemetri + forgery doğrulaması) aynı `boxcars` kütüphanesi kullanılır.

---

## 3. Maç Yaşam Döngüsü ve EAC-Güvenli Derin Doğrulama Akışı

```mermaid
sequenceDiagram
    participant P1 as Oyuncu A (Blue Host)
    participant P2 as Oyuncu B (Orange)
    participant App as Tauri Desktop Clients
    participant API as Fastify API / WS
    participant R2 as Cloudflare R2
    participant W as Rust boxcars Worker

    P1->>API: Queue'ya gir (2v2 / EU / Solo veya Duo)
    P2->>API: Queue'ya gir (2v2 / EU)
    API->>App: Match Found -> Ready Check (30sn + Toast + Sesli Alarm)
    App->>API: Tüm oyuncular Ready
    API->>App: Lobby Oluştu (Maskeli Oda/Şifre, Arena, Host=P1, LiveKit Token)
    Note over App: Takım sesli sohbetleri LiveKit'te otomatik bağlanır + Lobi Chat açılır
    Note over P1,P2: Host tek tıkla kopyalayıp RL Private Match kurar; 5dk içinde maç başlar
    Note over P1,P2: Maç biter -> Oyuncu RL'de "Save Replay" basar (veya Match History'den kaydeder)
    App->>App: Rust watcher yeni .replay yakalar & header ön-kontrolü yapar
    App->>API: Presigned upload URL iste
    App->>R2: .replay dosyasını yükle
    API->>W: Doğrulama işi kuyruğa al (match_id, replay_key, uploader_id)
    W->>R2: .replay indir ve boxcars ile derin parse et
    W->>W: Header + 30Hz Network Frame Gol Doğrulama + GUID + UniqueId + Mutator
    alt Hex-edit / Frame Tutarsızlığı veya Çelişkili İki Takım Replay'i
        W->>API: FORGERY_SUSPECTED -> Dispute + Kalıcı Ban İnceleme Bayrağı
    else Her iki takımdan 1'er geçerli replay geldi & GUID/Gol Dizisi eşleşti
        W->>API: AUTO_VERIFIED -> MMR güncelle, maçı kapat
    else Tek takımdan geçerli replay geldi
        W->>API: AWAITING_CONFIRMATION -> Karşı takıma skor özeti gönder (onay/itiraz)
    else Yanlış mutator / eksik oyuncu / süresi tutarsız
        W->>API: INVALID_MATCH -> İptal / Remake veya Host İhlali
    end
```

### Kritik Doğrulama & Sahtecilik (Binary Forgery) Kuralları
1. **30Hz Ağ Karesi (Network Frame) Çapraz Doğrulaması:** `.replay` dosyaları Psyonix tarafından kriptografik imzalanmadığından Rust `boxcars` worker sadece üstbilgideki `Team0Score`/`Team1Score` alanına **güvenmez**; ağ karelerindeki gerçek gol event'lerini, gol zaman damgalarını, skor atan `UniqueId` dizisini ve maç içi oyuncu hareket telemetrisini parse edip header ile birebir eşleştiğini doğrular.
2. **Çift Replay Çelişkisi = Forgery Alarmı:** Karşıt iki takımdan gelen replay'ler aynı `match_guid` altında farklı gol dizisi/skor bildirirse otomatik **Dispute** açılır ve tutarsız/editli dosyayı yükleyen hesap **Olası Replay Forgery (Permanent Ban bayrağı)** ile Mod kuyruğuna düşer.
3. **Diğer Zorunlu Kontroller:**
   - `replay.timestamp` maçın lobi oluşturma zamanı ile bitiş penceresi aralığında olmalı.
   - `replay.match_guid` veritabanında daha önce **hiç kullanılmamış** olmalı (replay-attack önlemi).
   - Tüm oyuncuların `UniqueId` (`SteamID64` veya `EpicAccountId`) değerleri lobideki oyuncuların bağlı Steam/Epic hesaplarından biriyle ve Blue/Orange tarafıyla birebir eşleşmeli.
   - Playlist tipi `Private`, arena izinli standart havuzda ve tüm mutator'lar varsayılan olmalı (yanlış mutator'da otomatik iptal + host cezası).
   - İlk 60 sn içinde 0-0 iken eksik oyuncuyla bittiyse **Remake** tetiklenir.
4. **"Save Replay" Unutulursa:** Maç süresi sonrası `.replay` gelmezse istemci tek cümlelik rehber gösterir: *"Rocket League → Profile → Match History → Son Maç → Save Replay"*.

---

## 4. Matchmaking, Likidite (Cold Start), MMR ve Sosyal Katman

### 4.1 Cold Start (Boş Kuyruk) & Bölge Yönetimi
- **6 Bölgeye Hazır Mimari:** `EU`, `NA-E`, `NA-W`, `ME`, `SAM`, `OCE` için kuyruk ve sunucu konfigürasyonu hazır kurulur (`region_flags` tablosu).
- **Kademeli Bölge Açılışı:** İlk lansmanda havuzu bölmemek için yalnızca **EU + NA-E** aktif açılır. Diğer bölgelerdeki oyuncular waitlist'e kaydolur; belirlenen eşik geçildiğinde Admin Panel'den tek tıkla aktif edilir.
- **Canlı Kuyruk Göstergesi:** Masaüstü istemci her modda anlık *"Kuyruktaki Oyuncu Sayısı & Tahmini Eşleşme Süresi"* bilgisini gösterir.

### 4.2 Party-Matched Matchmaking & Duo Boosting Koruması
- **Redis Kuyrukları:** `(region, mode, party_size)` bazlı ZSET kuyrukları.
- **Eşleşme Simetrisi:**
  - **2v2:** `Duo vs Duo` veya `Solo+Solo vs Solo+Solo`.
  - **3v3:** `Duo+Solo vs Duo+Solo` veya `3 Solo vs 3 Solo`.
- **Duo Boosting Koruması (Yüksek MMR Kuralı):** Duo oyuncular arasında katı bir Elo farkı engeli konmaz; ancak Duo'nun eşleşme MMR'ı **takımın en yüksek MMR'lı oyuncusuna göre** hesaplanır. *(Not: 2v2'de bu kural boosting'i doğrudan engeller; 3v3'te çok geniş farkla giren bir Duo'nun yanına gelen rastgele Solo oyuncuyu korumak için büyük farkta Duo'ya uyarı gösterilir ve 3v3 takım dengeleme ağırlığı uygulanır.)*
- **Dinamik MMR Penceresi:** İlk 20 sn ±60 Elo → her 15 sn'de kademeli genişleme (maksimum fark sınırı ile dengesiz maç engellenir).

### 4.3 Rating (OpenSkill), Level 1–10 & Sezon Kuralları
- **Model:** Takım tabanlı **OpenSkill (Plackett-Luce)** — her oyuncunun `(mu, sigma)` değerleri tutulur.
  - **Sıfırdan Başlangıç:** Tüm yeni oyuncular `(mu=25.0, sigma=8.333)` ile başlar.
  - **10 Placement Maçı:** Yüksek başlangıç `sigma` ile ilk 10 maçta hızlı kalibrasyon; 10 maç bitene kadar `Unranked`.
  - **Görünür Elo & Level 1–10:** `display_elo = round(1000 + (mu - 25) * 40)` → Level 1–10 ve Top 100 **Challenger**.
  - **Saf Win/Loss:** `.replay` istatistikleri MMR formülüne dahil edilmez (stat-padding yok).
  - **Ödül Uygunluğu & Sezon Ritmi:** **3 aylık sezonlar** (yılda 4 sezon). Sezon sonunda **Soft Reset** (`mu` ortalamaya hafif çekilir, `sigma` artar, yeni sezonda **5 Re-Placement** maçı). Sezon ödül sıralamasına girmek için o sezonda **minimum 30 tamamlanmış ranked maç** zorunludur (rank camping engeli).

### 4.4 Sosyal Katman & Masaüstü UX (Yayıncı & Bildirimler)
- **Faz 1 Sosyal & Lobi Deneyimi:**
  - **Arkadaşlık & Presence:** Arkadaş ekleme/kabul, anlık durum (`Online`, `In Queue`, `In Match`, `Offline`).
  - **Duo Party:** Arkadaş listesinden tek tıkla davet veya paylaşılabilir kısa davet kodu.
  - **Lobi Yazılı Sohbeti:** Takım içi (Team Chat) ve tüm lobi (All Chat — oda kurulum koordinasyonu).
  - **Streamer Mode:** Oda Adı ve Şifre ekranda `••••••••` maskeli gösterilir; tek tıkla ekranda açmadan doğrudan panoya kopyalanır, opsiyonel olarak rakip isimleri gizlenir.
  - **Oyun İçi Bildirim & Alarm:** Oyuncu RL Free Play'de ısınırken maç bulunduğunda **Windows Native Toast**, görev çubuğu yanıp sönmesi (`request_user_attention`) ve ses seviyesi ayarlanabilir **Ready-Check alarmı** tetiklenir.
- **Faz 2 Sosyal Genişleme:**
  - **Engelleme & "Avoid as Teammate":** Son 30 gün içinde eşleşilen toksik oyuncuları takım arkadaşı havuzundan çıkarma (**Free: 2 slot**, **Premium: 5 slot**, 7 gün süreli).

---

## 5. Kimlik (Auth), Anti-Smurf, Çok Katmanlı Banlama ve Dispute

### 5.1 Kullanıcı Kayıt & Giriş (Auth) Akışı — Faz 1
1. **1. Adım — Platform Kimliği (Steam veya Epic, Cross-Progression Destekli):**
   - **Steam OpenID:** `SteamID64` alınır. `IPlayerService/GetOwnedGames` (`appid=252950`) ile **en az 50 saat Rocket League oynama süresi (`playtime_forever >= 3000` dk)** doğrulanır (kayıt anında Steam *Oyun Detayları* Public olmalıdır).
   - **Epic Games OAuth 2.0 (EAS):** `EpicAccountId` alınır. Epic Games playtime API vermediği için Epic kaydında **SMS doğrulaması** zorunludur. *(Epic Developer Portal Brand Review çıkana kadar dev/kapalı testte Sandbox + Steam kullanılır.)*
   - **Cross-Progression Desteği:** Tek bir RLRC hesabına **hem 1 Steam hem 1 Epic** hesabı bağlanabilir (ikisi de global `UNIQUE` kilitli). Böylece oyuncu hangi launcher'dan oyuna girerse girsin `.replay` doğrulaması sorunsuz çalışır.
2. **2. Adım — Hesap Tamamlama:**
   - Benzersiz `username`, doğrulanmış `email` (**Resend**), güçlü `password` (`Argon2id` hash) ve opsiyonel TOTP 2FA.
   - Oturum yönetimi: 15 dk Access JWT + Tauri OS Keyring/Stronghold içinde saklanan 30 günlük Rotating Refresh Token + cihaz bazlı oturum iptali (`auth_sessions`).
3. **SMS Sağlayıcı & SMS Pumping (OTP Bot) Koruması:**
   - **Faz 1 Kapalı Beta:** SMS modülü **Mock / Whitelist** ile test edilir (geliştirmede sıfır SMS maliyeti).
   - **Açık Beta / Lansman:** **Twilio Verify** (VoIP ve tek kullanımlık sanal numaralar engelli) + **Cloudflare Turnstile** + IP/HWID başına sıkı OTP rate-limit + Twilio tarafında **günlük harcama tavanı** (SMS Pumping saldırısında fatura patlamasına karşı).

### 5.2 Kademeli Güven Katmanları
| Seviye | Gereksinim | Nerede Zorunlu? |
|---|---|---|
| **Tier 0 (Steam Temel)** | Steam OpenID + **≥ 50 saat RL Playtime** + Email Doğrulama + Tauri HWID | Steam oyuncuları (Queue girişi) |
| **Tier 1 (SMS Doğrulanmış)** | **Tekil SMS / Telefon Doğrulama** (`phone_hash` UNIQUE, VoIP engelli) | **Tüm Epic Games kayıtları (baştan zorunlu)** + Steam'de Level 7+ / Yüksek Elo / Şüpheli Smurf bayrağı + Ödüllü Sezon sıralaması |
| **Tier 2 (Fiziksel/Yüksek Ödül Doğrulama)** | Temel kimlik/teslimat & ülke (OFAC) doğrulaması | Yüksek değerli fiziksel donanım ödülü talepleri |

### 5.3 Çok Katmanlı Banlama Mimarisi (HWID, Hesap, Telefon, IP Politikası)
1. **Kalıcı Hesap & Kimlik Banı:** `users.id` + bağlı `SteamID64` / `EpicAccountId` + doğrulanmış `phone_hash` kara listeye (`bans`) alınır.
2. **Çoklu-Bileşen HWID + TPM Banı (Ban Evasion):**
   - Tauri Rust çekirdeği donanım bileşenlerini ayrı ayrı salted SHA-256 hash olarak üretir: `motherboard_uuid`, `primary_disk_serial`, `cpu_id`, `windows_machine_guid`, `tpm_ek_hash`.
   - Tek bileşen değişimi ban tetiklemez; **banlı bir cihazla 2 veya daha fazla bileşen eşleşen** hesap otomatik bloke edilir (`BAN_EVASION`) ve moderatör incelemesine düşer.
3. **IP / ASN Politikası (Oto-Ban DEĞİL, Risk Sinyali):**
   - CGNAT / dinamik IP ve ortak ağlar (yurt, internet kafe) nedeniyle IP tek başına otomatik ban yapmaz.
   - Bilinen **VPN / Proxy / Datacenter ASN** IP'leri kayıt ve queue'da engellenir; banlı hesapla aynı IP'den eşzamanlı girişler Mod İnceleme Bayrağı alır.
4. **Kademeli Yaptırımlar:** `queue_cooldown` (`5dk→15dk→1sa→24sa`), `leaver_cooldown` (`30dk→2sa→12sa→72sa`), `voice_chat_mute`, `competitive_ban`, `permanent_hwid_ban`.

### 5.4 Anti-Smurf Anomali & Dispute Operasyonları
- **`.replay` Smurf Anomali Skoru (Faz 2 Worker):** Yeni hesapta (<20 maç) olağanüstü mekanik/hız/boost sinyalleri ve yüksek farkla seri galibiyetler → otomatik **Tier 1 SMS + Mod İnceleme Kuyruğu**.
- **Win-Trading Tespiti:** Aynı oyuncuların kısa sürede sürekli eşleşip anormal skor/erken forfeit üretmesi graf analiziyle işaretlenir.
- **Dispute Akışı:** Tek tıkla itiraz (sebep + replay + ekran görüntüsü) → Premium öncelikli kuyruk → Mod panelinde tek tıkla *"Sonucu Onayla / Maçı İptal Et / MMR Geri Al / Banla"* (`audit_logs` zorunlu).

---

## 6. Hukuki Uyum, Ödül Mağazası, Monetizasyon ve Web / Admin Portalı

### 6.1 Epic Games & Yasal Uyum Kuralları
> *Not: Aşağıdaki yapı Epic Games'in güncel Community Tournament Guidelines ve Fan Content Policy kurallarına uyumlu tasarlanmıştır; ticari lansman öncesi bilişim/oyun hukukçusu onayı önerilir.*

1. **Ücretsiz Katılım İlkesi:** Ana uygulama, 2v2/3v3 Ranked queue **ve tüm ödüllü sezonlar / turnuvalar HERKESE ÜCRETSİZ**dir. Katılım için hiçbir abonelik, bilet veya ücret şartı konulamaz. Etkinlik başına ödül değeri **\$15.000 USD** limitini aşmaz (sponsorluklarla finanse edilebilir).
2. **Ödül Ekonomisi & 18 Yaş Altı Uyumu:**
   - **Sezon Sıralama Ödülleri + FACEIT Points Tarzı Puan/Görev Sistemi:** Oyuncular hem sezon sonu sıralamasından hem de haftalık/sezonluk temiz görevlerden puan kazanır ve bunu **Ödül Mağazası'nda** dijital hediye kartı, oyun içi kredi veya donanıma çevirir.
   - Nakit banka ödemesi yerine dijital/donanım ödül modeli sayesinde 13–17 yaş arası Rocket League oyuncuları sorunsuzca ödül kazanabilir, ağır finansal aracılık/nakit KYC yükü ortadan kalkar.
   - Platform yaş sınırı 13+ (AB'de 16+); yaptırımlı ülkeler (OFAC) ödül teslimatından hariç tutulur.
3. **Sesli Sohbet Gizliliği (Voice Moderasyonu):**
   - LiveKit takım sesli sohbetinde **ses kaydı TUTULMAZ** (KVKK/GDPR temiz & sıfır ek depolama maliyeti). Oyuncular tek tıkla **Local Mute** ve **Sesli Toksisite Raporu** kullanabilir; farklı maçlarda tekrarlayan rapor eşiğine ulaşan oyuncuya otomatik artan `voice_chat_mute` uygulanır.
4. **Fikri Mülkiyet & KVKK/GDPR:**
   - Epic/Psyonix logosu, araba/arena görseli veya tescilli marka isimleri kullanılmaz; görünür yasal feragatname eklenir.
   - Lansman öncesi **ToS, Gizlilik Politikası, KVKK/GDPR Aydınlatma Metni** (HWID/telefon/IP/replay açık rızası), **Hesap Silme / Veri Dışa Aktarma** akışları yayınlanır.

### 6.2 Free vs Premium (SaaS — Pay-to-Win ve Pay-to-Compete YOK)
- **Free (Herkes):** Sınırsız 2v2 / 3v3 Ranked (Solo & Duo), gömülü LiveKit sesli sohbet, **ücretsiz ödüllü sezon, görev puanları & ödül mağazası katılımı** (min 30 maç + Tier 1), temel maç geçmişi, 30 günlük ham `.replay` indirme, 2 Avoid slotu.
- **Premium (Tek Katman — Aylık / Yıllık, Paddle veya Stripe MoR Bölgesel Fiyatlandırma):**
  - TR/LATAM için yerel fiyat, EU/US için standart USD/EUR (**ödeme kartı ülke kontrolüyle VPN fiyat suistimali engellenir**).
  - **Gelişmiş `.replay` Analitiği:** Boost yönetimi, pad toplama, hız/supersonic, pozisyon/rotasyon ısı haritası, kickoff analizi.
  - **Uzun Süreli Bulut `.replay` Arşivi:** Ham `.replay` dosyalarının **1 yıl+** saklanması ve toplu indirme.
  - **Öncelikli Destek & Dispute Kuyruğu**.
  - **Genişletilmiş Sosyal & Kozmetik:** 5 Avoid slotu, profil çerçeveleri, özel istatistik kartları, reklamsız deneyim.

### 6.3 Web Portalı ve İki Aşamalı Admin Panel
- **Faz 1 — Temel Ops Admin Paneli (`/admin`, Next.js + RBAC `admin`):**
  - Kullanıcı arama (`username`, `email`, `SteamID64`, `EpicAccountId`, HWID hash).
  - Tek tıkla **Hesap + HWID Ban / Unban / Cooldown Sıfırlama** (`audit_logs` zorunlu).
  - Takılan maçı **İptal Et / Remake Yap / Manuel Onayla**.
  - Canlı **Queue & Aktif Lobi İzleme** + **Bölge Aç/Kapa (`region_flags`)** ve **Bakım Modu** anahtarı.
- **Faz 2 — Public Web Portal + Tam Mod/Dispute Suite:**
  - **Public (SEO):** Global & bölgesel sezon leaderboard, oyuncu profilleri, paylaşılabilir maç & `.replay` istatistik sayfaları.
  - **Tam Mod/Dispute Suite (RBAC `mod` / `senior_mod` / `admin`):** Öncelikli dispute kuyruğu, `.replay` zaman çizelgesi & forgery/kanıt inceleme, tek tıkla MMR rollback, **HWID Çakışma Grafiği**, Smurf Anomali kuyruğu, sezon & ödül mağazası yönetimi.

### 6.4 Reklam & Sponsorluk Mimarisi (Desktop vs Web)
- **Masaüstü Uygulama (Tauri):** Google AdSense WebView'da yasak olduğu için kullanılmaz. Bunun yerine Admin Panel'den yönetilen kendi hafif sponsor/ad sunucumuz (`ad_campaigns` tablosu + Cloudflare R2 statik/hafif görseller + bölge hedefleme `TR/EU/NA` + gösterim/tıklama sayacı) kullanılır. Boş slotlarda **House Ads** (Premium / yaklaşan ödüllü sezon) gösterilir.
- **Public Web Portal (Next.js):** Aylık trafik eşiği (~50k+ sayfa görüntüleme) geçildiğinde oyun odaklı yüksek RPM'li **NitroPay / Venatus / Playwire** entegre edilir.
- **İzinli Slotlar:** Desktop'ta yalnızca `queue_wait_card` (`300×250`), `sidebar_footer` (`240×120`), `post_match_strip` (`728×90`) ve doğal `season_sponsor_badge`; Web'de `728×90` üst banner + `300×250` sticky sidebar.
- **Altın Kurallar:** Ready-Check ve Aktif Lobi'de **0 reklam**; otomatik sesli veya ağır GPU/video reklam **YASAK**; **Premium kullanıcılarda `<AdSlot>` hiç render edilmez (`%0` reklam)**.
- **Yasaklı Kategoriler (Epic Guidelines + 13+ Yaş):** Bahis/kumar/kasa açma, hesap satışı/boosting/hile, alkol, tütün, +18 ve şüpheli kripto reklamları kesinlikle yasaktır.
- **Fazlama:** Faz 1–2'de `<AdSlot>` altyapısı + sadece House Ads / ilk doğrudan sponsorlar; Faz 3'te donanım/espor sponsorlukları + Web'de NitroPay/Venatus.

---

## 7. Monorepo & Proje Yapısı

```text
rlrc/
├── apps/
│   ├── desktop/                  # Tauri v2 (React/TS + i18next + Rust Core)
│   │   ├── src/                  # Auth, Queue, Friends/Party, Lobby/Chat, LiveKit Voice, Streamer Mode, Theme Switcher
│   │   └── src-tauri/            # Rust: notify replay watcher, boxcars pre-check, HWID/TPM, PTT hotkey, Toast/Attention, Updater
│   ├── web/                      # Next.js App Router (Public Profiles, Leaderboards, Faz 1 Ops Admin -> Faz 2 Mod Suite)
│   └── api/                      # Fastify (Auth/OAuth, REST API, WS Gateway + Hydration, Matchmaking, LiveKit/Billing)
├── services/
│   └── replay-worker/            # Standalone Rust service (Redis Streams consumer + boxcars deep frame parser + R2)
├── packages/
│   ├── shared-types/             # Paylaşılan TS DTO'ları, WS event şemaları (Zod), brand.config.ts
│   ├── i18n/                     # Ortak en-US ve tr-TR çeviri kaynakları (Desktop + Web)
│   ├── rating/                   # OpenSkill (Plackett-Luce) & Level 1-10 hesaplama kütüphanesi
│   └── db/                       # PostgreSQL şeması & migration'lar (Drizzle ORM)
├── infra/
│   ├── docker-compose.yml        # Local: Postgres 16, Redis 7, MinIO (R2 emülatörü), LiveKit dev
│   └── migrations/
├── .github/workflows/            # CI/CD: TS/Rust test & lint, Drizzle check, Tauri signed/unsigned release
├── .agents/skills/               # Kurulu 31 UI/UX & Güvenlik/DevSecOps agent skill'i
├── Cargo.toml                    # Rust workspace (desktop/src-tauri + services/replay-worker)
├── pnpm-workspace.yaml
└── turbo.json
```

---

## 8. Veritabanı, Hosting, Dayanıklılık (Zero-Downtime) ve Depolama

### 8.1 Veritabanı & Altyapı Konumu
- **Local:** `infra/docker-compose.yml` (PostgreSQL 16, Redis 7, MinIO, LiveKit dev).
- **Production — EU-Central (Frankfurt, GDPR/KVKK uyumlu):**
  - **Managed PostgreSQL** *(Neon / Supabase / AWS RDS)*: Günlük şifreli otomatik backup + **Point-in-Time Recovery (PITR)**, PgBouncer, zorunlu SSL/TLS.
  - **Managed Redis** *(Redis Cloud / Upstash)*: Queue, aktif lobi state, presence, rate-limit, Redis Streams.
  - **Bölgesel API / WebSocket Sunucuları:** Başlangıçta **EU-Central (Frankfurt)** + **US-East (Virginia)** (Fly.io / Railway / AWS).
  - **Edge & Güvenlik:** Cloudflare WAF + Turnstile + DDoS/Rate Limiting.

### 8.2 Zero-Downtime Deploy, WS Reconnect & Crash Recovery (Faz 1'den İtibaren)
- **Graceful Shutdown & Bakım Modu:** Deploy öncesi Admin/CI bakım bayrağı yeni queue girişlerini durdurur; aktif lobilerin/maçların bitmesine izin verilir; mevcut HTTP/WS bağlantıları temizce devredilir.
- **İstemci Auto-Reconnect & Redis State Hydration:** Oyuncunun interneti anlık koparsa veya sunucu yeniden başlarsa Tauri istemcisi üstel geri çekilmeyle (exponential backoff) WS'e tekrar bağlanır ve Redis'teki aktif `queue` / `ready_check` / `lobby` / `livekit_token` durumunu tek istekle geri yükler.

### 8.3 Cloudflare R2 `.replay` Saklama & Maliyet Politikası (\$0 Egress)
- **Parse Edilmiş JSON İstatistikler (PostgreSQL JSONB):** Tüm maçlar için **süresiz**.
- **Free Maç Ham `.replay`:** **30 gün** sonra R2 Lifecycle kuralıyla otomatik silinir.
- **Dispute / Forgery / Ban Kanıtları:** `evidence/` prefix'inde **1–2 yıl** korunur.
- **Premium Kullanıcı Arşivi:** `premium-archive/` prefix'inde abonelik süresince (**1 yıl+**) saklanır.

### 8.4 Çekirdek PostgreSQL Şeması (Özet)
- **`users`** & **`auth_sessions`**: `username`, `email`, `email_verified_at`, `password_hash` (`Argon2id`), `totp_secret_enc`, `role`, `trust_tier`, `phone_hash`, `premium_until`, `locale` (`en-US|tr-TR`), `streamer_mode`
- **`linked_accounts`**: `user_id`, `provider` (`steam|epic|discord`), `provider_uid` (UNIQUE), `playtime_minutes_verified`, `verified_via_replay_at` *(1 kullanıcıda 1 Steam + 1 Epic izinli)*
- **`device_fingerprints`**: `user_id`, `hwid_composite_hash`, `motherboard_hash`, `disk_hash`, `cpu_hash`, `machine_guid_hash`, `tpm_hash`, `flagged`
- **`bans`**: `user_id`, `ban_type`, `reason`, `banned_provider_uids`, `banned_phone_hash`, `banned_hwid_components`, `issued_by`, `expires_at`, `revoked_at`
- **`friendships`**, **`avoid_list`**, **`lobby_messages`**: Sosyal liste, engelleme/avoid (TTL'li) ve lobi chat kayıtları
- **`region_flags`** & **`seasons`** & **`player_ratings`**: Aktif bölge kontrolü, sezon (≤ \$15k ödül meta, min 30 maç kuralı), OpenSkill `(mu, sigma, display_elo, level, placements_played)`
- **`matches`**, **`match_players`**, **`match_replays`**: Lobi bilgisi, `match_guid` (UNIQUE), taraf/parti, Elo delta, derin `boxcars` doğrulama + forgery bayrağı, JSONB telemetri
- **`disputes`**, **`point_ledger`**, **`missions`**, **`reward_redemptions`**, **`voice_reports`**, **`audit_logs`**: İtirazlar, çift kayıtlı puan defteri (anti-fraud), haftalık/sezonluk görevler, dijital ödül/hediye kartı talepleri, sesli toksisite rapor sayaçları ve değiştirilemez admin/mod denetim günlüğü

---

## 9. Fazlı Uygulama Yol Haritası

### Faz 1 — Çekirdek Altyapı, Auth/Ban, Sosyal Oyun Döngüsü & Ops Admin (Kapalı Beta MVP)
1. **Monorepo, CI & Yerel Ortam:** pnpm/Turborepo + Cargo workspace + Docker Compose + GitHub Actions CI + `brand.config.ts` (`RLRC`) + `packages/i18n` (`en-US`, `tr-TR`) + 5 temalı Precision Pro UI.
2. **Auth & Smurf Kapısı:** Steam OpenID (≥ 50 saat RL playtime kontrolü) + Epic OAuth 2.0 (Sandbox) + Cross-Progression çift hesap desteği → Username/Email(Resend)/`Argon2id` Şifre + JWT/Refresh + Tauri HWID/TPM modülü + Kapalı Beta Mock/Whitelist SMS.
3. **Çok Katmanlı Ban & Ceza Motoru:** `bans` tablosu, 2+ HWID bileşen eşleşmesinde Ban Evasion blokajı, VPN/ASN risk kontrolü, dodge/no-show/remake otomasyonu.
4. **Queue, Sosyal, Party & Lobby Motoru:** Fastify WS Gateway (auto-reconnect + Redis state hydration + graceful shutdown), EU + NA-E aktif (`region_flags`), Arkadaşlık + Duo Party daveti/kodu + yüksek-MMR Duo eşleştirme, Lobi Chat, Streamer Mode, Windows Toast/Alarm.
5. **LiveKit Takım Sesli Sohbeti:** Otomatik takım odası + JWT token + global PTT.
6. **EAC-Güvenli Derin `.replay` Doğrulama Hattı:** Tauri `notify` watcher + `boxcars` ön-kontrol + MinIO/R2 presigned upload + Rust `replay-worker` (**Header + 30Hz Network Frame gol doğrulaması**, GUID, `UniqueId`, mutator, forgery alarmı).
7. **OpenSkill Rating + Temel Ops Admin Panel (`/admin`) + Tauri Auto-Updater (imzasız beta):** 10 placement, Level 1–10; Admin Panel'de kullanıcı arama, HWID/hesap ban-unban, takılan maç iptal/onay, canlı queue/bölge/bakım anahtarı, `audit_logs`.

### Faz 2 — Public Web Portalı, Tam Mod/Dispute Suite, Avoid & Açık Beta Hazırlığı
1. **Next.js Public Web Portal:** SEO leaderboard, oyuncu profilleri, paylaşılabilir maç & `.replay` istatistik sayfaları.
2. **Tam Mod/Dispute Suite:** RBAC (`mod`/`senior_mod`/`admin`), dispute kuyruğu, replay zaman çizelgesi & forgery inceleme, tek tıkla MMR rollback, **HWID çakışma grafiği**.
3. **`.replay` Smurf Anomali & Win-Trade Motoru** + **Engelleme / Avoid as Teammate** (Free: 2, Premium: 5 slot).
4. **Açık Beta Güvenlik & Dağıtım Geçişi:** **Twilio Verify (VoIP engelli) + Cloudflare Turnstile + günlük SMS harcama tavanı**, **Epic Developer Portal Brand Review (Production)**, **Azure Trusted Signing** imzalı Windows kurulumu, **Staging** ortamı, **Sentry + Prometheus/Better Stack** alarmları.

### Faz 3 — Ticari Lansman, Epic-Uyumlu SaaS Premium & Ödül Mağazası
1. **Hukuki & KVKK/GDPR Lansman Paketi:** ToS, Gizlilik, KVKK/GDPR Aydınlatma Metni, Epic feragatnamesi, hesap silme/veri dışa aktarma.
2. **Tek Katman Premium & Bölgesel Fiyatlandırma (Paddle/Stripe MoR):** TR/LATAM yerel fiyat + ödeme kartı ülke kontrolü (anti-VPN); gelişmiş `.replay` analitiği (boost/pad/hız/ısı haritası/kickoff), 1 yıl+ R2 bulut arşivi, öncelikli dispute/destek, 5 Avoid slotu, kozmetik, reklamsız deneyim.
3. **3 Aylık Sezonlar, Görev Puanları & Ödül Mağazası:** Yılda 4 sezon, sezon sonu Soft Reset + 5 Re-Placement maçı; sezon sıralama + haftalık/sezonluk görev puanları (`point_ledger`) ile dijital hediye kartı / donanım / kredi ödül mağazası (etkinlik başı ≤ \$15.000 USD, ücretsiz katılım, min 30 maç + Tier 1 SMS + OFAC filtresi).
4. **Üretim Ölçeklendirme:** EU-Central Managed Postgres/Redis + R2 Lifecycle + Cloudflare WAF + çoklu bölge açılışları.

### Faz 4 — Rekabetçi Ekosistem Genişlemesi
- **Özel Turnuvalar:** Single/Double Elimination & Swiss bracket, kurulumda yapılandırılabilir BO1/BO3/BO5/BO7 serileri.
- **Topluluk Ligleri & Hub'lar:** İçerik üreticileri ve organizatörler için özel kurallı, kendi leaderboard ve moderatörlü Hub'lar.

---

## 10. CI/CD, Gözlemlenebilirlik ve Doğrulama Stratejisi

### 10.1 CI/CD & Ortamlar (Local / Staging / Prod)
- **GitHub Actions Pipeline:** Her PR'da TS `typecheck` + `eslint` + `vitest`, Rust `cargo fmt --check` + `cargo clippy` + `cargo test`, Drizzle migration doğrulaması ve Tauri cross-check build.
- **Ortamlar:** `Local` (Docker Compose) → `Staging` (gerçek bulut servislerinin izole kopyası, canlı deploy öncesi zorunlu test) → `Prod` (EU-Central + NA).
- **Gözlemlenebilirlik:** Desktop, Web, API ve Rust Worker'da **Sentry** hata takibi; **Prometheus / Better Stack** üzerinden p95 API gecikmesi, ortalama queue bekleme süresi, `.replay` parse süresi ve WS kopma oranı için otomatik alarm eşikleri.

### 10.2 Kritik Test Senaryoları
- **Rust `boxcars` Derin Doğrulama & Forgery Testleri:** Gerçek Steam/Epic `.replay` örnekleri + bilerek header skoru hex-editlenmiş sahte replay'lerin 30Hz frame kontrolünden reddedilmesi.
- **Auth, Cross-Progression & Ban Evasion Testleri:** Steam <50 saat reddi, Epic SMS/Turnstile + rate-limit testi, 1 Steam + 1 Epic bağlı hesapta her iki launcher'dan replay eşleşmesi, 1 vs 2+ HWID bileşen eşleşmesi, CGNAT ortak IP'de false-positive olmadığı doğrulaması.
- **Matchmaking & Crash Recovery Simülasyonu:** 1.000+ eşzamanlı sanal oyuncu (Solo & Duo, yüksek-MMR Duo kuralı) + canlı lobi sırasında API restart & WS auto-reconnect/hydration testi.
- **Masaüstü Performans & EAC Uyumu:** Rocket League aktifken CPU (<%2) ve RAM (<80 MB) ölçümü; sıfır bellek okuma/yazma doğrulaması.

---

## 11. Marka, Görsel Kimlik ve Tasarım Sistemi

### 11.1 Marka Yapılandırması & Domain Stratejisi
- **Çalışma Adı (Placeholder):** `RLRC` (`@rlrc/*`, `gg.rlrc.desktop`). Domain seçildiğinde tek dosya (`packages/shared-types/brand.config.ts`) üzerinden değiştirilir.
- **Telif Güvenliği:** Marka adında `Rocket`, `RLCS`, `Octane`, `Fennec`, `Psyonix` gibi tescilli oyun terimleri kullanılmaz.

### 11.2 Tasarım Dili: "Precision Pro" (Linear + FACEIT)
- **Arayüz Estetiği:** Ultra temiz yüzey katmanları, ince `1px` çerçeveler, **WCAG AA >= 4.5:1** kontrast, sıfır AI klişesi (aşırı neon glow, ağır gradient ve UI emojisi yok). Backend bağlanmamış tüm bileşenler **Ghost Loader / Skeleton Placeholder** olarak gösterilir.
- **Tipografi (SIL OFL 1.1 Ücretsiz Lisans):** Başlıklarda *Space Grotesk* / *Plus Jakarta Sans*, arayüzde *Inter*, sayısal/kod alanlarında *JetBrains Mono* ve tüm Elo / süre / ping / skor rakamlarında `font-variant-numeric: tabular-nums`.
- **Logo Sistemi (Saf Tipografik):** ESL / FACEIT tarzı özel açısal kesimli geometrik wordmark (SVG) + 16×16 ve 512×512'de net okunan tek harfli uygulama ikonu.

### 11.3 Canlı Tema / Renk Paleti Değiştirici (5 Dark Palet + Light Mode)
Hem masaüstü hem web uygulamasında tüm renkler semantik CSS değişkenleri (`data-theme`) ile yönetilir; üst bardaki geliştirici tema seçicisinden **5 koyu palet** ile **WCAG AA uyumlu Light Mode (`precision-light`)** anlık olarak değiştirilip test edilebilir:

| Tema ID | Ad | Yüzey (Bg / Card) | Ana Vurgu | İkincil Vurgu |
|---|---|---|---|---|
| `carbon-lime` | **Midnight Carbon + Lime** *(Aday #1)* | `#0B0D12` / `#131722` | `#B8FF2C` (Electric Lime) | `#25B6FF` (Ice Blue) |
| `royal-indigo` | **Royal Slate + Indigo & Gold** *(Aday #2)* | `#0B0E17` / `#141929` | `#6E56CF` (Electric Indigo) | `#F5B82E` (Champion Gold) |
| `carbon-orange` | **Midnight Carbon + Cyber Orange** | `#0B0D12` / `#121620` | `#FF5A1F` (Cyber Orange) | `#25B6FF` (Ice Blue) |
| `obsidian-volt` | **Obsidian + Neon Volt** | `#090A0F` / `#12141D` | `#D4FF00` (Neon Volt) | `#00E599` (Cyber Mint) |
| `monochrome-crimson` | **Monochrome Pro + Crimson** | `#0A0A0C` / `#141418` | `#FF2E4C` (Tournament Red) | `#FFFFFF` (Pure White) |
| `precision-light` | **Precision Light (WCAG AA)** | `#F6F7FA` / `#FFFFFF` | `#1D4ED8` (Cobalt) | `#0F172A` (Ink) |
