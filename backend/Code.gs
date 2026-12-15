/**
 * Lumiere d'Amour — Interactive Birthday Greeting Website & CMS
 * Backend API: Google Apps Script (Single-File Architecture)
 * Database: Google Sheets | Media Storage: Google Drive
 */

const SHEET_NAMES = {
  SETTINGS: 'Settings',
  FLOATING: 'FloatingPhotos',
  SCRAPBOOK: 'Scrapbook',
  VIDEOS: 'Videos',
  GIFTS: 'Gifts'
};

const DRIVE_FOLDER_NAME = 'Lumiere d Amour Media';
const CACHE_KEY_ALL_DATA = 'lumiere_all_data_v1';
const CACHE_TTL_DATA = 120; // seconds
const TOKEN_TTL_SECONDS = 21600; // 6 hours
const DEFAULT_PIN = '123456';

/**
 * Jalankan fungsi ini SATU KALI dari editor Google Apps Script
 * untuk membuat seluruh tab sheet, header, pengaturan default, dan folder Drive.
 * Aman dijalankan ulang: tidak menimpa data yang sudah ada.
 */
function setupDatabase() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) {
    throw new Error('Spreadsheet tidak ditemukan. Buka script ini dari Extensions > Apps Script di Google Spreadsheet.');
  }

  // 1. Setup Google Drive Folder
  const folderId = getOrCreateDriveFolder_();

  // 2. Setup Sheets & Headers
  ensureSheet_(ss, SHEET_NAMES.SETTINGS, ['key', 'value']);
  ensureSheet_(ss, SHEET_NAMES.FLOATING, ['id', 'order', 'image_url', 'caption_short', 'created_at']);
  ensureSheet_(ss, SHEET_NAMES.SCRAPBOOK, ['id', 'page_order', 'image_url', 'caption', 'date_label', 'created_at']);
  ensureSheet_(ss, SHEET_NAMES.VIDEOS, ['id', 'order', 'video_url', 'title', 'description', 'created_at']);
  ensureSheet_(ss, SHEET_NAMES.GIFTS, ['id', 'order', 'title', 'description', 'image_url', 'voucher_code_or_link', 'is_claimed', 'created_at']);

  // 3. Seed Default Settings (non-destructive: only adds missing keys)
  const defaultSettings = {
    couple_name: 'Sayangku',
    birthday_date: '2026-12-25',
    cover_title: 'Happy Birthday',
    cover_subtitle: 'Ada beberapa foto, video, dan titipan kado yang kukumpulkan buat kamu.',
    opening_text: 'Semoga tahun ini kamu lebih sering ketawa, lebih jarang capek, dan semua yang lagi kamu usahain pelan-pelan ketemu jalannya.',
    main_message: 'Selamat bertambah usia.\n\nTerima kasih sudah jadi orang yang selalu enak diajak cerita soal apa saja, dari hal penting sampai hal paling tidak penting. Semoga hari-harimu ke depan lebih ringan, badan selalu sehat, dan kita masih punya banyak waktu buat jalan bareng lagi.',
    main_photo_url: '',
    music_url: '',
    drive_folder_id: folderId,
    admin_pin_hash: hashPin_(DEFAULT_PIN)
  };

  seedMissingSettings_(ss.getSheetByName(SHEET_NAMES.SETTINGS), defaultSettings);
  invalidateDataCache_();

  Logger.log('setupDatabase() selesai. Folder Drive ID: ' + folderId);
  return { status: 'success', folderId: folderId };
}

/* ============================================================================
 * HTTP ROUTERS (doGet & doPost)
 * ========================================================================== */

function doGet(e) {
  try {
    const action = (e && e.parameter && e.parameter.action) ? String(e.parameter.action) : 'getAllData';

    if (action === 'getAllData') {
      return jsonResponse_('success', getAllData_(), 'Data berhasil dimuat');
    }

    if (action === 'getMediaData') {
      return handleGetMediaData_(e && e.parameter ? e.parameter.id : '');
    }

    if (action === 'ping') {
      return jsonResponse_('success', { ok: true, timestamp: new Date().toISOString() }, 'API aktif');
    }

    return jsonResponse_('error', null, 'Action GET tidak dikenali: ' + action);
  } catch (err) {
    return jsonResponse_('error', null, err.message || 'Terjadi kesalahan server');
  }
}

