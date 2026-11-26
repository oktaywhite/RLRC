# GEMINI.md — RLRC Proje Anayasası

Bu dosya, `RLRC` (Rocket League Rekabetçi Masaüstü Platformu) deposunda çalışan **tüm AI modelleri ve geliştiriciler** için bağlayıcı anayasadır. Burada belirtilen kurallar aksi kullanıcı tarafından açıkça onaylanmadıkça ihlal edilemez.

---

## 1. Tasarım & Estetik Kuralları ("Precision Pro")

1. **AI Klişesi YASAKTIR:**
   - Aşırı neon parlama (`box-shadow` glow fırtınaları), ucuz gökkuşağı/ağır gradient arka planlar, gereksiz cam/blur efektleri ve arayüz bileşenlerinde (buton, sekme, başlık, tablo, rozet) **emoji kullanımı kesinlikle yasaktır**.
   - Tüm ikonlar temiz, tutarlı SVG ikon setlerinden (ör. Lucide) veya özel tipografik SVG monogramdan gelir.
2. **Kontrast ve Erişilebilirlik (WCAG AA Zorunluluğu):**
   - Normal gövde metinleri ve etkileşimli etiketlerde minimum **WCAG AA >= 4.5:1** kontrast oranı zorunludur (büyük başlıklar ve UI kenarlık/ikonlarında >= 3.0:1).
   - Odak (focus-visible) halkaları, klavye navigasyonu ve ekran okuyucu (`aria-*`) etiketleri eksiksiz tanımlanır.
