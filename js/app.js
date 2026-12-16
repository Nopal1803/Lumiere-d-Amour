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
        voucher_code_or_link: 'DINNER-DATE'
      }
    ]
  };

  let appData = FALLBACK_DATA;
  let bookSheets = [];
  let flippedCount = 0;
  let currentVideoIdx = 0;
  let userPausedMusic = false;
  let hasMusicUrl = false;
  let coverOpened = false;
  const mediaBlobCache = {};

  document.addEventListener('DOMContentLoaded', init);

  async function init() {
    renderAmbientDecorations();
    bindCoverAndMusic();
    bindTvControls();
    bindCaptionModal();
    initScrollAnimations();

    let progress = 8;
    setLoadingProgress(progress);

    const ticker = setInterval(() => {
      if (progress < 72) {
        progress += Math.random() * 8 + 3;
        setLoadingProgress(Math.min(72, Math.round(progress)));
      }
    }, 200);

    if (!isApiConfigured()) {
      document.getElementById('configNotice').hidden = false;
      appData = FALLBACK_DATA;
    } else {
      try {
        appData = await apiGetAllData();
      } catch (err) {
        console.warn('Gagal memuat data live, menggunakan pratinjau:', err.message);
        appData = FALLBACK_DATA;
      }
    }

    clearInterval(ticker);
    setLoadingProgress(80);
    await hydrateUI(appData);

    setLoadingProgress(92);
    await preloadKeyAssets(appData);
    setLoadingProgress(100);

    setTimeout(() => {
      document.getElementById('loadingScreen').classList.add('done');
    }, 320);
  }

  function setLoadingProgress(pct) {
    const val = Math.max(0, Math.min(100, Math.round(pct)));
    document.getElementById('loadingBarFill').style.width = `${val}%`;
    document.getElementById('loadingPercent').textContent = `${val}%`;
  }

  function preloadKeyAssets(data) {
    const urls = [];
    if (data.settings && data.settings.main_photo_url) {
      urls.push(normalizeDriveMediaUrl(data.settings.main_photo_url, 'image'));
    }
    (data.floatingPhotos || []).slice(0, 4).forEach((p) => {
      if (p.image_url) urls.push(normalizeDriveMediaUrl(p.image_url, 'image'));
    });
    (data.scrapbook || []).slice(0, 2).forEach((p) => {
      if (p.image_url) urls.push(normalizeDriveMediaUrl(p.image_url, 'image'));
    });

    if (urls.length === 0) return Promise.resolve();

    const loaders = urls.map((u) => new Promise((resolve) => {
      const img = new Image();
      img.onload = resolve;
      img.onerror = resolve;
      img.src = u;
    }));

    const timeout = new Promise((resolve) => setTimeout(resolve, 2500));
    return Promise.race([Promise.all(loaders), timeout]);
  }

  async function hydrateUI(data) {
    const s = data.settings || {};
    const coupleName = s.couple_name || 'Sayangku';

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

    renderFloatingAmbientPhotos(data.floatingPhotos || []);
    renderBirthdayCalendar(s.birthday_date);
    buildScrapbook(data.scrapbook || []);
    renderGifts(data.gifts || []);

    // TV langsung siap streaming sesuai koneksi tanpa memblokir loading
    setupRetroTV(data.videos || []);

    // Tunggu musik maksimal 5 detik agar siap saat cover dibuka
    await Promise.race([
      setupMusic(s.music_url),
      new Promise((resolve) => setTimeout(resolve, 5000))
    ]);
  }

  function initScrollAnimations() {
    const sections = document.querySelectorAll('.airy-section');
    if (!('IntersectionObserver' in window)) {
      sections.forEach((s) => s.classList.add('in-view'));
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('in-view');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1 }
    );
    sections.forEach((s) => observer.observe(s));
  }

  /* ==========================================================================
     Cover, Confetti & Spotify-Style Background Music
     ========================================================================== */
  function bindCoverAndMusic() {
    const cover = document.getElementById('coverScreen');
    const openBtn = document.getElementById('openGreetingBtn');
    const playerBox = document.getElementById('musicPlayer');
    const toggleBtn = document.getElementById('musicToggleBtn');
    const audio = document.getElementById('bgAudio');

    openBtn.addEventListener('click', () => {
      coverOpened = true;
      cover.classList.add('opened');
      document.body.classList.remove('cover-locked');
      launchConfetti();

      if (hasMusicUrl && !userPausedMusic) {
        playerBox.hidden = false;
        if (audio.src) {
          audio.play().then(() => {
            syncMusicUI(true);
          }).catch(() => {
            syncMusicUI(false);
          });
        }
      }
    });

    toggleBtn.addEventListener('click', () => {
      if (!hasMusicUrl) return;
      if (audio.paused) {
        userPausedMusic = false;
        audio.play().then(() => syncMusicUI(true)).catch(() => {});
      } else {
        userPausedMusic = true;
        audio.pause();
        syncMusicUI(false);
      }
    });

    audio.addEventListener('timeupdate', () => {
      if (!audio.duration) return;
      const pct = (audio.currentTime / audio.duration) * 100;
      document.getElementById('musicProgressFill').style.width = `${pct}%`;
    });

    // Fallback if Drive uc?export=download fails in <audio>
    audio.addEventListener('error', () => {
      if (audio.dataset.fallbackTried) return;
      const raw = audio.dataset.rawUrl || '';
      const m = raw.match(/\/file\/d\/([a-zA-Z0-9_-]+)/) || raw.match(/[?&]id=([a-zA-Z0-9_-]+)/);
      if (m && raw.includes('drive.google.com')) {
        audio.dataset.fallbackTried = '1';
        audio.src = `https://docs.google.com/uc?export=open&id=${m[1]}`;
        audio.load();
      }
    });
  }

  async function resolvePlayableMediaUrl(rawUrl, timeoutMs = 10000) {
    if (!rawUrl) return '';
    if (mediaBlobCache[rawUrl]) return mediaBlobCache[rawUrl];
    const resolved = await fetchDriveMediaBlobUrl(rawUrl, timeoutMs);
    mediaBlobCache[rawUrl] = resolved;
    return resolved;
  }

  async function setupMusic(musicUrl) {
    const playerBox = document.getElementById('musicPlayer');
    const audio = document.getElementById('bgAudio');
    if (!musicUrl) {
      hasMusicUrl = false;
      playerBox.hidden = true;
      return;
    }
    hasMusicUrl = true;
    audio.dataset.rawUrl = musicUrl;
    audio.dataset.fallbackTried = '';
    audio.src = await resolvePlayableMediaUrl(musicUrl, 20000);
    audio.load();

    if (coverOpened && !userPausedMusic) {
      playerBox.hidden = false;
      audio.play().then(() => syncMusicUI(true)).catch(() => syncMusicUI(false));
    }
  }

  function syncMusicUI(isPlaying) {
    const playerBox = document.getElementById('musicPlayer');
    const icon = document.getElementById('musicToggleIcon');
    const status = document.getElementById('musicStatusText');

    playerBox.classList.toggle('playing', isPlaying);
    icon.innerHTML = isPlaying ? '&#10074;&#10074;' : '&#9654;';
    status.textContent = isPlaying ? 'Memutar' : 'Dijeda';
  }

  function pauseMusicForVideo() {
    const audio = document.getElementById('bgAudio');
    if (audio && !audio.paused) {
      audio.pause();
      syncMusicUI(false);
    }
  }

  function resumeMusicAfterVideo() {
    const audio = document.getElementById('bgAudio');
    if (hasMusicUrl && audio && audio.paused && !userPausedMusic) {
      audio.play().then(() => syncMusicUI(true)).catch(() => {});
    }
  }

  /* ==========================================================================
     Rich Romantic Ambient Layer (Bokeh, Stars, Hearts, Flowers, Sprinkles, Polaroids)
     ========================================================================== */
  function renderAmbientDecorations() {
    const layer = document.getElementById('ambientLayer');
    const orbs = [
      { top: '6%', left: '8%', size: 220, color: 'rgba(255, 92, 147, 0.38)', dur: '18s' },
      { top: '42%', left: '68%', size: 250, color: 'rgba(199, 125, 255, 0.34)', dur: '22s' },
      { top: '76%', left: '12%', size: 210, color: 'rgba(244, 194, 194, 0.25)', dur: '16s' },
      { top: '22%', left: '52%', size: 170, color: 'rgba(255, 158, 187, 0.24)', dur: '20s' }
    ];
    orbs.forEach((o) => {
      const el = document.createElement('div');
      el.className = 'bokeh-orb';
      el.style.cssText = `top:${o.top};left:${o.left};width:${o.size}px;height:${o.size}px;background:${o.color};--dur:${o.dur};`;
      layer.appendChild(el);
    });

    for (let i = 0; i < 24; i++) {
      const star = document.createElement('div');
      star.className = 'twinkle-star';
      star.style.left = `${(i * 29 + 5) % 97}%`;
      star.style.top = `${(i * 19 + 4) % 95}%`;
      star.style.setProperty('--dur', `${2.4 + (i % 4) * 0.8}s`);
      star.style.animationDelay = `${(i % 6) * 0.5}s`;
      layer.appendChild(star);
    }

    const symbols = ['♥', '✿', '❀', '♥', '♡'];
    const symColors = ['#FF5C93', '#FF9EBB', '#F4C2C2', '#C77DFF'];
    for (let i = 0; i < 12; i++) {
      const petal = document.createElement('span');
      petal.className = 'floating-petal';
      petal.textContent = symbols[i % symbols.length];
      petal.style.left = `${(i * 8 + 4) % 94}%`;
      petal.style.setProperty('--color', symColors[i % symColors.length]);
      petal.style.setProperty('--dur', `${14 + (i % 4) * 2.5}s`);
      petal.style.setProperty('--drift', `${i % 2 === 0 ? 42 : -42}px`);
      petal.style.setProperty('--size', `${13 + (i % 3) * 4}px`);
      petal.style.animationDelay = `${i * 1.1}s`;
      layer.appendChild(petal);
    }

    const sprinkleColors = ['#FF5C93', '#FF9EBB', '#C77DFF', '#F4C2C2', '#FFF5F8'];
    for (let i = 0; i < 12; i++) {
      const sp = document.createElement('span');
      sp.className = 'floating-sprinkle';
      sp.style.left = `${(i * 13 + 3) % 95}%`;
      sp.style.setProperty('--color', sprinkleColors[i % sprinkleColors.length]);
      sp.style.setProperty('--w', `${4 + (i % 3)}px`);
      sp.style.setProperty('--h', `${9 + (i % 3) * 2}px`);
      sp.style.setProperty('--dur', `${11 + (i % 4) * 2}s`);
      sp.style.setProperty('--drift', `${i % 2 === 0 ? 30 : -30}px`);
      sp.style.animationDelay = `${i * 0.9}s`;
      layer.appendChild(sp);
    }
  }

  function renderFloatingAmbientPhotos(floatingPhotos) {
    const layer = document.getElementById('ambientLayer');
    layer.querySelectorAll('.floating-polaroid').forEach((el) => el.remove());

    const dirs = ['dir-up', 'dir-down', 'dir-right', 'dir-left'];

    floatingPhotos.forEach((item, index) => {
      const dir = dirs[Math.floor(Math.random() * dirs.length)];
      const card = document.createElement('div');
      card.className = `floating-polaroid ${dir}`;

      if (dir === 'dir-up' || dir === 'dir-down') {
        card.style.left = `${Math.floor(Math.random() * 80) + 4}%`;
      } else {
        card.style.top = `${Math.floor(Math.random() * 78) + 6}%`;
      }

      card.style.setProperty('--dur', `${18 + Math.floor(Math.random() * 8)}s`);
      card.style.setProperty('--drift', `${(Math.random() > 0.5 ? 1 : -1) * (18 + Math.floor(Math.random() * 24))}px`);
      card.style.setProperty('--rot-start', `${Math.floor(Math.random() * 18) - 9}deg`);
      card.style.setProperty('--rot-end', `${Math.floor(Math.random() * 18) - 9}deg`);
      card.style.animationDelay = `${(index * 2.2) + Math.random() * 1.5}s`;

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
     Birthday Calendar (No Countdown, Reads Spreadsheet Date Accurately)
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
  }

  function parseLocalDate(str) {
    if (!str) return null;
    const raw = String(str).trim();
    const iso = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (iso) {
      return new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
    }
    const dmy = raw.match(/^(\d{2})[\/\-](\d{2})[\/\-](\d{4})/);
    if (dmy) {
      return new Date(Number(dmy[3]), Number(dmy[2]) - 1, Number(dmy[1]));
    }
    const ts = Date.parse(raw);
    if (!Number.isNaN(ts)) {
      const d = new Date(ts);
      return new Date(d.getFullYear(), d.getMonth(), d.getDate());
    }
    return null;
  }

  /* ==========================================================================
     3D Double-Sided Hardcover Album (Direct to Content, No Front Cover)
     ========================================================================== */
  function buildScrapbook(entries) {
    const wrapper = document.getElementById('bookPagesWrapper');
    wrapper.querySelectorAll('.book-sheet').forEach((el) => el.remove());

    const sheetDefs = [];
    if (!entries || entries.length === 0) {
      sheetDefs.push({
        front: { type: 'empty', title: 'Album Masih Kosong', text: 'Tambahkan foto kenangan melalui Dashboard Admin.' },
        back: { type: 'empty', title: 'Album Kita', text: 'Tempat menyimpan foto berdua.' }
      });
    } else {
      for (let i = 0; i < entries.length; i += 2) {
        sheetDefs.push({
          front: { type: 'entry', entry: entries[i], pageNum: i + 1 },
          back: entries[i + 1]
            ? { type: 'entry', entry: entries[i + 1], pageNum: i + 2 }
            : { type: 'empty', title: 'Halaman Terakhir', text: 'Masih banyak foto yang belum masuk ke sini. Nanti kita tambah lagi.' }
        });
      }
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
    requestAnimationFrame(markOverflowingCaptions);
  }

  function renderSheetFace(face) {
    if (face.type === 'empty') {
      return `
        <div style="height:100%;display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center;color:var(--ink-dark);padding:0.75rem;">
          <h4 class="font-display" style="font-size:1.1rem;color:#5E1F3F;margin-bottom:0.5rem;">${escapeHtml(face.title)}</h4>
          <p class="font-hand" style="font-size:1.15rem;line-height:1.3;">${escapeHtml(face.text)}</p>
        </div>
      `;
    }
    const e = face.entry;
    const imgUrl = e.image_url ? normalizeDriveMediaUrl(e.image_url, 'image') : 'assets/placeholder-photo.svg';
    const cleanDateLabel = formatLabelDate(e.date_label);
    return `
      <div class="sheet-photo-box">
        <img src="${escapeHtml(imgUrl)}" alt="${escapeHtml(e.caption || 'Kenangan')}" loading="lazy" onerror="this.src='assets/placeholder-photo.svg'">
      </div>
      <div class="sheet-meta">
        ${cleanDateLabel ? `<span class="sheet-date">${escapeHtml(cleanDateLabel)}</span>` : ''}
        <p class="sheet-caption">${escapeHtml(e.caption || '')}</p>
        <button class="read-more-btn" type="button" hidden data-img="${escapeHtml(imgUrl)}" data-date="${escapeHtml(cleanDateLabel)}" data-caption="${escapeHtml(e.caption || '')}">Baca selengkapnya</button>
      </div>
    `;
  }

  function formatLabelDate(val) {
    if (!val) return '';
    const str = String(val).trim();
    if (/GMT[+-]|^\w{3}\s\w{3}\s\d{1,2}\s\d{4}/.test(str)) {
      const ts = Date.parse(str);
      if (!Number.isNaN(ts)) {
        const d = new Date(ts);
        return `${d.getDate()} ${MONTH_NAMES[d.getMonth()].slice(0, 3)} ${d.getFullYear()}`;
      }
    }
    return str;
  }

  function markOverflowingCaptions() {
    document.querySelectorAll('.sheet-meta').forEach((meta) => {
      const cap = meta.querySelector('.sheet-caption');
      const btn = meta.querySelector('.read-more-btn');
      if (!cap || !btn) return;
      if (cap.scrollHeight > cap.clientHeight + 2) {
        btn.hidden = false;
        btn.onclick = (ev) => {
          ev.stopPropagation();
          openCaptionModal(btn.dataset.img, btn.dataset.date, btn.dataset.caption);
        };
      }
    });
  }

  function bindCaptionModal() {
    const modal = document.getElementById('captionModal');
    const closeBtn = document.getElementById('closeCaptionModal');
    closeBtn.addEventListener('click', () => { modal.hidden = true; });
    modal.addEventListener('click', (e) => {
      if (e.target === modal) modal.hidden = true;
    });
  }

  function openCaptionModal(imgUrl, dateLabel, caption) {
    document.getElementById('modalPhoto').src = imgUrl || 'assets/placeholder-photo.svg';
    document.getElementById('modalDateLabel').textContent = dateLabel || '';
    document.getElementById('modalCaptionText').textContent = caption || '';
    document.getElementById('captionModal').hidden = false;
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
    document.getElementById('bookIndicator').textContent = `Lembar ${Math.min(flippedCount + 1, total)} / ${total}`;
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
     Retro-Modern Television (Custom Video Player, No Drive Popup/Iframe)
     ========================================================================== */
  function setupRetroTV(videos) {
    const prevBtn = document.getElementById('tvPrevBtn');
    const nextBtn = document.getElementById('tvNextBtn');
    const videoEl = document.getElementById('tvVideoEl');
    const centerPlay = document.getElementById('tvCenterPlay');
    const emptyMsg = document.getElementById('tvEmptyMsg');
    const controlsWrap = document.getElementById('tvPlayerControls');

    if (!videos || videos.length === 0) {
      prevBtn.disabled = true;
      nextBtn.disabled = true;
      videoEl.hidden = true;
      centerPlay.hidden = true;
      emptyMsg.hidden = false;
      controlsWrap.style.opacity = '0.45';
      controlsWrap.style.pointerEvents = 'none';
      return;
    }

    controlsWrap.style.opacity = '1';
    controlsWrap.style.pointerEvents = 'auto';
    emptyMsg.hidden = true;
    videoEl.hidden = false;
    centerPlay.hidden = false;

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

  let tvLoadToken = 0;

  async function renderTvChannel(video, idx) {
    const videoEl = document.getElementById('tvVideoEl');
    const centerPlay = document.getElementById('tvCenterPlay');
    const chBadge = document.getElementById('tvChBadge');
    const titleEl = document.getElementById('tvVideoTitle');
    const descEl = document.getElementById('tvVideoDesc');
    const emptyMsg = document.getElementById('tvEmptyMsg');

    const loadToken = ++tvLoadToken;

    chBadge.textContent = `CH ${String(idx + 1).padStart(2, '0')}`;
    titleEl.textContent = video.title || `Saluran ${idx + 1}`;
    descEl.textContent = video.description || '';

    // Reset player state
    videoEl.pause();
    videoEl.removeAttribute('src');
    videoEl.load();
    centerPlay.hidden = false;
    document.getElementById('tvSeekBar').value = 0;
    document.getElementById('tvTimeCurrent').textContent = '00:00';
    document.getElementById('tvTimeTotal').textContent = '00:00';
    document.getElementById('tvPlayBtn').innerHTML = '&#9654;';

    const rawUrl = video.video_url || '';
    videoEl.dataset.rawUrl = rawUrl;
    videoEl.dataset.fallbackTried = '';
    videoEl.dataset.loadToken = String(loadToken);

    if (!rawUrl) {
      videoEl.hidden = true;
      centerPlay.hidden = true;
      emptyMsg.hidden = false;
      emptyMsg.textContent = 'Video ini belum memiliki tautan.';
      return;
    }

    // Show loading state while resolving the playable source
    videoEl.hidden = true;
    centerPlay.hidden = true;
    emptyMsg.hidden = false;
    emptyMsg.textContent = 'Memuat video...';

    let resolvedUrl = '';
    try {
      resolvedUrl = await resolvePlayableMediaUrl(rawUrl, 45000);
    } catch (_) {
      resolvedUrl = normalizeDriveMediaUrl(rawUrl, 'video');
    }

    // Ignore stale loads (user switched channel quickly)
    if (loadToken !== tvLoadToken) return;

    if (!resolvedUrl) {
      videoEl.hidden = true;
      centerPlay.hidden = true;
      emptyMsg.hidden = false;
      emptyMsg.textContent = 'Video tidak bisa dimuat.';
      return;
    }

    emptyMsg.hidden = true;
    emptyMsg.textContent = 'Belum ada video yang diunggah.';
    videoEl.hidden = false;
    centerPlay.hidden = false;
    videoEl.src = resolvedUrl;
    videoEl.load();
  }

  function bindTvControls() {
    const videoEl = document.getElementById('tvVideoEl');
    const centerPlay = document.getElementById('tvCenterPlay');
    const playBtn = document.getElementById('tvPlayBtn');
    const rewindBtn = document.getElementById('tvRewindBtn');
    const forwardBtn = document.getElementById('tvForwardBtn');
    const seekBar = document.getElementById('tvSeekBar');
    const muteBtn = document.getElementById('tvMuteBtn');
    const volumeBar = document.getElementById('tvVolumeBar');
    const timeCurr = document.getElementById('tvTimeCurrent');
    const timeTotal = document.getElementById('tvTimeTotal');

    const togglePlay = () => {
      if (!videoEl.src) return;
      if (videoEl.paused) {
        videoEl.play().catch(() => {});
      } else {
        videoEl.pause();
      }
    };

    playBtn.addEventListener('click', togglePlay);
    centerPlay.addEventListener('click', togglePlay);
    videoEl.addEventListener('click', togglePlay);

    rewindBtn.addEventListener('click', () => {
      if (!videoEl.src) return;
      videoEl.currentTime = Math.max(0, videoEl.currentTime - 10);
    });

    forwardBtn.addEventListener('click', () => {
      if (!videoEl.src || !videoEl.duration) return;
      videoEl.currentTime = Math.min(videoEl.duration, videoEl.currentTime + 10);
    });

    seekBar.addEventListener('input', () => {
      if (!videoEl.duration) return;
      videoEl.currentTime = (Number(seekBar.value) / 100) * videoEl.duration;
    });

    volumeBar.addEventListener('input', () => {
      videoEl.volume = Number(volumeBar.value);
      videoEl.muted = videoEl.volume === 0;
      muteBtn.innerHTML = videoEl.muted ? '&#128263;' : '&#128266;';
    });

    muteBtn.addEventListener('click', () => {
      videoEl.muted = !videoEl.muted;
      muteBtn.innerHTML = videoEl.muted ? '&#128263;' : '&#128266;';
    });

    videoEl.addEventListener('loadedmetadata', () => {
      timeTotal.textContent = formatTime(videoEl.duration);
    });

    videoEl.addEventListener('timeupdate', () => {
      timeCurr.textContent = formatTime(videoEl.currentTime);
      if (videoEl.duration) {
        seekBar.value = (videoEl.currentTime / videoEl.duration) * 100;
      }
    });

    videoEl.addEventListener('play', () => {
      centerPlay.hidden = true;
      playBtn.innerHTML = '&#10074;&#10074;';
      pauseMusicForVideo();
    });

    videoEl.addEventListener('pause', () => {
      centerPlay.hidden = false;
      playBtn.innerHTML = '&#9654;';
      resumeMusicAfterVideo();
    });

    videoEl.addEventListener('ended', () => {
      centerPlay.hidden = false;
      playBtn.innerHTML = '&#9654;';
      resumeMusicAfterVideo();
    });

    videoEl.addEventListener('error', () => {
      if (videoEl.dataset.fallbackTried) return;
      const raw = videoEl.dataset.rawUrl || '';
      const fileId = extractDriveFileId(raw);
      if (!fileId) return;

      // First fallback: Google Drive download endpoint
      if (videoEl.dataset.fallbackTried !== 'download') {
        videoEl.dataset.fallbackTried = 'download';
        videoEl.src = `https://drive.usercontent.google.com/download?id=${fileId}&export=download&confirm=t`;
        videoEl.load();
        return;
      }

      // Last fallback: docs.google.com/uc (may still fail in some browsers due to ORB)
      if (videoEl.dataset.fallbackTried !== 'docs') {
        videoEl.dataset.fallbackTried = 'docs';
        videoEl.src = `https://docs.google.com/uc?export=open&id=${fileId}`;
        videoEl.load();
      }
    });
  }

  function formatTime(sec) {
    if (!Number.isFinite(sec) || sec < 0) return '00:00';
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  /* ==========================================================================
     Interactive Scratch-Card Gifts
     ========================================================================== */
  function renderGifts(gifts) {
    const grid = document.getElementById('giftsGrid');
    grid.innerHTML = '';

    if (!gifts || gifts.length === 0) {
      grid.innerHTML = '<p style="text-align:center;color:var(--text-muted);grid-column:1/-1;">Belum ada kado yang ditambahkan.</p>';
      return;
    }

    gifts.forEach((gift) => {
      const card = document.createElement('div');
      card.className = 'gift-card';

      const imgUrl = gift.image_url
        ? normalizeDriveMediaUrl(gift.image_url, 'image')
        : 'assets/placeholder-photo.svg';
      const voucher = gift.voucher_code_or_link || '';
      const isLink = /^https?:\/\//i.test(voucher);

      card.innerHTML = `
        <div class="gift-open-content">
          <img class="gift-img" src="${escapeHtml(imgUrl)}" alt="${escapeHtml(gift.title)}" onerror="this.src='assets/placeholder-photo.svg'">
          <h3 class="gift-title">${escapeHtml(gift.title || 'Hadiah')}</h3>
          <p class="gift-desc">${escapeHtml(gift.description || '')}</p>
          ${voucher ? `<div class="gift-voucher">${isLink ? `<a href="${escapeHtml(voucher)}" target="_blank" rel="noopener noreferrer">Buka Tautan Hadiah</a>` : `Kode: <strong>${escapeHtml(voucher)}</strong>`}</div>` : ''}
        </div>
        <canvas class="scratch-canvas" aria-label="Gesek untuk membuka hadiah ${escapeHtml(gift.title || '')}"></canvas>
      `;

      grid.appendChild(card);
      const canvas = card.querySelector('.scratch-canvas');
      initScratchCanvas(canvas, gift.title || 'Kado Spesial');
    });
  }

  function initScratchCanvas(canvas, label) {
    const ctx = canvas.getContext('2d');
    let isDrawing = false;
    let revealed = false;

    const paintFoil = () => {
      if (revealed) return;
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      canvas.width = rect.width;
      canvas.height = rect.height;

      const grad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
      grad.addColorStop(0, '#5E1F3F');
      grad.addColorStop(0.5, '#9A3B63');
      grad.addColorStop(1, '#4A1836');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.fillStyle = 'rgba(255, 245, 248, 0.9)';
      ctx.font = '700 16px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(label, canvas.width / 2, canvas.height / 2 - 8);

      ctx.fillStyle = '#FF9EBB';
      ctx.font = '500 13px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('Gesek di sini untuk lihat kado', canvas.width / 2, canvas.height / 2 + 16);
    };

    requestAnimationFrame(paintFoil);

    const getPos = (e) => {
      const rect = canvas.getBoundingClientRect();
      const clientX = e.touches ? e.touches[0].clientX : e.clientX;
      const clientY = e.touches ? e.touches[0].clientY : e.clientY;
      return { x: clientX - rect.left, y: clientY - rect.top };
    };

    const scratchAt = (pos) => {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, 24, 0, Math.PI * 2);
      ctx.fill();
    };

    const checkProgress = () => {
      if (revealed || !canvas.width || !canvas.height) return;
      const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      let cleared = 0;
      const step = 16;
      for (let i = 3; i < pixels.length; i += 4 * step) {
        if (pixels[i] < 128) cleared++;
      }
      const ratio = cleared / (pixels.length / (4 * step));
      if (ratio >= 0.4) {
        revealed = true;
        canvas.classList.add('revealed');
      }
    };

    canvas.addEventListener('mousedown', (e) => { isDrawing = true; scratchAt(getPos(e)); });
    canvas.addEventListener('mousemove', (e) => { if (isDrawing) scratchAt(getPos(e)); });
    window.addEventListener('mouseup', () => { if (isDrawing) { isDrawing = false; checkProgress(); } });

    canvas.addEventListener('touchstart', (e) => { isDrawing = true; scratchAt(getPos(e)); }, { passive: true });
    canvas.addEventListener('touchmove', (e) => { if (isDrawing) scratchAt(getPos(e)); }, { passive: true });
    canvas.addEventListener('touchend', () => { if (isDrawing) { isDrawing = false; checkProgress(); } });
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
    const particles = Array.from({ length: 95 }, () => ({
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
