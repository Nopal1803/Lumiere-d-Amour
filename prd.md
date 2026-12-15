# Product Requirements Document (PRD): Website Ucapan Ulang Tahun Interaktif

## 1. Informasi Umum & Tujuan Produk
* **Nama Proyek:** Interactive Birthday Greeting Website & CMS
* **Tujuan:** Membangun aplikasi web ucapan ulang tahun yang romantis, bersih, feminin, dan interaktif untuk pasangan, dilengkapi dengan halaman *Admin Dashboard* untuk mengelola seluruh konten (teks, foto utama, foto melayang ambien, foto buku scrapbook, video TV, musik latar, kalender ulang tahun, dan lampiran hadiah) secara dinamis tanpa mengubah kode sumber.
* **Arsitektur Sistem:** *Serverless* dengan pemisahan *Frontend* (HTML/CSS/JS murni) dan *Backend* menggunakan **Google Apps Script (`Code.gs`)** sebagai REST API tunggal, **Google Sheets** sebagai *database*, dan **Google Drive** sebagai penyimpanan file media (gambar, video, audio).

---

## 2. Struktur Direktori Proyek
Developer/AI wajib menghasilkan struktur file dan folder proyek yang lengkap, terpisah, rapi, dan siap *deploy* tanpa perlu proses kompilasi (`zero-build`):

```text
/project-root
├── backend/
│   └── Code.gs                 # Kode Google Apps Script tunggal (API & auto-setup Sheets)
├── frontend/
│   ├── index.html              # Halaman utama penerima ucapan ulang tahun
│   ├── dashboard.html          # Halaman CMS / Admin Dashboard untuk input & edit konten
│   ├── css/
│   │   ├── style.css           # Styling halaman utama (tema dark romantic, floating photos, buku 3D, TV)
│   │   └── dashboard.css       # Styling halaman dashboard admin (konsisten dengan tema utama)
│   ├── js/
│   │   ├── config.js           # Konfigurasi URL Web App Google Apps Script
│   │   ├── app.js              # Logika fetch data, audio player, floating ambient, 3D book flip, TV player, & UI utama
│   │   └── dashboard.js        # Logika autentikasi admin, CRUD data, & upload file ke Drive
│   └── assets/
│       └── (placeholder/icons) # Ikon pendukung, tekstur serat kertas buku, atau ornamen dekoratif
├── prd.md                      # Dokumen spesifikasi fungsional & arsitektur ini
└── design.md                   # Dokumen spesifikasi sistem desain, animasi, & referensi kode UI
```

---

## 3. Spesifikasi Backend (`Code.gs` & Google Sheets)
Kode `Code.gs` harus ditulis **dalam 1 file tunggal** dengan ketentuan fungsional berikut:

1. **Auto-Setup Database (`setupDatabase`):**
   * Menyediakan fungsi khusus yang dapat dijalankan satu kali oleh pengguna dari editor Google Apps Script untuk otomatis membuat seluruh tab *sheet* beserta *header* kolomnya di dalam Google Spreadsheet yang terhubung, serta membuat folder utama di Google Drive untuk menampung media.
2. **Skema Tabel Google Sheets:**
   * **`Settings`:** `key`, `value` (menyimpan nama pasangan, tanggal lahir/ulang tahun, judul cover, teks pembuka, ucapan & doa utama, foto utama pasangan, URL musik latar, serta password/PIN dashboard).
   * **`FloatingPhotos`:** `id`, `order`, `image_url`, `caption_short`, `created_at` (menyimpan daftar foto mini Polaroid melayang di latar belakang secara terpisah dari galeri scrapbook/video).
   * **`Scrapbook`:** `id`, `page_order`, `image_url`, `caption`, `date_label`, `created_at` (menyimpan daftar foto kenangan dan catatan untuk buku *hardcover* 3D dua sisi).
   * **`Videos`:** `id`, `order`, `video_url`, `title`, `description`, `created_at` (menyimpan daftar video kenangan untuk layar televisi retro-modern).
   * **`Gifts`:** `id`, `order`, `title`, `description`, `image_url`, `voucher_code_or_link`, `is_claimed`, `created_at` (menyimpan daftar lampiran hadiah).
