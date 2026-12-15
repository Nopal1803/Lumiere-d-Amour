# Design System & Aesthetic Specification (`DESIGN.md`): Website Ucapan Ulang Tahun Interaktif

## 1. Filosofi Desain & Arah Visual
* **Tema Utama:** *Dark Romantic, Airy & Playful* (Gelap yang Hangat, Bersih, Feminin, Romantis, dan Aktif).
* **Konsep Atmosfer:** Memadukan latar malam beludru gelap (*deep velvet plum*) dengan aksen *blush pink*, *rose gold*, dan *lavender glow*. Permukaan kontainer konten dibuat **sangat bersih dan transparan (*airy translucent glass*)** tanpa bingkai tebal agar tidak menutupi animasi romantis dan foto-foto mini yang melayang di latar belakang.
* **Karakter Interaksi:** Taktil dan hidup (*bouncy micro-interactions*), menghadirkan pengalaman membuka kado fisik, membalik lembaran buku *hardcover* dua sisi yang nyata, dan mengganti saluran televisi retro-modern.

---

## 2. Palet Warna & Variabel CSS (`css/style.css` & `css/dashboard.css`)
Gunakan variabel `:root` berikut secara konsisten di seluruh file stylesheet:

```css
:root {
  /* Background & Airy Translucent Surfaces */
  --bg-primary: #110913;
  --bg-secondary: #1A0E1E;
  --surface-airy: rgba(28, 16, 32, 0.34);     /* Kontainer ultra-bersih agar background tetap terlihat */
  --surface-glass: rgba(34, 19, 39, 0.62);    /* Kartu interaktif & modal */

  /* Feminine Pink & Romantic Accents */
  --pink-primary: #FF5C93;
  --pink-soft: #FF9EBB;
  --pink-glow: rgba(255, 92, 147, 0.42);
  --rose-gold: #F4C2C2;
  --lavender-accent: #C77DFF;

  /* Gradients */
  --gradient-romantic: linear-gradient(135deg, #FF5C93 0%, #C77DFF 100%);
  --gradient-dark-ambient: radial-gradient(circle at 50% 18%, #2E1437 0%, #160B1A 55%, #0D0610 100%);

  /* Typography Colors */
  --text-primary: #FFF5F8;
  --text-secondary: #E2C4D3;
  --text-muted: #A47E92;

  /* Physical 3D Book & Paper Colors */
  --book-cover-dark: #3B1328;
  --book-cover-border: #5E1F3F;
  --paper-cream: #FFF9F5;
  --paper-cream-back: #FDF4EE;
  --ink-dark: #2B192E;

  /* Subtle Borders */
  --border-subtle: rgba(255, 182, 206, 0.14);
  --border-active: rgba(255, 92, 147, 0.55);
}
```

---

## 3. Tipografi (Google Fonts)
Sertakan tautan Google Fonts berikut di `<head>` pada `index.html` dan `dashboard.html`:

```html
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Caveat:wght@500;700&family=Playfair+Display:ital,wght@0,600;0,700;1,600&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap" rel="stylesheet">
```

* **Judul Romantis (`Playfair Display`):** Digunakan untuk nama pasangan, judul *"Happy Birthday"*, judul section, dan sampul buku.
* **UI & Pesan Utama (`Plus Jakarta Sans`):** Digunakan untuk paragraf doa/ucapan, kalender, tombol interaktif, dan seluruh antarmuka `dashboard.html`.
* **Catatan Scrapbook (`Caveat`):** Digunakan untuk tulisan tangan di halaman buku kenangan dan label tanggal foto melayang.

---

## 4. Referensi Kode Komponen Kunci (`index.html`, `style.css`, `app.js`)

### 4.1. Latar Belakang Animasi Romantis & Foto Mini Melayang (`Ambient Layer`)
Lapisan ini diletakkan di belakang seluruh konten (`position: fixed; inset: 0; z-index: 0; pointer-events: none;`) agar tidak menghalangi tombol mana pun (termasuk tombol *"Buka Ucapan"*).