function doPost(e) {
  try {
    const payload = parsePostBody_(e);
    const action = payload.action;

    if (!action) {
      return jsonResponse_('error', null, 'Parameter action wajib diisi');
    }

    // Public endpoints
    if (action === 'login') {
      return handleLogin_(payload);
    }

    if (action === 'claimGift') {
      return handleClaimGift_(payload);
    }

    // Protected admin endpoints
    if (!verifyToken_(payload.token)) {
      return jsonResponse_('error', null, 'Sesi tidak valid atau telah berakhir. Silakan login ulang.');
    }

    switch (action) {
      case 'verifyToken':
        return jsonResponse_('success', { valid: true }, 'Token valid');

      case 'saveSettings':
        return handleSaveSettings_(payload);

      case 'uploadMedia':
        return handleUploadMedia_(payload);

      case 'crudFloatingPhoto':
        return handleCrud_(SHEET_NAMES.FLOATING, payload, ['order', 'image_url', 'caption_short'], 'order');

      case 'crudScrapbook':
        return handleCrud_(SHEET_NAMES.SCRAPBOOK, payload, ['page_order', 'image_url', 'caption', 'date_label'], 'page_order');

      case 'crudVideo':
        return handleCrud_(SHEET_NAMES.VIDEOS, payload, ['order', 'video_url', 'title', 'description'], 'order');

      case 'crudGift':
        return handleCrud_(SHEET_NAMES.GIFTS, payload, ['order', 'title', 'description', 'image_url', 'voucher_code_or_link', 'is_claimed'], 'order');

      default:
        return jsonResponse_('error', null, 'Action POST tidak dikenali: ' + action);
    }
  } catch (err) {
    return jsonResponse_('error', null, err.message || 'Terjadi kesalahan saat memproses permintaan');
  }
}

/* ============================================================================
 * DATA FETCHING (PUBLIC)
 * ========================================================================== */

function getAllData_() {
  const cache = CacheService.getScriptCache();
  const cached = cache.get(CACHE_KEY_ALL_DATA);
  if (cached) {
    try {
      return JSON.parse(cached);
    } catch (_) {
      // Fallback to fresh read
    }
  }

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const settingsRaw = readSettingsMap_(ss.getSheetByName(SHEET_NAMES.SETTINGS));

  // Strip sensitive keys from public response
  const publicSettings = {};
  Object.keys(settingsRaw).forEach(function (k) {
    if (k !== 'admin_pin_hash' && k !== 'drive_folder_id') {
      publicSettings[k] = settingsRaw[k];
    }
  });

  const data = {
    settings: publicSettings,
    floatingPhotos: readRowsAsObjects_(ss.getSheetByName(SHEET_NAMES.FLOATING), 'order'),
    scrapbook: readRowsAsObjects_(ss.getSheetByName(SHEET_NAMES.SCRAPBOOK), 'page_order'),
    videos: readRowsAsObjects_(ss.getSheetByName(SHEET_NAMES.VIDEOS), 'order'),
    gifts: readRowsAsObjects_(ss.getSheetByName(SHEET_NAMES.GIFTS), 'order')
  };

  try {
    const serialized = JSON.stringify(data);
    if (serialized.length < 95000) {
      cache.put(CACHE_KEY_ALL_DATA, serialized, CACHE_TTL_DATA);
    }
  } catch (_) {
    // Ignore cache limit errors
  }

  return data;
}

/* ============================================================================
 * AUTHENTICATION
 * ========================================================================== */

function handleLogin_(payload) {
  const pin = payload.pin ? String(payload.pin).trim() : '';
  if (!pin) {
    return jsonResponse_('error', null, 'PIN / Password wajib diisi');
  }

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const settings = readSettingsMap_(ss.getSheetByName(SHEET_NAMES.SETTINGS));
  const storedHash = settings.admin_pin_hash || hashPin_(DEFAULT_PIN);

  if (hashPin_(pin) !== storedHash) {
    return jsonResponse_('error', null, 'PIN / Password salah');
  }

  const token = Utilities.getUuid() + '-' + Utilities.getUuid();
  CacheService.getScriptCache().put('token_' + token, 'active', TOKEN_TTL_SECONDS);

  return jsonResponse_('success', { token: token, expiresIn: TOKEN_TTL_SECONDS }, 'Login berhasil');
}

function verifyToken_(token) {
  if (!token || typeof token !== 'string') return false;
  const val = CacheService.getScriptCache().get('token_' + token);
  return val === 'active';
}

/* ============================================================================
 * SETTINGS & MEDIA UPLOAD
 * ========================================================================== */

