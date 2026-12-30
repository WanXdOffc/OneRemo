# Reference Batch 01 — Technical Visual & Motion Specification

> **Source Directory:** `reference/` (6 MP4 reference videos)  
> **Extracted Assets:** `reference/_extracted/` (`*_grid.png`, `*_key_01..05.png`, `metadata_report.json`)  
> **Inspection Method:** 100% direct visual inspection of all 6 contact-sheet grids + all 30 full-resolution keyframes, paired with `ffprobe`, `librosa` (`audio_analyzer.py`), and `faster-whisper` (`lyrics_aligner.py`).

---

## 0. Ringkasan Cepat Batch 01 (6 Video)

| # | Nama File | Resolusi & Rasio | Durasi (60fps) | BPM / Drop | Gaya Visual Terdeteksi |
|---|---|---|---|---|---|
| 1 | `ssstik.io_1798587623978.mp4` | `576×720` (**4:5**) | `16.97s` (`1018f`) | `136.0 BPM` · drop `11.07s` (`664f`) | **Pastel-Pink Japanese Mograph Lyrics & Cutout Collage** (grid pink tipis, panah melengkung, censor-bar pink, morph huruf *nasty→fancy*, strip-slice Mona Lisa, prisma lensa pelangi) |
| 2 | `ssstik.io_1798587667301.mp4` | `576×576` (**1:1**) | `45.13s` (`2708f`) | `136.0 BPM` · drop `27.82s` (`1669f`) | **Multi-App 3D UI Storytelling Journey** (IG Notes/DM gelap, dialog iOS Reminder + Select Callout, Dark Map pin, bubble cyan 3D, iOS Calendar, Apple Notes gelap, kaligrafi glow + tangan, Spotify Desktop hijau + VHS glitch, komentar foto, lirik 3D starfield) |
| 3 | `ssstik.io_1798587729075.mp4` | `768×576` (**4:3**) | `20.92s` (`1255f`) | `112.3 BPM` · drop `6.55s` (`393f`) | **SoundCloud-Badge Playful Polaroid, IG Story/Feed & Chunky Comic Lyrics** (badge player oranye pojok kiri-atas, polaroid zoom, IG Story swipe blur, IG Post gelap, teks melingkar mengorbit cutout bulat, foto *page-curl*, tipografi kartun *outline* tebal) |
| 4 | `ssstik.io_1798587765161.mp4` | `576×1024` (**9:16**) | `36.03s` (`2162f`) | `129.2 BPM` · drop `25.63s` (`1538f`) | **Volumetric 3D Fluffy Cloud Typography + Heavenly Grecian Collage & Split-Screen JJ** (teks awan 3D di langit biru + skrip merah marun, padang bunga aster + mask awan polaroid, kolase pilar Yunani + merpati + daun monstera 3D parallax, split-screen 50/50 JJ) |
| 5 | `ssstik.io_1798587827472.mp4` | `1024×576` (**16:9**) | `36.03s` (`2162f`) | `117.5 BPM` · drop `6.62s` (`397f`) | **Mixed-Reality 3D Camera Journey: IG Profile/DM Macro + Taped Wall + Space Orbital Laser + Letter-Hole Mask** (tombol Follow IG biru makro, dinding plester tempelan kertas & paku pin, buku scrapbook terbuka, keyboard iOS + bubble biru 3D, flythrough orbit Bumi + sinar laser biru, foto mengintip di dalam lubang huruf `"O"` pada kata `"LOVE"`) |
| 6 | `ssstik.io_1798588175284.mp4` | `576×1024` (**9:16**) | `19.97s` (`1198f`) | `129.2 BPM` · drop `8.03s` (`482f`) | **Pastel-Mauve Doodle Frame + Spotify Now-Playing Bookends + Kawaii Sticker JJ** (layar Spotify ID gelap intro/outro, bingkai foto mauve berlapis di atas wallpaper doodle hitam-putih, lirik *die-cut* putih tebal masuk kanan-atas/kiri-bawah, doodle telinga kucing/blush di wajah, finale close-up halftone + stiker kamera/beruang/tanda seru melompat) |

---

## 1. Bedah Teknis Video 1 — `ssstik.io_1798587623978.mp4`

### Identitas & Durasi
- **Resolusi Asli / Rasio:** `576×720` @ `30fps` → target kanvas **`4:5` (`1080×1350` @ 60fps)**
- **Durasi:** `16.967s` (`1018 frames` @ 60fps) · Audio: **Ya**
- **Audio & Beat:** `136.0 BPM` · `36 beats` (interval rata-rata ~27 frames/beat) · `dropFrame = 664` (`11.07s`) · `sceneCuts = [0, 286, 556, 664, 824, 878]`
- **Lirik Terdeteksi (`faster-whisper` + inspeksi visual):** *"by the way / she moves / then she started dancin' / sexual_ romancin' / nasty / but she fancy / monalisa masterpiece / what's your NATIONALITY / i wonder if there's more / she's got my att-ent-ion"*

### Palet Warna Eksak (Hex) & Photo Treatment
- **Latar Kanvas:** `#FAFAFA` (putih bersih) dengan vignette tepi bawah abu-abu hangat `#7A7974` + dispersi prisma pelangi lembut (`#B9D8F2` / `#F8D49D` / `#E9B4C8`)
- **Garis Grid & Bentuk Geometri:** Hairline grid pink pastel `#E8B2C2` (`opacity: 0.45`), lingkaran raksasa lembut `#FADCE5` (`opacity: 0.55`)
- **Teks & Aksen Utama:** Rose magenta `#D9386A`, pink bubblegum `#EC729C`, marun gelap `#8F1D42`, censor-bar `#F35B85`, kotak aksen hitam mikro `#141418`
- **Photo Treatment:**
  - Karakter/subjek cutout dibuat **desaturated high-key monochrome** (`grayscale(0.85) brightness(1.08)`) dengan **bayangan siluet offset warna pink solid (`#F48FB1`, offset `dx=-18px, dy=12px`)** dan **censor bar persegi panjang pink menutupi mata**.
  - Foto *Mona Lisa* di-slice menjadi **3 strip horizontal** dengan tepi gelap dan swap kepala stiker animasi di atasnya.

