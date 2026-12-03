# Spesifikasi Desain Animasi: Descending Fluid Smoke Plume

> **Ruang Lingkup Dokumen:** Dokumen ini **khusus menjelaskan desain, fisika gerakan, pemecahan *frame-by-frame*, dan spesifikasi teknis efek animasi asap cair menurun** pada latar belakang *Hero Section*.
>
> **Aturan Warna & Styling Global:** Seluruh nilai warna (*hex/rgb/hsl*), latar belakang dasar, *border*, *typography*, dan *breakpoint* **WAJIB mengikuti token yang terdefinisi pada file `design.md` di direktori proyek**. Jangan menyalin warna merah muda/krem dari video referensi; gunakan semata-mata **struktur gerakan, volume, pencahayaan, dan fisika asapnya**.

---

## 1. Karakteristik & Anatomi Visual Gaya Asap

Efek pada video referensi bukan sekadar kabut CSS *radial-gradient* datar atau partikel lingkaran biasa, melainkan simulasi **Fluid Ink-in-Water / Volumetric Smoke Plume** (tinta pekat atau asap tebal yang dijatuhkan dari atas ke dalam medium cairan gelap dengan viskositas sedang).

### 1.1 Ciri Visual Utama
1. **Arah & Titik Sumber (*Origin*):**
   - Muncul dari tepi atas (*top edge*, di balik area navigasi) pada rentang horizontal `x: 45% - 80%` (tengah-kanan), bukan tepat di tengah simetris.
   - Bergerak dominan **vertikal ke bawah** (*gravity-driven plunge*), lalu melambat dan mengembang ke samping secara organik.
2. **Struktur Gulungan (*Billowing & Vortex Curls*):**
   - Bagian ujung depan (*leading head*) membentuk kubah bulat menyerupai kembang kol atau kepala jamur terbalik (*Rayleigh-Taylor instability*).
   - Tepi kanan dan kiri membentuk lipatan menggulung ke arah luar-atas (*Kelvin-Helmholtz shear curls*) akibat gesekan dengan medium di sekitarnya.
3. **Kedalaman Volumetrik 3D (*Sculptural Chiaroscuro*):**
   - Asap memiliki **kontras terang-gelap internal** (*self-shadowing*): puncak lipatan tampak terang/berkilau, sementara celah lipatan bagian dalam tampak lebih gelap dan pekat.
   - Tepi luar asap (*outer silhouette*) halus berbulu (*feathered wisps*), sedangkan lipatan internal memiliki batas tekstur yang cukup tegas namun lembut (*silky folds*).
4. **Komposisi Multi-Lapisan (*Multi-Stream Marbling*):**
   - **Stream 1 (Primary Plume):** Aliran utama yang turun pertama kali di `00:00.0`, membentuk massa inti yang lebar dan dominan.
   - **Stream 2 (Secondary Accent Plume):** Aliran kedua yang menyusul masuk pada `00:02.0` dari pojok kanan atas (`x: 72% - 98%`), meluncur di sisi kanan lalu melilit (*marbling*) di atas massa Stream 1 sehingga menciptakan gradasi dua nada yang hidup.
   - **Stream 3 (Trailing Mist / Wisps):** Kabut tipis beropasitas rendah (`10% - 25%`) yang terlepas di sisi kiri (`x: 15% - 40%`), menjaga agar area teks kiri tetap bersih dan mudah dibaca.
5. **Ruang Negatif Terjaga (*Negative Space Framing*):**
   - Sisi kiri penuh (`x: 0% - 30%`), pojok kiri bawah (`x: 0% - 48%`, `y: 65% - 100%`), dan sebagian kecil pojok kanan bawah tetap gelap/tenang sebagai zona kontras bagi konten di atasnya.

---

## 2. Pemetaan Token Warna (Mengacu ke `design.md`)

Implementasi **wajib** mengambil warna dari `design.md` di direktori proyek menggunakan pemetaan peran visual berikut:

