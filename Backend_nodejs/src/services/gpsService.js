const { pool } = require('../config/db');
const config = require('../config/env');

// Giá trị dự phòng ban đầu lấy từ .env (chỉ dùng khi bảng cai_dat_he_thong chưa có bản ghi CAMPUS_LOCATION)
const ENV_FALLBACK_SETTINGS = {
  campusName: 'Trường Đại học Nguyễn Trãi - Cơ sở chính',
  address: 'Số 28A Lê Trọng Tấn, Phường La Khê, Quận Hà Đông, TP. Hà Nội',
  campusLat: Number.isFinite(config.CAMPUS_LAT) ? config.CAMPUS_LAT : 21.028511,
  campusLng: Number.isFinite(config.CAMPUS_LNG) ? config.CAMPUS_LNG : 105.854444,
  allowedRadius: Number.isFinite(config.ALLOWED_RADIUS_METERS) && config.ALLOWED_RADIUS_METERS > 0
    ? config.ALLOWED_RADIUS_METERS
    : 150,
  note: 'Khuôn viên toàn bộ giảng đường, phòng máy thực hành và khu vực thi'
};

// Bộ nhớ đệm tạm thời trong RAM để phản hồi cực nhanh
let currentCampusSettings = {
  ...ENV_FALLBACK_SETTINGS,
  source: 'env_fallback'
};

let lastDbFetch = 0;
let hasLoadedFromDb = false;
const CACHE_TTL_MS = 2000; // Làm mới từ DB mỗi 2 giây để luôn đồng bộ tức thì

/**
 * Tự động khởi tạo bảng cai_dat_he_thong và nạp cấu hình vị trí GPS từ DB
 */