function handleSaveSettings_(payload) {
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName(SHEET_NAMES.SETTINGS);
    const updates = payload.data || {};
    const allowedKeys = [
      'couple_name',
      'birthday_date',
      'cover_title',
      'cover_subtitle',
      'opening_text',
      'main_message',
      'main_photo_url',
      'music_url'
    ];

    const current = readSettingsMap_(sheet);
    allowedKeys.forEach(function (k) {
      if (Object.prototype.hasOwnProperty.call(updates, k)) {
        const val = k.endsWith('_url') || k === 'birthday_date'
          ? String(updates[k] || '').trim()
          : sanitizeCell_(updates[k]);
        current[k] = val;
      }
    });

    // Optional PIN update
    if (updates.new_pin && String(updates.new_pin).trim().length >= 4) {
      current.admin_pin_hash = hashPin_(String(updates.new_pin).trim());
    }

    writeSettingsMap_(sheet, current);
    invalidateDataCache_();

    return jsonResponse_('success', getAllData_().settings, 'Pengaturan berhasil disimpan');
  } finally {
    lock.releaseLock();
  }
}

function handleGetMediaData_(fileId) {
  const cleanId = String(fileId || '').trim();
  if (!cleanId) {
    return jsonResponse_('error', null, 'File ID wajib diisi');
  }

  try {
    const file = DriveApp.getFileById(cleanId);
    const blob = file.getBlob();
    const bytes = blob.getBytes();

    // Batas aman respons JSON Apps Script (~20MB raw)
    if (bytes.length > 20 * 1024 * 1024) {
      return jsonResponse_('error', null, 'FILE_TOO_LARGE');
    }

    return jsonResponse_('success', {
      mimeType: blob.getContentType() || 'application/octet-stream',
      base64: Utilities.base64Encode(bytes)
    }, 'Media berhasil dimuat');
  } catch (err) {
    return jsonResponse_('error', null, err.message || 'Gagal membaca file Drive');
  }
}

function handleUploadMedia_(payload) {
  const fileName = payload.fileName ? String(payload.fileName).replace(/[^\w.\- ]+/g, '_') : ('media_' + Date.now());
  const mimeType = payload.mimeType ? String(payload.mimeType) : '';
  const base64Data = payload.base64Data ? String(payload.base64Data) : '';

  if (!base64Data || !mimeType) {
    return jsonResponse_('error', null, 'File atau tipe MIME tidak lengkap');
  }

  const isAllowedMime = /^(image|video|audio)\//i.test(mimeType);
  if (!isAllowedMime) {
    return jsonResponse_('error', null, 'Tipe file tidak diizinkan. Gunakan gambar, video, atau audio.');
  }

  const cleanBase64 = base64Data.indexOf('base64,') !== -1
    ? base64Data.split('base64,')[1]
    : base64Data;

  const bytes = Utilities.base64Decode(cleanBase64);
  const blob = Utilities.newBlob(bytes, mimeType, fileName);

  const folderId = getOrCreateDriveFolder_();
  const folder = DriveApp.getFolderById(folderId);
  const file = folder.createFile(blob);

  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  const fileId = file.getId();

  let directUrl = 'https://drive.google.com/uc?export=download&id=' + fileId;
  if (/^image\//i.test(mimeType)) {
    directUrl = 'https://drive.google.com/thumbnail?id=' + fileId + '&sz=w1600';
  }

  return jsonResponse_('success', {
    fileId: fileId,
    fileName: file.getName(),
    mimeType: mimeType,
    url: directUrl,
    previewUrl: 'https://drive.google.com/file/d/' + fileId + '/preview'
  }, 'File berhasil diunggah ke Google Drive');
}

/* ============================================================================
 * GENERIC CRUD & CLAIM GIFT
 * ========================================================================== */

