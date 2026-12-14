# RLRC — Gemini Reklam Videosu Üretim Prompt Paketi

Bu dosya, **RLRC** rekabetçi masaüstü platformunun tanıtım/lansman videosunu **Gemini (Veo video üretimi veya Gemini video senaryo/prodüksiyon akışı)** ile oluşturmak için doğrudan kopyala-yapıştır yapılabilecek şekilde hazırlanmıştır.

> **Telif & Marka Güvenliği (`GEMINI.md` Uyumu):** Tüm promptlar kasıtlı olarak **%100 IP-güvenli** tasarlanmıştır. Hiçbir sahnede Epic Games / Psyonix resmi logoları, tescilli oyun arabaları, resmi arena tasarımları veya tescilli marka terimleri yer almaz. Görsel dil, doğrudan RLRC'nin kendi **"Obsidian Matte Glass / Precision Pro"** arayüz kimliğine (`#111113` mat karbon yüzey, `1px` hairline cam çerçeveler, `#ECECEC` monokrom aksiyonlar, `#7C98B3` çelik mavi, `#C89D66` mat amber, `#6B9E78` doğrulama yeşili) dayanır.

---

## Nasıl Kullanılır?

1. **Tek Parça Hızlı Video (8–15 sn Teaser / Sosyal Medya):** Aşağıdaki **Bölüm 1 — Tek Parça Master Prompt (EN)** bloğunu doğrudan Gemini video aracına yapıştırın. *(Video üretim modelleri İngilizce sinematik yönetmenlik terimlerinde daha keskin ve tutarlı sonuç verir; Türkçe alternatif Bölüm 2'dedir.)*
2. **48 Saniyelik Tam Lansman Filmi (Önerilen):** **Bölüm 3**'teki 6 adet 8 saniyelik sahne promptunu Gemini/Veo'da ayrı ayrı üretip kurgu programında (CapCut / Premiere / DaVinci) **Bölüm 4**'teki seslendirme ve ses tasarımıyla birleştirin.

---

## Bölüm 1 — Tek Parça Master Prompt (İngilizce — Gemini / Veo İçin Önerilen)

```text
Create a high-end, ultra-clean 16:9 esports software promotional video for "RLRC", a next-generation competitive PC matchmaking and verification desktop platform for Windows.

VISUAL STYLE & ART DIRECTION ("Precision Pro — Obsidian Matte Glass"):
- Aesthetic inspired by Linear, FACEIT Pro, and precision Swiss industrial design.
- Color palette: Deep matte obsidian (#111113) and dark carbon (#18181C) surfaces, crisp 1px translucent hairline glass borders, monochrome off-white (#ECECEC) primary typography and buttons, subtle low-saturation accents in steel blue (#7C98B3), muted amber (#C89D66), and verification sage green (#6B9E78).
- Typography: Clean geometric sans-serif (Space Grotesk / Inter) and sharp monospace numbers (JetBrains Mono) for Elo, ping, and countdowns.
- Lighting: Architectural, directional studio rim lighting on dark matte glass panels, subtle depth-of-field parallax, smooth 60fps micro-animations. NO chaotic neon glow storms, NO rainbow gradients, NO childish cartoon effects, NO emojis.

SEQUENCE & PACING (Fast, disciplined, high-trust esports cadence):
1. Opening Hook: Pitch-black matte screen. A sharp geometric white monogram "RLRC" cuts in with a crisp metallic shutter sound and hairline light sweep. On-screen text: "FAIR COMPETITION. ZERO COMPROMISE."
2. Desktop Client Showcase: Smooth 3D orthographic camera glide over a sleek dark-mode Windows desktop esports client (4-zone lobby layout: slim icon rail, vertical party cards for 2v2/3v3 Solo & Duo Queue, live regional ping "18 ms", and a right-side friends dock). A clean monochrome button "FIND MATCH" clicks, immediately triggering a razor-sharp circular Ready-Check countdown ring with a subtle pulse.
3. EAC-Safe Deep Verification Visual: Transition through a translucent glass layer showing abstract 30Hz telemetry waveforms and binary hash blocks aligning perfectly into a clean sage-green badge: "30Hz REPLAY VERIFIED — ZERO MEMORY INJECTION".
4. Anti-Smurf & Hardware Shield: Five sleek interlocking geometric hardware lock rings (representing 5-component TPM/HWID protection) snap together cleanly, deflecting a red-tinted glitch wave into a muted crimson "BLOCKED" indicator. On-screen text: "ANTI-SMURF. HWID PROTECTED."
5. Competitive Progression & Closing CTA: A minimalist Elo rating scale smoothly climbs from Level 1 to Level 10 Challenger, transitioning to a clean hero end-card featuring the bold geometric "RLRC" wordmark, subtitle "COMPETITIVE PC MATCHMAKING — FREE TO COMPETE — WINDOWS 10/11", and tiny subtle legal footer text at the bottom edge.

CAMERA & MOTION:
- Smooth macro dolly-ins, crisp 15-degree isometric UI floating planes, tight whip-cuts synced to rhythmic deep sub-bass pulses. Ultra-sharp 4K clarity, zero text distortion.

NEGATIVE CONSTRAINTS:
- Do NOT include any copyrighted video game cars, soccer balls, stadiums, third-party game logos, or trademarked esports emblems.
- Do NOT use oversaturated cyberpunk neon pink/cyan glows, lens flare spam, cluttered UI, or emojis.
```

---

## Bölüm 2 — Tek Parça Master Prompt (Türkçe Alternatif)

```text
Windows PC oyuncuları için geliştirilen yeni nesil rekabetçi eşleştirme ve doğrulama masaüstü platformu "RLRC" için üst düzey, sinematik ve ultra temiz 16:9 e-spor yazılım tanıtım videosu oluştur.

GÖRSEL DİL VE SANAT YÖNETİMİ ("Precision Pro — Obsidian Matte Glass"):
- Linear, FACEIT Pro ve İsviçre endüstriyel tasarım hassasiyetinden ilham alan soğuk, ciddi ve profesyonel estetik.
- Renk paleti: Mat obsidyen (#111113) ve koyu karbon (#18181C) yüzeyler, 1px inceliğinde şeffaf cam kenarlıklar, monokrom kırık beyaz (#ECECEC) tipografi ve aksiyon butonları; düşük doygunluklu çelik mavi (#7C98B3), mat amber (#C89D66) ve doğrulama yeşili (#6B9E78) vurgular.
- Tipografi: Keskin geometrik başlıklar ve Elo, ping, geri sayım için monospace rakamlar.
- Işık: Koyu mat cam paneller üzerinde mimari stüdyo kenar ışıkları, pürüzsüz 60fps mikro animasyonlar. Aşırı neon parlama, gökkuşağı gradient, çizgi film efekti veya emoji KESİNLİKLE YOK.

SAHNE AKIŞI:
1. Açılış: Mat siyah ekranda keskin bir ışık çizgisiyle geometrik beyaz "RLRC" monogramı belirir. Ekranda: "ADİL REKABET. SIFIR TAVİZ."
2. Masaüstü İstemcisi: 4 bölgeli koyu tema Windows masaüstü istemcisi üzerinde 15 derece açılı sinematik kamera kayışı (2v2/3v3 Solo & Duo parti kartları, canlı ping "18 ms", sağda arkadaş listesi). "FIND MATCH" butonuna tıklanır ve keskin bir Ready-Check geri sayım halkası açılır.
3. EAC-Güvenli Derin Doğrulama: Şeffaf cam katmandan geçerek 30Hz telemetri veri dalgalarının ve SHA-256 doğrulama bloklarının eşleşmesi; mat yeşil mühür: "30Hz REPLAY VERIFIED — ZERO MEMORY INJECTION".
4. Anti-Smurf & Donanım Kalkanı: 5 bileşenli donanım/TPM kilit halkalarının kilitlenerek kırmızı bir sızma dalgasını engellemesi. Ekranda: "ANTI-SMURF. HWID KORUMALI."
5. Level 1–10 Yükseliş ve Kapanış: Minimalist OpenSkill Elo göstergesinin Level 1'den Level 10 Challenger'a çıkışı; finalde temiz "RLRC" logosu, "ÜCRETSİZ REKABET — WINDOWS 10/11 PC" alt başlığı ve alt kenarda ince yasal feragatname.

YASAKLAR:
- Hiçbir telifli oyun arabası, stadyum, top veya üçüncü taraf oyun/yayıncı logosu kullanma.
- Aşırı neon cyberpunk parlaması, karmaşık grafikler veya emoji kullanma.
```

---

## Bölüm 3 — 48 Saniyelik Tam Lansman Filmi (6 Adet 8 Saniyelik Veo / Gemini Sahnesi)

Her sahneyi ayrı ayrı üretip kurguda birleştirmek, Gemini/Veo'da en yüksek tipografi ve görsel tutarlılığını verir.

### Sahne 1 (00:00–00:08) — Açılış & Marka Kimliği
```text
Cinematic 4K 16:9 tech commercial opener, 8 seconds. Pitch-black matte carbon surface (#111113) with ultra-thin architectural hairline light lines sweeping horizontally. The minimalist geometric off-white typography "RLRC" emerges cleanly from subtle frosted obsidian glass with razor-sharp focus and calm authority. Subtle metallic pulse lighting, zero neon clutter, Swiss industrial precision aesthetic. Clean, crisp subtitle fades in below: "BUILT FOR REAL COMPETITION."
```

### Sahne 2 (00:08–00:16) — `100vh` Masaüstü İstemcisi, Parti & Ready-Check
```text
Cinematic 4K 16:9 UI motion showcase, 8 seconds. Smooth isometric camera glide across a sleek dark obsidian glass Windows desktop esports app (#111113 background, 1px hairline borders, monochrome #ECECEC controls). Two vertical player party cards lock into a 2v2 queue with crisp monospace ping readout "18 ms" in muted steel blue (#7C98B3). A monochrome "FIND MATCH" button depresses smoothly; the entire screen shifts cleanly into a high-contrast circular Ready-Check countdown ring ticking down with calm tactical precision. Zero neon glow, ultra-sharp glass UI.
```

### Sahne 3 (00:16–00:24) — EAC-Güvenli 30Hz `.replay` Doğrulama Motoru
```text
Cinematic 4K 16:9 abstract engineering visualization, 8 seconds. Camera pushes through translucent matte dark glass layers showing clean white 30Hz waveform telemetry streams and structured binary data packets locking into place in real time. A dual-layer check bar scans header data against network frames and turns muted sage green (#6B9E78) with a crisp geometric checkmark. Minimalist monospace HUD text appears: "30Hz FRAME VERIFIED" and "ZERO MEMORY INJECTION". Calm, authoritative, high-trust technical aesthetic.
```

### Sahne 4 (00:24–00:32) — 5-Bileşenli HWID/TPM & Anti-Smurf Kalkanı
```text
Cinematic 4K 16:9 cybersecurity motion graphics, 8 seconds. Five precision-machined dark carbon concentric rings engraved with subtle hairline ticks rotate smoothly and lock tightly around a central obsidian core, representing multi-component hardware verification. A distorted muted crimson interference wave (#C97064) hits the outer shield and cleanly dissipates on impact without penetrating. Crisp off-white geometric text slides in: "5-COMPONENT HWID SHIELD. ANTI-SMURF GATE." Minimalist lighting, no cyberpunk clichés.
```

### Sahne 5 (00:32–00:40) — OpenSkill Level 1–10, Sıfır Kayıtlı Takım Sesi & Ödüllü Sezonlar
```text
Cinematic 4K 16:9 esports progression showcase, 8 seconds. A clean horizontal dark glass dashboard glides past the camera: on the left, a minimalist monospace OpenSkill Elo counter climbs smoothly with tabular numerals toward "LEVEL 10 — CHALLENGER" highlighted in muted warm amber (#C89D66); on the right, a subtle encrypted team voice waveform pulses cleanly with a small lock icon labeled "ZERO VOICE RECORDING". Sleek, quiet luxury esports UI design, ultra-clean depth of field.
```

### Sahne 6 (00:40–00:48) — Kapanış & Harekete Geçirici Mesaj (CTA)
```text
Cinematic 4K 16:9 commercial end-card, 8 seconds. Smooth pull-back from frosted obsidian glass panels into a calm matte charcoal studio space (#111113). The bold geometric off-white wordmark "RLRC" locks dead-center with a crisp hairline horizontal rule underneath. Clean typography fades in below: "FREE TO COMPETE. WINDOWS 10/11 PC." followed by "JOIN THE CLOSED BETA". At the very bottom edge, ultra-clean tiny subtle muted grey disclaimer line. Final frame holds steady for 2 seconds.
```

---

## Bölüm 4 — Seslendirme (Voiceover) & Ses Tasarımı Rehberi

### Müzik & Ses Tasarımı (SFX)
- **Müzik Tarzı:** Minimal Dark Electronic / Industrial Precision (118–124 BPM). Gürültülü dubstep veya ucuz EDM drop yerine derin, kontrollü sub-bass vuruşları, temiz analog synth pulse ve yüksek gerilimli sakin bir ritim.
- **SFX Dokunuşları:**
  - `00:00`: Keskin kamera obtüratörü / mat metal kilit sesi.
  - `00:12`: Yumuşak mekanik UI tıkı + temiz, tiz olmayan Ready-Check nabız sesi.
  - `00:20`: Düşük frekanslı tarama ve temiz doğrulama onay tonu.
  - `00:28`: Ağır mekanik kilit kapanma sesi (5 bileşenli HWID).
  - `00:42`: Derin sub-bass final darbesi ve temiz sessizlik.

### Türkçe Seslendirme Metni (48 Saniye — Sakin, Ciddi, Otoriter Ton)
- **00:00–00:08:** *"Rekabet, şansa bırakılamaz."*
- **00:08–00:16:** *"RLRC ile tanış. 2v2 ve 3v3 için sıfırdan tasarlanmış, yüksek hassasiyetli PC masaüstü istemcisi."*
- **00:16–00:24:** *"Oyun belleğine sıfır müdahale. Her maç, 30Hz ağ kareleriyle sunucu tarafında derinlemesine doğrulanır."*
- **00:24–00:32:** *"Beş bileşenli donanım koruması ve akıllı anti-smurf kapısıyla adil olmayanlara yer yok."*
- **00:32–00:40:** *"Saf galibiyet odaklı OpenSkill derecelendirmesi, sıfır ses kayıtlı takım iletişimi ve herkese ücretsiz ödüllü sezonlar."*
- **00:40–00:48:** *"RLRC. Adil rekabet, sıfır taviz."*

### İngilizce Seslendirme Metni (48 Seconds — Calm, Authoritative Tone)
- **00:00–00:08:** *"Real competition leaves nothing to chance."*
- **00:08–00:16:** *"Meet RLRC. A precision-engineered PC desktop client built for 2v2 and 3v3 ranked play."*
- **00:16–00:24:** *"Zero memory injection. Every match is verified server-side down to the 30Hz network frames."*
- **00:24–00:32:** *"Backed by five-component hardware protection and a strict anti-smurf gate."*
- **00:32–00:40:** *"Pure win-loss OpenSkill ratings, zero-recording team voice, and free-to-compete seasonal rewards."*
- **00:40–00:48:** *"RLRC. Fair competition. Zero compromise."*

---

## Bölüm 5 — Yayın Öncesi Yasal Feragatname (Alt Yazı / Açıklama Metni)

Video açıklamasında ve kapanış ekranının alt kenarında şu metnin yer alması önerilir:

- **TR:** `RLRC bağımsız bir topluluk platformudur; Epic Games, Inc. veya bağlı kuruluşları ile ilişkili değildir ve onlar tarafından desteklenmemektedir.`
- **EN:** `RLRC is an independent community platform and is not affiliated with, endorsed, or sponsored by Epic Games, Inc. or its subsidiaries.`
