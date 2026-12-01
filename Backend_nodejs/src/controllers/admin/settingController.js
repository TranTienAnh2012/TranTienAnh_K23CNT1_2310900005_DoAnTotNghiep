const gpsService = require('../../services/gpsService');

/**
 * Controller Quản trị Cấu hình Hệ thống (Admin Settings)
 */
const settingController = {
  // Lấy cấu hình vị trí GPS & Điểm danh giảng đường
  async getLocationSettings(req, res) {
    try {
      const location = await gpsService.getCampusLocation();
      return res.status(200).json({
        success: true,
        data: location
      });
    } catch (error) {
      console.error('[settingController.getLocationSettings]', error);
      return res.status(500).json({
        success: false,
        message: 'Lỗi khi lấy cấu hình vị trí: ' + error.message
      });
    }
  },

  // Cập nhật cấu hình vị trí GPS giảng đường
  async updateLocationSettings(req, res) {
    try {
      const { campusName, address, latitude, longitude, campusLat, campusLng, allowedRadius, note } = req.body;

      const lat = parseFloat(campusLat ?? latitude);
      const lng = parseFloat(campusLng ?? longitude);
      const radius = parseFloat(allowedRadius);

      if (isNaN(lat) || lat < -90 || lat > 90) {
        return res.status(400).json({
          success: false,
          message: 'Vĩ độ (Latitude) không hợp lệ (Phải từ -90 đến 90).'
        });
      }

      if (isNaN(lng) || lng < -180 || lng > 180) {
        return res.status(400).json({
          success: false,
          message: 'Kinh độ (Longitude) không hợp lệ (Phải từ -180 đến 180).'
        });
      }

      if (isNaN(radius) || radius <= 0) {
        return res.status(400).json({
          success: false,
          message: 'Bán kính cho phép điểm danh (Radius) phải là số dương lớn hơn 0 mét.'
        });
      }

      const updated = await gpsService.updateCampusLocation({
        campusName,
        address,
        campusLat: lat,
        campusLng: lng,
        allowedRadius: radius,
        note
      });

      return res.status(200).json({
        success: true,
        message: 'Cập nhật cấu hình vị trí giảng đường thành công! Toàn bộ hệ thống điểm danh sẽ áp dụng ngay lập tức.',
        data: updated
      });
    } catch (error) {
      console.error('[settingController.updateLocationSettings]', error);
      return res.status(500).json({
        success: false,
        message: 'Lỗi khi cập nhật vị trí: ' + error.message
      });
    }
  }
};

module.exports = settingController;
