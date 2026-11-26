# AGENTS.md — AI Oturum ve Geliştirme Protokolü

Bu protokol, bu çalışma alanında görev alan **her AI ajanı / modeli** için zorunlu çalışma akışını belirler.

---

## 1. Zorunlu Oturum Başlangıç Protokolü (Her Yeni Oturumda)

Herhangi bir dosya oluşturmadan, kod yazmadan veya teknik karar vermeden **ÖNCE** aşağıdaki 3 dosyayı **tam bu sırayla** oku:

1. **`HANDOFF.md`** — Projenin güncel durumu, çalışan/placeholder bileşenler, bilinen sorunlar ve sıradaki öncelikli görev.
2. **`AGENTS.md`** — Oturum kuralları, commit protokolü ve context hygiene standartları.
3. **`GEMINI.md`** — Proje anayasası (WCAG AA, SIFIR sahte veri, EAC/Epic/KVKK güvenlik ve maliyet sınırları).

> **Ek Referanslar (İhtiyaç Anında Oku):**
> - Detaylı teknik mimari, DB şeması ve 4 fazlı yol haritası için: `IMPLEMENTATION_PLAN.md`
> - Görsel faz akışı için: `ROADMAP_FLOW.svg`
> - UI/Tasarım işlerinde: `.agents/skills/ui-ux-pro-max/SKILL.md`, `design-system/SKILL.md`, `ui-styling/SKILL.md`
> - Güvenlik/Auth/Ban/API/CI işlerinde: `.agents/skills/devsecops/SKILL.md`, `api-security-automation/SKILL.md`, `cybersecurity-partner/SKILL.md`

---

## 2. Çalışma Disiplini & Doğrulama Kuralları

1. **Kilitli Kararları Tekrar Sorma:** `HANDOFF.md` → `Decisions Locked` ve `IMPLEMENTATION_PLAN.md` içinde kilitlenmiş kararları (stack, Epic uyumu, HWID kuralı, Windows-only, i18n vb.) yeniden sorgulama; doğrudan uygula.
2. **Sıfır Sahte Veri Denetimi:** Her yeni UI ekranı eklediğinde backend bağlı değilse yalnızca **Ghost Loader / Skeleton Placeholder** kullan ve bunu `HANDOFF.md` → `Current State` & `Known Issues / Fake Data` altına yaz.
3. **Değişiklik Sonrası Doğrulama:** Kod yazılan her oturumda etkilenen paketlerde `typecheck`, `lint`, `test` (ve Rust tarafında `cargo clippy`, `cargo test`) çalıştırılmadan görev tamamlandı sayılmaz.
4. **Kullanıcı Manuel Test & Görsel Önizleme Kuralı:** Kullanıcının manuel olarak test etmesi gereken bir adım olduğunda veya masaüstü uygulaması (`apps/desktop`) / web sitesi (`apps/web`) görsel olarak incelenebilir yeni bir kilometre taşına ulaştığında, kullanıcıya **mutlaka haber ver ve adım adım nasıl açıp test edeceğini tarif et**.
5. **Faz Geçişinde Karmaşıklık & Model Seviyesi Tavsiyesi:** Her yeni faza geçmeden önce, o fazın teknik karmaşıklığını ve güvenlik/ürün kritiklik seviyesini belirtip **Medium / High / Extreme** arasında somut model seviyesi tavsiyesi ver.

---

## 3. Zorunlu Oturum Bitiş & Commit Protokolü

Her anlamlı görev, kilometre taşı veya oturum bitiminde aşağıdaki 2 adımı **eksiksiz** uygula:

1. **`HANDOFF.md` Güncellemesi (Zorunlu):**
   - `Current State (Working vs Placeholder)` tablosunu gerçek duruma göre güncelle.
   - Yeni eklenen geçici placeholder/bilinen sorunları `Known Issues / Fake Data` altına yaz; çözülenleri kaldır.
   - `Next Up (Öncelik Sırası)` listesini bir sonraki oturumun tam kalacağı yerden başlaması için güncelle.
   - `Session Log` bölümüne tarih (`YYYY-MM-DD`), yapılan iş özeti ve doğrulama sonucunu ekle.
2. **Git Commit & Otomatik Push Kuralı:**
   - Her anlamlı kilometre taşı ve oturum sonunda tüm doğrulamalar (`typecheck`, `lint`, `test`, Rust `clippy`/`test`) yeşil geçtikten sonra değişen tüm kodlar **+ güncellenmiş `HANDOFF.md`** dosyası birlikte net bir commit mesajıyla (`feat(phase-1.3): ...` / `docs(handoff): ...`) commit edilir ve **`git push origin main` ile otomatik olarak GitHub (`origin`) reposuna gönderilir**.

---

## 4. Context Hygiene (Bağlam Hijyeni) Kuralı

Model performansının düşmesini ve bağlam kirliliğini önlemek için şu durumlarda kullanıcıyı **proaktif olarak uyar**:

- **Konu / Katman Değişimi:** Farklı bir mühendislik katmanına geçilirken (ör. Planlama → Monorepo Kurulumu, Rust `boxcars` Worker → Next.js Admin UI, Faz 1 → Faz 2).
- **Sohbet Uzaması:** Sohbet uzun bir dizi düzenleme/hata ayıklama turunu geçtiğinde veya bağlam penceresi dolmaya yaklaştığında.
- **Önerilecek Aksiyon:** Önce `HANDOFF.md` dosyasını güncelleyip commit et, ardından kullanıcıya **`/compact`** komutunu kullanmasını veya **yeni bir sohbet açıp `"HANDOFF.md dosyasını oku ve Next Up'tan devam et"`** demesini öner.