### Tipografi & Font
- **Display Bold / Kinetic:** `Montserrat` (Black 900) / `Poppins` (ExtraBold 800) — **Sudah ada di `fonts.ts`**
- **Connector Italic / Editorial:** `Plus Jakarta Sans` Italic / `DM Sans` Italic — **Sudah ada di `fonts.ts`**
- **Micro HUD / Grid Syllables:** `Inter` Medium (`att ent ion`, `bmonrp`, `16:55`) — **Sudah ada di `fonts.ts`**
- **Font Baru Disarankan:** **`Kanit`** atau **`Rubik` Black Italic** (sudah ada `Rubik`, tambahkan weight Italic bila perlu).

### Bedah Kamera & Gerakan Frame-by-Frame
- **00:00–00:02.5 (`0–150f`):** Fade-in dari putih, kamera 3D halus sedikit miring (`rotateZ: -4° → 0°`), dua **panah melengkung pink** menggambar dengan `stroke-dashoffset` mengarah ke teks `"by the way"`.
- **00:02.5–00:05.9 (`150–354f`):** Zoom-in dinamis + *whip-slide* horizontal pada `"she moves"` (huruf tebal rapat) → cutout subjek melompat naik bersama bayangan siluet pink + garis lengkung sabit merah melesat membelah teks `"then she started"` → `"dancin'"` masuk miring dengan kurva `[0.16, 1, 0.3, 1]`.
- **00:05.9–00:09.2 (`354–552f`):** Kamera 3D tilt-pan melintasi grid pink (`rotateZ: +8° → 0°`) menuju `"sexual_"` + `"romancin'"` (blur-reveal) → **`"nasty"` bermorfosis huruf per huruf menjadi `"fancy"`** (huruf `n`, `a`, `s`, `t`, `y` bergeser/terpecah di tempat sambil `f`, `c` muncul + bar hitam mikro berkedip).
- **00:09.3–00:11.0 (`556–664f`):** Foto *Mona Lisa* masuk sebagai **3 potongan strip horizontal** yang bergeser dari kiri/kanan hingga menyatu → stiker wajah pop-in dengan spring elastis (`damping: 10, stiffness: 200`), label `"monalisa"` & `"masterpiece"`.
- **00:11.0–00:14.4 (`664–864f`):** `dropFrame` → garis pink memanjang menghubungkan `"what's ———— your"` → ledakan tipografi lebar penuh `"NATIONALITY"` di belakang cutout karakter dengan censor-bar pink → zoom-in cepat ke `"i wonder"` → close-up pastel glow `"more"`.
- **00:14.4–00:17.0 (`864–1018f`):** Zoom-out halus ke **3×3 hairline pink grid**, teks menyusut rapi per suku kata (`att / ent / ion`) di sel tengah, HUD sudut atas `bmonrp` & `16:55`.

### Elemen & Efek Spesifik
- **Prismatic Rainbow Lens Vignette Overlay** (dispersi warna spektrum lembut di sudut bawah/pinggir).
- **Per-Character Word Morph / Letter Swap** (`nasty` → `fancy`).
- **3-Strip Horizontal Photo Slice Reassembly**.
- **Eye Censor-Bar + Offset Pink Silhouette Shadow** pada cutout.
- **Drawn Curved SVG Arrows** & **3×3 Micro Grid Outro**.

---

## 2. Bedah Teknis Video 2 — `ssstik.io_1798587667301.mp4`

### Identitas & Durasi
- **Resolusi Asli / Rasio:** `576×576` @ `30fps` → target kanvas **`1:1` (`1080×1080` @ 60fps)**
- **Durasi:** `45.133s` (`2708 frames` @ 60fps) · Audio: **Ya**
- **Audio & Beat:** `136.0 BPM` · `97 beats` · `dropFrame = 1669` (`27.82s`) · `sceneCuts = [0, 272, 648, 796, 842, 1142, 1180, 1258, 1408, 2072, 2314, 2570]`
- **Lirik Terdeteksi:** *"Only in my darkest moments, I want to see you with your head wide open, empty in the ground / Gone without a sound, just another ride, growing at the end of town / Well this December, I'll remember, want you to see it when I do / god knows i do, i'm alright if you're alright, and i'm okay if you're okay, in this state / I'm living in / It's just a little bit"* (Ricky Montgomery — *This December*)

### Palet Warna Eksak (Hex) & Photo Treatment
- **IG Dark Mode / Apple Notes / Comment UI:** `#0B0C10` (hitam OLED), `#1C1E26` (kartu/bar input), teks `#F5F6F8`, subteks `#8A8F9E`
- **IG DM Sender Bubble:** Ungu-indigo `#5E54F3` → `#735CF6`
- **iOS Reminder Dialog:** Frosted light `#EFEFF4` (`rgba(242,242,247,0.94)`), tombol biru iOS `#007AFF`, seleksi teks `#3A3A3C`
- **Cyan 3D Speech Bubble Scene:** Latar putih bersih `#F7F8FA`, bubble cyan cerah `#5ADCE6`
- **iOS Calendar Scene:** Latar `#FFFFFF`, pil bulan aktif merah-pink `#F25C78`, grid abu `#E5E7EB`
- **Apple Notes Dark Mode:** Latar `#000000`, aksen emas-amber `#E5A93B` (`< Notes`, ikon checklist/kamera/pena)
- **Spotify Desktop Lyrics Scene:** Gradien hijau Spotify elektrik `#2ECC55` → `#49DF69` dengan bloom putih intens (`#FFFFFF`), top/bottom chrome `#121212`
- **Starfield Finale:** Hitam pekat `#050608` dengan teks putih glow kuat `#FFFFFF` + partikel salju/bintang bokeh
- **Photo Treatment:** Asli natural di dalam avatar bulat, kartu foto reply komentar, serta close-up tangan menyentuh kaligrafi glow di latar hitam.

