/**
 * Lumiere d'Amour — Admin CMS Dashboard Logic
 */
(function () {
  let adminToken = sessionStorage.getItem(LUMIERE_CONFIG.TOKEN_STORAGE_KEY) || '';
  let state = {
    settings: {},
    floatingPhotos: [],
    scrapbook: [],
    videos: [],
    gifts: []
  };

  document.addEventListener('DOMContentLoaded', init);

  async function init() {
    bindTabs();
    bindLoginAndLogout();
    bindUploadInputs();
    bindForms();

    if (adminToken && isApiConfigured()) {
      try {
        await apiPost({ action: 'verifyToken', token: adminToken });
        await enterDashboard();
        return;
      } catch (_) {
        sessionStorage.removeItem(LUMIERE_CONFIG.TOKEN_STORAGE_KEY);
        adminToken = '';
      }
    }
    showLogin();
  }

  function showLogin() {
    document.getElementById('loginGate').classList.remove('hidden');
    document.getElementById('dashApp').classList.add('hidden');
  }

  async function enterDashboard() {
    document.getElementById('loginGate').classList.add('hidden');
    document.getElementById('dashApp').classList.remove('hidden');
    await refreshData();
  }

  async function refreshData() {
    const data = await apiGetAllData();
    state = data;
    populateSettingsForm();
    renderFloatingList();
    renderScrapbookList();
    renderVideosList();
    renderGiftsList();
  }

  /* ==========================================================================
     Auth & Tabs
     ========================================================================== */
  function bindLoginAndLogout() {
    const form = document.getElementById('loginForm');
    const errEl = document.getElementById('loginError');
    const btn = document.getElementById('loginBtn');

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      errEl.textContent = '';

      if (!isApiConfigured()) {
        errEl.textContent = 'Isi APPS_SCRIPT_URL di frontend/js/config.js terlebih dahulu.';
        return;
      }

      const pin = document.getElementById('pinInput').value.trim();
      btn.disabled = true;
      btn.textContent = 'Memeriksa...';

      try {
        const res = await apiPost({ action: 'login', pin });
        adminToken = res.data.token;
        sessionStorage.setItem(LUMIERE_CONFIG.TOKEN_STORAGE_KEY, adminToken);
        await enterDashboard();
      } catch (err) {
        errEl.textContent = err.message;
      } finally {
        btn.disabled = false;
        btn.textContent = 'Masuk Dashboard';
      }
    });

    document.getElementById('logoutBtn').addEventListener('click', () => {
      sessionStorage.removeItem(LUMIERE_CONFIG.TOKEN_STORAGE_KEY);
      adminToken = '';
      showLogin();
    });
  }

  function bindTabs() {
    const btns = document.querySelectorAll('.tab-btn');
    const panels = ['settings', 'floating', 'scrapbook', 'videos', 'gifts'];

    btns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.tab;
        btns.forEach((b) => b.classList.toggle('active', b === btn));
        panels.forEach((p) => {
          document.getElementById(`tab-${p}`).classList.toggle('hidden', p !== target);
        });
      });
    });
  }

  /* ==========================================================================
     File Upload to Google Drive (Base64)
     ========================================================================== */
  function bindUploadInputs() {
    document.querySelectorAll('input[type="file"][data-upload-target]').forEach((fileInput) => {
      fileInput.addEventListener('change', async () => {
        const file = fileInput.files[0];
        if (!file) return;

        // Batas aman payload Apps Script (~25MB raw, disarankan <= 15MB)
        if (file.size > 15 * 1024 * 1024) {
          showToast('Ukuran file melebihi 15MB. Untuk file besar, upload manual ke Google Drive lalu tempel link-nya.');
          fileInput.value = '';
          return;
        }

        const targetInput = document.getElementById(fileInput.dataset.uploadTarget);
        const label = fileInput.closest('.file-label');
        const originalText = label.childNodes[0].textContent;
        label.childNodes[0].textContent = 'Mengunggah... ';

        try {
          const base64Data = await readFileAsBase64(file);
          const res = await apiPost({
            action: 'uploadMedia',
            token: adminToken,
            fileName: file.name,
            mimeType: file.type || 'application/octet-stream',
            base64Data
          });
          targetInput.value = res.data.url;
          if (targetInput.id === 'setMusicUrl') {
            updateMusicPreview(res.data.url);
          }
          showToast('File berhasil diunggah ke Google Drive!');
        } catch (err) {
          showToast('Gagal mengunggah: ' + err.message);
        } finally {
          label.childNodes[0].textContent = originalText;
          fileInput.value = '';
        }
      });
    });
  }

  function readFileAsBase64(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error('Gagal membaca file'));
      reader.readAsDataURL(file);
    });
  }

  /* ==========================================================================
     Settings Form
     ========================================================================== */
  function populateSettingsForm() {
    const s = state.settings || {};
    document.getElementById('setCoupleName').value = s.couple_name || '';
    document.getElementById('setBirthdayDate').value = s.birthday_date || '';
    document.getElementById('setCoverTitle').value = s.cover_title || '';
    document.getElementById('setCoverSubtitle').value = s.cover_subtitle || '';
    document.getElementById('setOpeningText').value = s.opening_text || '';
    document.getElementById('setMainMessage').value = s.main_message || '';
    document.getElementById('setMainPhoto').value = s.main_photo_url || '';
    document.getElementById('setMusicUrl').value = s.music_url || '';
    document.getElementById('setNewPin').value = '';
    updateMusicPreview(s.music_url);
  }

  function updateMusicPreview(url) {
    const audio = document.getElementById('setMusicPreview');
    if (url) {
      audio.src = normalizeDriveMediaUrl(url, 'audio');
      audio.hidden = false;
    } else {
      audio.hidden = true;
    }
  }

  /* ==========================================================================
     Forms Submission & CRUD Helpers
     ========================================================================== */
  function bindForms() {
    // 1. Settings
    document.getElementById('settingsForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await apiPost({
          action: 'saveSettings',
          token: adminToken,
          data: {
            couple_name: document.getElementById('setCoupleName').value.trim(),
            birthday_date: document.getElementById('setBirthdayDate').value,
            cover_title: document.getElementById('setCoverTitle').value.trim(),
            cover_subtitle: document.getElementById('setCoverSubtitle').value.trim(),
            opening_text: document.getElementById('setOpeningText').value.trim(),
            main_message: document.getElementById('setMainMessage').value.trim(),
            main_photo_url: document.getElementById('setMainPhoto').value.trim(),
            music_url: document.getElementById('setMusicUrl').value.trim(),
            new_pin: document.getElementById('setNewPin').value.trim()
          }
        });
        await refreshData();
        showToast('Pengaturan berhasil disimpan!');
      } catch (err) {
        showToast(err.message);
      }
    });

    // 2. Floating Photos
    bindCrudForm({
      formId: 'floatingForm',
      idInput: 'floatingId',
      submitBtnId: 'floatingSubmitBtn',
      cancelBtnId: 'floatingCancelBtn',
      addLabel: 'Tambah Foto Melayang',
      action: 'crudFloatingPhoto',
      getPayload: () => ({
        image_url: document.getElementById('floatingImg').value.trim(),
        caption_short: document.getElementById('floatingCaption').value.trim()
      })
    });

    // 3. Scrapbook
    bindCrudForm({
      formId: 'scrapbookForm',
      idInput: 'scrapbookId',
      submitBtnId: 'scrapbookSubmitBtn',
      cancelBtnId: 'scrapbookCancelBtn',
      addLabel: 'Tambah Halaman',
      action: 'crudScrapbook',
      getPayload: () => ({
        image_url: document.getElementById('scrapbookImg').value.trim(),
        date_label: document.getElementById('scrapbookDate').value.trim(),
        caption: document.getElementById('scrapbookCaption').value.trim()
      })
    });

    // 4. Videos
    bindCrudForm({
      formId: 'videoForm',
      idInput: 'videoId',
      submitBtnId: 'videoSubmitBtn',
      cancelBtnId: 'videoCancelBtn',
      addLabel: 'Tambah Video',
      action: 'crudVideo',
      getPayload: () => ({
        video_url: document.getElementById('videoUrl').value.trim(),
        title: document.getElementById('videoTitle').value.trim(),
        description: document.getElementById('videoDesc').value.trim()
      })
    });

    // 5. Gifts
    bindCrudForm({
      formId: 'giftForm',
      idInput: 'giftId',
      submitBtnId: 'giftSubmitBtn',
      cancelBtnId: 'giftCancelBtn',
      addLabel: 'Tambah Hadiah',
      action: 'crudGift',
      getPayload: () => ({
        title: document.getElementById('giftTitle').value.trim(),
        voucher_code_or_link: document.getElementById('giftVoucher').value.trim(),
        description: document.getElementById('giftDesc').value.trim(),
        image_url: document.getElementById('giftImg').value.trim()
      })
    });
  }

  function bindCrudForm(cfg) {
    const form = document.getElementById(cfg.formId);
    const idEl = document.getElementById(cfg.idInput);
    const submitBtn = document.getElementById(cfg.submitBtnId);
    const cancelBtn = document.getElementById(cfg.cancelBtnId);

    const resetMode = () => {
      form.reset();
      idEl.value = '';
      submitBtn.textContent = cfg.addLabel;
      cancelBtn.classList.add('hidden');
    };

    cancelBtn.addEventListener('click', resetMode);

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const id = idEl.value;
      const item = cfg.getPayload();
      if (id) item.id = id;

      try {
        await apiPost({
          action: cfg.action,
          token: adminToken,
          operation: id ? 'update' : 'create',
          item
        });
        resetMode();
        await refreshData();
        showToast(id ? 'Data diperbarui!' : 'Data ditambahkan!');
      } catch (err) {
        showToast(err.message);
      }
    });
  }

  /* ==========================================================================
     Render Lists with Reorder, Edit & Delete
     ========================================================================== */
  function renderFloatingList() {
    renderGenericList({
      containerId: 'floatingList',
      items: state.floatingPhotos || [],
      action: 'crudFloatingPhoto',
      renderThumb: (item) => `<img class="item-thumb" src="${escapeHtml(normalizeDriveMediaUrl(item.image_url, 'image'))}" onerror="this.src='assets/placeholder-photo.svg'">`,
      renderInfo: (item) => `<h4>${escapeHtml(item.caption_short || 'Tanpa Judul')}</h4><p>Urutan #${item.order}</p>`,
      onEdit: (item) => {
        document.getElementById('floatingId').value = item.id;
        document.getElementById('floatingImg').value = item.image_url;
        document.getElementById('floatingCaption').value = item.caption_short;
        document.getElementById('floatingSubmitBtn').textContent = 'Simpan Perubahan';
        document.getElementById('floatingCancelBtn').classList.remove('hidden');
      }
    });
  }

  function renderScrapbookList() {
    renderGenericList({
      containerId: 'scrapbookList',
      items: state.scrapbook || [],
      action: 'crudScrapbook',
      renderThumb: (item) => `<img class="item-thumb" src="${escapeHtml(normalizeDriveMediaUrl(item.image_url, 'image'))}" onerror="this.src='assets/placeholder-photo.svg'">`,
      renderInfo: (item) => `<h4>Hal. ${item.page_order} — ${escapeHtml(item.date_label || '')}</h4><p>${escapeHtml(item.caption || '')}</p>`,
      onEdit: (item) => {
        document.getElementById('scrapbookId').value = item.id;
        document.getElementById('scrapbookImg').value = item.image_url;
        document.getElementById('scrapbookDate').value = item.date_label;
        document.getElementById('scrapbookCaption').value = item.caption;
        document.getElementById('scrapbookSubmitBtn').textContent = 'Simpan Perubahan';
        document.getElementById('scrapbookCancelBtn').classList.remove('hidden');
      }
    });
  }

  function renderVideosList() {
    renderGenericList({
      containerId: 'videosList',
      items: state.videos || [],
      action: 'crudVideo',
      renderThumb: () => `<div class="item-thumb">&#128250;</div>`,
      renderInfo: (item) => `<h4>CH ${String(item.order).padStart(2, '0')} — ${escapeHtml(item.title)}</h4><p>${escapeHtml(item.description || item.video_url)}</p>`,
      onEdit: (item) => {
        document.getElementById('videoId').value = item.id;
        document.getElementById('videoUrl').value = item.video_url;
        document.getElementById('videoTitle').value = item.title;
        document.getElementById('videoDesc').value = item.description;
        document.getElementById('videoSubmitBtn').textContent = 'Simpan Perubahan';
        document.getElementById('videoCancelBtn').classList.remove('hidden');
      }
    });
  }

  function renderGiftsList() {
    renderGenericList({
      containerId: 'giftsList',
      items: state.gifts || [],
      action: 'crudGift',
      renderThumb: (item) => `<img class="item-thumb" src="${escapeHtml(item.image_url ? normalizeDriveMediaUrl(item.image_url, 'image') : 'assets/placeholder-photo.svg')}" onerror="this.src='assets/placeholder-photo.svg'">`,
      renderInfo: (item) => `
        <h4>${escapeHtml(item.title)}</h4>
        <p>${escapeHtml(item.description || '')}</p>
        <span class="item-badge ${item.is_claimed ? 'claimed' : ''}">${item.is_claimed ? 'Sudah Diklaim ✓' : 'Belum Diklaim'}</span>
      `,
      onEdit: (item) => {
        document.getElementById('giftId').value = item.id;
        document.getElementById('giftTitle').value = item.title;
        document.getElementById('giftVoucher').value = item.voucher_code_or_link;
        document.getElementById('giftDesc').value = item.description;
        document.getElementById('giftImg').value = item.image_url;
        document.getElementById('giftSubmitBtn').textContent = 'Simpan Perubahan';
        document.getElementById('giftCancelBtn').classList.remove('hidden');
      }
    });
  }

  function renderGenericList(cfg) {
    const container = document.getElementById(cfg.containerId);
    container.innerHTML = '';

    if (!cfg.items.length) {
      container.innerHTML = '<p style="color:var(--text-muted);font-size:0.88rem;">Belum ada item.</p>';
      return;
    }

    cfg.items.forEach((item, idx) => {
      const card = document.createElement('div');
      card.className = 'item-card';
      card.innerHTML = `
        ${cfg.renderThumb(item)}
        <div class="item-info">${cfg.renderInfo(item)}</div>
        <div class="item-controls">
          <button class="btn-sm" data-act="up" ${idx === 0 ? 'disabled' : ''}>&uarr;</button>
          <button class="btn-sm" data-act="down" ${idx === cfg.items.length - 1 ? 'disabled' : ''}>&darr;</button>
          <button class="btn-sm" data-act="edit">Edit</button>
          <button class="btn-danger" data-act="del">Hapus</button>
        </div>
      `;

      card.querySelector('[data-act="up"]').addEventListener('click', () => reorderItems(cfg.action, cfg.items, idx, idx - 1));
      card.querySelector('[data-act="down"]').addEventListener('click', () => reorderItems(cfg.action, cfg.items, idx, idx + 1));
      card.querySelector('[data-act="edit"]').addEventListener('click', () => cfg.onEdit(item));
      card.querySelector('[data-act="del"]').addEventListener('click', async () => {
        if (!confirm('Hapus item ini?')) return;
        try {
          await apiPost({ action: cfg.action, token: adminToken, operation: 'delete', id: item.id });
          await refreshData();
          showToast('Item dihapus.');
        } catch (err) {
          showToast(err.message);
        }
      });

      container.appendChild(card);
    });
  }

  async function reorderItems(action, items, fromIdx, toIdx) {
    const copy = items.slice();
    const [moved] = copy.splice(fromIdx, 1);
    copy.splice(toIdx, 0, moved);
    const orderedIds = copy.map((i) => i.id);

    try {
      await apiPost({ action, token: adminToken, operation: 'reorder', orderedIds });
      await refreshData();
      showToast('Urutan diperbarui.');
    } catch (err) {
      showToast(err.message);
    }
  }

  function showToast(msg) {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(el._timer);
    el._timer = setTimeout(() => el.classList.remove('show'), 3200);
  }
})();