3. **API Endpoints (`doGet` & `doPost`):**
   * **`GET` (`?action=getAllData`):** Mengambil seluruh konfigurasi `Settings`, daftar `FloatingPhotos`, `Scrapbook` (terurut berdasarkan `page_order`), `Videos`, dan `Gifts` dalam satu respons JSON terstruktur agar pemuatan `index.html` cepat.
   * **`POST` (`action=saveSettings`):** Memperbarui data pengaturan umum, ucapan utama, foto utama, dan tanggal ulang tahun.
   * **`POST` (`action=uploadMedia`):** Menerima file dalam format Base64 dari `dashboard.html` (foto, video, atau file audio MP3), menyimpannya ke folder Google Drive, mengatur izin akses publik (*anyone with link can view*), dan mengembalikan URL direct/embed yang siap pakai.
   * **`POST` (`action=crudFloatingPhoto` / `crudScrapbook` / `crudVideo` / `crudGift`):** Mendukung operasi `create`, `update`, `delete`, dan `reorder` untuk masing-masing bagian konten.
   * **`POST` (`action=claimGift`):** Mengubah status `is_claimed` pada hadiah tertentu saat pasangan menekan tombol klaim hadiah di `index.html`.
   * **Penanganan CORS & Error:** Mengembalikan respons `ContentService.MimeType.JSON` yang konsisten dengan format `{ status: "success" | "error", data: ..., message: ... }`.

---

## 4. Spesifikasi Frontend Utama (`index.html`)
Halaman ini dirancang dengan pendekatan *mobile-first* namun tetap responsif di desktop, menggunakan permukaan kaca ultra-bersih (*airy translucent glass*) sehingga tidak menutupi latar belakang animasi.

### 4.1. Cover (Layar Pembuka)
* **Tampilan:** Layar penuh (`100dvh`) yang menutupi konten utama sebelum dibuka, menampilkan nama pasangan, tanggal spesial, bingkai aura pink bercahaya, dan tombol interaktif utama (*"Buka Ucapan"*).
* **Interaksi:** Saat tombol diklik, layar *cover* bertransisi membuka secara halus (*fade-out & scale-up*), memicu percikan *confetti*, membuka akses gulir ke seluruh konten di bawahnya, dan **secara otomatis memicu pemutaran musik latar** (lolos kebijakan *autoplay* browser karena dipicu interaksi klik langsung).
* **Aturan Layering:** Semua elemen dekorasi/partikel di latar belakang wajib menggunakan `pointer-events: none` agar tombol *"Buka Ucapan"* selalu dapat diklik dengan respons instan.

### 4.2. Ambient Background & Floating Mini Photos (Animasi Latar Belakang)
* **Efek Romantis Aktif:** Latar belakang malam gelap bertabur bola cahaya *bokeh* lembut, kelopak bunga/hati yang melayang perlahan ke atas, kilauan bintang (*twinkle*), serta **kartu foto mini Polaroid yang melayang lembut** (`FloatingPhotos`) yang terpisah dari data galeri utama.

### 4.3. Music (Latar Belakang Musik)
* **Perilaku:** Memutar audio/musik romantis secara otomatis setelah pengguna melewati halaman *Cover* dan berjalan terus (*loop*) selama halaman dijelajahi.
* **Kontrol UI:** Tombol *floating* minimalis di sudut kanan bawah untuk *Play/Pause* musik, dilengkapi indikator piringan hitam berputar dan gelombang suara (*equalizer*). Jika pengguna memutar video di bagian *Galeri Video*, musik latar otomatis mengecilkan volume atau menjeda sementara (*auto-pause*), lalu kembali berputar setelah video dijeda/selesai.

### 4.4. Calendar (Kalender Hari Ulang Tahun)
* **Tampilan:** Widget kalender visual yang menampilkan bulan dan tahun hari ulang tahun pasangan sesuai data di *backend*.
* **Sorotan Spesial:** Tanggal ulang tahun pasangan ditandai secara khusus (lingkaran hati/cahaya pink berdenyut) disertai label perayaan dan penghitung waktu (*countdown/count-up*) hari spesial.

### 4.5. Main (Foto Pasangan, Ucapan Happy Birthday, & Doa)
* **Tampilan:** Bagian inti yang menampilkan foto utama pasangan dalam bingkai *rose-gold* bercahaya, judul besar *"Happy Birthday [Nama Pasangan]"*, serta blok teks panjang berisi pesan cinta, harapan, dan doa yang disusun dengan tipografi nyaman dibaca.

