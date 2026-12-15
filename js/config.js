/**
 * Konfigurasi API Google Apps Script & Helper Bersama
 * Ganti APPS_SCRIPT_URL dengan URL Web App hasil deploy Code.gs
 */
const LUMIERE_CONFIG = {
  APPS_SCRIPT_URL: 'https://script.google.com/macros/s/AKfycbyewqhMQz2VMa4i9t51zu4rRPF6hJoXExukt9ElwapgFo85FnrbmjhJt4Y2h0JlMzjLLg/exec',
  APP_NAME: "Lumiere d'Amour",
  TOKEN_STORAGE_KEY: 'lumiere_admin_token'
};

function isApiConfigured() {
  return (
    typeof LUMIERE_CONFIG.APPS_SCRIPT_URL === 'string' &&
    LUMIERE_CONFIG.APPS_SCRIPT_URL.startsWith('https://script.google.com/')
  );
}

/**
 * Mengubah URL Google Drive biasa menjadi URL direct/embed yang bisa diputar di browser
 */
function normalizeDriveMediaUrl(url, type) {
  if (!url) return '';
  const raw = String(url).trim();

  // Ekstrak File ID dari berbagai format link Google Drive
  const match =
    raw.match(/\/file\/d\/([a-zA-Z0-9_-]+)/) ||
    raw.match(/[?&]id=([a-zA-Z0-9_-]+)/);

  if (!match || !raw.includes('drive.google.com')) {
    return raw;
  }

  const fileId = match[1];
  if (type === 'image') {
    return `https://drive.google.com/thumbnail?id=${fileId}&sz=w1600`;
  }
  if (type === 'video_preview') {
    return `https://drive.google.com/file/d/${fileId}/preview`;
  }
  return `https://drive.google.com/uc?export=download&id=${fileId}`;
}

function isDriveUrl(url) {
  return Boolean(url && String(url).includes('drive.google.com'));
}

function escapeHtml(str) {
  if (str === undefined || str === null) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

async function apiGetAllData() {
  if (!isApiConfigured()) {
    throw new Error('APPS_SCRIPT_URL belum dikonfigurasi di frontend/js/config.js');
  }
  const url = `${LUMIERE_CONFIG.APPS_SCRIPT_URL}?action=getAllData&_t=${Date.now()}`;
  const res = await fetch(url, { method: 'GET', redirect: 'follow' });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} saat memuat data`);
  }
  const json = await res.json();
  if (json.status !== 'success') {
    throw new Error(json.message || 'Gagal memuat data dari server');
  }
  return json.data;
}

async function apiPost(payload) {
  if (!isApiConfigured()) {
    throw new Error('APPS_SCRIPT_URL belum dikonfigurasi di frontend/js/config.js');
  }
  // Menggunakan text/plain agar lolos CORS preflight Google Apps Script
  const res = await fetch(LUMIERE_CONFIG.APPS_SCRIPT_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(payload),
    redirect: 'follow'
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} saat mengirim permintaan`);
  }
  const json = await res.json();
  if (json.status !== 'success') {
    throw new Error(json.message || 'Permintaan ditolak oleh server');
  }
  return json;
}