### Tipografi & Font
- **iOS / Instagram / Notes UI:** `Inter` / `Plus Jakarta Sans` (pengganti SF Pro) — **Sudah ada di `fonts.ts`**
- **Spotify Lyrics:** `Montserrat` / `Plus Jakarta Sans` Bold — **Sudah ada di `fonts.ts`**
- **Kaligrafi Glow (`00:22–00:26`):** `Dancing Script` / `Satisfy` — **Sudah ada di `fonts.ts`** (namun untuk kaligrafi *flourish* lebih mewah disarankan tambah **`Great Vibes`** atau **`Alex Brush`**!)
- **Finale Glowing Condensed Caps (`I'M LIVING IN`, `IT'S JUST A LITTLE BIT`):** `Anton` / `Bebas Neue` — **Sudah ada di `fonts.ts`**

### Bedah Kamera & Gerakan Frame-by-Frame
- **00:00–00:04.5 (`0–272f`):** Kamera 3D makro miring (`rotateX: 16°, rotateZ: -9°`) meluncur pelan melewati bar `"Search or ask Meta AI"` ke gelembung **Instagram Notes** di atas avatar (`"Only in my"` → pan ke avatar sebelah `"darkest"`).
- **00:04.5–00:10.8 (`272–648f`):** Pan cepat ke input bar **IG DM** saat bubble ungu `"i wanna see"` terketik → **iOS Reminder Pop-Up** muncul di atas konteks menu IG (`Reply` / `Delete for you` / `Cancel sending`) → kamera zoom-in miring pada teks `"gone without a sound"` dengan pop-up iOS `Select | Select All`.
- **00:10.8–00:15.8 (`648–948f`):** Transisi *whip-pan* ke **Dark Map UI** (garis jalan biru gelap + pin lokasi + kartu pesan) → cut ke kanvas putih dengan **2 bubble speech cyan 3D** (`"growing at"`, `"of town"`) berayun dalam perspektif.
- **00:15.8–00:22.5 (`948–1350f`):** **iOS Calendar** scroll horizontal `October → November → December` (pil merah muncul) → cut ke **Apple Notes Dark Mode** (`01.42`, `< Notes`) mengetik kalimat `"want you to see it when i do / ooo ohh...."`.
- **00:22.5–00:27.0 (`1350–1620f`):** Layar hitam pekat, huruf kaligrafi glow putih muncul halus (`"Forever"`, `"My Girl"`) dengan siluet 2 tangan mendekat dari kiri & kanan (motion blur halus).
- **00:27.0–00:33.8 (`1620–2028f`):** **VHS Horizontal Scanline Glitch Tear** masuk tepat pada `dropFrame = 1669` → membuka **Spotify Desktop Player Lyrics** (latar hijau terang) dengan kamera 3D miring pan mengikuti lirik putih bercahaya yang scroll ke atas.
- **00:33.8–00:38.3 (`2028–2298f`):** Cut ke **TikTok/IG Comment Thread** (foto pasangan di dalam balasan komentar `eiiiina.4`, lalu `rapzzneedmilk · Creator` mengetik `"in this state"`).
- **00:38.3–00:45.1 (`2298–2708f`):** Kamera 3D berputar perlahan melalui **tipografi condensed putih bercahaya + partikel bintang/salju**, tiap huruf menyebar pada kedalaman Z berbeda (`"I'M LIVING IN"`, `"IT'S JUST A LITTLE BIT"`) → fade bersih ke watermark kecil tengah.

### Elemen & Efek Spesifik
- **Instagram Notes + Meta AI Search Bar Mockup**
- **Instagram DM Bubble + Action Menu + iOS Reminder Alert + `Select | Select All` Callout**
- **Dark Map Navigation Card Mockup**
- **iOS Calendar Month Scroller**
- **Spotify Desktop Full-Chrome Lyrics Window (Top Search + Bottom Transport Bar + Green Glow Gradient)**
- **VHS Horizontal Glitch Tear Transition**
- **TikTok/IG Comment Photo-Reply Thread UI**
- **3D Starfield Depth-Scattered Glowing Typography**

---

## 3. Bedah Teknis Video 3 — `ssstik.io_1798587729075.mp4`

### Identitas & Durasi
- **Resolusi Asli / Rasio:** `768×576` @ `30fps` → rasio **`4:3`** (adaptif ke `1:1` / `16:9` / `9:16`)
- **Durasi:** `20.921s` (`1255 frames` @ 60fps) · Audio: **Ya**
- **Audio & Beat:** `112.3 BPM` · `37 beats` · `dropFrame = 393` (`6.55s`) · `sceneCuts = [0, 198, 276, 338, 494, 534, 604, 678, 742, 844]`
- **Lirik Visual:** *"Beautiful" / "love your imperfections" / "angel" / "TOMORROW COMES" / "Goes Before You Know"* (Bazzi — *Beautiful*)

### Palet Warna Eksak (Hex) & Photo Treatment
- **Kanvas Utama:** Putih murni `#FFFFFF`
- **Persistent SoundCloud Player Badge:** Oranye-kuning `#F4A922`, kotak teks `#22242A`, teks `#FFFFFF`
- **IG Dark Post & Story Chrome:** `#111318`, ikon `#E5E7EB`, bar progres Story `#FFFFFF` (`opacity: 0.4 / 1.0`)
- **Comic Outline Lyrics:** Fill atas `#FFFFFF` + stroke hitam tebal `#1D1F23` (`6px`), fill bawah `#212328`
- **Photo Treatment:** Foto/klip asli natural dalam bingkai polaroid putih (`#F8F8F8`), bingkai merah miring (`#C73E4B`), cutout lingkaran, dan efek *page-curl* sudut terkelupas dengan bayangan lembut.