function handleCrud_(sheetName, payload, editableFields, sortField) {
  const op = payload.operation; // 'create' | 'update' | 'delete' | 'reorder'
  if (!op) {
    return jsonResponse_('error', null, 'Parameter operation wajib diisi');
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName(sheetName);
    const rows = readRowsAsObjects_(sheet, null);
    const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
    const item = payload.item || {};

    if (op === 'create') {
      const newObj = {
        id: Utilities.getUuid(),
        created_at: new Date().toISOString()
      };
      editableFields.forEach(function (field) {
        if (field === sortField) {
          newObj[field] = Number(item[field]) || (rows.length + 1);
        } else if (field === 'is_claimed') {
          newObj[field] = item[field] === true || item[field] === 'true' ? 'TRUE' : 'FALSE';
        } else if (field.endsWith('_url') || field === 'voucher_code_or_link') {
          newObj[field] = String(item[field] || '').trim();
        } else {
          newObj[field] = sanitizeCell_(item[field]);
        }
      });
      rows.push(newObj);
    } else if (op === 'update') {
      const targetId = String(item.id || '');
      let found = false;
      rows.forEach(function (row) {
        if (String(row.id) === targetId) {
          found = true;
          editableFields.forEach(function (field) {
            if (Object.prototype.hasOwnProperty.call(item, field)) {
              if (field === sortField) {
                row[field] = Number(item[field]) || row[field];
              } else if (field === 'is_claimed') {
                row[field] = item[field] === true || item[field] === 'true' ? 'TRUE' : 'FALSE';
              } else if (field.endsWith('_url') || field === 'voucher_code_or_link') {
                row[field] = String(item[field] || '').trim();
              } else {
                row[field] = sanitizeCell_(item[field]);
              }
            }
          });
        }
      });
      if (!found) {
        return jsonResponse_('error', null, 'Data dengan ID tersebut tidak ditemukan');
      }
    } else if (op === 'delete') {
      const targetId = String(item.id || payload.id || '');
      const filtered = rows.filter(function (row) {
        return String(row.id) !== targetId;
      });
      if (filtered.length === rows.length) {
        return jsonResponse_('error', null, 'Data tidak ditemukan untuk dihapus');
      }
      rows.length = 0;
      filtered.forEach(function (r, idx) {
        r[sortField] = idx + 1;
        rows.push(r);
      });
    } else if (op === 'reorder') {
      const orderedIds = Array.isArray(payload.orderedIds) ? payload.orderedIds : [];
      const mapById = {};
      rows.forEach(function (r) { mapById[String(r.id)] = r; });

      const reordered = [];
      orderedIds.forEach(function (id, idx) {
        if (mapById[String(id)]) {
          mapById[String(id)][sortField] = idx + 1;
          reordered.push(mapById[String(id)]);
          delete mapById[String(id)];
        }
      });
      Object.keys(mapById).forEach(function (id) {
        mapById[id][sortField] = reordered.length + 1;
        reordered.push(mapById[id]);
      });

      rows.length = 0;
      reordered.forEach(function (r) { rows.push(r); });
    } else {
      return jsonResponse_('error', null, 'Operasi CRUD tidak valid: ' + op);
    }

    rows.sort(function (a, b) {
      return (Number(a[sortField]) || 0) - (Number(b[sortField]) || 0);
    });

    writeObjectsToSheet_(sheet, headers, rows);
    invalidateDataCache_();

    return jsonResponse_('success', rows, 'Operasi ' + op + ' berhasil');
  } finally {
    lock.releaseLock();
  }
}

function handleClaimGift_(payload) {
  const giftId = payload.id ? String(payload.id) : '';
  if (!giftId) {
    return jsonResponse_('error', null, 'ID hadiah wajib diisi');
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName(SHEET_NAMES.GIFTS);
    const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
    const rows = readRowsAsObjects_(sheet, 'order');

    let updatedGift = null;
    rows.forEach(function (row) {
      if (String(row.id) === giftId) {
        row.is_claimed = 'TRUE';
        updatedGift = row;
      }
    });

    if (!updatedGift) {
      return jsonResponse_('error', null, 'Hadiah tidak ditemukan');
    }

    writeObjectsToSheet_(sheet, headers, rows);
    invalidateDataCache_();

    return jsonResponse_('success', updatedGift, 'Hadiah berhasil diklaim!');
  } finally {
    lock.releaseLock();
  }
}

/* ============================================================================
 * INTERNAL HELPERS
 * ========================================================================== */

function ensureSheet_(ss, name, headers) {
  let sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    sheet.getRange(1, 1, 1, headers.length)
      .setFontWeight('bold')
      .setBackground('#3B1328')
      .setFontColor('#FFF5F8');
    sheet.setFrozenRows(1);
  } else if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function seedMissingSettings_(sheet, defaults) {
  const current = readSettingsMap_(sheet);
  let changed = false;
  Object.keys(defaults).forEach(function (k) {
    if (!Object.prototype.hasOwnProperty.call(current, k)) {
      current[k] = defaults[k];
      changed = true;
    }
  });
  if (changed) {
    writeSettingsMap_(sheet, current);
  }
}