| Peran Layer Asap | Referensi Token di `design.md` | Fungsi Visual & Opasitas |
|---|---|---|
| **Canvas Dasar (*Void*)** | `Hero Base / Dark Background Token` | Medium gelap tempat asap jatuh (opasitas `100%`). |
| **Stream 1 — Core Pigment** | `Primary Brand Color` | Warna tubuh utama gumpalan asap primer (opasitas inti `75% - 90%`). |
| **Stream 1 — Shadow Fold** | `Primary Dark / Deep Shade Token` | Warna bayangan dalam lipatan asap untuk efek volume 3D (`blend: multiply` / darkening internal). |
| **Stream 2 — Highlight Plume** | `Secondary / Accent Light Token` | Aliran asap kedua dari kanan atas (`00:02.0+`) yang memberi kilau dan efek *marbling* (`opasitas 65% - 85%`). |
| **Rim Light / Crest** | `Surface Light / Highlight Token` | Sorotan tipis pada punggung gulungan terluar agar asap tampak seperti awan padat, bukan blok warna datar. |
| **Trailing Mist (Kiri)** | `Primary Brand Color` (desaturated) | Kabut halus di belakang area teks (`opasitas 10% - 22%`, blur lebih tinggi). |
| **Readability Scrim** | `Hero Base` -> `transparent` | Gradasi pelindung tipis di sisi kiri (`0% - 45%`) agar keterbacaan teks tetap memenuhi standar kontras `design.md`. |

---

## 3. Pemecahan Video Frame-by-Frame (`00:00.0` – `00:08.5`)

Durasi siklus penuh pada referensi adalah **8.5 detik** yang terbagi menjadi **4 fase fisika**: *Ignition/Entry* (`0.0s - 1.5s`), *Dual-Stream Cascade* (`2.0s - 4.0s`), *Viscous Deceleration & Marbling* (`4.5s - 6.5s`), dan *Ambient Drift / Loop Ready* (`7.0s - 8.5s`).