### Tipografi & Font
- **Player Badge & IG UI:** `Inter` / `Plus Jakarta Sans` — **Sudah ada di `fonts.ts`**
- **Circular Orbit Text (`angle.angle.angle`):** `Space Grotesk` / `Outfit` Medium — **Sudah ada di `fonts.ts`**
- **Polaroid Handwritten (`Angel`):** `Dancing Script` / `Caveat` — **Sudah ada di `fonts.ts`**
- **Chunky Playful Comic Outline (`TOMORROW COMES`, `Goes Before You Know`):** `Titan One` (sudah ada) — tetapi untuk gaya gelembung kartun lebih otentik disarankan tambah **`Luckiest Guy`** atau **`Chewy`** / **`Bubblegum Sans`**.

### Bedah Kamera & Gerakan Frame-by-Frame
- **00:00–00:03.3 (`0–198f`):** Foto persegi miring (`-3° → +4°`) di tengah kanvas putih melakukan zoom-in bertahap mengikuti ketukan beat (`112.3 BPM`) → *whip-zoom* masuk ke bingkai polaroid.
- **00:03.3–00:05.6 (`198–338f`):** Dua Polaroid melayang sejajar di atas meja gelap → kamera menembak zoom ekstrem masuk ke mata subjek.
- **00:05.6–00:08.3 (`338–494f`):** **IG Story Carousel** dengan *horizontal whip-pan + directional motion blur* (seolah menggeser antar Story secara cepat) → kartu berbingkai merah miring berayun dengan motion blur diagonal.
- **00:08.3–00:11.3 (`494–678f`):** 3 Polaroid bertumpuk di atas rumput hijau (zoom punch pada beat) → cut ke **IG Feed Post Dark Mode** (`147rb` likes, `1.807` comments, `275rb` shares) dengan animasi ketik caption `"love your imperfections"`.
- **00:11.3–00:14.1 (`678–844f`):** Masking lingkaran meluas dari tengah → **teks melingkar SVG `<textPath>`** (`angle.angle.angle`) berputar 360° mengelilingi lingkaran foto → **Radial Spin Blur Transition** (`00:13.6`)!
- **00:14.1–00:18.5 (`844–1110f`):** Foto muncul dengan efek **sudut kertas terkelupas (*page-curl*)** di kiri + teks kartun tebal `"TOMORROW COMES"` + bintang 4-ujung berputar di kanan → transisi pop huruf kecil tersebar (`G o e B e o`) yang menyatu dengan spring bounce menjadi `"Goes Before You Know"`.
- **00:18.5–00:20.9 (`1110–1255f`):** Zoom-out mulus kembali ke foto persegi di kanvas putih (loop sempurna dengan frame `00:00`).

### Elemen & Efek Spesifik
- **Persistent SoundCloud-Style Top-Left Mini Player Badge** (lingkaran oranye `||` + 2 label kotak gelap).
- **Instagram Story Carousel Viewer** (progress bars + swipe whip-blur) & **Instagram Feed Post Bar** (likes/comments/shares + caption typing).
- **Circular Orbiting Text Ring (`<textPath>` SVG)** mengelilingi foto bulat.
- **Radial Spin-Blur Transition** (`swirl_spin_blur`).
- **Page-Curl Photo Corner Effect** + **4-Point Hand-Drawn Sparkle Crosshair**.

---

## 4. Bedah Teknis Video 4 — `ssstik.io_1798587765161.mp4`

### Identitas & Durasi
- **Resolusi Asli / Rasio:** `576×1024` @ `30fps` → target kanvas **`9:16` (`1080×1920` @ 60fps)**
- **Durasi:** `36.033s` (`2162 frames` @ 60fps) · Audio: **Ya**
- **Audio & Beat:** `129.2 BPM` · `75 beats` · `dropFrame = 1538` (`25.63s`) · `sceneCuts = [0, 124, 598, 636, 698, 724, 754, 834, 862, 916, 946, 972, 1098, 1138, 1168, 1224, 1538, 1636, 1870, 1942, 1974, 2116]`
- **Lirik Visual:** *"Christy" / "I MISS U — Angelina Christy" / "YOU KNOW it's TRUE" / "What if I Call" / "Angelina — Love you — I miss you" / "TO MAKE my way to YOUR ghostt" / "Paid edit & buy preset link in bio"*

### Palet Warna Eksak (Hex) & Photo Treatment
- **Langit Cerah (Cloud Scenes):** Gradien langit biru cerah `#2F86D8` → `#7CC0F2` → `#D9EEFC`
- **Teks Awan 3D:** Highlight putih `#FFFFFF`, midtone `#E6ECF2`, shading bawah awan `#8B96A6` (memberi kesan volume 3D *fluffy*)
- **Aksen Skrip & CTA:** Merah marun/crimson `#8E1723`, oranye-emas `#E87A24` / `#E3A024`
- **Padang Rumput & Bunga Aster:** Hijau tua `#244512`, hijau rumput `#4C7A24`, kelopak aster putih `#F7F9F4`
- **Kolase Yunani Surgawi (`00:12.6–00:19.0`):** Pilar marmer `#D5DAE0`, daun palem kobalt `#1E3BA8`, daun monstera emas-zaitun `#9C8226`, kabut awan persik hangat `#DAB595`, merpati putih `#F4F7FA`
- **Photo Treatment:**
  - Intro: polaroid miring bersih dengan border putih.
  - Kolase surgawi: `StickerCutout` subjek tajam dengan kontur putih lembut + integrasi kabut awan di bagian pinggang ke bawah.
  - Split-screen JJ (`00:25–00:32`): foto/klip asli hangat sedikit *dreamy bloom*.

### Tipografi & Font
- **Teks Awan 3D Volumetric:** Memerlukan font ekstra-bulat super gemuk (`Modak` / `Titan One` sudah ada di `fonts.ts`, plus disarankan tambah **`Bagel Fat One`** atau **`Coiny`** agar tiap huruf membengkak seperti gumpalan awan!).
- **Skrip Merah Halus Berlapis (`Angelina`, `Christy`, `my way to`, `Love you`):** `Satisfy` / `Homemade Apple` (sudah ada) — untuk garis pena *fine signature* paling dekat disarankan tambah **`Mrs Saint Delafield`** atau **`Allura`** / **`Sacramento`**.
- **Giant Background Brush Script (`Angelina` di belakang subjek):** `Pacifico` / `Lobster` — **Sudah ada di `fonts.ts`**.
- **CTA Outro (`Paid edit`):** `Shrikhand` / `Fredoka` Bold — **Sudah ada di `fonts.ts`**.

