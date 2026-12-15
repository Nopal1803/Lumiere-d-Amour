# Lumiere d'Amour — Interactive Birthday Greeting Website & CMS

Aplikasi web ucapan ulang tahun interaktif bergaya *Dark Romantic, Airy & Playful* dengan CMS mandiri berbasis **Google Apps Script**, **Google Sheets**, dan **Google Drive** (*zero-build*).

## Struktur Direktori

```text
├── backend/
│   └── Code.gs                 # REST API Google Apps Script & auto-setup Sheets/Drive
├── frontend/
│   ├── index.html              # Halaman utama penerima ucapan ulang tahun
│   ├── dashboard.html          # Halaman Admin CMS
│   ├── css/
│   │   ├── style.css           # Gaya halaman utama
│   │   └── dashboard.css       # Gaya halaman admin
│   ├── js/
│   │   ├── config.js           # Konfigurasi URL Web App & helper API
│   │   ├── app.js              # Logika halaman utama (musik, ambient, buku 3D, TV, hadiah)
│   │   └── dashboard.js        # Logika CMS admin (login, upload Drive, CRUD, reorder)
│   └── assets/
│       ├── favicon.svg
│       └── placeholder-photo.svg
├── prd.md
├── design.md
└── README.md
```

## Panduan Setup & Deployment

### 1. Siapkan Google Spreadsheet & Apps Script
1. Buka Google Drive dan buat **Google Spreadsheet** baru.
2. Di dalam Spreadsheet, klik menu **Extensions > Apps Script**.
3. Hapus kode bawaan di `Code.gs`, lalu salin seluruh isi file `backend/Code.gs` ke editor Apps Script.
4. Simpan proyek (`Ctrl + S`).

### 2. Jalankan Auto-Setup Database
1. Di editor Apps Script, pilih fungsi `setupDatabase` pada dropdown fungsi di toolbar atas.
2. Klik **Run**.
3. Saat diminta otorisasi, klik **Review permissions > pilih akun Google > Advanced > Go to ... (unsafe) > Allow**.
4. Fungsi ini otomatis membuat tab `Settings`, `FloatingPhotos`, `Scrapbook`, `Videos`, `Gifts`, serta folder `Lumiere d Amour Media` di Google Drive.

### 3. Deploy Web App API
1. Klik **Deploy > New deployment**.
2. Pada ikon roda gigi (Select type), pilih **Web app**.
3. Isi pengaturan:
   - **Execute as:** `Me`
   - **Who has access:** `Anyone`
4. Klik **Deploy**, lalu salin **Web app URL** yang muncul (`https://script.google.com/macros/s/.../exec`).

### 4. Hubungkan API ke Frontend
1. Buka file `frontend/js/config.js`.
2. Ganti nilai `APPS_SCRIPT_URL` dengan Web app URL dari langkah sebelumnya:
   ```javascript
   APPS_SCRIPT_URL: 'https://script.google.com/macros/s/ISI_URL_ANDA/exec',
   ```

### 5. Hosting Frontend (Cloudflare Pages / Lokal)
- **Cloudflare Pages:** Hubungkan repository GitHub ke Cloudflare Pages, atur *Build command* kosong (tanpa build) dan *Build output directory* ke `frontend`.
- **Lokal:** Buka folder `frontend` menggunakan *Live Server* atau `npx serve frontend`.

### 6. Mengisi Konten via Admin Dashboard
1. Buka `dashboard.html` di browser.
2. Masuk menggunakan PIN default: **`123456`**.
3. Segera ganti PIN pada tab **1. Pengaturan & Musik** demi keamanan.
4. Lengkapi nama pasangan, tanggal ulang tahun, ucapan doa, foto utama, musik `.mp3`, foto melayang, halaman scrapbook, video TV, dan hadiah.
5. Bagikan tautan `index.html` ke pasangan.
