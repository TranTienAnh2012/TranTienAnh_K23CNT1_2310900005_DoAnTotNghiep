const { pool } = require('../config/db');

// Bộ nhớ đệm tạm thời trong RAM để phản hồi cực nhanh
let currentCampusSettings = {
  campusName: 'Trường Đại học Nguyễn Trãi - Cơ sở chính',
  address: 'Số 28A Lê Trọng Tấn, Phường La Khê, Quận Hà Đông, TP. Hà Nội',
  campusLat: 21.028511,
  campusLng: 105.854444,
  allowedRadius: 150,
  note: 'Khuôn viên toàn bộ giảng đường, phòng máy thực hành và khu vực thi'
};

let lastDbFetch = 0;
const CACHE_TTL_MS = 2000; // Làm mới từ DB mỗi 2 giây để luôn đồng bộ tức thì

/**
 * Tự động khởi tạo bảng cai_dat_he_thong và nạp cấu hình vị trí GPS từ DB
 */
async function loadCampusLocationFromDb(force = false) {
  const now = Date.now();
  if (!force && now - lastDbFetch < CACHE_TTL_MS) {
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
      'SELECT gia_tri FROM cai_dat_he_thong WHERE khoa_cai_dat = ?',
      ['CAMPUS_LOCATION']
    );

    if (rows.length > 0 && rows[0].gia_tri) {
      const parsed = JSON.parse(rows[0].gia_tri);
      currentCampusSettings = {
        campusName: parsed.campusName || currentCampusSettings.campusName,
        address: parsed.address || currentCampusSettings.address,
        campusLat: parseFloat(parsed.campusLat ?? parsed.latitude ?? currentCampusSettings.campusLat),
        campusLng: parseFloat(parsed.campusLng ?? parsed.longitude ?? currentCampusSettings.campusLng),
        allowedRadius: parseFloat(parsed.allowedRadius ?? currentCampusSettings.allowedRadius),
        note: parsed.note !== undefined ? parsed.note : currentCampusSettings.note,
        updatedAt: parsed.updatedAt || new Date().toISOString()
      };
    } else {
      // Nếu chưa có trong DB, lưu cấu hình ban đầu vào DB
      await pool.execute(
        `INSERT INTO cai_dat_he_thong (khoa_cai_dat, gia_tri, mo_ta) 
         VALUES (?, ?, ?) 
         ON DUPLICATE KEY UPDATE gia_tri = VALUES(gia_tri)`,
        ['CAMPUS_LOCATION', JSON.stringify(currentCampusSettings), 'Cấu hình tọa độ GPS khuôn viên giảng đường']
      );
    }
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
async function getCampusLocation() {
  await loadCampusLocationFromDb();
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
  const lat = parseFloat(newSettings.campusLat ?? newSettings.latitude);
  const lng = parseFloat(newSettings.campusLng ?? newSettings.longitude);
  const radius = parseFloat(newSettings.allowedRadius);

  currentCampusSettings = {
    campusName: newSettings.campusName ? newSettings.campusName.trim() : currentCampusSettings.campusName,
    address: newSettings.address ? newSettings.address.trim() : currentCampusSettings.address,
    campusLat: !isNaN(lat) ? lat : currentCampusSettings.campusLat,
    campusLng: !isNaN(lng) ? lng : currentCampusSettings.campusLng,
    allowedRadius: !isNaN(radius) && radius > 0 ? radius : currentCampusSettings.allowedRadius,
    note: newSettings.note !== undefined ? newSettings.note : currentCampusSettings.note,
    updatedAt: new Date().toISOString()
  };

  try {
    await pool.execute(
      `INSERT INTO cai_dat_he_thong (khoa_cai_dat, gia_tri, mo_ta) 
       VALUES (?, ?, ?) 
       ON DUPLICATE KEY UPDATE gia_tri = VALUES(gia_tri), updated_at = CURRENT_TIMESTAMP`,
      ['CAMPUS_LOCATION', JSON.stringify(currentCampusSettings), 'Cấu hình tọa độ GPS khuôn viên giảng đường']
    );
    lastDbFetch = Date.now();
    console.log('[gpsService] Đã lưu cấu hình GPS mới vào Database thành công:', currentCampusSettings);
  } catch (err) {
    console.error('[gpsService] Lỗi lưu cấu hình GPS vào DB:', err.message);
    throw err;
  }

  return { ...currentCampusSettings };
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
  // Luôn đảm bảo nạp dữ liệu mới nhất từ DB
  await loadCampusLocationFromDb();

  const centerLat = targetLat !== undefined && targetLat !== null ? parseFloat(targetLat) : currentCampusSettings.campusLat;
  const centerLng = targetLng !== undefined && targetLng !== null ? parseFloat(targetLng) : currentCampusSettings.campusLng;
  const maxRadius = allowedRadius !== undefined && allowedRadius !== null ? parseFloat(allowedRadius) : currentCampusSettings.allowedRadius;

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
      message: 'Không lấy được tọa độ GPS hợp lệ từ thiết bị của bạn. Vui lòng bật định vị vị trí.'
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
    campusName: currentCampusSettings.campusName,
    message: distanceMeters <= maxRadius
      ? `Vị trí hợp lệ. Khoảng cách tới giảng đường: ${distanceMeters}m (Cho phép <= ${maxRadius}m)`
      : `Vị trí quá xa! Khoảng cách hiện tại: ${distanceMeters}m (Vượt quá bán kính cho phép ${maxRadius}m)`
  };
}

module.exports = {
  calculateHaversineDistance,
  verifyGpsLocation,
  getCampusLocation,
  getCampusLocationSync,
  updateCampusLocation
};
