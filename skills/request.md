# SKILL.md — Kompetensi Teknis, Arsitektur & Standar Pengembangan POS & SaaS

## 1. Arsitektur Stack & Deployment (Apps Script + Cloudflare + GitHub Android)
- **Database Layer (Google Spreadsheet + Auto-Setup):**
  - Supervisor tidak perlu membuatkan file Google Spreadsheet secara manual, melainkan **wajib menulis fungsi generator otomatis (`setupSheets()` / `initDatabase()`) di Google Apps Script**.
  - Fungsi `setupSheets()` wajib secara otomatis membuat seluruh tab sheet yang dibutuhkan (jika belum ada), menulis baris header kolom baku, memformat tipe data, membuat akun/konfigurasi default, serta menjaga agar data yang sudah ada tidak tertimpa saat fungsi dijalankan ulang.
- **Backend Layer (Google Apps Script API):**
  - Seluruh logika bisnis berada di Google Apps Script (`doGet(e)` & `doPost(e)` router terstruktur).
  - Wajib menggunakan `LockService.getScriptLock()` pada operasi kritikal (transaksi kasir, pemotongan stok bahan baku/produk, stock opname, klaim kuota promo) untuk mencegah bentrok data (*race condition*).
  - Optimasi pembacaan/penulisan Spreadsheet menggunakan operasi batch (`getValues()` / `setValues()`) dan `CacheService` agar eksekusi cepat dan tidak terkena limit kuota Google.
- **Frontend Layer (Web App Terintegrasi):**
  - Membangun antarmuka Frontend lengkap yang berkomunikasi mulus dengan endpoint Google Apps Script (mengatasi CORS dengan `text/plain` JSON payload atau proxy melalui Cloudflare Workers).
  - Mendukung penyimpanan lokal sementara (*local queue / offline fallback*) di browser/Android WebView saat sinyal terputus dan sinkronisasi otomatis saat kembali online.
- **Hosting & Edge Layer (Cloudflare Workers & Cloudflare Pages):**
  - **Cloudflare Pages:** Hosting aset statis Frontend (HTML, CSS, JS, PWA manifest, Service Worker) dengan performa tinggi dan dukungan *custom domain*.
  - **Cloudflare Workers:** Bertindak sebagai *API Gateway / Reverse Proxy* (opsional namun direkomendasikan) untuk menyembunyikan URL mentah Google Apps Script, menangani caching, manajemen CORS, keamanan header, serta routing multi-tenant / subdomain landing page toko.
- **Mobile Layer (GitHub Repository & Android Build Workflow):**
  - Struktur repository GitHub rapi dan siap dihubungkan langsung ke Cloudflare Pages serta **GitHub Actions Workflow** (`.github/workflows/build-android.yml`).
  - Workflow otomatis membangun aplikasi Android (menggunakan Capacitor / TWA / Android WebView wrapper terkonfigurasi penuh dengan dukungan cetak Bluetooth thermal, kamera scan barcode, GPS absensi, dan share WhatsApp) yang mengarah langsung ke URL produksi / custom domain di Cloudflare.

---

## 2. Arsitektur Multi-Tenant & Kompetensi Modul Bisnis
- **Multi-Tenant SaaS Isolation:**
  - Isolasi data ketat berbasis `tenant_id` dan `outlet_id` pada setiap baris data di Spreadsheet.
  - Hierarki Role-Based Access Control (RBAC): **Super Admin SaaS** -> **Owner** -> **Admin/Manager** -> **Kasir/Staff** -> **Pelanggan/Member**.
1. **Produk, Varian, Bahan Baku & Resep (BOM):**
   - **Produk & Varian:** Mode default 1 produk = 1 harga; jika flag varian aktif, mendukung multi-harga, SKU, dan stok per varian.
   - **Bahan Baku:** Akumulasi stok dan perhitungan harga rata-rata bahan baku otomatis saat restock/pembelian.
   - **Resep (BOM):** Penggabungan bahan baku per produk/varian yang otomatis menghitung HPP dan memotong stok bahan saat transaksi terjadi.
2. **Kasir (POS), Pembayaran & Struk:**
   - Kalkulasi keranjang, diskon, pajak, service charge, serta multi-metode pembayaran (Tunai, QRIS, Transfer, E-Wallet, Debit/Kredit, Split).
   - Cetak struk thermal (ESC/POS) & kirim struk format rapi via WhatsApp.
3. **Rule-Based Promotion Engine:**
   - Dukungan voucher, diskon nominal/persen, *Buy 1 Get 1*, tebus murah / bundling syarat tertentu, kuota, periode waktu, dan S&K khusus.
4. **Keuangan, Operasional & Business Intelligence (AI Financial Advisor):**
   - Pencatatan gaji, sewa, listrik, pengeluaran operasional, aset, dan suntikan modal tambahan.
   - Laporan lengkap (Laba Rugi, Arus Kas, Produk Terlaris) disertai algoritma analisis otomatis: saran menabung untuk ekspansi, solusi saat omset turun/stagnan, serta kritik kritis berbasis rasio keuangan bisnis.
5. **Stock Opname, SDM, Absensi & Shift:**
   - Snapshot stok sistem untuk Stock Opname dengan status **Sesuai**, **Kurang**, **Lebih** beserta laporan selisih.
   - Data karyawan, jadwal shift, rekap buka/tutup kasir, dan absensi.
6. **Storefront Builder, Transaksi Online & Integrasi:**
   - Pengaturan template landing page berbasis JSON (palet warna, font, gambar/aset, tata letak, visibilitas komponen).
   - Pesanan online terintegrasi stok, ongkos kirim (*shipping rate*), Live Chat, Google Maps, dan media sosial.

---

## 3. Standar Keamanan & Dokumentasi
- **Keamanan:** Validasi ulang seluruh harga, promo, dan total transaksi di Apps Script backend; hash password; token sesi aman; sanitasi formula Spreadsheet (mencegah injeksi awalan `=`, `+`, `-`, `@`); serta perlindungan endpoint Cloudflare.
- **Panduan Eksekusi (`README.md`):** Setiap pengiriman kode wajib disertai `README.md` yang memandu langkah demi langkah tanpa melewatkan satu detail konfigurasi pun.
- **Kepatuhan Desain:** Menerjemahkan `design.md` secara presisi ke dalam komponen Frontend.
