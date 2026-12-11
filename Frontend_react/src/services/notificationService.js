import api from './api';

export const notificationService = {
  // Lấy danh sách thông báo phân trang, có thể lọc theo loại (loai_thong_bao) và trạng thái (da_doc)
  getNotifications: async (params = {}) => {
    return await api.get('/notifications', { params });
  },

  // Đếm số lượng thông báo chưa đọc
  getUnreadCount: async () => {
    return await api.get('/notifications/unread-count');
  },

  // Đánh dấu 1 thông báo là đã đọc
  markAsRead: async (id) => {
    return await api.put(`/notifications/${id}/read`);
  },

  // Đánh dấu tất cả thông báo là đã đọc
  markAllAsRead: async () => {
    return await api.put('/notifications/read-all');
  },

  // Đăng ký FCM Device Token của người dùng lên server
  registerFcmToken: async (fcmToken) => {
    return await api.post('/notifications/register-token', { fcmToken });
  },

  // Xóa 1 thông báo
  deleteNotification: async (id) => {
    return await api.delete(`/notifications/${id}`);
  },

  // ================= ADMIN MANAGEMENT =================
  // Lấy toàn bộ lịch sử thông báo hệ thống (Admin)
  getAdminNotifications: async (params = {}) => {
    return await api.get('/notifications/admin/all', { params });
  },

  // Thống kê thông báo hệ thống & độ phủ FCM
  getAdminStats: async () => {
    return await api.get('/notifications/admin/stats');
  },

  // Soạn & Bắn thông báo thủ công tới các tác nhân
  sendAdminManual: async (payload) => {
    return await api.post('/notifications/admin/send-manual', payload);
  },

  // Xóa bản ghi thông báo trong lịch sử hệ thống
  deleteAdminNotification: async (id) => {
    return await api.delete(`/notifications/admin/${id}`);
  },

  // ================= SCOPED FCM CENTER (QUẢN LÝ KHOA & GIẢNG VIÊN) =================
  getScopedMeta: async () => {
    return await api.get('/notifications/scoped/meta');
  },

  getScopedHistory: async (params = {}) => {
    return await api.get('/notifications/scoped/history', { params });
  },

  sendScopedNotification: async (payload) => {
    return await api.post('/notifications/scoped/send', payload);
  },

  deleteScopedNotification: async (id) => {
    return await api.delete(`/notifications/scoped/${id}`);
  }
};

export default notificationService;
