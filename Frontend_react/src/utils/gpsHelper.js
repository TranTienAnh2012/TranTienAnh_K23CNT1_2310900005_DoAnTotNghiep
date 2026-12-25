/**
 * Utility hỗ trợ tính toán khoảng cách GPS Haversine và đối soát phạm vi giảng đường
 */

export const DEFAULT_CAMPUS_LAT = 21.028511;
export const DEFAULT_CAMPUS_LNG = 105.854444;
export const DEFAULT_ALLOWED_RADIUS = 150; // meters

/**
 * Tính khoảng cách giữa 2 tọa độ theo công thức Haversine (đơn vị: Mét)
 */
export function calculateHaversineDistance(lat1, lon1, lat2, lon2) {
  const R = 6371000; // Bán kính Trái Đất tính bằng mét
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
 * Kiểm tra xem vị trí người dùng có nằm trong bán kính cho phép của giảng đường hay không
 * @param {{ latitude: number, longitude: number }} coords 
 * @param {{ campusLat?: number, campusLng?: number, allowedRadius?: number }} config 
 * @returns {{
 *   isValid: boolean,
 *   isWithinRange: boolean,
 *   distanceMeters: number | null,
 *   allowedRadius: number,
 *   message: string,
 *   status: 'VALID' | 'OUT_OF_RANGE' | 'NO_GPS'
 * }}
 */
export function checkGpsInRange(coords, config = {}) {
  const centerLat = config.campusLat ?? DEFAULT_CAMPUS_LAT;
  const centerLng = config.campusLng ?? DEFAULT_CAMPUS_LNG;
  const allowedRadius = config.allowedRadius ?? DEFAULT_ALLOWED_RADIUS;
  const campusName = config.campusName || 'địa điểm được gắn trong Admin';

  if (!coords || coords.latitude == null || coords.longitude == null || isNaN(coords.latitude) || isNaN(coords.longitude)) {
    return {
      isValid: false,
      isWithinRange: false,
      distanceMeters: null,
      allowedRadius,
      centerLat,
      centerLng,
      status: 'NO_GPS',
      message: `Vị trí không hợp lệ! Chưa xác định được tọa độ GPS. Vui lòng bật quyền truy cập vị trí tại "${campusName}".`
    };
  }

  const distanceMeters = calculateHaversineDistance(
    coords.latitude,
    coords.longitude,
    centerLat,
    centerLng
  );

  const isWithinRange = distanceMeters <= allowedRadius;

  return {
    isValid: true,
    isWithinRange,
    distanceMeters,
    allowedRadius,
    centerLat,
    centerLng,
    status: isWithinRange ? 'VALID' : 'OUT_OF_RANGE',
    message: isWithinRange
      ? `Vị trí hợp lệ tại "${campusName}". Cách tâm ${distanceMeters}m (Cho phép <= ${allowedRadius}m).`
      : `Vị trí không hợp lệ! Bạn đang cách "${campusName}" ${distanceMeters}m (vượt quá bán kính cho phép ${allowedRadius}m đã gắn trong Admin).`
  };
}
