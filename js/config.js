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
function extractDriveFileId(url) {
  if (!url) return '';
  const raw = String(url).trim();
  if (!raw.includes('drive.google.com') && !raw.includes('docs.google.com')) {
    return '';
  }
  const match =
    raw.match(/\/file\/d\/([a-zA-Z0-9_-]+)/) ||
    raw.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  return match ? match[1] : '';
}

function normalizeDriveMediaUrl(url, type) {
  if (!url) return '';
  const raw = String(url).trim();
  const fileId = extractDriveFileId(raw);
  if (!fileId) return raw;

  if (type === 'image') {
    return `https://drive.google.com/thumbnail?id=${fileId}&sz=w1600`;
  }
  return `https://drive.usercontent.google.com/download?id=${fileId}&export=download&confirm=t`;
}

async function fetchDriveMediaBlobUrl(url, timeoutMs = 25000) {
  const fileId = extractDriveFileId(url);
  if (!fileId || !isApiConfigured()) {
    return normalizeDriveMediaUrl(url, 'video');
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const endpoint = `${LUMIERE_CONFIG.APPS_SCRIPT_URL}?action=getMediaData&id=${encodeURIComponent(fileId)}`;
    const res = await fetch(endpoint, {
      method: 'GET',
      redirect: 'follow',
      signal: controller.signal
    });
    const json = await res.json();
    if (json.status === 'success' && json.data && json.data.base64) {
      const bin = atob(json.data.base64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) {
        bytes[i] = bin.charCodeAt(i);
      }
      const blob = new Blob([bytes], { type: json.data.mimeType || 'application/octet-stream' });
      return URL.createObjectURL(blob);
    }
  } catch (_) {
    // Fallback to usercontent download URL
  } finally {
    clearTimeout(timer);
  }
  return normalizeDriveMediaUrl(url, 'video');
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