**CSS Referensi (`css/style.css`):**
```css
.ambient-layer {
  position: fixed;
  inset: 0;
  pointer-events: none; /* Wajib agar klik tombol di atasnya tidak terhalang */
  z-index: 0;
  overflow: hidden;
}

.floating-polaroid {
  position: absolute;
  bottom: -160px;
  width: 86px;
  padding: 6px 6px 18px;
  background: rgba(255, 248, 245, 0.9);
  border-radius: 6px;
  box-shadow: 0 10px 28px rgba(0, 0, 0, 0.45), 0 0 18px rgba(255, 92, 147, 0.25);
  opacity: 0;
  animation: floatPolaroidUp var(--dur, 24s) linear infinite;
}

.floating-polaroid img {
  width: 100%;
  height: 76px;
  object-fit: cover;
  border-radius: 3px;
  display: block;
}

.floating-polaroid span {
  display: block;
  font-family: 'Caveat', cursive;
  font-size: 0.85rem;
  color: var(--ink-dark);
  text-align: center;
  margin-top: 3px;
}

@keyframes floatPolaroidUp {
  0% {
    transform: translateY(0) translateX(0) rotate(var(--rot-start, -8deg)) scale(0.9);
    opacity: 0;
  }
  12% { opacity: 0.58; }
  50% { transform: translateY(-55vh) translateX(var(--drift, 24px)) rotate(var(--rot-mid, 6deg)) scale(1); }
  88% { opacity: 0.52; }
  100% {
    transform: translateY(-118vh) translateX(calc(var(--drift, 24px) * -0.5)) rotate(var(--rot-end, -10deg)) scale(0.95);
    opacity: 0;
  }
}
```

**JS Referensi (`js/app.js`):**
```javascript
function renderFloatingAmbientPhotos(floatingPhotos) {
  const layer = document.getElementById('ambientLayer');
  floatingPhotos.forEach((item, index) => {
    const card = document.createElement('div');
    card.className = 'floating-polaroid';
    card.style.left = `${(index * 19 + 7) % 86}%`;
    card.style.setProperty('--dur', `${22 + (index % 4) * 3}s`);
    card.style.setProperty('--drift', `${index % 2 === 0 ? 28 : -28}px`);
    card.style.setProperty('--rot-start', `${index % 2 === 0 ? -9 : 8}deg`);
    card.style.setProperty('--rot-mid', `${index % 2 === 0 ? 7 : -7}deg`);
    card.style.animationDelay = `${index * 3.5}s`;
    card.innerHTML = `
      <img src="${item.image_url}" alt="Memory" loading="lazy">
      <span>${item.caption_short || '♥'}</span>
    `;
    layer.appendChild(card);
  });
}
```

---

### 4.2. Permukaan Kontainer Bersih (`Airy Section`)
Gunakan gaya ini untuk membungkus bagian Kalender, Ucapan Utama, Scrapbook, TV Video, dan Hadiah agar latar belakang animasi tetap terasa menyatu:

```css
.airy-section {
  position: relative;
  z-index: 2;
  background: var(--surface-airy);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  border: 1px solid var(--border-subtle);
  border-radius: 32px;
  padding: clamp(1.5rem, 4vw, 2.5rem);
  margin-bottom: 2.5rem;
}
```

---

### 4.3. Buku Hardcover 3D Dua Sisi (`Scrapbook Book Flip`)
Setiap elemen `.book-sheet` merepresentasikan **satu lembar kertas fisik nyata** dengan dua sisi konten berbeda (`.sheet-front` untuk halaman kanan dan `.sheet-back` untuk halaman kiri setelah dibalik):