function readSettingsMap_(sheet) {
  const map = {};
  if (!sheet || sheet.getLastRow() < 2) return map;
  const values = sheet.getRange(2, 1, sheet.getLastRow() - 1, 2).getValues();
  const tz = Session.getScriptTimeZone() || 'Asia/Jakarta';
  values.forEach(function (row) {
    const key = String(row[0] || '').trim();
    if (key) {
      var raw = row[1];
      if (raw instanceof Date) {
        map[key] = Utilities.formatDate(raw, tz, 'yyyy-MM-dd');
      } else {
        map[key] = raw !== undefined && raw !== null ? String(raw) : '';
      }
    }
  });
  return map;
}

function writeSettingsMap_(sheet, map) {
  const rows = Object.keys(map).map(function (k) {
    return [k, map[k]];
  });
  if (sheet.getLastRow() > 1) {
    sheet.getRange(2, 1, sheet.getLastRow() - 1, 2).clearContent();
  }
  if (rows.length > 0) {
    const range = sheet.getRange(2, 1, rows.length, 2);
    range.setNumberFormat('@');
    range.setValues(rows);
  }
}

function readRowsAsObjects_(sheet, sortField) {
  if (!sheet || sheet.getLastRow() < 2) return [];
  const data = sheet.getDataRange().getValues();
  const headers = data[0];
  const tz = Session.getScriptTimeZone() || 'Asia/Jakarta';
  const results = [];

  for (var i = 1; i < data.length; i++) {
    var row = data[i];
    if (!row[0] && row.join('') === '') continue;
    var obj = {};
    for (var j = 0; j < headers.length; j++) {
      var h = String(headers[j]).trim();
      var val = row[j];
      if (h === 'is_claimed') {
        obj[h] = val === true || String(val).toUpperCase() === 'TRUE';
      } else if (h === 'order' || h === 'page_order') {
        obj[h] = Number(val) || i;
      } else if (val instanceof Date) {
        obj[h] = h === 'created_at'
          ? val.toISOString()
          : Utilities.formatDate(val, tz, 'dd MMM yyyy');
      } else {
        obj[h] = val !== undefined && val !== null ? String(val) : '';
      }
    }
    results.push(obj);
  }

  if (sortField) {
    results.sort(function (a, b) {
      return (Number(a[sortField]) || 0) - (Number(b[sortField]) || 0);
    });
  }
  return results;
}

function writeObjectsToSheet_(sheet, headers, objects) {
  const lastRow = sheet.getLastRow();
  if (lastRow > 1) {
    sheet.getRange(2, 1, lastRow - 1, headers.length).clearContent();
  }
  if (!objects || objects.length === 0) return;

  const matrix = objects.map(function (obj) {
    return headers.map(function (h) {
      return obj[h] !== undefined && obj[h] !== null ? obj[h] : '';
    });
  });

  sheet.getRange(2, 1, matrix.length, headers.length).setValues(matrix);
}

function getOrCreateDriveFolder_() {
  const props = PropertiesService.getScriptProperties();
  const savedId = props.getProperty('DRIVE_FOLDER_ID');
  if (savedId) {
    try {
      const existing = DriveApp.getFolderById(savedId);
      if (existing && !existing.isTrashed()) {
        return savedId;
      }
    } catch (_) {
      // Create new if deleted/inaccessible
    }
  }

  const folders = DriveApp.getFoldersByName(DRIVE_FOLDER_NAME);
  if (folders.hasNext()) {
    const f = folders.next();
    props.setProperty('DRIVE_FOLDER_ID', f.getId());
    return f.getId();
  }

  const created = DriveApp.createFolder(DRIVE_FOLDER_NAME);
  props.setProperty('DRIVE_FOLDER_ID', created.getId());
  return created.getId();
}

function sanitizeCell_(value) {
  const str = String(value === undefined || value === null ? '' : value);
  if (/^[=+\-@\t\r]/.test(str)) {
    return "'" + str;
  }
  return str;
}

function hashPin_(pin) {
  const salt = 'LUMIERE_D_AMOUR_SALT_2026';
  const digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, salt + '::' + String(pin));
  return digest.map(function (b) {
    const hex = (b < 0 ? b + 256 : b).toString(16);
    return hex.length === 1 ? '0' + hex : hex;
  }).join('');
}

function parsePostBody_(e) {
  if (!e || !e.postData || !e.postData.contents) {
    return {};
  }
  return JSON.parse(e.postData.contents);
}

function invalidateDataCache_() {
  try {
    CacheService.getScriptCache().remove(CACHE_KEY_ALL_DATA);
  } catch (_) {}
}

function jsonResponse_(status, data, message) {
  const body = JSON.stringify({
    status: status,
    data: data,
    message: message || ''
  });
  return ContentService.createTextOutput(body).setMimeType(ContentService.MimeType.JSON);
}