### 4.6. Scrapbook (Buku Hardcover 3D Nyata Dua Sisi)
* **Konsep Fisik Buku:** Didesain menyerupai **buku *hardcover* fisik asli** lengkap dengan sampul kulit *burgundy/plum*, pelindung sudut logam *rose-gold*, tumpukan ketebalan halaman di tepi kiri dan kanan, lipatan tengah (*spine crease*), dan pita pembatas buku sutra pink.
* **Sistem Lembaran Dua Sisi (1 Lembar = 2 Konten Berbeda):**
  * Menggunakan mekanisme lembaran kertas fisik 3D (`transform-style: preserve-3d` & `backface-visibility: hidden`).
  * **Satu lembar kertas memuat 2 konten berbeda**: sisi depan tampil sebagai halaman kanan, dan saat dibalik (`rotateY(-180deg)`) sisi belakangnya tampil sebagai halaman kiri berikutnya, layaknya buku sungguhan (dimulai dari Sampul Depan -> Kata Pengantar & Hal. 1 -> Hal. 2 & Hal. 3 -> dst. -> Sampul Belakang).
* **Interaksi:** Mendukung klik langsung pada lembaran halaman kiri/kanan, gestur *swipe* sentuh kiri/kanan, serta tombol navigasi halaman sebelumnya/berikutnya.

### 4.7. Galeri Video (Konsep Layar Televisi Retro-Modern)
* **Konsep Visual:** Video kenangan dari galeri ditampilkan di dalam bingkai **sebuah televisi retro-modern pink-plum** lengkap dengan antena kelinci minimalis, bodi membulat, bezel layar gelap, lampu indikator LED menyala, dan kontrol saluran (`CH 01`, `Next/Prev Channel`).
* **Interaksi:** Pengguna dapat memutar/menjeda video di layar TV dan mengganti saluran video dengan efek transisi *static noise* singkat.

### 4.8. Gift (Lampiran Hadiah Interaktif)
* **Tampilan & Interaksi:** Daftar hadiah tampil sebagai kotak kado/amplop misteri berpita pink yang dapat diklik untuk dibuka (*unbox animation*). Setelah terbuka, menampilkan foto lampiran hadiah, deskripsi, kode voucher/tautan, serta tombol **"Klaim Hadiah"** yang memperbarui status `is_claimed` ke Google Sheets.

---

## 5. Spesifikasi Halaman Admin (`dashboard.html`)
Halaman CMS untuk mengelola seluruh konten website secara mandiri:

1. **Autentikasi Admin:** Form login PIN/Password yang diverifikasi oleh `Code.gs`.
2. **Manajemen Pengaturan Utama & Musik:** Edit Nama Pasangan, Judul Cover, Tanggal Ulang Tahun, Teks Ucapan & Doa, upload Foto Utama Pasangan, dan upload file Musik Latar (`.mp3`) ke Google Drive.
3. **Manajemen Foto Melayang (`FloatingPhotos`):** Upload dan kelola foto-foto kecil yang melayang di latar belakang secara terpisah dari scrapbook.
4. **Manajemen Scrapbook:** Upload foto kenangan, input *caption* dan tanggal per halaman, serta atur urutan halaman buku.
5. **Manajemen Galeri Video:** Upload file video (`.mp4`) atau input link video Drive, tambah judul saluran, dan atur urutan tayang TV.
6. **Manajemen Gift (Hadiah):** Tambah item hadiah (judul, deskripsi, foto lampiran, kode/link voucher), pantau status klaim hadiah dari pasangan, serta edit/hapus hadiah.

---

## 6. Panduan Setup & Kriteria Kualitas
* **Zero-Build & Lengkap:** Seluruh kode (`Code.gs`, `index.html`, `dashboard.html`, `css/`, `js/`) ditulis utuh tanpa potongan placeholder, siap langsung dijalankan.
* **Alur Deployment:**
  1. Buat Google Spreadsheet baru -> buka **Extensions > Apps Script**.
  2. Tempel seluruh isi `Code.gs`, simpan, lalu jalankan fungsi `setupDatabase()` satu kali untuk membuat tab-tab *sheet* dan folder Google Drive otomatis.
  3. Klik **Deploy > New deployment > Web app** (Execute as: *Me*, Who has access: *Anyone*), salin URL Web App.
  4. Tempel URL Web App tersebut ke file `frontend/js/config.js`, lalu buka `dashboard.html` untuk mengisi konten dan `index.html` untuk membagikan ucapan.