async function loadCampusLocationFromDb(force = false) {
  const now = Date.now();
  if (!force && hasLoadedFromDb && now - lastDbFetch < CACHE_TTL_MS) {
    return currentCampusSettings;
  }

  try {
    await pool.execute(`
      CREATE TABLE IF NOT EXISTS cai_dat_he_thong (
        khoa_cai_dat VARCHAR(100) PRIMARY KEY,
        gia_tri TEXT NOT NULL,
        mo_ta VARCHAR(255),
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    const [rows] = await pool.execute(
      'SELECT gia_tri, updated_at FROM cai_dat_he_thong WHERE khoa_cai_dat = ?',
      ['CAMPUS_LOCATION']
    );

    if (rows.length > 0 && rows[0].gia_tri) {
      const parsed = JSON.parse(rows[0].gia_tri);
      currentCampusSettings = {
        campusName: parsed.campusName || ENV_FALLBACK_SETTINGS.campusName,
        address: parsed.address || ENV_FALLBACK_SETTINGS.address,
        campusLat: parseFloat(parsed.campusLat ?? parsed.latitude ?? ENV_FALLBACK_SETTINGS.campusLat),
        campusLng: parseFloat(parsed.campusLng ?? parsed.longitude ?? ENV_FALLBACK_SETTINGS.campusLng),
        allowedRadius: parseFloat(parsed.allowedRadius ?? ENV_FALLBACK_SETTINGS.allowedRadius),
        note: parsed.note !== undefined ? parsed.note : ENV_FALLBACK_SETTINGS.note,
        updatedAt: parsed.updatedAt || (rows[0].updated_at ? new Date(rows[0].updated_at).toISOString() : new Date().toISOString()),
        source: 'database'
      };
    } else {
      // Chỉ seed lần đầu bằng INSERT IGNORE để KHÔNG BAO GIỜ ghi đè dữ liệu Admin đã lưu
      const seedData = {
        ...ENV_FALLBACK_SETTINGS,
        updatedAt: new Date().toISOString()
      };
      await pool.execute(
        `INSERT IGNORE INTO cai_dat_he_thong (khoa_cai_dat, gia_tri, mo_ta)
         VALUES (?, ?, ?)`,
        ['CAMPUS_LOCATION', JSON.stringify(seedData), 'Cấu hình tọa độ GPS khuôn viên giảng đường']
      );
      currentCampusSettings = {
        ...seedData,
        source: 'database'
      };
    }
    hasLoadedFromDb = true;
    lastDbFetch = now;
  } catch (err) {
    console.warn('[gpsService] Chưa thể đọc từ DB cai_dat_he_thong, sử dụng bộ nhớ đệm:', err.message);
  }
  return currentCampusSettings;
}

// Khởi chạy nạp ngay khi khởi động
loadCampusLocationFromDb(true);

/**
 * Lấy cấu hình vị trí khuôn viên hiện tại (Bất đồng bộ - luôn đọc chuẩn từ DB)
 */
async function getCampusLocation(force = false) {
  await loadCampusLocationFromDb(force);
  return { ...currentCampusSettings };
}

/**
 * Lấy cấu hình vị trí khuôn viên đồng bộ (từ bộ nhớ đệm)
 */
function getCampusLocationSync() {
  return { ...currentCampusSettings };
}

/**
 * Cập nhật cấu hình vị trí khuôn viên do Admin đặt trong phân hệ GPS
 */
async function updateCampusLocation(newSettings) {
  await loadCampusLocationFromDb();

  const lat = parseFloat(newSettings.campusLat ?? newSettings.latitude);
  const lng = parseFloat(newSettings.campusLng ?? newSettings.longitude);
  const radius = parseFloat(newSettings.allowedRadius);

  const nextSettings = {
    campusName: newSettings.campusName ? String(newSettings.campusName).trim() : currentCampusSettings.campusName,
    address: newSettings.address !== undefined ? String(newSettings.address).trim() : currentCampusSettings.address,
    campusLat: !isNaN(lat) ? lat : currentCampusSettings.campusLat,
    campusLng: !isNaN(lng) ? lng : currentCampusSettings.campusLng,
    allowedRadius: !isNaN(radius) && radius > 0 ? radius : currentCampusSettings.allowedRadius,
    note: newSettings.note !== undefined ? String(newSettings.note) : currentCampusSettings.note,
    updatedAt: new Date().toISOString()
  };

  try {
    await pool.execute(`
      CREATE TABLE IF NOT EXISTS cai_dat_he_thong (
        khoa_cai_dat VARCHAR(100) PRIMARY KEY,
        gia_tri TEXT NOT NULL,
        mo_ta VARCHAR(255),
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    await pool.execute(
      `INSERT INTO cai_dat_he_thong (khoa_cai_dat, gia_tri, mo_ta) 
       VALUES (?, ?, ?) 
       ON DUPLICATE KEY UPDATE gia_tri = VALUES(gia_tri), updated_at = CURRENT_TIMESTAMP`,
      ['CAMPUS_LOCATION', JSON.stringify(nextSettings), 'Cấu hình tọa độ GPS khuôn viên giảng đường']
    );
    currentCampusSettings = {
      ...nextSettings,
      activeLocationId: newSettings.activeLocationId ?? currentCampusSettings.activeLocationId ?? null,
      source: 'database'
    };
    hasLoadedFromDb = true;
    lastDbFetch = Date.now();

    // Nếu không phải lời gọi đồng bộ nội bộ từ dia_diem_gps, đồng bộ ngược lại dòng đang kích hoạt trong dia_diem_gps
    if (!newSettings._skipTableSync) {
      try {
        await ensureLocationsTable();
        const targetId = newSettings.activeLocationId ?? currentCampusSettings.activeLocationId;
        if (targetId) {
          await pool.execute(
            `UPDATE dia_diem_gps
             SET ten_dia_diem = ?, dia_chi = ?, vi_do = ?, kinh_do = ?, ban_kinh_met = ?, ghi_chu = ?
             WHERE id = ?`,
            [
              currentCampusSettings.campusName,
              currentCampusSettings.address,
              currentCampusSettings.campusLat,
              currentCampusSettings.campusLng,
              Math.round(currentCampusSettings.allowedRadius),
              currentCampusSettings.note,
              targetId
            ]
          );
        } else {
          await pool.execute(
            `UPDATE dia_diem_gps
             SET ten_dia_diem = ?, dia_chi = ?, vi_do = ?, kinh_do = ?, ban_kinh_met = ?, ghi_chu = ?
             WHERE is_active = 1
             LIMIT 1`,
            [
              currentCampusSettings.campusName,
              currentCampusSettings.address,
              currentCampusSettings.campusLat,
              currentCampusSettings.campusLng,
              Math.round(currentCampusSettings.allowedRadius),
              currentCampusSettings.note
            ]
          );
        }
      } catch (syncErr) {
        console.warn('[gpsService] Không thể đồng bộ ngược bảng dia_diem_gps:', syncErr.message);
      }
    }

    console.log('[gpsService] Đã lưu cấu hình GPS mới vào Database thành công:', currentCampusSettings);
  } catch (err) {
    console.error('[gpsService] Lỗi lưu cấu hình GPS vào DB:', err.message);
    throw err;
  }

  return { ...currentCampusSettings };
}

function mapLocationRow(row) {
  return {
    id: row.id,
    campusName: row.ten_dia_diem,
    address: row.dia_chi || '',
    campusLat: parseFloat(row.vi_do),
    campusLng: parseFloat(row.kinh_do),
    latitude: parseFloat(row.vi_do),
    longitude: parseFloat(row.kinh_do),
    allowedRadius: parseFloat(row.ban_kinh_met),
    note: row.ghi_chu || '',
    isActive: Boolean(row.is_active),
    createdAt: row.created_at ? new Date(row.created_at).toISOString() : null,
    updatedAt: row.updated_at ? new Date(row.updated_at).toISOString() : null
  };
}

let locationsTableReady = false;

/**
 * Tự động tạo bảng dia_diem_gps lưu nhiều địa chỉ khuôn viên và seed dữ liệu ban đầu (giữ nguyên tọa độ đang hoạt động)
 */
async function ensureLocationsTable() {
  if (locationsTableReady) return;

  await pool.execute(`
    CREATE TABLE IF NOT EXISTS dia_diem_gps (
      id INT AUTO_INCREMENT PRIMARY KEY,
      ten_dia_diem VARCHAR(255) NOT NULL,
      dia_chi VARCHAR(500) NOT NULL DEFAULT '',
      vi_do DECIMAL(10, 7) NOT NULL,
      kinh_do DECIMAL(10, 7) NOT NULL,
      ban_kinh_met INT NOT NULL DEFAULT 150,
      ghi_chu TEXT,
      is_active TINYINT(1) NOT NULL DEFAULT 0,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `);

  const [countRows] = await pool.execute('SELECT COUNT(*) AS cnt FROM dia_diem_gps');
  if ((countRows[0]?.cnt || 0) === 0) {
    const active = await getCampusLocation(true);
    const seedList = [
      {
        ten_dia_diem: active.campusName || 'Trường Đại học Nguyễn Trãi (Cơ sở chính)',
        dia_chi: active.address || 'Số 28A Lê Trọng Tấn, Phường La Khê, Quận Hà Đông, TP. Hà Nội',
        vi_do: active.campusLat,
        kinh_do: active.campusLng,
        ban_kinh_met: Math.round(active.allowedRadius || 150),
        ghi_chu: active.note || 'Khuôn viên chính áp dụng cho toàn bộ giảng đường và phòng thi',
        is_active: 1
      },
      {
        ten_dia_diem: 'Khu Công Nghệ Cao / Trung Tâm Thực Hành',
        dia_chi: 'Khu Công Nghệ Cao Hòa Lạc, Thạch Thất, TP. Hà Nội',
        vi_do: 21.0125,
        kinh_do: 105.5284,
        ban_kinh_met: 250,
        ghi_chu: 'Áp dụng cho các đợt thực tập đồ án và kiến tập doanh nghiệp',
        is_active: 0
      },
      {
        ten_dia_diem: 'Hội Trường Lớn & Sân Vận Động',
        dia_chi: 'Khu phức hợp thể thao & sự kiện sinh viên',
        vi_do: 21.0291,
        kinh_do: 105.8552,
        ban_kinh_met: 100,
        ghi_chu: 'Áp dụng cho các sự kiện khai giảng, bế giảng và đại hội sinh viên',
        is_active: 0
      }
    ];

    for (const item of seedList) {
      await pool.execute(
        `INSERT INTO dia_diem_gps (ten_dia_diem, dia_chi, vi_do, kinh_do, ban_kinh_met, ghi_chu, is_active)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [item.ten_dia_diem, item.dia_chi, item.vi_do, item.kinh_do, item.ban_kinh_met, item.ghi_chu, item.is_active]
      );
    }
  }

  locationsTableReady = true;
}

/**
 * Lấy danh sách toàn bộ địa điểm GPS đã lưu trong MySQL
 */
async function listSavedLocations() {
  await ensureLocationsTable();
  const [rows] = await pool.execute(
    'SELECT * FROM dia_diem_gps ORDER BY is_active DESC, updated_at DESC, id ASC'
  );
  return rows.map(mapLocationRow);
}

/**
 * Tạo mới một địa điểm GPS lưu vào MySQL (có thể kích hoạt áp dụng ngay)
 */
async function createSavedLocation(payload) {
  await ensureLocationsTable();

  const campusName = String(payload.campusName || '').trim();
  const address = String(payload.address || '').trim();
  const lat = parseFloat(payload.campusLat ?? payload.latitude);
  const lng = parseFloat(payload.campusLng ?? payload.longitude);
  const radius = Math.round(parseFloat(payload.allowedRadius) || 150);
  const note = payload.note !== undefined ? String(payload.note) : '';
  const shouldActivate = Boolean(payload.activate || payload.isActive);

  if (shouldActivate) {
    await pool.execute('UPDATE dia_diem_gps SET is_active = 0 WHERE is_active = 1');
  }

  const [result] = await pool.execute(
    `INSERT INTO dia_diem_gps (ten_dia_diem, dia_chi, vi_do, kinh_do, ban_kinh_met, ghi_chu, is_active)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [campusName, address, lat, lng, radius, note, shouldActivate ? 1 : 0]
  );

  const [rows] = await pool.execute('SELECT * FROM dia_diem_gps WHERE id = ?', [result.insertId]);
  const created = mapLocationRow(rows[0]);

  if (shouldActivate) {
    await updateCampusLocation({
      campusName: created.campusName,
      address: created.address,
      campusLat: created.campusLat,
      campusLng: created.campusLng,
      allowedRadius: created.allowedRadius,
      note: created.note,
      activeLocationId: created.id,
      _skipTableSync: true
    });
  }

  return created;
}

/**
 * Cập nhật thông tin một địa điểm GPS đã lưu
 */
async function updateSavedLocation(id, payload) {
  await ensureLocationsTable();
  const locId = Number(id);

  const [existingRows] = await pool.execute('SELECT * FROM dia_diem_gps WHERE id = ?', [locId]);
  if (existingRows.length === 0) {
    const err = new Error('Không tìm thấy địa điểm GPS cần cập nhật.');
    err.statusCode = 404;
    throw err;
  }

  const existing = existingRows[0];
  const campusName = payload.campusName !== undefined ? String(payload.campusName).trim() : existing.ten_dia_diem;
  const address = payload.address !== undefined ? String(payload.address).trim() : existing.dia_chi;
  const lat = parseFloat(payload.campusLat ?? payload.latitude ?? existing.vi_do);
  const lng = parseFloat(payload.campusLng ?? payload.longitude ?? existing.kinh_do);
  const radius = Math.round(parseFloat(payload.allowedRadius ?? existing.ban_kinh_met));
  const note = payload.note !== undefined ? String(payload.note) : (existing.ghi_chu || '');
  const shouldActivate = payload.activate !== undefined ? Boolean(payload.activate) : Boolean(existing.is_active);

  if (shouldActivate && !existing.is_active) {
    await pool.execute('UPDATE dia_diem_gps SET is_active = 0 WHERE is_active = 1');
  }

  await pool.execute(
    `UPDATE dia_diem_gps
     SET ten_dia_diem = ?, dia_chi = ?, vi_do = ?, kinh_do = ?, ban_kinh_met = ?, ghi_chu = ?, is_active = ?
     WHERE id = ?`,
    [campusName, address, lat, lng, radius, note, shouldActivate ? 1 : 0, locId]
  );

  const [rows] = await pool.execute('SELECT * FROM dia_diem_gps WHERE id = ?', [locId]);
  const updated = mapLocationRow(rows[0]);

  if (updated.isActive) {
    await updateCampusLocation({
      campusName: updated.campusName,
      address: updated.address,
      campusLat: updated.campusLat,
      campusLng: updated.campusLng,
      allowedRadius: updated.allowedRadius,
      note: updated.note,
      activeLocationId: updated.id,
      _skipTableSync: true
    });
  }

  return updated;
}

/**
 * Chuyển đổi kích hoạt áp dụng 1 địa điểm GPS ngay lập tức
 */
async function activateSavedLocation(id) {
  await ensureLocationsTable();
  const locId = Number(id);

  const [rows] = await pool.execute('SELECT * FROM dia_diem_gps WHERE id = ?', [locId]);
  if (rows.length === 0) {
    const err = new Error('Không tìm thấy địa điểm GPS để áp dụng.');
    err.statusCode = 404;
    throw err;
  }

  await pool.execute('UPDATE dia_diem_gps SET is_active = 0 WHERE is_active = 1');
  await pool.execute('UPDATE dia_diem_gps SET is_active = 1 WHERE id = ?', [locId]);

  const [updatedRows] = await pool.execute('SELECT * FROM dia_diem_gps WHERE id = ?', [locId]);
  const activated = mapLocationRow(updatedRows[0]);

  await updateCampusLocation({
    campusName: activated.campusName,
    address: activated.address,
    campusLat: activated.campusLat,
    campusLng: activated.campusLng,
    allowedRadius: activated.allowedRadius,
    note: activated.note,
    activeLocationId: activated.id,
    _skipTableSync: true
  });

  return activated;
}

/**
 * Xóa một địa điểm GPS đã lưu (tối thiểu phải giữ lại 1 địa điểm)
 */
async function deleteSavedLocation(id) {
  await ensureLocationsTable();
  const locId = Number(id);

  const [allRows] = await pool.execute('SELECT * FROM dia_diem_gps ORDER BY is_active DESC, id ASC');
  if (allRows.length <= 1) {
    const err = new Error('Hệ thống cần giữ lại ít nhất 1 địa điểm GPS.');
    err.statusCode = 400;
    throw err;
  }

  const target = allRows.find((r) => Number(r.id) === locId);
  if (!target) {
    const err = new Error('Không tìm thấy địa điểm GPS cần xóa.');
    err.statusCode = 404;
    throw err;
  }

  await pool.execute('DELETE FROM dia_diem_gps WHERE id = ?', [locId]);

  // Nếu vừa xóa địa điểm đang hoạt động, tự động chuyển kích hoạt sang địa điểm đầu tiên còn lại
  let newActive = null;
  if (target.is_active) {
    const fallback = allRows.find((r) => Number(r.id) !== locId);
    if (fallback) {
      newActive = await activateSavedLocation(fallback.id);
    }
  }

  return { deletedId: locId, newActive };
}

/**
 * Tính khoảng cách giữa hai tọa độ GPS sử dụng công thức Haversine (đơn vị: Mét)
 */
function calculateHaversineDistance(lat1, lon1, lat2, lon2) {
  const R = 6371000; // Bán kính Trái Đất (mét)
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

/**
 * Kiểm tra xem vị trí của người dùng có nằm trong bán kính cho phép của giảng đường hay không
 */
async function verifyGpsLocation(userLat, userLng, targetLat, targetLng, allowedRadius) {
  // Luôn đọc trực tiếp cấu hình vị trí GPS mới nhất đã gắn trong Admin từ DB
  await loadCampusLocationFromDb(true);

  const centerLat = targetLat !== undefined && targetLat !== null ? parseFloat(targetLat) : currentCampusSettings.campusLat;
  const centerLng = targetLng !== undefined && targetLng !== null ? parseFloat(targetLng) : currentCampusSettings.campusLng;
  const maxRadius = allowedRadius !== undefined && allowedRadius !== null ? parseFloat(allowedRadius) : currentCampusSettings.allowedRadius;
  const campusName = currentCampusSettings.campusName || 'Địa điểm được cấu hình bởi Admin';

  const lat = parseFloat(userLat);
  const lng = parseFloat(userLng);

  // Nếu client không truyền GPS hợp lệ
  if (userLat === undefined || userLat === null || userLng === undefined || userLng === null || isNaN(lat) || isNaN(lng)) {
    return {
      isWithinRange: false,
      distanceMeters: -1,
      allowedRadius: maxRadius,
      centerLat,
      centerLng,
      campusName,
      message: `Vị trí không hợp lệ! Không lấy được tọa độ GPS từ thiết bị. Vui lòng bật định vị vị trí tại địa điểm "${campusName}" đã gắn trong Admin để nhận diện.`
    };
  }

  const distanceMeters = calculateHaversineDistance(
    lat,
    lng,
    centerLat,
    centerLng
  );

  return {
    isWithinRange: distanceMeters <= maxRadius,
    distanceMeters,
    allowedRadius: maxRadius,
    centerLat,
    centerLng,
    campusName,
    message: distanceMeters <= maxRadius
      ? `Vị trí hợp lệ tại "${campusName}". Khoảng cách: ${distanceMeters}m (Cho phép <= ${maxRadius}m)`
      : `Vị trí không hợp lệ! Khoảng cách hiện tại tới "${campusName}" là ${distanceMeters}m (vượt quá bán kính cho phép ${maxRadius}m đã cấu hình trong Admin).`
  };
}

module.exports = {
  calculateHaversineDistance,
  verifyGpsLocation,
  getCampusLocation,
  getCampusLocationSync,
  updateCampusLocation,
  ensureLocationsTable,
  listSavedLocations,
  createSavedLocation,
  updateSavedLocation,
  activateSavedLocation,
  deleteSavedLocation
};