**CSS Referensi (`css/style.css`):**
```css
.book-stage {
  perspective: 2200px;
  display: flex;
  justify-content: center;
  align-items: center;
  padding: 1rem 0 2rem;
}

.hardcover-book {
  position: relative;
  width: min(760px, 94vw);
  height: clamp(390px, 56vw, 480px);
  background: linear-gradient(145deg, var(--book-cover-border), var(--book-cover-dark));
  border-radius: 14px;
  padding: 12px 14px;
  box-shadow: 0 28px 60px rgba(0, 0, 0, 0.72), 0 0 32px rgba(255, 92, 147, 0.2);
}

.book-pages-wrapper {
  position: relative;
  width: 100%;
  height: 100%;
  transform-style: preserve-3d;
}

.book-sheet {
  position: absolute;
  top: 0;
  right: 0;
  width: 50%;
  height: 100%;
  transform-origin: left center;
  transform-style: preserve-3d;
  transition: transform 0.85s cubic-bezier(0.645, 0.045, 0.355, 1);
  cursor: pointer;
}

.book-sheet.flipped {
  transform: rotateY(-180deg);
}

.sheet-face {
  position: absolute;
  inset: 0;
  backface-visibility: hidden;
  -webkit-backface-visibility: hidden;
  padding: clamp(0.85rem, 2vw, 1.35rem);
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  overflow: hidden;
}

/* Sisi Depan = Halaman Kanan */
.sheet-front {
  background: linear-gradient(to right, #EDE0D6 0%, var(--paper-cream) 8%, var(--paper-cream) 100%);
  border-radius: 2px 10px 10px 2px;
  box-shadow: inset 12px 0 20px -10px rgba(43, 25, 46, 0.22);
}

/* Sisi Belakang = Halaman Kiri saat dibalik */
.sheet-back {
  background: linear-gradient(to left, #EDE0D6 0%, var(--paper-cream-back) 8%, var(--paper-cream-back) 100%);
  border-radius: 10px 2px 2px 10px;
  transform: rotateY(180deg);
  box-shadow: inset -12px 0 20px -10px rgba(43, 25, 46, 0.22);
}
```

**JS Referensi (`js/app.js`):**
```javascript
// Setiap lembar (sheet) menerima 2 objek halaman: frontPage & backPage
function updateBookZIndex(sheets, currentFlippedCount) {
  const total = sheets.length;
  sheets.forEach((sheet, idx) => {
    if (idx < currentFlippedCount) {
      sheet.classList.add('flipped');
      sheet.style.zIndex = idx + 1; // Lembar kiri menumpuk ke atas
    } else {
      sheet.classList.remove('flipped');
      sheet.style.zIndex = total - idx; // Lembar kanan menumpuk dari atas ke bawah
    }
  });
}
```

---

### 4.4. Bingkai Televisi Retro-Modern (`Galeri Video`)
```css
.tv-cabinet {
  max-width: 640px;
  margin: 0 auto;
  background: linear-gradient(160deg, #4A213E 0%, #2B1225 100%);
  border: 2px solid rgba(255, 158, 187, 0.35);
  border-radius: 34px;
  padding: 22px 22px 18px;
  box-shadow: 0 24px 50px rgba(0, 0, 0, 0.65), 0 0 28px rgba(255, 92, 147, 0.22);
}

.tv-screen-bezel {
  position: relative;
  background: #09050B;
  border-radius: 22px;
  padding: 10px;
  border: 3px solid #1E0E1B;
  aspect-ratio: 16 / 9;
  overflow: hidden;
}

.tv-static-overlay {
  position: absolute;
  inset: 0;
  background: repeating-linear-gradient(
    0deg,
    rgba(255, 255, 255, 0.14) 0px,
    rgba(255, 92, 147, 0.16) 2px,
    transparent 3px,
    transparent 5px
  );
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.15s ease;
}

.tv-static-overlay.active {
  opacity: 1;
}
```

---

## 5. Panduan Desain Halaman Admin (`dashboard.html`)
* **Tata Letak:** Menggunakan palet variabel `:root` yang sama agar serasi, dengan navigasi tab horizontal di bagian atas (*1. Pengaturan & Musik*, *2. Foto Melayang*, *3. Buku Scrapbook*, *4. Galeri Video TV*, *5. Hadiah*).
* **Komponen Input:** Input teks dan *textarea* menggunakan latar `rgba(17, 9, 19, 0.75)`, garis tepi `1px solid var(--border-subtle)`, fokus menyala `--pink-primary`, serta tombol aksi utama bergradien `--gradient-romantic`.
* **Pratinjau Langsung:** Setiap item gambar/video/audio menampilkan *thumbnail* atau pemutar mini di kartu daftarnya beserta tombol **Naik/Turun Urutan**, **Edit**, dan **Hapus**.
