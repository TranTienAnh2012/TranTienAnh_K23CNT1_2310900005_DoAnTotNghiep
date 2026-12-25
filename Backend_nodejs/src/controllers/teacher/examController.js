const { pool } = require('../../config/db');
const fcmService = require('../../services/fcmService');
const {
  syncExpiredSchedulesAndExams,
  enrichExamLifecycle
} = require('../../services/scheduleLifecycleService');
const { evaluateExamWindow } = require('../../utils/scheduleTimeHelper');

/**
 * Controller Giám sát Phòng thi (Teacher / Giám thị)
 */
const teacherExamController = {
  // Lấy danh sách ca thi được phân công cho giảng viên giám thị
  async getExamList(req, res) {
    try {
      const teacherId = req.user?.teacherProfile?.id;
      if (!teacherId) {
        return res.status(401).json({ success: false, message: 'Không tìm thấy hồ sơ giảng viên trong phiên đăng nhập.' });
      }

      await syncExpiredSchedulesAndExams();

      const query = `
        SELECT 
          ct.*,
          mh.ten_mon, mh.ma_mon,
          hk.ten_hoc_ky,
          gv.ho_ten AS ten_giam_thi,
          (SELECT COUNT(*) FROM dang_ky_hoc_phan dk WHERE dk.ca_thi_id = ct.id) AS total_candidates,
          (SELECT COUNT(*) FROM dang_ky_hoc_phan dk WHERE dk.ca_thi_id = ct.id AND dk.trang_thai_thi = 'checkin') AS checked_in_count
        FROM ca_thi ct
        JOIN mon_hoc mh ON ct.mon_hoc_id = mh.id AND mh.is_deleted = FALSE
        JOIN hoc_ky hk ON ct.hoc_ky_id = hk.id AND hk.is_deleted = FALSE
        LEFT JOIN \`tk_khoa_&_giang_vien\` gv ON ct.giang_vien_id = gv.id AND gv.is_deleted = FALSE
        WHERE ct.is_deleted = FALSE AND ct.giang_vien_id = ?
        ORDER BY ct.is_active DESC, ct.ngay_thi DESC, ct.gio_bat_dau ASC
      `;
      const [rows] = await pool.execute(query, [teacherId]);
      const now = new Date();
      const enriched = rows.map((row) => enrichExamLifecycle(row, now));

      return res.status(200).json({ success: true, data: enriched });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  // Giám sát thí sinh trong 1 ca thi theo thời gian thực
  async getExamSupervision(req, res) {
    try {
      const teacherId = req.user?.teacherProfile?.id;
      if (!teacherId) {
        return res.status(401).json({ success: false, message: 'Không tìm thấy hồ sơ giảng viên trong phiên đăng nhập.' });
      }

      const { examId } = req.params;
      await syncExpiredSchedulesAndExams();

      const examQuery = `
        SELECT ct.*, mh.ten_mon, mh.ma_mon, gv.ho_ten AS ten_giam_thi
        FROM ca_thi ct
        JOIN mon_hoc mh ON ct.mon_hoc_id = mh.id
        LEFT JOIN \`tk_khoa_&_giang_vien\` gv ON ct.giang_vien_id = gv.id AND gv.is_deleted = FALSE
        WHERE ct.id = ? AND ct.is_deleted = FALSE
      `;
      const [exams] = await pool.execute(examQuery, [examId]);
      if (exams.length === 0) {
        return res.status(404).json({ success: false, message: 'Không tìm thấy ca thi.' });
      }

      const exam = exams[0];
      if (!exam.giang_vien_id || Number(exam.giang_vien_id) !== Number(teacherId)) {
        return res.status(403).json({
          success: false,
          message: 'Bạn không được phân công làm giám thị phòng thi này.'
        });
      }

      const candidatesQuery = `
        SELECT 
          dk.id, dk.ca_thi_id, dk.sinh_vien_id, dk.so_bao_danh, dk.vi_tri_ngoi, dk.dieu_kien_du_thi,
          dk.thoi_gian_checkin_thi AS thoi_gian_checkin, dk.similarity_score_thi AS similarity_score,
          dk.captured_image_url_thi AS captured_image_url, dk.trang_thai_thi AS trang_thai,
          sv.ma_sv, sv.ho_ten, sv.avatar_url,
          (sv.face_embedding IS NOT NULL) AS has_face_registered,
          l.ten_lop
        FROM dang_ky_hoc_phan dk
        JOIN sinh_vien sv ON dk.sinh_vien_id = sv.id AND sv.is_deleted = FALSE
        LEFT JOIN lop l ON sv.lop_id = l.id
        WHERE dk.ca_thi_id = ?
        ORDER BY dk.so_bao_danh ASC
      `;
      const [candidates] = await pool.execute(candidatesQuery, [examId]);

      return res.status(200).json({
        success: true,
        data: {
          exam: enrichExamLifecycle(exam, new Date()),
          candidates
        }
      });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  // Giám thị Mở / Đóng cổng check-in phòng thi trực tiếp
  async toggleExamGate(req, res) {
    try {
      const teacherId = req.user?.teacherProfile?.id;
      if (!teacherId) {
        return res.status(401).json({ success: false, message: 'Không tìm thấy hồ sơ giảng viên trong phiên đăng nhập.' });
      }

      const { examId } = req.params;
      const [rows] = await pool.execute(
        `SELECT ct.id, ct.giang_vien_id, ct.ngay_thi, ct.gio_bat_dau, ct.gio_ket_thuc,
                ct.is_active, ct.phong_thi, mh.ten_mon
         FROM ca_thi ct
         JOIN mon_hoc mh ON ct.mon_hoc_id = mh.id
         WHERE ct.id = ? AND ct.is_deleted = FALSE`,
        [examId]
      );
      if (rows.length === 0) {
        return res.status(404).json({ success: false, message: 'Ca thi không tồn tại.' });
      }

      const exam = rows[0];
      if (!exam.giang_vien_id || Number(exam.giang_vien_id) !== Number(teacherId)) {
        return res.status(403).json({
          success: false,
          message: 'Bạn không phải giám thị được phân công cho phòng thi này.'
        });
      }

      const nextStatus = !exam.is_active;
      if (nextStatus) {
        const timeWindow = evaluateExamWindow(exam.ngay_thi, exam.gio_bat_dau, exam.gio_ket_thuc, new Date());
        if (timeWindow.is_expired) {
          await pool.execute('UPDATE ca_thi SET is_active = FALSE WHERE id = ?', [examId]);
          return res.status(400).json({
            success: false,
            code: 'EXAM_EXPIRED',
            message: 'Ca thi đã quá giờ kết thúc thực tế, không thể mở cổng check-in.'
          });
        }
      }

      await pool.execute('UPDATE ca_thi SET is_active = ? WHERE id = ?', [nextStatus, examId]);

      // Nếu vừa mở cổng, gửi thông báo tới thí sinh thuộc ca thi
      if (nextStatus) {
        try {
          const [candRows] = await pool.execute(
            'SELECT sinh_vien_id FROM dang_ky_hoc_phan WHERE ca_thi_id = ?',
            [examId]
          );
          const svIds = candRows.map((r) => r.sinh_vien_id);
          if (svIds.length > 0 && typeof fcmService?.sendToStudents === 'function') {
            fcmService.sendToStudents(svIds, {
              tieuDe: `🟢 Mở cổng phòng thi ${exam.phong_thi} — ${exam.ten_mon}`,
              noiDung: `Giám thị đã mở cổng check-in phòng thi ${exam.phong_thi} (${exam.gio_bat_dau}). Thí sinh vui lòng chọn phòng thi và xác thực khuôn mặt Face AI.`,
              loaiThongBao: 'EXAM_GATE_OPEN',
              mucDoUuTien: 'HIGH',
              duongDanDieuHuong: `/student/exam-checkin?examId=${examId}`,
              duLieuPhu: { examId: Number(examId) }
            });
          }
        } catch (notifyErr) {
          console.warn('[toggleExamGate Notify Warning]:', notifyErr.message);
        }
      }

      return res.status(200).json({
        success: true,
        message: nextStatus
          ? `Đã mở cổng check-in phòng thi ${exam.phong_thi}! Thí sinh có thể bắt đầu nhận diện Face AI.`
          : `Đã đóng cổng check-in phòng thi ${exam.phong_thi}.`,
        data: { is_active: nextStatus }
      });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  // Cập nhật trạng thái thí sinh thủ công nếu có sự cố (e.g. suspicious, checkin)
  async updateCandidateStatus(req, res) {
    try {
      const teacherId = req.user?.teacherProfile?.id;
      if (!teacherId) {
        return res.status(401).json({ success: false, message: 'Không tìm thấy hồ sơ giảng viên trong phiên đăng nhập.' });
      }

      const { examId } = req.params;
      const { sinh_vien_id, trang_thai } = req.body;

      if (!sinh_vien_id || !trang_thai) {
        return res.status(400).json({ success: false, message: 'Vui lòng cung cấp sinh_vien_id và trang_thai.' });
      }

      const allowedStatuses = ['checkin', 'suspicious', 'chua_vao'];
      if (!allowedStatuses.includes(trang_thai)) {
        return res.status(400).json({ success: false, message: 'Trạng thái thí sinh không hợp lệ.' });
      }

      const [examRows] = await pool.execute(
        'SELECT id, giang_vien_id FROM ca_thi WHERE id = ? AND is_deleted = FALSE',
        [examId]
      );
      if (examRows.length === 0) {
        return res.status(404).json({ success: false, message: 'Không tìm thấy ca thi.' });
      }
      if (!examRows[0].giang_vien_id || Number(examRows[0].giang_vien_id) !== Number(teacherId)) {
        return res.status(403).json({
          success: false,
          message: 'Bạn không được phân công điểm danh phòng thi này.'
        });
      }

      await pool.execute(
        'UPDATE dang_ky_hoc_phan SET trang_thai_thi = ? WHERE ca_thi_id = ? AND sinh_vien_id = ?',
        [trang_thai, examId, sinh_vien_id]
      );

      return res.status(200).json({
        success: true,
        message: 'Cập nhật trạng thái thí sinh thành công!'
      });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  }
};

module.exports = teacherExamController;
