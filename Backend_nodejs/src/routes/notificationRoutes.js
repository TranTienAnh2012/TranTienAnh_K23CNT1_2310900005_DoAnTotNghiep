const express = require('express');
const router = express.Router();
const notificationController = require('../controllers/notificationController');

// --- ROUTES ADMIN ĐIỀU HÀNH & GỬI THÔNG BÁO ---
router.get('/admin/all', notificationController.getAdminNotifications);
router.get('/admin/stats', notificationController.getAdminNotificationStats);
router.post('/admin/send-manual', notificationController.sendAdminManualNotification);
router.delete('/admin/:id', notificationController.deleteAdminNotification);

// --- ROUTES ĐIỀU HÀNH THÔNG BÁO FCM THEO PHẠM VI (QUẢN LÝ KHOA & GIẢNG VIÊN) ---
router.get('/scoped/meta', notificationController.getScopedNotificationMeta);
router.get('/scoped/history', notificationController.getScopedNotifications);
router.post('/scoped/send', notificationController.sendScopedNotification);
router.delete('/scoped/:id', notificationController.deleteScopedNotification);

// --- ROUTES CỦA NGƯỜI DÙNG HIỆN TẠI ---
// Server-Sent Events (SSE) Stream Real-time
router.get('/stream', notificationController.streamNotifications);

// Lấy danh sách thông báo cá nhân
router.get('/', notificationController.getNotifications);

// Đếm số thông báo chưa đọc
router.get('/unread-count', notificationController.getUnreadCount);

// Đánh dấu tất cả là đã đọc
router.put('/read-all', notificationController.markAllAsRead);

// Đánh dấu 1 thông báo là đã đọc
router.put('/:id/read', notificationController.markAsRead);

// Đăng ký FCM token thiết bị
router.post('/register-token', notificationController.registerFcmToken);

// Xóa 1 thông báo cá nhân
router.delete('/:id', notificationController.deleteNotification);

module.exports = router;
