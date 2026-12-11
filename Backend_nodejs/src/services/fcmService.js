const { pool } = require('../config/db');
const { admin } = require('../config/firebaseAdmin');
const sseNotificationService = require('./sseNotificationService');

const fcmService = {
  /**
   * Lưu thông báo vào bảng thong_bao_he_thong và bắn Web Push Notification qua Firebase Admin
   */
  async sendNotification({
    userId,
    userIds = [],
    vaiTroNguoiNhan = 'student',
    tieuDe,
    noiDung,
    loaiThongBao = 'GENERAL',
    mucDoUuTien = 'NORMAL',
    duongDanDieuHuong = '/',
    duLieuPhu = null,
    nguoiGuiId = null
  }) {
    const targetUserIds = [...(Array.isArray(userIds) ? userIds : []), ...(userId ? [userId] : [])];
    if (targetUserIds.length === 0) {
      return { success: false, message: 'Danh sách người nhận rỗng' };
    }

    // Lọc trùng lặp targetUserIds
    const uniqueUserIds = [...new Set(targetUserIds.filter(Boolean))];
    if (uniqueUserIds.length === 0) return { success: false, message: 'Không có userIds hợp lệ' };

    try {
      // 1. Lưu bản ghi vào bảng duy nhất thong_bao_he_thong
      const insertRows = uniqueUserIds.map((uId) => [
        uId,
        nguoiGuiId,
        vaiTroNguoiNhan,
        tieuDe,
        noiDung,
        loaiThongBao,
        mucDoUuTien,
        duongDanDieuHuong,
        duLieuPhu ? JSON.stringify(duLieuPhu) : null,
        false
      ]);

      await pool.query(
        `INSERT INTO thong_bao_he_thong 
         (user_id, nguoi_gui_id, vai_tro_nguoi_nhan, tieu_de, noi_dung, loai_thong_bao, muc_do_uu_tien, duong_dan_dieu_huong, du_lieu_phu, da_doc)
         VALUES ?`,
        [insertRows]
      );

      // Bắn sự kiện Real-time qua Server-Sent Events (SSE) ngay lập tức (< 20ms)
      try {
        sseNotificationService.sendToUsers(uniqueUserIds, {
          tieu_de: tieuDe,
          noi_dung: noiDung,
          loai_thong_bao: loaiThongBao,
          muc_do_uu_tien: mucDoUuTien,
          duong_dan_dieu_huong: duongDanDieuHuong,
          du_lieu_phu: duLieuPhu,
          vai_tro_nguoi_nhan: vaiTroNguoiNhan,
          da_doc: 0,
          created_at: new Date().toISOString()
        });
      } catch (sseErr) {
        console.warn('[SSE Trigger Error]:', sseErr.message);
      }

      // 2. Lấy danh sách FCM Device Tokens của các tài khoản này từ bảng users
      const [userRows] = await pool.query(
        `SELECT id, fcm_token FROM users WHERE id IN (?) AND fcm_token IS NOT NULL AND fcm_token != ''`,
        [uniqueUserIds]
      );

      const tokens = userRows.map((r) => r.fcm_token).filter(Boolean);

      // 3. Nếu Firebase Admin đã cấu hình và có tokens, đẩy Web Push Notification
      if (tokens.length > 0 && admin) {
        try {
          const messagePayload = {
            tokens,
            notification: {
              title: tieuDe,
              body: noiDung
            },
            data: {
              url: duongDanDieuHuong,
              loaiThongBao,
              vaiTro: vaiTroNguoiNhan,
              click_action: duongDanDieuHuong
            }
          };

          const pushResponse = await admin.messaging().sendEachForMulticast(messagePayload);
          console.log(`[FCM Push - ${vaiTroNguoiNhan}] Gửi thành công ${pushResponse.successCount}/${tokens.length} thiết bị.`);
        } catch (fcmErr) {
          console.warn('[FCM Push WARNING] Lỗi khi đẩy notification:', fcmErr.message);
        }
      }

      return {
        success: true,
        sentCount: uniqueUserIds.length,
        pushCount: tokens.length
      };
    } catch (error) {
      console.error('[fcmService.sendNotification Error]:', error.message);
      return { success: false, error: error.message };
    }
  },

  /**
   * Gửi thông báo đến sinh viên thông qua danh sách sinh_vien.id
   */
  async sendToStudents(studentIds, data) {
    if (!studentIds || studentIds.length === 0) return;
    try {
      const [rows] = await pool.query(
        'SELECT user_id FROM sinh_vien WHERE id IN (?) AND user_id IS NOT NULL',
        [studentIds]
      );
      const userIds = rows.map((r) => r.user_id).filter(Boolean);
      return this.sendNotification({
        ...data,
        userIds,
        vaiTroNguoiNhan: 'student'
      });
    } catch (e) {
      console.error('[fcmService.sendToStudents Error]:', e.message);
    }
  },

  /**
   * Gửi thông báo đến sinh viên của cả 1 lớp học phần
   */
  async sendToClassCourse(lopHocPhanId, data) {
    if (!lopHocPhanId) return;
    try {
      const [rows] = await pool.query(
        `SELECT DISTINCT sv.user_id 
         FROM dang_ky_hoc_phan dk
         JOIN sinh_vien sv ON dk.sinh_vien_id = sv.id
         WHERE dk.lop_hoc_phan_id = ? AND sv.user_id IS NOT NULL`,
        [lopHocPhanId]
      );
      const userIds = rows.map((r) => r.user_id).filter(Boolean);
      return this.sendNotification({
        ...data,
        userIds,
        vaiTroNguoiNhan: 'student'
      });
    } catch (e) {
      console.error('[fcmService.sendToClassCourse Error]:', e.message);
    }
  },

  /**
   * Gửi thông báo đến giảng viên thông qua giang_vien.id
   */
  async sendToTeachers(teacherIds, data) {
    if (!teacherIds || teacherIds.length === 0) return;
    try {
      const [rows] = await pool.query(
        'SELECT user_id FROM \`tk_khoa_&_giang_vien\` WHERE id IN (?) AND user_id IS NOT NULL',
        [teacherIds]
      );
      const userIds = rows.map((r) => r.user_id).filter(Boolean);
      return this.sendNotification({
        ...data,
        userIds,
        vaiTroNguoiNhan: 'teacher'
      });
    } catch (e) {
      console.error('[fcmService.sendToTeachers Error]:', e.message);
    }
  },

  /**
   * Gửi thông báo đến Ban Quản lý Khoa theo khoa_id
   */
  async sendToFacultyManagers(khoaId, data) {
    try {
      let query = `
        SELECT DISTINCT gv.user_id 
        FROM \`tk_khoa_&_giang_vien\` gv
        JOIN users u ON gv.user_id = u.id
        WHERE u.is_active = TRUE AND u.is_deleted = FALSE 
          AND (u.role = 'faculty_manager' OR gv.chuc_vu != 'GiangVien')
      `;
      const params = [];
      if (khoaId) {
        query += ' AND gv.khoa_id = ?';
        params.push(khoaId);
      }
      let [rows] = await pool.query(query, params);

      // Nếu không tìm thấy theo khoa_id và KHÔNG yêu cầu strictFaculty, fallback lấy tất cả cán bộ quản lý khoa
      if (rows.length === 0 && !data?.strictFaculty) {
        const [fallbackRows] = await pool.query(
          "SELECT id AS user_id FROM users WHERE role = 'faculty_manager' AND is_active = TRUE AND is_deleted = FALSE"
        );
        rows = fallbackRows;
      }

      const userIds = rows.map((r) => r.user_id).filter(Boolean);
      if (userIds.length === 0) {
        return { success: true, sentCount: 0, pushCount: 0 };
      }
      return this.sendNotification({
        ...data,
        userIds,
        vaiTroNguoiNhan: 'faculty_manager'
      });
    } catch (e) {
      console.error('[fcmService.sendToFacultyManagers Error]:', e.message);
    }
  },

  /**
   * Gửi thông báo đến toàn bộ Quản trị viên (Admin)
   */
  async sendToAdmins(data) {
    try {
      const [rows] = await pool.query("SELECT id FROM users WHERE role = 'admin' AND is_active = TRUE AND is_deleted = FALSE");
      const userIds = rows.map((r) => r.id).filter(Boolean);
      return this.sendNotification({
        ...data,
        userIds,
        vaiTroNguoiNhan: 'admin'
      });
    } catch (e) {
      console.error('[fcmService.sendToAdmins Error]:', e.message);
    }
  },

  /**
   * Cập nhật FCM token vào bảng users khi người dùng cấp quyền trên trình duyệt
   */
  async updateUserFcmToken(userId, fcmToken) {
    if (!userId) return { success: false };
    try {
      await pool.query('UPDATE users SET fcm_token = ? WHERE id = ?', [fcmToken, userId]);
      return { success: true };
    } catch (e) {
      console.error('[fcmService.updateUserFcmToken Error]:', e.message);
      return { success: false, error: e.message };
    }
  }
};

module.exports = fcmService;