3. **Dark & Light Tema + 5 Debug Paleti:**
   - Tüm renkler yalnızca semantik CSS değişkenleri (`data-theme` token'ları) üzerinden tanımlanır; bileşen içinde sabit hex/Tailwind renk sınıfları (ör. `bg-slate-900`, `text-white`) yazılmaz.
   - Hem **Dark** (5 geliştirici/debug paleti: `carbon-lime`, `royal-indigo`, `carbon-orange`, `obsidian-volt`, `monochrome-crimson`) hem de **Light (`precision-light`)** tema eksiksiz yüksek kontrastla çalışır.
4. **Responsive Tasarım (`375px` – `1440px`):**
   - Web Portal (`apps/web`) ve Admin Panel `375px` mobil genişlikten `1440px+` masaüstüne kadar taşma/yatay kayma olmadan temiz çalışır.
   - Masaüstü istemci (`apps/desktop`) kompakt ve geniş pencere boyutlarına esnek uyum sağlar.
5. **Ticari Lisansı Ücretsiz Fontlar (SIL OFL 1.1):**
   - Yalnızca **SIL Open Font License 1.1** (ticari kullanıma %100 ücretsiz) fontlar kullanılır: Başlıklar **Space Grotesk** veya **Plus Jakarta Sans**, arayüz **Inter**, sayısal/kod alanları **JetBrains Mono**.
   - Tüm Elo, ping, geri sayım, skor ve istatistik sütunlarında `font-variant-numeric: tabular-nums` zorunludur.
6. **Tek Merkezli Marka & Çoklu Dil:**
   - Marka adı, ikon harfi, domain ve destek metinleri yalnızca `packages/shared-types/brand.config.ts` üzerinden okunur.
   - Arayüzde sabit (hardcoded) kullanıcı metni yazılmaz; tüm metinler `packages/i18n` (`en-US` ve `tr-TR`) üzerinden yüklenir.

---

## 2. Sıfır Sahte Veri Kuralı (Zero Fake Data Policy)

1. **Sahte Veriyi Gerçek Gibi Gösterme YASAKTIR:**
   - Backend endpoint'i, veritabanı sorgusu, Redis kuyruğu, LiveKit bağlantısı veya Rust `boxcars` worker'ı henüz bağlanmamış hiçbir bileşen, ekran, leaderboard satırı, maç geçmişi, istatistik kartı veya online sayacı **uydurma/hardcoded sahte veriyi canlı veri gibi gösteremez**.
2. **Ghost Loader / Skeleton Placeholder Zorunluluğu:**
   - Henüz backend'e bağlanmamış tüm alanlar temiz **Ghost Loader / Skeleton Placeholder** (veya açıkça veri kaynağının henüz bağlanmadığını belirten dürüst bir boş durum / empty state) olarak render edilir.
   - Bir özellik sahte veri yerine placeholder durumundaysa bu durum `HANDOFF.md` içindeki `Current State (Working vs Placeholder)` ve `Known Issues / Fake Data` bölümlerine işlenir.
3. **İzinli İstisna:**
   - Birim/entegrasyon testleri (`*.test.ts`, `*.spec.ts`, Rust `#[cfg(test)]`) ve açıkça izole edilmiş `tests/fixtures/` klasöründeki test verileri üretim UI bileşenlerine sızmadığı sürece serbesttir.

---

## 3. Güvenlik, Hukuk & Ürün Sınırları (RLRC Kritik Kurallar)

### 3.1 EAC & Oyun Bütünlüğü Sınırı
- **Sıfır Bellek Müdahalesi:** Masaüstü uygulaması (`apps/desktop`) Rocket League sürecine veya belleğine **ASLA** müdahale etmez (memory read/write, DLL injection, BakkesMod bağımlılığı kesinlikle yasak).
- **Derin `.replay` Doğrulama:** `.replay` header skorlarına tek başına asla güvenilmez. `services/replay-worker` (`boxcars`) hem header'ı hem **30Hz ağ karelerindeki (network frames) gol olaylarını**, `match_guid` tekilliğini, oyuncuların bağlı `SteamID64`/`EpicAccountId` değerlerini ve standart mutator'ları doğrulamadan maçı kapatamaz.

### 3.2 Epic Games & Yasal Uyum Sınırları
- **Ücretsiz Katılım İlkesi:** Queue, 2v2/3v3 Ranked ve ödüllü sezon/turnuva katılımı **HERKESE ÜCRETSİZ**dir; abonelik veya ücret duvarı arkasına konulamaz.
- **Ödül Tavanı & Formatı:** Özel yazılı Epic ticari lisansı olmadan etkinlik/sezon başı ödül değeri **\$15.000 USD** limitini aşamaz. Ödüller nakit banka ödemesi değil, dijital hediye kartı / oyun içi kredi / donanım (Ödül Mağazası + `point_ledger`) formatındadır; yaptırımlı ülkeler (OFAC) hariç tutulur.
- **Marka / IP Yasağı:** Kodda, UI'da ve pazarlamada Epic Games / Psyonix / Rocket League resmi logoları, araba/arena görselleri ve tescilli terimler (`Rocket`, `RLCS`, `Octane`, `Fennec`, `Psyonix`) kullanılmaz; yasal feragatname görünür yerdedir.

### 3.3 Veri Koruma, KVKK/GDPR & Banlama Kotaları
- **Ses Kaydı YASAK:** LiveKit takım sesli sohbetinde sunucu veya istemci tarafında **ASLA ses kaydı tutulmaz** (yalnızca Local Mute + çoklu maç rapor sayacıyla otomatik `voice_chat_mute`).
- **Hassas Veri Hashleme:** Donanım bileşenleri (`motherboard`, `disk`, `cpu`, `machine_guid`, `tpm`) ve telefon numaraları veritabanına yalnızca **salted SHA-256 hash** olarak yazılır. Şifreler yalnızca **Argon2id** ile hashlenir.
- **IP & HWID Ban Kuralı:** IP adresi CGNAT/ortak ağ nedeniyle **tek başına otomatik ban tetiklemez** (VPN/Datacenter ASN engeli + risk sinyali). Ban Evasion yalnızca banlı bir cihazla **2 veya daha fazla HWID bileşeni eşleştiğinde** otomatik bloke edilir.
- **SMS Pumping & Maliyet Kotaları:** Açık beta/prod'da SMS doğrulama endpoint'i **Cloudflare Turnstile + VoIP numara engeli (Twilio Verify) + IP/HWID OTP rate-limit + günlük harcama tavanı** olmadan canlıya alınamaz.
- **Depolama Kotaları:** Cloudflare R2 üzerinde Free maç ham `.replay` dosyaları **30 gün** sonra otomatik silinir; Dispute/Forgery kanıtları ve Premium arşiv **1 yıl+** tutulur.
- **Denetim Kaydı (Audit Log):** Tüm admin/mod aksiyonları (ban, unban, maç iptal, MMR rollback, bölge/bakım anahtarı) değiştirilemez `audit_logs` tablosuna zorunlu sebep metniyle yazılır.

### 3.4 Reklam & Monetizasyon Kotaları
- **Desktop WebView'da Google AdSense YASAKTIR.** Masaüstü reklamları yalnızca kendi hafif sponsor/house ad sunucumuzdan (`ad_campaigns`), sessiz ve statik/hafif formatta gelir.
- Ready-Check ve Aktif Lobi ekranlarında **0 reklam**; Premium kullanıcılarda `<AdSlot>` **hiç render edilmez**.
- Bahis/kumar/kasa açma, boosting/hesap satışı/hile, alkol, tütün, +18 ve şüpheli kripto reklamları kesinlikle yasaktır.

### 3.5 Platform & Kalite Sınırları
- Masaüstü hedefi yalnızca **Windows 10/11 (64-bit)**; Rocket League çalışırken istemci hedef bütçesi **< %2 CPU, < 80 MB RAM**.
- Her kod değişikliği öncesi/sonrası ilgili TypeScript (`typecheck`, `lint`, `test`) ve Rust (`cargo fmt --check`, `cargo clippy`, `cargo test`) kontrolleri yeşil geçmelidir.