### Bedah Kamera & Gerakan Frame-by-Frame
- **00:00–00:01.8 (`0–108f`):** Kartu player musik di atas padang bukit hijau + langit biru; kamera zoom-up melayang ke atas awan (transisi vertikal mulus dari bukit ke langit).
- **00:01.8–00:08.5 (`108–510f`):** Kamera melayang lembut di langit biru (`dreamy_float`, subtle continuous Z-push). Teks awan 3D **`"I / MISS / U"`** terbentuk dari gumpalan kabut awan, lalu skrip merah `"Angelina"` & `"Christy"` ditulis dengan efek *stroke-reveal* + bayangan jatuh lembut. Di `00:05.4`, huruf awan **bubar seperti asap/awan tertiup angin (`cloud_dissipate_morph`)** lalu mengembun lagi menjadi **`"YOU / KNOW / TRUE"`** + `"it's"`.
- **00:08.5–00:12.6 (`510–756f`):** Transisi *cloud-hole mask* membuka padang rumput bunga aster + 4 Polaroid berputar masuk + teks merah besar di balik awan → *whip-blur* cepat ke potret subjek.
- **00:12.6–00:19.0 (`756–1140f`):** **Panggung Kolase 3D Parallax 5-Lapis (Grecian Heaven Stage)**:
  - Layer Z=-400: Langit biru + awan lambat
  - Layer Z=-250: Pilar marmer Yunani kiri/kanan + teks brush putih raksasa `"Angelina"`
  - Layer Z=-120: Daun palem biru kobalt mekar dari belakang subjek
  - Layer Z=0: Subjek `StickerCutout` bernapas lembut mengikuti beat
  - Layer Z=+180 (foreground blur): Merpati putih terbang melintas, kabut persik di dasar, daun monstera emas & ranting hijau di sudut atas.
- **00:19.8–00:25.2 (`1188–1512f`):** Babak 2 teks awan (`"TO / MAKE / YOUR"` + `"my way to"` + `"ghostt"`) → *meadow cloud parting wipe* (rumput terbelah dua kiri-kanan membuka langit).
- **00:25.2–00:32.4 (`1512–1944f`):** Tepat di `dropFrame = 1538` → **Dual Horizontal 50/50 Split-Screen JJ**: panel atas & bawah bergoyang sinkron pada beat (`129.2 BPM`) dengan *beat zoom-punch*, kepala miring bergantian, dan transisi *cross-morph* mulus antar pose.
- **00:32.4–00:36.0 (`1944–2162f`):** Flash putih lembut membuka langit biru & bukit hijau dengan teks outro `"Paid edit / &buy preset / link in bio"`.

### Elemen & Efek Spesifik
- **Volumetric 3D Fluffy Cloud Typography Shader/SVG** (kombinasi font gemuk + berlapis `feTurbulence` + `feDisplacementMap` + `feSpecularLighting` / `feDropShadow` shading terang atas & gelap bawah + animasi *cloud puff dissipate/condense*).
- **Fine Signature Cursive Stroke-Reveal Overlay** (teks miring marun bertumpuk di atas teks awan dengan bayangan offset).
- **Meadow Cloud-Parting Mask Transition** (padang bunga aster terbelah dengan tepi berbentuk awan).
- **Grecian Heaven Multi-Plane 3D Parallax Collage** (pilar marmer + daun biru/emas + merpati terbang + kabut persik + ranting blur foreground).
- **Synced Dual-Horizontal 50/50 Split-Screen JJ**.

---

## 5. Bedah Teknis Video 5 — `ssstik.io_1798587827472.mp4`

### Identitas & Durasi
- **Resolusi Asli / Rasio:** `1024×576` @ `30fps` → target kanvas **`16:9` (`1920×1080` @ 60fps)**
- **Durasi:** `36.033s` (`2162 frames` @ 60fps) · Audio: **Ya**
- **Audio & Beat:** `117.5 BPM` · `69 beats` · `dropFrame = 397` (`6.62s`) · `sceneCuts = [0, 216, 268, 300, 446, 526, 628, 660, 814, 932, 1032, 1094, 1120, 1312, 1348, 1382, 1508, 1550, 1712, 1754, 2132]`
- **Lirik Terdeteksi:** *"Cause you know that baby I am / I'll follow you until you love me / Papa-paparazzi / Baby there's no other superstar you know that I'll be / Your papa-paparazzi / Promise I'll be kind / But I won't stop until that boy is mine / Baby you'll be famous, chase you down until you love me / Do you really LOVE..."* (Lady Gaga — *Paparazzi*)

### Palet Warna Eksak (Hex) & Photo Treatment
- **Instagram Profile / DM Dark Mode:** Latar `#0A0B0F`, kartu input `#1D2029`, tombol `Follow` & bubble kirim biru elektrik `#3E59F7` → `#4C64FF`, teks `#FFFFFF`, subteks `#9BA1B0`
- **Taped Plaster Wall & Scrapbook:** Dinding plester krem hangat `#D6CCC2`, kertas tempel putih gading `#F4EFEA`, teks hitam tinta `#181818`, selotip transparan `#E8DFD1` (`opacity: 0.65`), paku pin biru `#2563EB` & merah `#DC2626`
- **Space Orbital Earth Flythrough:** Ruang angkasa `#040711`, atmosfer Bumi biru bercahaya `#4F8BFF` → `#A5CCFF`, sinar laser putih-biru `#E8F3FF` dengan bloom `#3B82F6`, lampu kota malam emas `#F5C26B`
- **Letter-Hole Mask Bubble (`LOVE`):** Bubble abu gelap `#232730`, huruf putih raksasa `#FFFFFF` dengan foto mengintip di dalam lubang huruf `O`
- **Photo Treatment:** Natural & monochrome avatar pada UI IG, cetakan kertas matte + bayangan jatuh fisik di dinding/scrapbook, serta foto di-masking ke dalam kontur huruf (`clip-path` / SVG `<mask>`).