| Frame | Timestamp | Jangkauan Vertikal (`y`) | Jangkauan Horizontal (`x`) | Dinamika Fisika & Detail Visual per Frame |
|---|---|---|---|---|
| **F01** | `00:00.0` | `0% - 15%` | `42% - 72%` | **Entry Tip:** Kanvas 85% masih gelap. Ujung kepala *Stream 1* baru menyembul halus dari batas atas di belakang navbar. Tepi sangat lembut (*soft fade-in*), tekstur lipatan mulai terbentuk. |
| **F02** | `00:00.5` | `0% - 36%` | `28% - 84%` | **Initial Plunge (Kecepatan Tertinggi):** *Stream 1* meluncur cepat ke bawah membentuk kepala jamur terbalik dengan 3–4 lobus menggembung. Muncul sorotan terang di bagian puncak gulungan dan bayangan pekat di rongga tengah. |
| **F03** | `00:01.0` | `0% - 48%` | `22% - 85%` | **Lateral Bloom:** Lobus kiri mengembang ke arah `x: 22%` dengan opasitas lebih tipis di belakang teks; tubuh utama yang lebih padat mendorong turun di sisi kanan (`x: 50% - 82%`). Tepi samping mulai melengkung keluar-atas (*shear curl*). |
| **F04** | `00:01.5` | `0% - 58%` | `20% - 86%` | **Deepening Head:** Kepala utama di kanan-tengah membulat berat dan terus menekan ke bawah. Bagian atas melebar menjadi "leher" awan padat. Sisi kiri meninggalkan sulur kabut (*trailing tendrils*) tipis yang tertahan hambatan cairan. |
| **F05** | `00:02.0` | `0% - 68%` | `18% - 96%` | **Trigger Stream 2 (Kanan Atas):** Saat *Stream 1* melewati dua pertiga tinggi hero, **Stream 2 (Accent/Highlight)** mulai menyusup masuk dari pojok kanan atas (`x: 72% - 98%`, `y: 0% - 26%`) dengan kontur lebih halus dan bercahaya. |
| **F06** | `00:02.5` | `0% - 78%` | `18% - 98%` | **Dual-Stream Cascade:** Ujung depan *Stream 1* memanjang halus seperti tetesan tinta besar menuju bawah. *Stream 2* turun hingga `y: 38%` di sisi kanan, memeluk tepi kanan *Stream 1* dan mulai menciptakan efek lapisan dua warna. |
| **F07** | `00:03.0` | `0% - 84%` | `15% - 100%` | **Vortex Stretching:** *Stream 1* mendekati dasar hero; kecepatan vertikal mulai melambat (*viscous drag*). *Stream 2* mencapai `y: 46%` dan mulai melipat masuk ke rongga kanan atas *Stream 1* (*marbling* awal). |
| **F08** | `00:03.5` | `0% - 90%` | `16% - 100%` | **Deceleration Phase:** Perlambatan sangat terasa. Kepala bawah *Stream 1* sedikit melengkung ke kiri-bawah (`x: 55% - 78%`). *Stream 2* menebal di kuadran kanan atas (`y: 0% - 54%`) dengan lipatan awan bergelombang lembut. |
| **F09** | `00:04.0` | `0% - 95%` | `16% - 100%` | **Near-Floor Roll:** Ujung terbawah *Stream 1* hampir menyentuh batas bawah hero dan mulai menggulung melebar (*mushrooming*). Bagian tengah atas menebal penuh; *Stream 2* meluas sampai `y: 62%` dengan gradasi *creamy* lembut. |
| **F10** | `00:04.5` | `0% - 99%` | `18% - 100%` | **Bottom Boundary Contact:** Dasar *Stream 1* menyentuh batas bawah kontainer (`overflow: hidden` memotong lembut tanpa garis patah). Di area tengah-kanan (`y: 45% - 65%`), *Stream 2* mengalir menimpa *Stream 1* menghasilkan kedalaman berlapis. |
| **F11** | `00:05.0` | `0% - 100%` | `20% - 100%` | **Transition to Diffusion:** Fase jatuh bebas selesai; gerak berubah menjadi mengembang lambat (*slow viscous drift*). Lipatan tajam sebelumnya mulai melunak menjadi awan bertekstur sutra. |
| **F12** | `00:05.5` | `0% - 100%` | `22% - 100%` | **Full-Height Suspension:** Asap membentang penuh dari atas ke bawah di separuh kanan layar (`x: 35% - 100%`). Sudut kiri bawah (`x: 0% - 45%`) dan celah kanan bawah (`x: 80% - 100%`, `y: 74% - 100%`) tetap membentuk bingkai gelap yang elegan. |
| **F13** | `00:06.0` | `0% - 100%` | `24% - 100%` | **Softening & Crest Expansion:** *Stream 2* mencapai `y: ~70%` di sisi kanan, memancarkan kontras lembut terhadap bayangan tengah *Stream 1*. Sisi kiri kabut melayang pelan dengan tepi sangat teredam. |
| **F14** | `00:06.5` | `0% - 100%` | `25% - 100%` | **Ambient Drift:** Pergerakan sangat pelan, tenang, dan hipnotis. Lipatan internal terus berputar balik perlahan (*counter-rotating micro-eddies*) sehingga latar tidak pernah terlihat statis/beku. |
| **F15** | `00:07.0` | `0% - 100%` | `25% - 100%` | **Layer Fusion:** Batas antara *Stream 1* dan *Stream 2* menyatu secara harmonis di diagonal kanan-tengah, mempertahankan dimensi 3D tanpa terlihat seperti dua stiker terpisah. |
| **F16** | `00:07.5` | `0% - 100%` | `24% - 100%` | **Edge Diffusion:** Difusi tepi luar meningkat tipis (*higher feathering*), memberi kesan tinta mulai larut merata di dalam air gelap sementara inti tengah tetap kaya kontras. |
| **F17** | `00:08.0` | `0% - 100%` | `24% - 100%` | **Steady Equilibrium:** Tirai asap menempati ~65% sisi kanan-tengah secara stabil dan seimbang; area kiri tetap bersih untuk teks. Kecepatan aliran mendekati konstan lambat. |
| **F18** | `00:08.5` | `0% - 100%` | `24% - 100%` | **Loop Seam / Exit Point:** Akhir klip referensi. Titik ideal untuk menahan mode *ambient slow-curl* terus-menerus, atau melakukan *crossfade* halus (`1.5s - 2.0s`) kembali ke `F01` untuk *seamless loop*. |

