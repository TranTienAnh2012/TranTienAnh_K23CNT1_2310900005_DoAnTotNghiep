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
  },

  // ==========================================
  // PHÂN HỆ ĐIỀU HÀNH THÔNG BÁO FCM THEO PHẠM VI (QUẢN LÝ KHOA & GIẢNG VIÊN)
  // ==========================================

  /**
   * Lấy danh mục đối tượng được phép gửi thông báo theo phạm vi quyền hạn
   * - faculty_manager: chỉ trong Khoa của mình (Lớp sinh hoạt, Lớp học phần, SV/GV thuộc Khoa)
   * - teacher: chỉ các Lớp học phần & Sinh viên mình trực tiếp phụ trách
   * GET /api/notifications/scoped/meta
   */
  async getScopedNotificationMeta(req, res) {
    try {
      const role = req.user?.role;
      if (!['faculty_manager', 'teacher'].includes(role)) {
        return res.status(403).json({
          success: false,
          message: 'Chỉ Cán bộ Quản lý Khoa hoặc Giảng viên mới có quyền truy cập Trung tâm FCM theo phạm vi.'
        });
      }

      const [profileRows] = await pool.query(
        `SELECT gv.id, gv.ho_ten, gv.khoa_id, k.ten_khoa, k.ma_khoa
         FROM \`tk_khoa_&_giang_vien\` gv
         LEFT JOIN khoa k ON gv.khoa_id = k.id
         WHERE gv.user_id = ? AND gv.is_deleted = FALSE
         LIMIT 1`,
        [req.user.id]
      );
      const profile = profileRows[0];
      if (!profile) {
        return res.status(404).json({ success: false, message: 'Không tìm thấy hồ sơ cán bộ / giảng viên.' });
      }

      if (role === 'faculty_manager') {
        const khoaId = profile.khoa_id;
        if (!khoaId) {
          return res.status(400).json({ success: false, message: 'Tài khoản Quản lý Khoa chưa được gán vào Khoa nào.' });
        }

        const [classes] = await pool.query(
          `SELECT l.id, l.ten_lop, l.khoa_hoc,
                  (SELECT COUNT(*) FROM sinh_vien sv WHERE sv.lop_id = l.id AND sv.is_deleted = FALSE) AS so_sv
           FROM lop l
           WHERE l.khoa_id = ? AND l.is_deleted = FALSE
           ORDER BY l.khoa_hoc DESC, l.ten_lop ASC`,
          [khoaId]
        );

        const [courses] = await pool.query(
          `SELECT lhp.id, lhp.ma_lhp, lhp.ten_lhp, mh.ten_mon, hk.ten_hoc_ky, hk.nam_hoc,
                  gv.ho_ten AS ten_giang_vien,
                  (SELECT COUNT(*) FROM dang_ky_hoc_phan dk WHERE dk.lop_hoc_phan_id = lhp.id) AS so_sv
           FROM lop_hoc_phan lhp
           JOIN mon_hoc mh ON lhp.mon_hoc_id = mh.id AND mh.is_deleted = FALSE
           LEFT JOIN hoc_ky hk ON lhp.hoc_ky_id = hk.id
           LEFT JOIN \`tk_khoa_&_giang_vien\` gv ON lhp.giang_vien_id = gv.id
           WHERE mh.khoa_id = ? AND lhp.is_deleted = FALSE
           ORDER BY lhp.id DESC`,
          [khoaId]
        );

        const [[svStats]] = await pool.query(
          `SELECT COUNT(*) AS totalStudents,
                  SUM(CASE WHEN u.fcm_token IS NOT NULL AND u.fcm_token != '' THEN 1 ELSE 0 END) AS fcmStudents
           FROM sinh_vien sv
           JOIN lop l ON sv.lop_id = l.id
           LEFT JOIN users u ON sv.user_id = u.id
           WHERE l.khoa_id = ? AND sv.is_deleted = FALSE`,
          [khoaId]
        );

        const [[gvStats]] = await pool.query(
          `SELECT COUNT(*) AS totalTeachers,
                  SUM(CASE WHEN u.fcm_token IS NOT NULL AND u.fcm_token != '' THEN 1 ELSE 0 END) AS fcmTeachers
           FROM \`tk_khoa_&_giang_vien\` gv
           LEFT JOIN users u ON gv.user_id = u.id
           WHERE gv.khoa_id = ? AND gv.chuc_vu = 'GiangVien' AND gv.is_deleted = FALSE`,
          [khoaId]
        );

        return res.status(200).json({
          success: true,
          data: {
            scope: 'faculty',
            profileName: profile.ho_ten,
            khoa: { id: khoaId, ma_khoa: profile.ma_khoa, ten_khoa: profile.ten_khoa },
            classes,
            courses,
            counts: {
              students: Number(svStats?.totalStudents || 0),
              teachers: Number(gvStats?.totalTeachers || 0),
              fcmDevices: Number(svStats?.fcmStudents || 0) + Number(gvStats?.fcmTeachers || 0)
            }
          }
        });
      }

      // Role === 'teacher': chỉ các lớp học phần và sinh viên trực tiếp phụ trách
      const teacherId = profile.id;
      const [courses] = await pool.query(
        `SELECT lhp.id, lhp.ma_lhp, lhp.ten_lhp, mh.ten_mon, hk.ten_hoc_ky, hk.nam_hoc,
                (SELECT COUNT(*) FROM dang_ky_hoc_phan dk WHERE dk.lop_hoc_phan_id = lhp.id) AS so_sv
         FROM lop_hoc_phan lhp
         JOIN mon_hoc mh ON lhp.mon_hoc_id = mh.id AND mh.is_deleted = FALSE
         LEFT JOIN hoc_ky hk ON lhp.hoc_ky_id = hk.id
         WHERE lhp.giang_vien_id = ? AND lhp.is_deleted = FALSE
         ORDER BY lhp.id DESC`,
        [teacherId]
      );

      const [students] = await pool.query(
        `SELECT DISTINCT sv.id, sv.ma_sv, sv.ho_ten, l.ten_lop,
                (u.fcm_token IS NOT NULL AND u.fcm_token != '') AS has_fcm
         FROM dang_ky_hoc_phan dk
         JOIN lop_hoc_phan lhp ON dk.lop_hoc_phan_id = lhp.id
         JOIN sinh_vien sv ON dk.sinh_vien_id = sv.id AND sv.is_deleted = FALSE
         LEFT JOIN lop l ON sv.lop_id = l.id
         LEFT JOIN users u ON sv.user_id = u.id
         WHERE lhp.giang_vien_id = ? AND lhp.is_deleted = FALSE
         ORDER BY sv.ho_ten ASC`,
        [teacherId]
      );

      return res.status(200).json({
        success: true,
        data: {
          scope: 'teacher',
          profileName: profile.ho_ten,
          khoa: profile.khoa_id ? { id: profile.khoa_id, ma_khoa: profile.ma_khoa, ten_khoa: profile.ten_khoa } : null,
          courses,
          students,
          counts: {
            courses: courses.length,
            students: students.length,
            fcmDevices: students.filter((s) => Boolean(s.has_fcm)).length
          }
        }
      });
    } catch (error) {
      console.error('[notificationController.getScopedNotificationMeta]', error);
      return res.status(500).json({ success: false, message: 'Lỗi tải dữ liệu phạm vi thông báo: ' + error.message });
    }
  },

  /**
   * Lịch sử thông báo do Quản lý Khoa / Giảng viên đã phát đi + thống kê riêng
   * GET /api/notifications/scoped/history
   */
  async getScopedNotifications(req, res) {
    try {
      const role = req.user?.role;
      if (!['faculty_manager', 'teacher'].includes(role)) {
        return res.status(403).json({ success: false, message: 'Không có quyền truy cập.' });
      }

      const page = parseInt(req.query.page, 10) || 1;
      const limit = parseInt(req.query.limit, 10) || 12;
      const offset = (page - 1) * limit;
      const { type, search } = req.query;

      let baseWhere = ' WHERE tb.nguoi_gui_id = ?';
      const params = [req.user.id];

      if (type && type !== 'all') {
        baseWhere += ' AND tb.loai_thong_bao = ?';
        params.push(type);
      }

      if (search && search.trim()) {
        baseWhere += ' AND (tb.tieu_de LIKE ? OR tb.noi_dung LIKE ? OR sv.ho_ten LIKE ? OR gv.ho_ten LIKE ?)';
        const kw = `%${search.trim()}%`;
        params.push(kw, kw, kw, kw);
      }

      const selectSql = `
        SELECT 
          tb.*,
          u.username AS nguoi_nhan_username,
          u.role AS nguoi_nhan_role,
          COALESCE(sv.ho_ten, gv.ho_ten, u.username) AS nguoi_nhan_hoten,
          COALESCE(sv.ma_sv, gv.ma_gv, gv.ma_can_bo, u.username) AS nguoi_nhan_ma
        FROM thong_bao_he_thong tb
        LEFT JOIN users u ON tb.user_id = u.id
        LEFT JOIN sinh_vien sv ON u.id = sv.user_id
        LEFT JOIN \`tk_khoa_&_giang_vien\` gv ON u.id = gv.user_id
        ${baseWhere}
      `;

      const [[{ total }]] = await pool.query(`SELECT COUNT(*) AS total FROM (${selectSql}) AS cnt`, params);
      const [rows] = await pool.query(`${selectSql} ORDER BY tb.id DESC LIMIT ? OFFSET ?`, [...params, limit, offset]);

      const [[statsRow]] = await pool.query(
        `SELECT
          COUNT(*) AS totalSent,
          COALESCE(SUM(CASE WHEN da_doc = TRUE THEN 1 ELSE 0 END), 0) AS totalRead,
          COALESCE(SUM(CASE WHEN da_doc = FALSE THEN 1 ELSE 0 END), 0) AS totalUnread
         FROM thong_bao_he_thong
         WHERE nguoi_gui_id = ?`,
        [req.user.id]
      );

      const totalSent = Number(statsRow?.totalSent || 0);
      const totalRead = Number(statsRow?.totalRead || 0);
      const totalUnread = Number(statsRow?.totalUnread || 0);

      return res.status(200).json({
        success: true,
        data: rows,
        stats: {
          totalSent,
          totalRead,
          totalUnread,
          readRate: totalSent > 0 ? Math.round((totalRead / totalSent) * 100) : 0
        },
        pagination: {
          page,
          limit,
          total: Number(total || 0),
          totalPages: Math.max(1, Math.ceil(Number(total || 0) / limit))
        }
      });
    } catch (error) {
      console.error('[notificationController.getScopedNotifications]', error);
      return res.status(500).json({ success: false, message: 'Lỗi tải lịch sử thông báo đã phát: ' + error.message });
    }
  },

  /**
   * Gửi thông báo FCM theo phạm vi chặt chẽ (KHÔNG cho phép gửi toàn trường hay chéo Khoa/Lớp)
   * POST /api/notifications/scoped/send
   */
  async sendScopedNotification(req, res) {
    try {
      const role = req.user?.role;
      if (!['faculty_manager', 'teacher'].includes(role)) {
        return res.status(403).json({ success: false, message: 'Không có quyền gửi thông báo theo phạm vi.' });
      }

      const {
        targetType,
        lopId,
        lopHocPhanId,
        sinhVienId,
        tieuDe,
        noiDung,
        loaiThongBao = 'academic',
        mucDoUuTien = 'NORMAL',
        duongDanDieuHuong
      } = req.body;

      if (!tieuDe || !String(tieuDe).trim() || !noiDung || !String(noiDung).trim()) {
        return res.status(400).json({ success: false, message: 'Tiêu đề và nội dung thông báo không được để trống.' });
      }

      const [profileRows] = await pool.query(
        `SELECT gv.id, gv.ho_ten, gv.khoa_id, k.ten_khoa
         FROM \`tk_khoa_&_giang_vien\` gv
         LEFT JOIN khoa k ON gv.khoa_id = k.id
         WHERE gv.user_id = ? AND gv.is_deleted = FALSE
         LIMIT 1`,
        [req.user.id]
      );
      const profile = profileRows[0];
      if (!profile) {
        return res.status(404).json({ success: false, message: 'Không tìm thấy hồ sơ cán bộ / giảng viên.' });
      }

      let recipientUserIds = [];
      let recipientRole = 'student';
      let defaultLink = '/student/notifications';

      if (role === 'faculty_manager') {
        const khoaId = profile.khoa_id;
        if (!khoaId) {
          return res.status(400).json({ success: false, message: 'Tài khoản Quản lý Khoa chưa được gán vào Khoa.' });
        }

        if (targetType === 'faculty_students') {
          const [rows] = await pool.query(
            `SELECT DISTINCT sv.user_id
             FROM sinh_vien sv
             JOIN lop l ON sv.lop_id = l.id
             WHERE l.khoa_id = ? AND sv.is_deleted = FALSE AND sv.user_id IS NOT NULL`,
            [khoaId]
          );
          recipientUserIds = rows.map((r) => r.user_id);
          recipientRole = 'student';
        } else if (targetType === 'faculty_teachers') {
          const [rows] = await pool.query(
            `SELECT DISTINCT gv.user_id
             FROM \`tk_khoa_&_giang_vien\` gv
             WHERE gv.khoa_id = ? AND gv.chuc_vu = 'GiangVien' AND gv.is_deleted = FALSE AND gv.user_id IS NOT NULL`,
            [khoaId]
          );
          recipientUserIds = rows.map((r) => r.user_id);
          recipientRole = 'teacher';
          defaultLink = '/teacher/notifications';
        } else if (targetType === 'faculty_all') {
          const [svRows] = await pool.query(
            `SELECT DISTINCT sv.user_id
             FROM sinh_vien sv
             JOIN lop l ON sv.lop_id = l.id
             WHERE l.khoa_id = ? AND sv.is_deleted = FALSE AND sv.user_id IS NOT NULL`,
            [khoaId]
          );
          const [gvRows] = await pool.query(
            `SELECT DISTINCT gv.user_id
             FROM \`tk_khoa_&_giang_vien\` gv
             WHERE gv.khoa_id = ? AND gv.chuc_vu = 'GiangVien' AND gv.is_deleted = FALSE AND gv.user_id IS NOT NULL`,
            [khoaId]
          );
          recipientUserIds = [...svRows.map((r) => r.user_id), ...gvRows.map((r) => r.user_id)];
          recipientRole = 'student';
        } else if (targetType === 'class') {
          if (!lopId) {
            return res.status(400).json({ success: false, message: 'Vui lòng chọn Lớp sinh hoạt thuộc Khoa.' });
          }
          // Xác minh lớp sinh hoạt thuộc đúng Khoa quản lý
          const [lopCheck] = await pool.query('SELECT id, khoa_id FROM lop WHERE id = ? AND is_deleted = FALSE', [lopId]);
          if (lopCheck.length === 0 || Number(lopCheck[0].khoa_id) !== Number(khoaId)) {
            return res.status(403).json({
              success: false,
              message: 'Bạn không có quyền gửi thông báo tới Lớp sinh hoạt ngoài Khoa mình phụ trách.'
            });
          }
          const [rows] = await pool.query(
            'SELECT DISTINCT user_id FROM sinh_vien WHERE lop_id = ? AND is_deleted = FALSE AND user_id IS NOT NULL',
            [lopId]
          );
          recipientUserIds = rows.map((r) => r.user_id);
          recipientRole = 'student';
        } else if (targetType === 'course') {
          if (!lopHocPhanId) {
            return res.status(400).json({ success: false, message: 'Vui lòng chọn Lớp học phần thuộc Khoa.' });
          }
          const [lhpCheck] = await pool.query(
            `SELECT lhp.id, mh.khoa_id
             FROM lop_hoc_phan lhp
             JOIN mon_hoc mh ON lhp.mon_hoc_id = mh.id
             WHERE lhp.id = ? AND lhp.is_deleted = FALSE`,
            [lopHocPhanId]
          );
          if (lhpCheck.length === 0 || Number(lhpCheck[0].khoa_id) !== Number(khoaId)) {
            return res.status(403).json({
              success: false,
              message: 'Bạn không có quyền gửi thông báo tới Lớp học phần ngoài Khoa mình phụ trách.'
            });
          }
          const [rows] = await pool.query(
            `SELECT DISTINCT sv.user_id
             FROM dang_ky_hoc_phan dk
             JOIN sinh_vien sv ON dk.sinh_vien_id = sv.id
             WHERE dk.lop_hoc_phan_id = ? AND sv.is_deleted = FALSE AND sv.user_id IS NOT NULL`,
            [lopHocPhanId]
          );
          recipientUserIds = rows.map((r) => r.user_id);
          recipientRole = 'student';
        } else {
          return res.status(400).json({
            success: false,
            message: 'Phạm vi gửi của Quản lý Khoa chỉ bao gồm: Toàn Khoa, Sinh viên Khoa, Giảng viên Khoa, Lớp sinh hoạt hoặc Lớp học phần thuộc Khoa.'
          });
        }
      } else {
        // Role === 'teacher': chỉ sinh viên thuộc lớp học phần mình trực tiếp giảng dạy
        const teacherId = profile.id;
        recipientRole = 'student';

        if (targetType === 'my_courses_all') {
          const [rows] = await pool.query(
            `SELECT DISTINCT sv.user_id
             FROM dang_ky_hoc_phan dk
             JOIN lop_hoc_phan lhp ON dk.lop_hoc_phan_id = lhp.id
             JOIN sinh_vien sv ON dk.sinh_vien_id = sv.id
             WHERE lhp.giang_vien_id = ? AND lhp.is_deleted = FALSE AND sv.is_deleted = FALSE AND sv.user_id IS NOT NULL`,
            [teacherId]
          );
          recipientUserIds = rows.map((r) => r.user_id);
        } else if (targetType === 'course') {
          if (!lopHocPhanId) {
            return res.status(400).json({ success: false, message: 'Vui lòng chọn Lớp học phần bạn đang giảng dạy.' });
          }
          const [lhpCheck] = await pool.query(
            'SELECT id, giang_vien_id FROM lop_hoc_phan WHERE id = ? AND is_deleted = FALSE',
            [lopHocPhanId]
          );
          if (lhpCheck.length === 0 || Number(lhpCheck[0].giang_vien_id) !== Number(teacherId)) {
            return res.status(403).json({
              success: false,
              message: 'Bạn chỉ được phép gửi thông báo cho sinh viên thuộc Lớp học phần mình trực tiếp giảng dạy.'
            });
          }
          const [rows] = await pool.query(
            `SELECT DISTINCT sv.user_id
             FROM dang_ky_hoc_phan dk
             JOIN sinh_vien sv ON dk.sinh_vien_id = sv.id
             WHERE dk.lop_hoc_phan_id = ? AND sv.is_deleted = FALSE AND sv.user_id IS NOT NULL`,
            [lopHocPhanId]
          );
          recipientUserIds = rows.map((r) => r.user_id);
        } else if (targetType === 'student') {
          if (!sinhVienId) {
            return res.status(400).json({ success: false, message: 'Vui lòng chọn sinh viên trong lớp bạn phụ trách.' });
          }
          const [svCheck] = await pool.query(
            `SELECT DISTINCT sv.user_id
             FROM dang_ky_hoc_phan dk
             JOIN lop_hoc_phan lhp ON dk.lop_hoc_phan_id = lhp.id
             JOIN sinh_vien sv ON dk.sinh_vien_id = sv.id
             WHERE lhp.giang_vien_id = ? AND sv.id = ? AND lhp.is_deleted = FALSE AND sv.is_deleted = FALSE AND sv.user_id IS NOT NULL`,
            [teacherId, sinhVienId]
          );
          if (svCheck.length === 0) {
            return res.status(403).json({
              success: false,
              message: 'Sinh viên này không thuộc các lớp học phần bạn đang phụ trách.'
            });
          }
          recipientUserIds = svCheck.map((r) => r.user_id);
        } else {
          return res.status(400).json({
            success: false,
            message: 'Phạm vi gửi của Giảng viên chỉ giới hạn cho các Lớp học phần và Sinh viên mình trực tiếp phụ trách.'
          });
        }
      }

      const uniqueIds = [...new Set(recipientUserIds.filter(Boolean))];
      if (uniqueIds.length === 0) {
        return res.status(400).json({
          success: false,
          message: 'Không có người nhận phù hợp trong phạm vi đã chọn.'
        });
      }

      const result = await fcmService.sendNotification({
        userIds: uniqueIds,
        vaiTroNguoiNhan: recipientRole,
        tieuDe: String(tieuDe).trim(),
        noiDung: String(noiDung).trim(),
        loaiThongBao,
        mucDoUuTien,
        duongDanDieuHuong: duongDanDieuHuong || defaultLink,
        nguoiGuiId: req.user.id,
        duLieuPhu: {
          senderRole: role,
          senderName: profile.ho_ten,
          khoaId: profile.khoa_id || null,
          targetType
        }
      });

      return res.status(200).json({
        success: true,
        message: `Đã gửi thông báo FCM thành công tới ${uniqueIds.length} người nhận trong phạm vi phụ trách!`,
        data: {
          totalRecipients: uniqueIds.length,
          result
        }
      });
    } catch (error) {
      console.error('[notificationController.sendScopedNotification]', error);
      return res.status(500).json({ success: false, message: 'Lỗi gửi thông báo theo phạm vi: ' + error.message });
    }
  },

  /**
   * Xóa 1 thông báo do chính Quản lý Khoa / Giảng viên đã gửi
   * DELETE /api/notifications/scoped/:id
   */
  async deleteScopedNotification(req, res) {
    try {
      if (!['faculty_manager', 'teacher'].includes(req.user?.role)) {
        return res.status(403).json({ success: false, message: 'Không có quyền xóa.' });
      }
      const { id } = req.params;
      const [delRes] = await pool.query(
        'DELETE FROM thong_bao_he_thong WHERE id = ? AND nguoi_gui_id = ?',
        [id, req.user.id]
      );
      if (delRes.affectedRows === 0) {
        return res.status(404).json({ success: false, message: 'Không tìm thấy hoặc bạn không phải người gửi bản ghi này.' });
      }
      return res.status(200).json({ success: true, message: 'Đã xóa bản ghi thông báo đã gửi.' });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  }
};

module.exports = notificationController;