### Tipografi & Font
- **IG UI & Taped Wall Grotesque (`Baby,`, `Follow`, `LOVE`):** `Inter` / `Archivo Black` / `Montserrat` Black — **Sudah ada di `fonts.ts`**
- **Editorial Italic (`you`, `there`, `boy`, `Baby,` di ruang angkasa):** `Playfair Display` Italic / `Instrument Serif` Italic — **Sudah ada di `fonts.ts`**
- **Scrapbook Marker (`Papa-`, `know that I'll be`):** `Permanent Marker` / `Caveat` — **Sudah ada di `fonts.ts`**

### Bedah Kamera & Gerakan Frame-by-Frame
- **00:00–00:03.5 (`0–210f`):** Kamera 3D miring (`rotateY: -14°, rotateZ: +5°`) menampilkan lirik + *progress bar* horizontal di atas klip foto → **3D whip-pan + directional motion blur** menembus layar ponsel.
- **00:03.5–00:06.6 (`210–397f`):** **Macro 3D Instagram Profile Follow**: kamera makro miring meluncur di atas avatar & angka followers (`139 posts · 3.4M followers`), lalu **menghantam/klik tombol biru `"Follow"`** dengan *motion blur horizontal cepat* → cut ke kartu biru `"you"` bergaris bawah gelombang SVG.
- **00:07.0–00:13.8 (`420–828f`):** **3D Camera Flyover Taped Plaster Wall**: kamera 3D melompat antar tempelan kertas di dinding plester (foto + `"Papa-"` → whip-pan ke `"Baby,"` dengan catatan pin `"take 02"` → `"there"` / `"no"` dengan motion blur cepat pada setiap beat `117.5 BPM`!).
- **00:14.0–00:16.0 (`840–960f`):** Transisi *folder/book flip* ke **Open Physical Scrapbook** (terjepit binder clip logam) dengan lirik spidol hitam & foto-foto mini.
- **00:16.0–00:21.5 (`960–1290f`):** **Macro 3D IG DM + Live QWERTY Keyboard**: kamera makro ekstrem menyapu bubble biru (`"Your"`, `"papa-paparazzi"`) lalu turun ke **keyboard iOS gelap** (bar prediksi `I | The | You`) + kotak ketik dengan kursor biru berkedip (`"promise I'll b|"`).
- **00:21.5–00:29.5 (`1290–1770f`):** **Space Earth Horizon + Glowing Blue Laser Trace**: kamera terbang di atas lengkungan planet Bumi saat **berkas laser biru melesat di sepanjang garis cakrawala** menyalakan teks 3D miring (`"But I won't"`, `"boy"`, `"Baby,"`), lalu menukik cepat ke kota malam bercahaya (`"Chase"`).
- **00:30.5–00:36.0 (`1830–2162f`):** Cut ke **Dark Chat Bubble `"Do you really" / "LOVE"`** (foto subjek bergerak di dalam lubang huruf **`O`**!) → zoom-out cepat ke bingkai Polaroid miring + huruf raksasa `"PA"` di latar.

### Elemen & Efek Spesifik
- **Macro 3D Instagram Profile Screen** (avatar, stats counter, giant blue `Follow` button click animation).
- **Macro 3D Dark IG DM + Full iOS QWERTY Keyboard & Predictive Bar** dengan typing caret biru.
- **3D Taped Plaster Wall World Stage** (kertas tempel bertumpuk dengan selotip transparan & pushpin 3D, dijelajahi `<WorldCamera>` dengan velocity blur).
- **Space Earth Horizon + Animated Glowing Orbital Laser Beam** (SVG arc + `feGaussianBlur` + `stroke-dashoffset` beam).
- **Letter-Counter / Typographic Cutout Mask (`LOVE` → foto di dalam lubang huruf `O`)**.

---

## 6. Bedah Teknis Video 6 — `ssstik.io_1798588175284.mp4`

### Identitas & Durasi
- **Resolusi Asli / Rasio:** `576×1024` @ `30fps` → target kanvas **`9:16` (`1080×1920` @ 60fps)**
- **Durasi:** `19.967s` (`1198 frames` @ 60fps) · Audio: **Ya**
- **Audio & Beat:** `129.2 BPM` · `41 beats` · `dropFrame = 482` (`8.03s`) · `sceneCuts = [0, 740, 890, 1056]`
- **Lirik Visual:** *"DJ CHINA TIMUR — NizarSopann" / "CINA TIMUR" / "MULAI BAA SUARA" / "KATONG SAMA SAMA" / "BUAT RANGKUL" / "BAA SUDARA" / "UNTUK SATU INDONESIA" / "CARMEN"*

### Palet Warna Eksak (Hex) & Photo Treatment
- **Spotify Dark UI (Intro/Outro):** Latar plum-charcoal `#1C161A`, teks `#F5F2F4`, subteks `#A69CA3`, tombol Play putih `#FFFFFF`
- **Scrapbook Doodle Stage (`00:02–00:10.8`):**
  - Wallpaper doodle latar: putih gading `#F7F5F7` dengan tinta doodle hitam-plum `#231820`
  - Bingkai foto berlapis: ungu-mauve `#9E8599` (outer), hitam `#141013` (inner hairline), putih `#FFFFFF` (mat)
  - Sudut sobekan kertas gelap: plum tua `#2D1C26`
  - Teks lirik *die-cut*: isi `#2B1B24` + kontur stiker putih tebal `#FFFFFF` (`10px`) + bayangan lembut
