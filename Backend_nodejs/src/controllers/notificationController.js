const { pool } = require('../config/db');
const fcmService = require('../services/fcmService');
const sseNotificationService = require('../services/sseNotificationService');
const jwt = require('jsonwebtoken');
const config = require('../config/env');

const notificationController = {
  /**
   * Kết nối Server-Sent Events (SSE) Real-time Stream
   * GET /api/notifications/stream?token=...
   */
  async streamNotifications(req, res) {
    try {
      let token = req.query.token;
      if (!token && req.headers.authorization) {
        token = req.headers.authorization.replace('Bearer ', '');
      }

      if (!token) {
        return res.status(401).json({ success: false, message: 'Yêu cầu token xác thực để kết nối SSE Stream.' });
      }

      let decoded;
      try {
        decoded = jwt.verify(token, config.JWT_SECRET);
      } catch (err) {
        return res.status(401).json({ success: false, message: 'Token không hợp lệ hoặc đã hết hạn.' });
      }

      const userId = decoded.id;
      sseNotificationService.addClient(userId, req, res);
    } catch (error) {
      console.error('[notificationController.streamNotifications]', error);
      if (!res.headersSent) {
        res.status(500).json({ success: false, message: error.message });
      }
    }
  },

  /**
   * Lấy danh sách thông báo của người dùng hiện tại (kèm phân trang và bộ lọc)
   * GET /api/notifications
   */
  async getNotifications(req, res) {
    try {
      const userId = req.user.id;
      const page = parseInt(req.query.page) || 1;
      const limit = parseInt(req.query.limit) || 20;
      const offset = (page - 1) * limit;
      const { type, unreadOnly } = req.query;

      let query = `
        SELECT 
          id, user_id, nguoi_gui_id, vai_tro_nguoi_nhan,
          tieu_de, noi_dung, loai_thong_bao, muc_do_uu_tien,
          duong_dan_dieu_huong, du_lieu_phu, da_doc, thoi_gian_doc,
          created_at
        FROM thong_bao_he_thong
        WHERE user_id = ?
      `;
      const params = [userId];

      if (unreadOnly === 'true' || unreadOnly === '1') {
        query += ' AND da_doc = FALSE';
      }
      if (type) {
        query += ' AND loai_thong_bao = ?';
        params.push(type);
      }

      query += ' ORDER BY id DESC LIMIT ? OFFSET ?';
      params.push(limit, offset);

      const [notifications] = await pool.query(query, params);

      // Đếm tổng số chưa đọc
      const [[{ unreadCount }]] = await pool.query(
        'SELECT COUNT(*) AS unreadCount FROM thong_bao_he_thong WHERE user_id = ? AND da_doc = FALSE',
        [userId]
      );

      return res.status(200).json({
        success: true,
        data: notifications,
        unreadCount: Number(unreadCount || 0),
        unread_count: Number(unreadCount || 0),
        pagination: { page, limit }
      });
    } catch (error) {
      console.error('[notificationController.getNotifications]', error);
      return res.status(500).json({ success: false, message: 'Lỗi tải danh sách thông báo: ' + error.message });
    }
  },

  /**
   * Đếm số lượng thông báo chưa đọc (nhanh để hiển thị badge)
   * GET /api/notifications/unread-count
   */
  async getUnreadCount(req, res) {
    try {
      const userId = req.user.id;
      const [[{ unreadCount }]] = await pool.query(
        'SELECT COUNT(*) AS unreadCount FROM thong_bao_he_thong WHERE user_id = ? AND da_doc = FALSE',
        [userId]
      );
      const count = Number(unreadCount || 0);
      return res.status(200).json({ 
        success: true, 
        unreadCount: count,
        unread_count: count,
        data: { unreadCount: count, unread_count: count } 
      });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  /**
   * Đánh dấu 1 thông báo đã đọc
   * PUT /api/notifications/:id/read
   */
  async markAsRead(req, res) {
    try {
      const userId = req.user.id;
      const { id } = req.params;

      await pool.query(
        'UPDATE thong_bao_he_thong SET da_doc = TRUE, thoi_gian_doc = NOW() WHERE id = ? AND user_id = ?',
        [id, userId]
      );

      return res.status(200).json({ success: true, message: 'Đã đánh dấu thông báo là đã đọc.' });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  /**
   * Đánh dấu TẤT CẢ thông báo của người dùng là đã đọc
   * PUT /api/notifications/read-all
   */
  async markAllAsRead(req, res) {
    try {
      const userId = req.user.id;

      await pool.query(
        'UPDATE thong_bao_he_thong SET da_doc = TRUE, thoi_gian_doc = NOW() WHERE user_id = ? AND da_doc = FALSE',
        [userId]
      );

      return res.status(200).json({ success: true, message: 'Đã đánh dấu tất cả thông báo là đã đọc.' });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  /**
   * Đăng ký hoặc làm mới FCM Device Token từ Trình duyệt
   * POST /api/notifications/register-token
   */
  async registerFcmToken(req, res) {
    try {
      const userId = req.user.id;
      const { fcmToken } = req.body;

      if (!fcmToken) {
        return res.status(400).json({ success: false, message: 'fcmToken là bắt buộc.' });
      }

      await fcmService.updateUserFcmToken(userId, fcmToken);

      return res.status(200).json({ success: true, message: 'Đã lưu FCM Device Token thành công.' });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  /**
   * Xóa 1 thông báo
   * DELETE /api/notifications/:id
   */
  async deleteNotification(req, res) {
    try {
      const userId = req.user.id;
      const { id } = req.params;

      await pool.query('DELETE FROM thong_bao_he_thong WHERE id = ? AND user_id = ?', [id, userId]);

      return res.status(200).json({ success: true, message: 'Đã xóa thông báo thành công.' });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  // ==========================================
  // PHÂN HỆ QUẢN TRỊ ADMIN (ADMIN NOTIFICATION MANAGEMENT)
  // ==========================================

  /**
   * Lấy toàn bộ lịch sử thông báo hệ thống (Dành cho Quản trị viên)
   * GET /api/notifications/admin/all
   */
  async getAdminNotifications(req, res) {
    try {
      if (req.user.role !== 'admin') {
        return res.status(403).json({ success: false, message: 'Chỉ Quản trị viên mới có quyền xem toàn bộ thông báo hệ thống.' });
      }

      const page = parseInt(req.query.page, 10) || 1;
      const limit = parseInt(req.query.limit, 10) || 15;
      const offset = (page - 1) * limit;
      const { role, type, search, unreadOnly } = req.query;

      let query = `
        SELECT 
          tb.*,
          u.username AS nguoi_nhan_username,
          u.role AS nguoi_nhan_role,
          COALESCE(sv.ho_ten, gv.ho_ten, u.username) AS nguoi_nhan_hoten,
          COALESCE(sv.ma_sv, gv.ma_gv, gv.ma_can_bo, u.username) AS nguoi_nhan_ma,
          sender.username AS nguoi_gui_username
        FROM thong_bao_he_thong tb
        LEFT JOIN users u ON tb.user_id = u.id
        LEFT JOIN sinh_vien sv ON u.id = sv.user_id
        LEFT JOIN \`tk_khoa_&_giang_vien\` gv ON u.id = gv.user_id
        LEFT JOIN users sender ON tb.nguoi_gui_id = sender.id
        WHERE 1 = 1
      `;
      const params = [];

      if (role && role !== 'all') {
        query += ' AND (tb.vai_tro_nguoi_nhan = ? OR u.role = ?)';
        params.push(role, role);
      }

      if (type && type !== 'all') {
        query += ' AND tb.loai_thong_bao = ?';
        params.push(type);
      }

      if (unreadOnly === 'true' || unreadOnly === '1') {
        query += ' AND tb.da_doc = FALSE';
      }

      if (search) {
        query += ` AND (
          tb.tieu_de LIKE ? 
          OR tb.noi_dung LIKE ? 
          OR u.username LIKE ? 
          OR sv.ho_ten LIKE ? 
          OR gv.ho_ten LIKE ?
        )`;
        const term = `%${search}%`;
        params.push(term, term, term, term, term);
      }

      // Đếm tổng số bản ghi
      const countQuery = `SELECT COUNT(*) AS total FROM (${query}) AS cnt`;
      const [countResult] = await pool.query(countQuery, params);
      const total = countResult[0]?.total || 0;

      query += ' ORDER BY tb.id DESC LIMIT ? OFFSET ?';
      params.push(limit, offset);

      const [rows] = await pool.query(query, params);

      return res.status(200).json({
        success: true,
        data: rows,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit)
        }
      });
    } catch (error) {
      console.error('[notificationController.getAdminNotifications]', error);
      return res.status(500).json({ success: false, message: 'Lỗi tải lịch sử thông báo: ' + error.message });
    }
  },

  /**
   * Thống kê thông báo & độ phủ FCM toàn trường
   * GET /api/notifications/admin/stats
   */
  async getAdminNotificationStats(req, res) {
    try {
      if (req.user.role !== 'admin') {
        return res.status(403).json({ success: false, message: 'Không có quyền truy cập.' });
      }

      const [[{ totalNotifications }]] = await pool.query('SELECT COUNT(*) AS totalNotifications FROM thong_bao_he_thong');
      const [[{ totalRead }]] = await pool.query('SELECT COUNT(*) AS totalRead FROM thong_bao_he_thong WHERE da_doc = TRUE');
      const [[{ totalUnread }]] = await pool.query('SELECT COUNT(*) AS totalUnread FROM thong_bao_he_thong WHERE da_doc = FALSE');
      const [[{ totalFcmTokens }]] = await pool.query("SELECT COUNT(*) AS totalFcmTokens FROM users WHERE fcm_token IS NOT NULL AND fcm_token != '' AND is_deleted = FALSE");

      // Phân theo loại thông báo
      const [byType] = await pool.query(`
        SELECT loai_thong_bao, COUNT(*) AS count 
        FROM thong_bao_he_thong 
        GROUP BY loai_thong_bao
      `);

      // Phân theo vai trò người nhận
      const [byRole] = await pool.query(`
        SELECT vai_tro_nguoi_nhan, COUNT(*) AS count 
        FROM thong_bao_he_thong 
        GROUP BY vai_tro_nguoi_nhan
      `);

      return res.status(200).json({
        success: true,
        data: {
          totalNotifications,
          totalRead,
          totalUnread,
          totalFcmTokens,
          readRate: totalNotifications > 0 ? Math.round((totalRead / totalNotifications) * 100) : 0,
          byType,
          byRole
        }
      });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  /**
   * Soạn thảo và Bắn thông báo THỦ CÔNG (Manual Broadcast / Push)
   * POST /api/notifications/admin/send-manual
   */
  async sendAdminManualNotification(req, res) {
    try {
      if (req.user.role !== 'admin') {
        return res.status(403).json({ success: false, message: 'Chỉ Quản trị viên mới có quyền gửi thông báo thủ công toàn trường.' });
      }

      const {
        targetRole, // 'all', 'student', 'teacher', 'faculty_manager'
        khoaId,
        lopId,
        tieuDe,
        noiDung,
        loaiThongBao = 'system',
        mucDoUuTien = 'NORMAL',
        duongDanDieuHuong = '/'
      } = req.body;

      if (!tieuDe || !noiDung) {
        return res.status(400).json({
          success: false,
          message: 'Tiêu đề và nội dung thông báo không được để trống.'
        });
      }

      let userIds = [];

      if (targetRole === 'student') {
        let svQuery = `
          SELECT sv.user_id 
          FROM sinh_vien sv
          JOIN lop l ON sv.lop_id = l.id
          WHERE sv.is_deleted = FALSE AND sv.user_id IS NOT NULL
        `;
        const params = [];
        if (lopId && lopId !== 'all') {
          svQuery += ' AND sv.lop_id = ?';
          params.push(lopId);
        } else if (khoaId && khoaId !== 'all') {
          svQuery += ' AND l.khoa_id = ?';
          params.push(khoaId);
        }
        const [rows] = await pool.query(svQuery, params);
        userIds = rows.map((r) => r.user_id);
      } else if (targetRole === 'teacher') {
        let gvQuery = `
          SELECT gv.user_id 
          FROM \`tk_khoa_&_giang_vien\` gv
          WHERE gv.is_deleted = FALSE AND gv.chuc_vu = 'GiangVien' AND gv.user_id IS NOT NULL
        `;
        const params = [];
        if (khoaId && khoaId !== 'all') {
          gvQuery += ' AND gv.khoa_id = ?';
          params.push(khoaId);
        }
        const [rows] = await pool.query(gvQuery, params);
        userIds = rows.map((r) => r.user_id);
      } else if (targetRole === 'faculty_manager') {
        let qlkQuery = `
          SELECT qlk.user_id 
          FROM \`tk_khoa_&_giang_vien\` qlk
          WHERE qlk.is_deleted = FALSE AND qlk.chuc_vu != 'GiangVien' AND qlk.user_id IS NOT NULL
        `;
        const params = [];
        if (khoaId && khoaId !== 'all') {
          qlkQuery += ' AND qlk.khoa_id = ?';
          params.push(khoaId);
        }
        const [rows] = await pool.query(qlkQuery, params);
        userIds = rows.map((r) => r.user_id);
      } else {
        // Gửi Toàn trường (Broadcast All)
        const [rows] = await pool.query(
          'SELECT id FROM users WHERE is_deleted = FALSE AND is_active = TRUE'
        );
        userIds = rows.map((r) => r.id);
      }

      if (userIds.length === 0) {
        return res.status(400).json({
          success: false,
          message: 'Không tìm thấy người dùng phù hợp với tiêu chí lọc đối tượng.'
        });
      }

      // Gửi thông báo thông qua fcmService
      const result = await fcmService.sendNotification({
        userIds,
        vaiTroNguoiNhan: targetRole || 'all',
        tieuDe: tieuDe.trim(),
        noiDung: noiDung.trim(),
        loaiThongBao,
        mucDoUuTien,
        duongDanDieuHuong: duongDanDieuHuong || '/',
        nguoiGuiId: req.user.id
      });

      return res.status(200).json({
        success: true,
        message: `Đã phát thông báo thành công đến ${userIds.length} người dùng!`,
        data: {
          totalRecipients: userIds.length,
          result
        }
      });
    } catch (error) {
      console.error('[notificationController.sendAdminManualNotification]', error);
      return res.status(500).json({ success: false, message: 'Lỗi gửi thông báo: ' + error.message });
    }
  },

  /**
   * Xóa 1 bản ghi thông báo khỏi lịch sử (Admin)
   * DELETE /api/notifications/admin/:id
   */
  async deleteAdminNotification(req, res) {
    try {
      if (req.user.role !== 'admin') {
        return res.status(403).json({ success: false, message: 'Không có quyền xóa thông báo.' });
      }
      const { id } = req.params;
      await pool.query('DELETE FROM thong_bao_he_thong WHERE id = ?', [id]);
      return res.status(200).json({ success: true, message: 'Đã xóa bản ghi thông báo thành công.' });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  }
};

module.exports = notificationController;
