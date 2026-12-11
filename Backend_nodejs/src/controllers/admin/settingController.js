const gpsService = require('../../services/gpsService');

function validateLocationInput(body) {
  const { campusName, address, latitude, longitude, campusLat, campusLng, allowedRadius, note } = body || {};

  const lat = parseFloat(campusLat ?? latitude);
  const lng = parseFloat(campusLng ?? longitude);
  const radius = parseFloat(allowedRadius);

  if (isNaN(lat) || lat < -90 || lat > 90) {
    return { error: 'Vĩ độ (Latitude) không hợp lệ (Phải từ -90 đến 90).' };
  }
  if (isNaN(lng) || lng < -180 || lng > 180) {
    return { error: 'Kinh độ (Longitude) không hợp lệ (Phải từ -180 đến 180).' };
  }
  if (isNaN(radius) || radius <= 0) {
    return { error: 'Bán kính cho phép điểm danh (Radius) phải là số dương lớn hơn 0 mét.' };
  }

  return {
    campusName: campusName ? String(campusName).trim() : '',
    address: address ? String(address).trim() : '',
    campusLat: lat,
    campusLng: lng,
    allowedRadius: radius,
    note: note !== undefined ? String(note) : ''
  };
}

/**
 * Controller Quản trị Cấu hình Hệ thống (Admin Settings)
 */
const settingController = {
  // Lấy cấu hình vị trí GPS đang áp dụng & danh sách các địa điểm đã lưu
  async getLocationSettings(req, res) {
    try {
      const [location, locations] = await Promise.all([
        gpsService.getCampusLocation(true),
        gpsService.listSavedLocations()
      ]);
      const activeLoc = locations.find((l) => l.isActive);
      return res.status(200).json({
        success: true,
        data: {
          ...location,
          activeLocationId: activeLoc ? activeLoc.id : location.activeLocationId || null
        },
        locations
      });
    } catch (error) {
      console.error('[settingController.getLocationSettings]', error);
      return res.status(500).json({
        success: false,
        message: 'Lỗi khi lấy cấu hình vị trí: ' + error.message
      });
    }
  },

  // Cập nhật cấu hình vị trí GPS đang áp dụng (đồng bộ ngược bảng dia_diem_gps)
  async updateLocationSettings(req, res) {
    try {
      const parsed = validateLocationInput(req.body);
      if (parsed.error) {
        return res.status(400).json({ success: false, message: parsed.error });
      }

      const updated = await gpsService.updateCampusLocation({
        ...parsed,
        activeLocationId: req.body?.activeLocationId
      });
      const locations = await gpsService.listSavedLocations();

      return res.status(200).json({
        success: true,
        message: 'Cập nhật cấu hình vị trí giảng đường thành công! Toàn bộ hệ thống điểm danh sẽ áp dụng ngay lập tức.',
        data: updated,
        locations
      });
    } catch (error) {
      console.error('[settingController.updateLocationSettings]', error);
      return res.status(500).json({
        success: false,
        message: 'Lỗi khi cập nhật vị trí: ' + error.message
      });
    }
  },

  // Lấy danh sách nhiều địa điểm GPS đã lưu
  async listLocations(req, res) {
    try {
      const locations = await gpsService.listSavedLocations();
      return res.status(200).json({ success: true, data: locations });
    } catch (error) {
      console.error('[settingController.listLocations]', error);
      return res.status(500).json({ success: false, message: 'Lỗi khi lấy danh sách địa điểm GPS: ' + error.message });
    }
  },

  // Tạo mới một địa điểm GPS (có thể chọn activate: true để áp dụng ngay)
  async createLocation(req, res) {
    try {
      const parsed = validateLocationInput(req.body);
      if (parsed.error) {
        return res.status(400).json({ success: false, message: parsed.error });
      }
      if (!parsed.campusName) {
        return res.status(400).json({ success: false, message: 'Vui lòng nhập tên khuôn viên / địa điểm GPS.' });
      }

      const created = await gpsService.createSavedLocation({
        ...parsed,
        activate: Boolean(req.body?.activate)
      });
      const locations = await gpsService.listSavedLocations();

      return res.status(201).json({
        success: true,
        message: req.body?.activate
          ? `Đã tạo và kích hoạt áp dụng địa điểm "${created.campusName}"!`
          : `Đã lưu địa điểm mới "${created.campusName}" thành công!`,
        data: created,
        locations
      });
    } catch (error) {
      console.error('[settingController.createLocation]', error);
      return res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || 'Lỗi khi tạo địa điểm GPS.'
      });
    }
  },

  // Cập nhật thông tin một địa điểm GPS đã lưu
  async updateLocation(req, res) {
    try {
      const { id } = req.params;
      const parsed = validateLocationInput(req.body);
      if (parsed.error) {
        return res.status(400).json({ success: false, message: parsed.error });
      }
      if (!parsed.campusName) {
        return res.status(400).json({ success: false, message: 'Vui lòng nhập tên khuôn viên / địa điểm GPS.' });
      }

      const updated = await gpsService.updateSavedLocation(id, {
        ...parsed,
        activate: req.body?.activate
      });
      const locations = await gpsService.listSavedLocations();

      return res.status(200).json({
        success: true,
        message: `Đã cập nhật địa điểm "${updated.campusName}" thành công!`,
        data: updated,
        locations
      });
    } catch (error) {
      console.error('[settingController.updateLocation]', error);
      return res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || 'Lỗi khi cập nhật địa điểm GPS.'
      });
    }
  },

  // Chuyển sang áp dụng ngay một địa điểm GPS đã lưu (1-click)
  async activateLocation(req, res) {
    try {
      const { id } = req.params;
      const activated = await gpsService.activateSavedLocation(id);
      const locations = await gpsService.listSavedLocations();

      return res.status(200).json({
        success: true,
        message: `Đã chuyển sang áp dụng địa điểm "${activated.campusName}" (Bán kính ${activated.allowedRadius}m) cho toàn hệ thống!`,
        data: activated,
        locations
      });
    } catch (error) {
      console.error('[settingController.activateLocation]', error);
      return res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || 'Lỗi khi kích hoạt địa điểm GPS.'
      });
    }
  },

  // Xóa một địa điểm GPS đã lưu
  async deleteLocation(req, res) {
    try {
      const { id } = req.params;
      const result = await gpsService.deleteSavedLocation(id);
      const [active, locations] = await Promise.all([
        gpsService.getCampusLocation(true),
        gpsService.listSavedLocations()
      ]);

      return res.status(200).json({
        success: true,
        message: 'Đã xóa địa điểm GPS thành công!',
        data: { ...result, activeLocation: active },
        locations
      });
    } catch (error) {
      console.error('[settingController.deleteLocation]', error);
      return res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || 'Lỗi khi xóa địa điểm GPS.'
      });
    }
  }
};

module.exports = settingController;