- **Finale Crowded Sticker JJ (`00:10.9–00:18.9`):**
  - Huruf bawah `"CARMEN"` selang-seling mauve `#9E8599` & plum tua `#2D1C26` ber-outline putih
  - Stiker kawaii: putih `#FFFFFF` + garis tinta tebal `#2B1B24`, tanda seru/tanya mauve `#9A8194`
- **Photo Treatment:** Foto/klip asli hangat sedikit lembut dengan **overlay halftone titik halus (`#2D1C26`, opacity `0.22`)** pada babak finale + **doodle garis putih animasi di atas wajah** (telinga kucing, kumis, garis blush pipi, bintang berlian).

### Tipografi & Font
- **Spotify UI:** `Inter` / `Plus Jakarta Sans` — **Sudah ada di `fonts.ts`**
- **Die-Cut Chunky Block Lyrics (`CINA TIMUR`, `MULAI BAA SUARA`, `CARMEN`):** `Titan One` / `Rubik Mono One` / `Bungee` — **Sudah ada di `fonts.ts`** (disarankan tambah **`Lilita One`** agar bentuk bulat-tebal sangat mirip dengan font `CINA TIMUR` & `MULAI BAA SUARA`!).
- **White-Outlined Brush Script (`Carmen!`):** `Dancing Script` / `Pacifico` dengan double-stroke outline — **Sudah ada di `fonts.ts`**.

### Bedah Kamera & Gerakan Frame-by-Frame
- **00:00–00:01.9 (`0–114f`):** **Spotify Mobile Now-Playing Screen (Indonesia)** statis-halus (`MEMAINKAN DARI PENCARIAN`), lalu transisi *zoom-in* keluar dari cover art menuju bingkai mauve!
- **00:02.0–00:10.8 (`114–648f`):** **Steady Framed Portrait + Animated Doodle Wallpaper + Alternating Edge Die-Cut Lyrics**:
  - Bingkai foto mauve di tengah bergoyang mikro mengikuti beat `129.2 BPM` (`scale: 1.0 → 1.035`, `rotateZ: ±1.2°`).
  - Latar wallpaper doodle bergerak *stop-motion* (`12–15fps` wiggle/pan).
  - Setiap frasa lirik (`CINA TIMUR`, `MULAI BAA SUARA`, `KATONG SAMA SAMA`, `BUAT RANGKUL`, `BAA SUDARA`, `UNTUK SATU INDONESIA`) **meluncur masuk dengan spring elastis bergantian di sudut kiri-bawah & kanan-atas** menimpa tepi bingkai foto!
  - Doodle putih wajah (telinga kucing, kumis, blush, kilau) berkedip/berubah pose tiap 1–2 beat.
- **00:10.9–00:18.9 (`654–1134f`):** **Close-Up Halftone JJ + Bouncing Kawaii Sticker Collage**:
  - Cut penuh ke wajah subjek + *jagged torn-paper frame* atas-bawah + titik halftone halus.
  - Stiker di sekeliling bingkai (kamera retro, kucing berkacamata, beruang putih, tanda `!` & `?`) memantul kuat sinkron dengan beat drum (`scale` + `rotate` punch tiap beat!).
  - Teks `"CARMEN"` raksasa melompat di tepi bawah → di `00:14.9` ganti foto close-up ke-2 dengan tanda tangan `"Carmen"` berkontur putih.
- **00:18.9–00:20.0 (`1134–1198f`):** Zoom-out cepat kembali ke layar **Spotify Now-Playing** (penutup simetris dengan intro!).

### Elemen & Efek Spesifik
- **Spotify Mobile Full-Screen Now-Playing Card** (lokalisasi Bahasa Indonesia `"MEMAINKAN DARI PENCARIAN"`, cover art, `+` icon, transport bar, timestamp).
- **Animated Kawaii Doodle Wallpaper** (pola repetitif beruang/kucing/bintang/jam tangan bergoyang 15fps) + **Double-Border Mauve Frame** + **Jagged Torn-Paper Corner Frame**.
- **Alternating Corner Die-Cut Sticker Lyrics** (masuk bergantian kanan-atas & kiri-bawah dengan kontur putih tebal).
- **Face/Portrait Animated White Doodle Overlay** (telinga kucing, kumis, blush garis, sparkle).
- **Beat-Bouncing Kawaii Corner Stickers Pack** (kamera, kucing, beruang, `!` & `?`) + **Subtle Halftone Dot Overlay**.

---

## 7. Checklist Kekurangan Engine Saat Ini (Roadmap Pembangunan Prompt Berikutnya)

Berdasarkan audit langsung terhadap `packages/remotion/src/scenes/index.ts` (34 modul), `packages/remotion/src/typography/fonts.ts` (58 font), `packages/remotion/src/effects/` dan `shared/blueprint.schema.json`, berikut daftar pasti komponen baru yang **WAJIB dibangun** agar OneRemo mampu mereplikasi ke-6 gaya referensi di atas secara 100% natif:

### A. Scene Modules Baru (7 Modul)
1. **`VOLUMETRIC_CLOUD_TYPO_STAGE`** *(Video 4)*
   - Langit biru gradien berlapis + awan bergerak, teks awan 3D *fluffy* (SVG `feTurbulence` + `feDisplacementMap` + dual-tone top highlight/bottom shade + animasi *cloud puff morph/dissipate*), dan overlay skrip kursif halus bertumpuk di depannya.
2. **`HEAVENLY_PARALLAX_COLLAGE`** *(Video 4)*
   - Panggung `<WorldCamera>` 5-lapis kedalaman Z: langit + pilar marmer Yunani + brush script raksasa di belakang subjek + daun palem kobalt + `StickerCutout` subjek + foreground blur (merpati terbang, kabut persik bawah, daun monstera emas).
3. **`PASTEL_MOGRAPH_CUTOUT_LYRICS`** *(Video 1)*
   - Kanvas putih ber-grid pink pastel + lingkaran raksasa lembut + prisma lensa pelangi + panah SVG menggambar + cutout monochrome ber-bayangan siluet pink & censor-bar mata + 3-strip photo slice + 3×3 micro-grid outro.