---

## 4. Kurva Fisika, Kecepatan & Timing

Agar rasa gerakan (*motion feel*) identik dengan video referensi—bukan gerakan linear yang kaku—terapkan kurva perlambatan fluida berikut:

### 4.1 Profil Kecepatan Vertikal
Gerakan turun *Stream 1* mengikuti peluruhan eksponensial (*viscous damping*):

$$y(t) = H \cdot \left(1 - e^{-k \cdot t}\right)$$

dengan $H$ adalah tinggi kontainer hero dan konstanta redaman $k \approx 0.55\text{ s}^{-1}$ hingga $0.65\text{ s}^{-1}$.

- **0.0s – 1.5s (Cepat & Bertenaga):** Menempuh ~58% tinggi kontainer dalam 1.5 detik pertama (*ease-out* kuat).
- **1.5s – 4.5s (Melambat Progresif):** Menempuh sisa ~40% tinggi dalam 3 detik berikutnya sambil memekar ke samping.
- **4.5s – 8.5s (Difusi & Drift Lambat):** Kecepatan vertikal mendekati $0.02 \cdot H/\text{s}$, digantikan oleh rotasi internal (*curl*) dan pelebaran halus.

### 4.2 Timing & Delay Antar Layer
| Layer | Start Delay | Durasi Fase Jatuh | Easing Curve (Referensi CSS/Motion) | Perilaku Setelah `t = 5.0s` |
|---|---|---|---|---|
| **Stream 1 (Primary)** | `0.0s` | `4.5s` | `cubic-bezier(0.16, 1, 0.3, 1)` | *Slow ambient curl* + difusi halus |
| **Stream 2 (Accent/Highlight)** | `1.8s - 2.0s` | `4.2s` | `cubic-bezier(0.22, 1, 0.36, 1)` | Mengalir diagonal kanan-atas -> tengah-bawah |
| **Stream 3 (Left Wisps)** | `0.6s` | `5.0s` | `cubic-bezier(0.25, 0.8, 0.25, 1)` | Mengambang pelan ke kiri dengan opasitas rendah |

---

## 5. Spesifikasi Teknis Implementasi (Pilihan Pendekatan)

Pilih salah satu pendekatan implementasi berikut sesuai target performa dan stack proyek:

### Opsi A (Paling Autentik & Ringan untuk Web Modern): WebGL / GLSL Fragment Shader (Domain-Warped FBM + Curl Noise)
Cocok untuk menghasilkan tekstur lipatan asap 3D yang benar-benar tajam, responsif di semua rasio layar, dan **dinamis mengikuti CSS Variable warna dari `design.md`** tanpa perlu merender ulang aset video jika tema warna berubah.
- **Teknik Shader:**
  1. Gunakan **2D/3D Simplex/Perlin FBM (*Fractal Brownian Motion*, 5–6 oktaf)** dengan **Domain Warping** (`q = fbm(p)`, `r = fbm(p + 4.0*q + vec2(0.0, -uTime * speed))`) untuk meniru gulungan *Kelvin-Helmholtz*.
  2. Terapkan **Downward Advection Mask** berbentuk kerucut terbalik (*inverted plume envelope*) berpusat di `uv.x = 0.68`, bergerak turun mengikuti fungsi `y_front(t) = 1.0 - exp(-0.6 * t)` pada `0s - 5s`.
  3. Tambahkan **Directional Derivative Lighting** (`dot(normal_from_height, lightDir)`) pada hasil *noise* untuk menghasilkan efek **3D chiaroscuro** (punggung gulungan terang, celah dalam gelap).
  4. Injeksi warna dari `design.md` melalui `uniform vec3 uColorBase`, `uColorPrimary`, `uColorSecondary`, dan `uColorShadow` yang dibaca dari `getComputedStyle(document.documentElement)`.
  5. Jalankan *Stream 2* sebagai oktaf *warping* kedua dengan offset waktu `max(0.0, uTime - 1.8)` dan *mask* pojok kanan atas (`uv.x > 0.55`).

