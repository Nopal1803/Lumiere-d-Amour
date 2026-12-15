/**
 * Lumiere d'Amour — Main Birthday Greeting Logic
 */
(function () {
  const MONTH_NAMES = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
  ];

  const FALLBACK_DATA = {
    settings: {
      couple_name: 'Sayangku',
      birthday_date: '2026-12-25',
      cover_title: 'Happy Birthday',
      cover_subtitle: 'Ada beberapa foto, video, dan titipan kado yang kukumpulkan buat kamu.',
      opening_text: 'Semoga tahun ini kamu lebih sering ketawa, lebih jarang capek, dan semua yang lagi kamu usahain pelan-pelan ketemu jalannya.',
      main_message: 'Selamat bertambah usia.\n\nTerima kasih sudah jadi orang yang selalu enak diajak cerita soal apa saja, dari hal penting sampai hal paling tidak penting. Semoga hari-harimu ke depan lebih ringan, badan selalu sehat, dan kita masih punya banyak waktu buat jalan bareng lagi.',
      main_photo_url: '',
      music_url: ''
    },
    floatingPhotos: [
      { id: 'f1', order: 1, image_url: 'assets/placeholder-photo.svg', caption_short: 'Foto 1' },
      { id: 'f2', order: 2, image_url: 'assets/placeholder-photo.svg', caption_short: 'Foto 2' },
      { id: 'f3', order: 3, image_url: 'assets/placeholder-photo.svg', caption_short: 'Foto 3' }
    ],
    scrapbook: [
      { id: 's1', page_order: 1, image_url: 'assets/placeholder-photo.svg', caption: 'Foto pertama yang kusimpan di album ini.', date_label: 'Bagian 1' },
      { id: 's2', page_order: 2, image_url: 'assets/placeholder-photo.svg', caption: 'Hari biasa yang ternyata seru kalau diingat lagi.', date_label: 'Bagian 2' }
    ],
    videos: [],
    gifts: [
      {
        id: 'g1',
        order: 1,
        title: 'Makan Malam Berdua',
        description: 'Pilih tempat makan yang lagi kamu pengin akhir pekan ini.',
        image_url: 'assets/placeholder-photo.svg',
        voucher_code_or_link: 'DINNER-DATE',
        is_claimed: false
      }
    ]
  };

  let appData = FALLBACK_DATA;
  let bookSheets = [];
  let flippedCount = 0;
  let currentVideoIdx = 0;
  let userPausedMusic = false;
  let countdownTimer = null;

  document.addEventListener('DOMContentLoaded', init);

  async function init() {
    renderAmbientDecorations();
    bindCoverAndMusic();

    if (!isApiConfigured()) {
      document.getElementById('configNotice').hidden = false;
      hydrateUI(FALLBACK_DATA);
      return;
    }

    try {
      appData = await apiGetAllData();
      hydrateUI(appData);
    } catch (err) {
      console.warn('Gagal memuat data live, menggunakan pratinjau:', err.message);
      hydrateUI(FALLBACK_DATA);
    }
  }

  function hydrateUI(data) {
    const s = data.settings || {};
    const coupleName = s.couple_name || 'Sayangku';

    // Cover & Hero
    document.getElementById('coverTitle').textContent = s.cover_title || 'Happy Birthday';
    document.getElementById('coverCoupleName').textContent = coupleName;
    document.getElementById('coverSubtitle').textContent = s.cover_subtitle || '';
    document.getElementById('heroCoupleName').textContent = coupleName;
    document.getElementById('heroOpeningText').textContent = s.opening_text || '';
    document.getElementById('mainPrayerBox').textContent = s.main_message || '';

    const mainPhotoEl = document.getElementById('mainCouplePhoto');
    mainPhotoEl.src = s.main_photo_url
      ? normalizeDriveMediaUrl(s.main_photo_url, 'image')
      : 'assets/placeholder-photo.svg';
    mainPhotoEl.onerror = function () {
      this.src = 'assets/placeholder-photo.svg';
    };

    // Music
    setupMusic(s.music_url);

    // Floating Polaroids
    renderFloatingAmbientPhotos(data.floatingPhotos || []);

    // Calendar & Countdown
    renderBirthdayCalendar(s.birthday_date);

    // 3D Scrapbook
    buildScrapbook(data.scrapbook || [], s.opening_text || '');

    // Retro TV
    setupRetroTV(data.videos || []);

    // Gifts
    renderGifts(data.gifts || []);
  }

  /* ==========================================================================
     Cover, Confetti & Background Music
     ========================================================================== */
  function bindCoverAndMusic() {
    const cover = document.getElementById('coverScreen');
    const openBtn = document.getElementById('openGreetingBtn');
    const musicFab = document.getElementById('musicFab');
    const audio = document.getElementById('bgAudio');

    openBtn.addEventListener('click', () => {
      cover.classList.add('opened');
      document.body.classList.remove('cover-locked');
      launchConfetti();

      if (audio.src && !userPausedMusic) {
        audio.play().then(() => {
          musicFab.classList.add('playing');
          document.getElementById('musicLabel').textContent = 'Jeda Musik';
        }).catch(() => {});
      }
    });

    musicFab.addEventListener('click', () => {
      if (!audio.src) return;
      if (audio.paused) {
        userPausedMusic = false;
        audio.play().then(() => {
          musicFab.classList.add('playing');
          document.getElementById('musicLabel').textContent = 'Jeda Musik';
        }).catch(() => {});
      } else {
        userPausedMusic = true;
        audio.pause();
        musicFab.classList.remove('playing');
        document.getElementById('musicLabel').textContent = 'Putar Musik';
      }
    });
  }

  function setupMusic(musicUrl) {
    const musicFab = document.getElementById('musicFab');
    const audio = document.getElementById('bgAudio');
    if (!musicUrl) {
      musicFab.hidden = true;
      return;
    }
    audio.src = normalizeDriveMediaUrl(musicUrl, 'audio');
    musicFab.hidden = false;
  }

  function pauseMusicForVideo() {
    const audio = document.getElementById('bgAudio');
    const musicFab = document.getElementById('musicFab');
    if (audio && !audio.paused) {
      audio.pause();
      musicFab.classList.remove('playing');
    }
  }

  function resumeMusicAfterVideo() {
    const audio = document.getElementById('bgAudio');
    const musicFab = document.getElementById('musicFab');
    if (audio && audio.src && audio.paused && !userPausedMusic) {
      audio.play().then(() => {
        musicFab.classList.add('playing');
      }).catch(() => {});
    }
  }

  /* ==========================================================================
     Ambient Layer & Floating Polaroids
     ========================================================================== */
  function renderAmbientDecorations() {
    const layer = document.getElementById('ambientLayer');
    const orbs = [
      { top: '8%', left: '10%', size: 220, color: 'rgba(255, 92, 147, 0.35)', dur: '20s' },
      { top: '52%', left: '72%', size: 260, color: 'rgba(199, 125, 255, 0.3)', dur: '24s' },
      { top: '78%', left: '16%', size: 190, color: 'rgba(244, 194, 194, 0.22)', dur: '17s' }
    ];
    orbs.forEach((o) => {
      const el = document.createElement('div');
      el.className = 'bokeh-orb';
      el.style.cssText = `top:${o.top};left:${o.left};width:${o.size}px;height:${o.size}px;background:${o.color};--dur:${o.dur};`;
      layer.appendChild(el);
    });

    for (let i = 0; i < 22; i++) {
      const star = document.createElement('div');
      star.className = 'twinkle-star';
      star.style.left = `${(i * 37 + 11) % 96}%`;
      star.style.top = `${(i * 23 + 7) % 94}%`;
      star.style.setProperty('--dur', `${2.4 + (i % 4) * 0.9}s`);
      star.style.animationDelay = `${(i % 5) * 0.6}s`;
      layer.appendChild(star);
    }

    for (let i = 0; i < 10; i++) {
      const petal = document.createElement('span');
      petal.className = 'floating-petal';
      petal.textContent = i % 2 === 0 ? '♥' : '✿';
      petal.style.left = `${(i * 11 + 4) % 94}%`;
      petal.style.setProperty('--dur', `${14 + (i % 5) * 3}s`);
      petal.style.setProperty('--drift', `${i % 2 === 0 ? 45 : -45}px`);
      petal.style.setProperty('--size', `${12 + (i % 3) * 4}px`);
      petal.style.animationDelay = `${i * 1.4}s`;
      layer.appendChild(petal);
    }
  }

  function renderFloatingAmbientPhotos(floatingPhotos) {
    const layer = document.getElementById('ambientLayer');
    layer.querySelectorAll('.floating-polaroid').forEach((el) => el.remove());

    floatingPhotos.forEach((item, index) => {
      const card = document.createElement('div');
      card.className = 'floating-polaroid';
      card.style.left = `${(index * 19 + 7) % 86}%`;
      card.style.setProperty('--dur', `${22 + (index % 4) * 3}s`);
      card.style.setProperty('--drift', `${index % 2 === 0 ? 28 : -28}px`);
      card.style.setProperty('--rot-start', `${index % 2 === 0 ? -9 : 8}deg`);
      card.style.setProperty('--rot-mid', `${index % 2 === 0 ? 7 : -7}deg`);
      card.style.animationDelay = `${index * 3.5}s`;

      const imgUrl = item.image_url
        ? normalizeDriveMediaUrl(item.image_url, 'image')
        : 'assets/placeholder-photo.svg';

      card.innerHTML = `
        <img src="${escapeHtml(imgUrl)}" alt="Memory" loading="lazy" onerror="this.src='assets/placeholder-photo.svg'">
        <span>${escapeHtml(item.caption_short || '♥')}</span>
      `;
      layer.appendChild(card);
    });
  }

  /* ==========================================================================
     Calendar & Countdown
     ========================================================================== */
  function renderBirthdayCalendar(dateStr) {
    const parsed = parseLocalDate(dateStr) || new Date(2026, 11, 25);
    const year = parsed.getFullYear();
    const month = parsed.getMonth();
    const day = parsed.getDate();

    document.getElementById('coverDateBadge').textContent = `${day} ${MONTH_NAMES[month]} ${year}`;
    document.getElementById('calMonthName').textContent = MONTH_NAMES[month];
    document.getElementById('calYearNum').textContent = year;

    const firstWeekday = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const grid = document.getElementById('calendarDays');
    grid.innerHTML = '';

    for (let i = 0; i < firstWeekday; i++) {
      const blank = document.createElement('div');
      blank.className = 'cal-day empty';
      grid.appendChild(blank);
    }

    for (let d = 1; d <= daysInMonth; d++) {
      const cell = document.createElement('div');
      cell.className = d === day ? 'cal-day special-day' : 'cal-day';
      cell.textContent = d;
      if (d === day) cell.title = 'Hari Spesial!';
      grid.appendChild(cell);
    }

    if (countdownTimer) clearInterval(countdownTimer);
    const updateCountdown = () => {
      const now = new Date();
      const target = new Date(year, month, day, 0, 0, 0);
      let diff = target.getTime() - now.getTime();
      const label = document.getElementById('countdownLabel');

      if (Math.abs(diff) < 86400000 && now.getDate() === day && now.getMonth() === month) {
        label.textContent = 'Hari ini ulang tahunmu!';
        diff = 0;
      } else if (diff < 0) {
        label.textContent = 'Sudah lewat dari hari ulang tahun';
        diff = Math.abs(diff);
      } else {
        label.textContent = 'Menuju hari ulang tahun';
      }

      const days = Math.floor(diff / (1000 * 60 * 60 * 24));
      const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
      const mins = Math.floor((diff / (1000 * 60)) % 60);
      const secs = Math.floor((diff / 1000) % 60);

      document.getElementById('cdDays').textContent = days;
      document.getElementById('cdHours').textContent = hours;
      document.getElementById('cdMinutes').textContent = mins;
      document.getElementById('cdSeconds').textContent = secs;
    };

    updateCountdown();
    countdownTimer = setInterval(updateCountdown, 1000);
  }

  function parseLocalDate(str) {
    if (!str) return null;
    const m = String(str).match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return null;
    return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  }

  /* ==========================================================================
     3D Double-Sided Hardcover Scrapbook
     ========================================================================== */
  function buildScrapbook(entries, openingText) {
    const wrapper = document.getElementById('bookPagesWrapper');
    wrapper.querySelectorAll('.book-sheet').forEach((el) => el.remove());

    // Sheet 0: Front Cover + Kata Pengantar on back
    const sheetDefs = [
      {
        front: { type: 'cover', title: 'Album Kita', subtitle: 'Klik halaman ini untuk membuka' },
        back: { type: 'preface', title: 'Catatan Awal', text: openingText || 'Kumpulan foto yang sempat kita abadikan.' }
      }
    ];

    for (let i = 0; i < entries.length; i += 2) {
      sheetDefs.push({
        front: { type: 'entry', entry: entries[i], pageNum: i + 1 },
        back: entries[i + 1]
          ? { type: 'entry', entry: entries[i + 1], pageNum: i + 2 }
          : { type: 'end', title: 'Halaman Terakhir', text: 'Masih banyak foto yang belum masuk ke sini. Nanti kita tambah lagi.' }
      });
    }

    bookSheets = [];
    flippedCount = 0;

    sheetDefs.forEach((def, idx) => {
      const sheet = document.createElement('div');
      sheet.className = 'book-sheet';
      sheet.innerHTML = `
        <div class="sheet-face sheet-front">${renderSheetFace(def.front)}</div>
        <div class="sheet-face sheet-back">${renderSheetFace(def.back)}</div>
      `;

      sheet.addEventListener('click', () => {
        if (sheet.classList.contains('flipped')) {
          flippedCount = idx;
        } else {
          flippedCount = idx + 1;
        }
        syncBookState();
      });

      wrapper.appendChild(sheet);
      bookSheets.push(sheet);
    });

    bindBookNavigation();
    syncBookState();
  }

  function renderSheetFace(face) {
    if (face.type === 'cover') {
      return `
        <div class="sheet-cover-front" style="height:100%;display:flex;flex-direction:column;justify-content:center;align-items:center;padding:1rem;border-radius:8px;">
          <h3>${escapeHtml(face.title)}</h3>
          <p style="font-size:0.85rem;color:#E2C4D3;">${escapeHtml(face.subtitle)}</p>
        </div>
      `;
    }
    if (face.type === 'preface' || face.type === 'end') {
      return `
        <div style="height:100%;display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center;color:var(--ink-dark);padding:0.75rem;">
          <h4 class="font-display" style="font-size:1.15rem;color:#5E1F3F;margin-bottom:0.65rem;">${escapeHtml(face.title)}</h4>
          <p class="font-hand" style="font-size:1.2rem;line-height:1.35;">${escapeHtml(face.text)}</p>
        </div>
      `;
    }
    const e = face.entry;
    const imgUrl = e.image_url ? normalizeDriveMediaUrl(e.image_url, 'image') : 'assets/placeholder-photo.svg';
    return `
      <div class="sheet-photo-box">
        <img src="${escapeHtml(imgUrl)}" alt="${escapeHtml(e.caption || 'Kenangan')}" loading="lazy" onerror="this.src='assets/placeholder-photo.svg'">
      </div>
      <div class="sheet-meta">
        <span class="sheet-date">${escapeHtml(e.date_label || '')}</span>
        <p class="sheet-caption">${escapeHtml(e.caption || '')}</p>
        <div class="sheet-page-num">Hal. ${face.pageNum}</div>
      </div>
    `;
  }

  function syncBookState() {
    const total = bookSheets.length;
    bookSheets.forEach((sheet, idx) => {
      if (idx < flippedCount) {
        sheet.classList.add('flipped');
        sheet.style.zIndex = idx + 1;
      } else {
        sheet.classList.remove('flipped');
        sheet.style.zIndex = total - idx;
      }
    });

    document.getElementById('bookPrevBtn').disabled = flippedCount <= 0;
    document.getElementById('bookNextBtn').disabled = flippedCount >= total;
    document.getElementById('bookIndicator').textContent =
      flippedCount === 0 ? 'Sampul Depan' : `Lembar ${flippedCount} / ${total}`;
  }

  function bindBookNavigation() {
    const prevBtn = document.getElementById('bookPrevBtn');
    const nextBtn = document.getElementById('bookNextBtn');
    const stage = document.getElementById('bookPagesWrapper');

    prevBtn.onclick = () => {
      if (flippedCount > 0) {
        flippedCount--;
        syncBookState();
      }
    };
    nextBtn.onclick = () => {
      if (flippedCount < bookSheets.length) {
        flippedCount++;
        syncBookState();
      }
    };

    let touchStartX = 0;
    stage.ontouchstart = (e) => {
      touchStartX = e.changedTouches[0].screenX;
    };
    stage.ontouchend = (e) => {
      const dx = e.changedTouches[0].screenX - touchStartX;
      if (dx < -45 && flippedCount < bookSheets.length) {
        flippedCount++;
        syncBookState();
      } else if (dx > 45 && flippedCount > 0) {
        flippedCount--;
        syncBookState();
      }
    };
  }

  /* ==========================================================================
     Retro-Modern Television (Video Gallery)
     ========================================================================== */
  function setupRetroTV(videos) {
    const prevBtn = document.getElementById('tvPrevBtn');
    const nextBtn = document.getElementById('tvNextBtn');

    if (!videos || videos.length === 0) {
      prevBtn.disabled = true;
      nextBtn.disabled = true;
      return;
    }

    currentVideoIdx = 0;
    prevBtn.disabled = videos.length <= 1;
    nextBtn.disabled = videos.length <= 1;

    prevBtn.onclick = () => switchTvChannel(videos, (currentVideoIdx - 1 + videos.length) % videos.length);
    nextBtn.onclick = () => switchTvChannel(videos, (currentVideoIdx + 1) % videos.length);

    renderTvChannel(videos[0], 0);
  }

  function switchTvChannel(videos, nextIdx) {
    const staticOverlay = document.getElementById('tvStaticOverlay');
    staticOverlay.classList.add('active');
    setTimeout(() => {
      currentVideoIdx = nextIdx;
      renderTvChannel(videos[nextIdx], nextIdx);
      setTimeout(() => staticOverlay.classList.remove('active'), 180);
    }, 220);
  }

  function renderTvChannel(video, idx) {
    const container = document.getElementById('tvMediaContainer');
    const chBadge = document.getElementById('tvChBadge');
    const titleEl = document.getElementById('tvVideoTitle');
    const descEl = document.getElementById('tvVideoDesc');

    chBadge.textContent = `CH ${String(idx + 1).padStart(2, '0')}`;
    titleEl.textContent = video.title || `Saluran ${idx + 1}`;
    descEl.textContent = video.description || '';

    const rawUrl = video.video_url || '';
    if (isDriveUrl(rawUrl)) {
      const embedUrl = normalizeDriveMediaUrl(rawUrl, 'video_preview');
      container.innerHTML = `<iframe src="${escapeHtml(embedUrl)}" allow="autoplay; encrypted-media" allowfullscreen></iframe>`;
      return;
    }

    container.innerHTML = `
      <video controls playsinline preload="metadata" src="${escapeHtml(rawUrl)}"></video>
    `;
    const vidEl = container.querySelector('video');
    vidEl.addEventListener('play', pauseMusicForVideo);
    vidEl.addEventListener('pause', resumeMusicAfterVideo);
    vidEl.addEventListener('ended', resumeMusicAfterVideo);
  }

  /* ==========================================================================
     Interactive Gifts
     ========================================================================== */
  function renderGifts(gifts) {
    const grid = document.getElementById('giftsGrid');
    grid.innerHTML = '';

    if (!gifts || gifts.length === 0) {
      grid.innerHTML = '<p style="text-align:center;color:var(--text-muted);grid-column:1/-1;">Belum ada hadiah yang ditambahkan.</p>';
      return;
    }

    gifts.forEach((gift) => {
      const card = document.createElement('div');
      const claimed = Boolean(gift.is_claimed);
      card.className = claimed ? 'gift-card unboxed' : 'gift-card';

      const imgUrl = gift.image_url
        ? normalizeDriveMediaUrl(gift.image_url, 'image')
        : 'assets/placeholder-photo.svg';
      const voucher = gift.voucher_code_or_link || '';
      const isLink = /^https?:\/\//i.test(voucher);

      card.innerHTML = `
        <div class="gift-box-closed" role="button" tabindex="0" aria-label="Buka kado ${escapeHtml(gift.title)}">
          <div class="gift-ribbon-icon">&#127873;</div>
          <h3 class="gift-title">${escapeHtml(gift.title || 'Hadiah')}</h3>
          <p style="font-size:0.84rem;color:var(--pink-soft);">Klik untuk buka</p>
        </div>
        <div class="gift-open-content">
          <img class="gift-img" src="${escapeHtml(imgUrl)}" alt="${escapeHtml(gift.title)}" onerror="this.src='assets/placeholder-photo.svg'">
          <h3 class="gift-title">${escapeHtml(gift.title || 'Hadiah')}</h3>
          <p class="gift-desc">${escapeHtml(gift.description || '')}</p>
          ${voucher ? `<div class="gift-voucher">${isLink ? `<a href="${escapeHtml(voucher)}" target="_blank" rel="noopener noreferrer">Buka Tautan Hadiah</a>` : `Kode: <strong>${escapeHtml(voucher)}</strong>`}</div>` : ''}
          <button class="btn-claim ${claimed ? 'claimed' : ''}" type="button" ${claimed ? 'disabled' : ''}>
            ${claimed ? 'Sudah diklaim ✓' : 'Klaim Hadiah'}
          </button>
        </div>
      `;

      const closedBox = card.querySelector('.gift-box-closed');
      closedBox.addEventListener('click', () => card.classList.add('unboxed'));
      closedBox.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          card.classList.add('unboxed');
        }
      });

      const claimBtn = card.querySelector('.btn-claim');
      claimBtn.addEventListener('click', async () => {
        if (claimBtn.disabled) return;
        claimBtn.disabled = true;
        claimBtn.textContent = 'Memproses...';

        if (!isApiConfigured()) {
          claimBtn.classList.add('claimed');
          claimBtn.textContent = 'Hadiah Sudah Diklaim ✓';
          return;
        }

        try {
          await apiPost({ action: 'claimGift', id: gift.id });
          claimBtn.classList.add('claimed');
          claimBtn.textContent = 'Hadiah Sudah Diklaim ✓';
        } catch (err) {
          claimBtn.disabled = false;
          claimBtn.textContent = 'Klaim Hadiah';
          alert('Gagal mengklaim hadiah: ' + err.message);
        }
      });

      grid.appendChild(card);
    });
  }

  /* ==========================================================================
     Confetti Burst on Cover Open
     ========================================================================== */
  function launchConfetti() {
    const canvas = document.getElementById('confettiCanvas');
    const ctx = canvas.getContext('2d');
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    const colors = ['#FF5C93', '#FF9EBB', '#C77DFF', '#F4C2C2', '#FFF5F8'];
    const particles = Array.from({ length: 90 }, () => ({
      x: canvas.width / 2,
      y: canvas.height * 0.45,
      vx: (Math.random() - 0.5) * 14,
      vy: (Math.random() - 0.85) * 14,
      size: Math.random() * 7 + 4,
      color: colors[Math.floor(Math.random() * colors.length)],
      alpha: 1
    }));

    let frame = 0;
    function tick() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      particles.forEach((p) => {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.35;
        p.alpha -= 0.012;
        if (p.alpha > 0) {
          ctx.globalAlpha = p.alpha;
          ctx.fillStyle = p.color;
          ctx.fillRect(p.x, p.y, p.size, p.size * 0.6);
        }
      });
      frame++;
      if (frame < 95) {
        requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    }
    requestAnimationFrame(tick);
  }
})();