4. **`SOCIAL_UI_MULTIAPP_STORY`** *(Video 2, 3, 5)*
   - Modul UI lintas-aplikasi 3D makro ber-`<WorldCamera>`: mendukung mode sub-layar `ig_notes_search`, `ig_profile_follow`, `ig_dm_keyboard` (lengkap dengan QWERTY keyboard + predictive bar + typing caret), `ios_reminder_dialog` (`Select | Select All`), `ig_story_carousel`, `ig_feed_post`, `tiktok_comment_photo_reply`, `ios_calendar_scroll`, dan `spotify_desktop_green_lyrics` / `spotify_mobile_now_playing` *(Video 6)*.
5. **`DOODLE_FRAME_STICKER_JJ`** *(Video 6)*
   - Bingkai foto double-border berwarna (mauve/pastel) di atas wallpaper doodle 15fps + sobekan sudut gelap + lirik *die-cut* putih tebal bergantian kanan-atas/kiri-bawah + stiker kawaii memantul pada beat (kamera, beruang, kucing, `!`/`?`) + doodle wajah putih.
6. **`TAPED_WALL_WORLD_JOURNEY`** *(Video 5)*
   - Dinding plester bertekstur dengan kertas cetak berselotip, pushpin 3D, catatan mini, dan buku scrapbook terbuka yang dijelajahi `<WorldCamera>` dengan velocity blur antar beat.
7. **`ORBITAL_SPACE_LASER_STAGE`** *(Video 5)*
   - Horizon lengkung planet Bumi di ruang angkasa dengan atmosfer biru bercahaya + berkas sinar laser SVG meluncur mengikuti lengkungan bumi memicu teks 3D miring dan dive ke kota malam.

### B. FX, Primitives & Overlays Baru (8 Komponen)
1. **`PrismaticRainbowVignette`** *(Video 1)* — dispersi cahaya prisma spektrum pelangi lembut di sudut bawah/pinggir (tambahan `GlobalOverlayLayer` / `lightLeak: "prismatic_rainbow"`).
2. **`CloudTextRenderer` (`textStyle: "fluffy_cloud"`)** *(Video 4)* — renderer teks awan 3D dengan `feTurbulence` + `feDisplacementMap` + highlight atas & bayangan bawah + animasi *cloud puff*.
3. **`PerCharWordMorph` (`animation: "letter_swap_morph"`)** *(Video 1)* — transisi huruf-per-huruf menyebar/bertukar dari kata A ke kata B (`nasty → fancy`).
4. **`CircularOrbitTextRing`** *(Video 3)* — SVG `<textPath>` melingkar berputar mengelilingi cutout foto bulat.
5. **`LetterHolePhotoMask`** *(Video 5)* — SVG `<mask>` / `clip-path` menampilkan foto/video di dalam kontur/lubang huruf raksasa (misal huruf `O` pada kata `"LOVE"`).
6. **`PageCurlPhotoCard`** *(Video 3)* — efek sudut kertas foto terkelupas dengan bayangan lengkung realistis.
7. **`PersistentPlayerBadgeOverlay`** *(Video 3)* — pill mini-player bergaya SoundCloud di sudut kiri-atas (lingkaran oranye `||` + judul + handle) sebagai opsi `GlobalOverlayLayer`.
8. **`KawaiiFaceDoodleOverlay` & `EyeCensorBar`** *(Video 1 & 6)* — SVG overlay telinga kucing/kumis/blush/sparkle animasi 15fps serta censor-bar horizontal pink/hitam untuk cutout.

### C. Transisi Baru (4 Transisi)
1. **`swirl_spin_blur`** *(Video 3, `00:13.6`)* — rotasi cepat + radial spin blur antar scene.
2. **`meadow_cloud_parting`** *(Video 4, `00:09.0` & `00:23.4`)* — mask berbentuk tepi awan membelah layar kiri-kanan membuka scene berikutnya.
3. **`vhs_scanline_glitch_tear`** *(Video 2, `00:27.0`)* — horizontal RGB scanline tear berat sebagai gerbang masuk scene drop/Spotify.
4. **`horizontal_strip_slice`** *(Video 1, `00:09.3`)* — 3–5 strip horizontal bergeser berlawanan arah menyatu menjadi foto/scene baru.

### D. Google Fonts Baru yang WAJIB Ditambahkan (`fonts.ts`, `schema.ts`, `blueprint.py`, `blueprint.schema.json`)
Saat ini `fonts.ts` memiliki **58 font** (termasuk `Montserrat`, `Poppins`, `Inter`, `Plus Jakarta Sans`, `Playfair Display`, `Instrument Serif`, `Dancing Script`, `Satisfy`, `Caveat`, `Permanent Marker`, `Titan One`, `Modak`, `Shrikhand`, `Fredoka`, `Anton`, `Bebas Neue`, `Bungee`). Tambahkan **6 font baru** ini agar presisi visual 100%:
1. **`Bagel Fat One`** — huruf super-gemuk membulat untuk **Volumetric 3D Fluffy Cloud Typography** *(Video 4)*.
2. **`Lilita One`** — display bulat-tebal sangat dekat dengan tipografi *die-cut* **`CINA TIMUR` / `MULAI BAA SUARA`** *(Video 6)*.
3. **`Luckiest Guy`** — font komik-kartun *playful* tebal untuk **`TOMORROW COMES` / `Goes Before You Know`** *(Video 3)*.
4. **`Allura`** (atau **`Great Vibes`**) — kaligrafi skrip *fine signature* elegan untuk **`Angelina Christy` / `Forever` / `My Girl`** *(Video 2 & 4)*.
5. **`Sacramento`** — tulisan tangan tipis melengkung (*monoline cursive*) untuk aksen catatan puitis di atas awan *(Video 4)*.
6. **`Kanit`** — sans-serif modern tegas dengan bobot ExtraBold/Italic tajam untuk tipografi mograph Jepang/editorial *(Video 1)*.