### Opsi B (Kualitas Sinematik 1:1): Video Loop `.webm` / `.mp4` Grayscale + Color Grading via CSS Token
Jika menggunakan aset video simulasi fluida asli (seperti Blender Mantaflow / Houdini / rekaman tinta cair):
- Ekspor video dalam **grayscale / alpha channel** (H.265/VP9 WebM, resolusi maks 720p/1080p, bitrate < 1.5 MB, `muted autoplay playsinline`).
- Warnai secara dinamis menggunakan lapisan *colorize/duotone* CSS (`mix-blend-mode: multiply` + `screen` / SVG `<feColorMatrix>`) yang mengambil nilai langsung dari token warna `design.md`.
- Untuk loop tanpa patah setelah `00:08.5`, gunakan teknik **dual-layer crossfade** (`1.8s` transisi opasitas di akhir klip) atau mainkan sekali hingga `00:08.5` lalu lanjutkan dengan *subtle CSS scale/translate drift* yang sangat lambat.

### Opsi C (Fallback Ringan Tanpa WebGL): Multi-Layer SVG Turbulence + Canvas 2D
- Hanya digunakan sebagai *fallback* bila perangkat tidak mendukung WebGL: kombinasikan 4–6 *blob* organik berlapis dengan `<feTurbulence>` + `<feDisplacementMap>` yang dianimasikan turun mengikuti tabel timing Bagian 4.2. (Catatan: detail gulungan 3D akan lebih lembut dibanding Opsi A/B).

---

## 6. Integrasi Container, Responsivitas & Aksesibilitas

1. **Struktur Layering (`z-index`) dalam Hero Container:**
   - Container Hero: `position: relative; overflow: hidden; background: var(--hero-base-from-design-md);`
   - Layer Animasi Asap (`<canvas>` / `<video>`): `position: absolute; inset: 0; z-index: 0; pointer-events: none;`
   - Layer *Readability Scrim*: `position: absolute; inset: 0; z-index: 1; pointer-events: none;` berupa gradasi halus dari warna latar gelap `design.md` di sisi kiri (`opacity: 0.75` pada `0%`, turun ke `0.0` pada `55%`).
   - Konten Hero (teks & interaksi): `position: relative; z-index: 2;`
2. **Perilaku Responsif:**
   - **Mobile (`< 768px`, seperti rasio video referensi):** Titik asal asap di `x: 58% - 75%`, melebar hingga ~75% lebar layar di kanan-tengah agar tetap dramatis namun menjaga margin teks kiri.
   - **Desktop (`>= 1024px`):** Geser pusat massa asap sedikit lebih ke kanan (`x: 62% - 82%`) dengan skala gulungan lebih luas agar sisi kiri teks tetap lapang.
3. **Optimasi Performa:**
   - Batasi `devicePixelRatio` canvas/WebGL maksimal `1.5` (atau `2.0` di layar kecil) untuk menjaga `60fps` stabil di perangkat mobile.
   - Hentikan sementara (*pause* `requestAnimationFrame` / video) menggunakan `IntersectionObserver` saat *Hero Section* sudah tergulir keluar dari *viewport*.
4. **Aksesibilitas (`prefers-reduced-motion`):**
   - Jika pengguna mengaktifkan `@media (prefers-reduced-motion: reduce)`, tampilkan kondisi **statis ekuivalen Frame F17 (`00:08.0`)** (asap sudah terbentuk penuh dan indah di sisi kanan tanpa pergerakan/animasi berkelanjutan).