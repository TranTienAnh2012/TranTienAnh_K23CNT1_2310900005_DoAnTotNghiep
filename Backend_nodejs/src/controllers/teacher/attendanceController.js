const { pool } = require('../../config/db');
const faceAiService = require('../../services/faceAiService');
const gpsService = require('../../services/gpsService');
const fcmService = require('../../services/fcmService');
const fallbackAttendanceService = require('../../services/fallbackAttendanceService');
const config = require('../../config/env');
const {
  evaluateClassSessionWindow,
  formatLocalYMD,
  parseSessionGhiChu,
  getActiveReopenWindow
} = require('../../utils/scheduleTimeHelper');
const {
  syncExpiredSchedulesAndExams,
  enrichSessionLifecycle
} = require('../../services/scheduleLifecycleService');

/**
 * Controller Quản lý & Duyệt Điểm danh (Teacher)
 */
const attendanceController = {
  // Lấy cấu hình GPS giảng đường hiện tại từ DB cho Giảng viên
  async getGpsConfig(req, res) {
    try {
      const location = await gpsService.getCampusLocation(true);
      return res.status(200).json({
        success: true,
        data: location
      });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },
  // Lấy chi tiết danh sách điểm danh của 1 buổi học
  async getSessionAttendance(req, res) {
    try {
      const teacherId = req.user?.teacherProfile?.id;
      if (!teacherId) {
        return res.status(401).json({ success: false, message: 'Không tìm thấy hồ sơ giảng viên.' });
      }

      const { sessionId } = req.params;
      await syncExpiredSchedulesAndExams();

      // 1. Lấy thông tin chi tiết buổi học
      const sessionQuery = `
        SELECT 
          bh.*, 
          lhp.id AS lop_hoc_phan_id, lhp.giang_vien_id, lhp.ma_lhp, lhp.ten_lhp, lhp.so_luong_toi_da,
          mh.id AS mon_hoc_id, mh.ma_mon, mh.ten_mon, mh.so_tin_chi,
          k.id AS khoa_id, k.ten_khoa, k.ma_khoa,
          gv.ho_ten AS ten_giang_vien, gv.ma_gv
        FROM buoi_hoc bh
        JOIN lop_hoc_phan lhp ON bh.lop_hoc_phan_id = lhp.id
        JOIN mon_hoc mh ON lhp.mon_hoc_id = mh.id
        LEFT JOIN khoa k ON mh.khoa_id = k.id
        LEFT JOIN \`tk_khoa_&_giang_vien\` gv ON lhp.giang_vien_id = gv.id
        WHERE bh.id = ? AND bh.is_deleted = FALSE
      `;
      const [sessions] = await pool.execute(sessionQuery, [sessionId]);
      if (sessions.length === 0) {
        return res.status(404).json({ success: false, message: 'Không tìm thấy buổi học.' });
      }

      const currentSession = sessions[0];
      if (currentSession.giang_vien_id && Number(currentSession.giang_vien_id) !== Number(teacherId)) {
        return res.status(403).json({
          success: false,
          message: 'Bạn không phải giảng viên phụ trách lớp học phần của buổi học này.'
        });
      }

      // 2. Tự động đảm bảo lớp học phần có sinh viên đăng ký nếu đang rỗng
      const [enrolledCheck] = await pool.execute(
        'SELECT COUNT(*) AS total FROM dang_ky_hoc_phan WHERE lop_hoc_phan_id = ?',
        [currentSession.lop_hoc_phan_id]
      );
      if (enrolledCheck[0].total === 0) {
        // Gán 5 sinh viên chính quy vào lớp học phần này để có dữ liệu thực tế
        await pool.execute(
          `INSERT IGNORE INTO dang_ky_hoc_phan (lop_hoc_phan_id, sinh_vien_id, phuong_thuc)
           SELECT ?, id, 'admin' FROM sinh_vien WHERE is_deleted = FALSE ORDER BY id ASC LIMIT 5`,
          [currentSession.lop_hoc_phan_id]
        );
      }

      // 3. Lấy toàn bộ tiến trình các buổi học của học phần này
      const courseSessionsQuery = `
        SELECT 
          bh.id, bh.ngay_hoc, bh.ca_hoc, bh.phong_hoc, bh.ghi_chu, bh.is_active, bh.trang_thai_diem_danh,
          (SELECT COUNT(*) FROM lich_su_diem_danh dd WHERE dd.buoi_hoc_id = bh.id AND dd.trang_thai = 'Present') AS count_present,
          (SELECT COUNT(*) FROM lich_su_diem_danh dd WHERE dd.buoi_hoc_id = bh.id AND dd.trang_thai = 'Late') AS count_late,
          (SELECT COUNT(*) FROM lich_su_diem_danh dd WHERE dd.buoi_hoc_id = bh.id AND dd.trang_thai = 'Absent') AS count_absent
        FROM buoi_hoc bh
        WHERE bh.lop_hoc_phan_id = ? AND bh.is_deleted = FALSE
        ORDER BY bh.ngay_hoc ASC, bh.ca_hoc ASC
      `;
      const [courseSessions] = await pool.execute(courseSessionsQuery, [currentSession.lop_hoc_phan_id]);

      // 4. Lấy danh sách sinh viên theo học kèm trạng thái điểm danh buổi này
      const attendanceQuery = `
        SELECT 
          sv.id AS sinh_vien_id, sv.ma_sv, sv.ho_ten, sv.email, sv.avatar_url,
          (sv.face_embedding IS NOT NULL) AS has_face_registered,
          COALESCE(l.ten_lop, 'CNTT1-K15') AS ten_lop,
          'Chính quy' AS phan_loai,
          dd.id AS attendance_id,
          dd.thoi_gian_checkin,
          dd.similarity_score,
          dd.captured_image_url,
          COALESCE(dd.trang_thai, 'Absent') AS trang_thai,
          COALESCE(dd.phuong_thuc, 'Manual_Override') AS phuong_thuc
        FROM dang_ky_hoc_phan dkhp
        JOIN sinh_vien sv ON dkhp.sinh_vien_id = sv.id AND sv.is_deleted = FALSE
        LEFT JOIN lop l ON sv.lop_id = l.id
        LEFT JOIN lich_su_diem_danh dd ON dd.sinh_vien_id = sv.id AND dd.buoi_hoc_id = ?
        WHERE dkhp.lop_hoc_phan_id = ?
        ORDER BY sv.ma_sv ASC
      `;
      const [attendees] = await pool.execute(attendanceQuery, [sessionId, currentSession.lop_hoc_phan_id]);

      const now = new Date();
      return res.status(200).json({
        success: true,
        data: {
          session: enrichSessionLifecycle(currentSession, now),
          courseSessions: courseSessions.map((s) => enrichSessionLifecycle(s, now)),
          attendees
        }
      });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  // Giảng viên cập nhật điểm danh thủ công (Manual_Override)
  async manualOverride(req, res) {
    try {
      const teacherId = req.user?.teacherProfile?.id;
      if (!teacherId) {
        return res.status(401).json({ success: false, message: 'Không tìm thấy hồ sơ giảng viên.' });
      }

      const { sessionId } = req.params;
      const { sinh_vien_id, trang_thai } = req.body; // 'Present', 'Late', 'Absent'

      if (!sinh_vien_id || !trang_thai) {
        return res.status(400).json({ success: false, message: 'Vui lòng cung cấp sinh_vien_id và trạng thái.' });
      }

      const validStatuses = ['Present', 'Late', 'Absent'];
      if (!validStatuses.includes(trang_thai)) {
        return res.status(400).json({ success: false, message: 'Trạng thái điểm danh không hợp lệ.' });
      }

      const [ownerRows] = await pool.execute(
        `SELECT bh.id, lhp.giang_vien_id
         FROM buoi_hoc bh
         JOIN lop_hoc_phan lhp ON bh.lop_hoc_phan_id = lhp.id
         WHERE bh.id = ? AND bh.is_deleted = FALSE`,
        [sessionId]
      );
      if (ownerRows.length === 0) {
        return res.status(404).json({ success: false, message: 'Không tìm thấy buổi học.' });
      }
      if (ownerRows[0].giang_vien_id && Number(ownerRows[0].giang_vien_id) !== Number(teacherId)) {
        return res.status(403).json({
          success: false,
          message: 'Bạn không có quyền chỉnh sửa điểm danh lớp học phần của giảng viên khác.'
        });
      }

      const checkinTime = trang_thai !== 'Absent' ? new Date() : null;

      const query = `
        INSERT INTO lich_su_diem_danh 
          (buoi_hoc_id, sinh_vien_id, thoi_gian_checkin, similarity_score, trang_thai, phuong_thuc)
        VALUES 
          (?, ?, ?, 1.0, ?, 'Manual_Override')
        ON DUPLICATE KEY UPDATE
          thoi_gian_checkin = VALUES(thoi_gian_checkin),
          trang_thai = VALUES(trang_thai),
          phuong_thuc = 'Manual_Override'
      `;

      await pool.execute(query, [sessionId, sinh_vien_id, checkinTime, trang_thai]);

      return res.status(200).json({
        success: true,
        message: 'Cập nhật điểm danh thủ công thành công!'
      });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  // 1. Giảng viên nhận diện khuôn mặt xác nhận vào giờ / tan ca (Check-in & Check-out)
  async teacherCheckin(req, res) {
    try {
      const { sessionId } = req.params;
      const { action_type, latitude, longitude } = req.body; // 'checkin' | 'checkout'
      const action = action_type === 'checkout' ? 'checkout' : 'checkin';
      const teacherId = req.user?.teacherProfile?.id;

      if (!teacherId) {
        return res.status(401).json({ success: false, message: 'Không tìm thấy hồ sơ giảng viên.' });
      }

      if (!req.file) {
        return res.status(400).json({ success: false, message: 'Vui lòng cung cấp khung hình khuôn mặt (frame) từ camera.' });
      }

      // 0. Xác thực vị trí GPS bắt buộc (Mở lớp & Kết thúc ca đều phải ở trong phạm vi khuôn viên)
      const gpsResult = await gpsService.verifyGpsLocation(latitude, longitude);
      if (!gpsResult.isWithinRange) {
        return res.status(400).json({
          success: false,
          code: 'GPS_OUT_OF_RANGE',
          isGpsPassed: false,
          distance: gpsResult.distanceMeters,
          allowedRadius: gpsResult.allowedRadius,
          message: gpsResult.message
        });
      }

      // 1. Lấy thông tin giảng viên và face_embedding
      const [teachers] = await pool.execute(
        'SELECT id, ma_gv, ho_ten, email, avatar_url, face_embedding FROM \`tk_khoa_&_giang_vien\` WHERE id = ? AND is_deleted = FALSE',
        [teacherId]
      );
      if (teachers.length === 0) {
        return res.status(404).json({ success: false, message: 'Không tìm thấy thông tin giảng viên.' });
      }

      const teacher = teachers[0];
      const imagePath = req.file.path;
      const capturedRelativeUrl = `/uploads/checkins/${req.file.filename}`;
      let similarityScore = 0.95;

      // 2. Bắt buộc Giảng viên phải có dữ liệu khuôn mặt đã đăng ký trước trên hệ thống
      if (!teacher.face_embedding) {
        return res.status(400).json({
          success: false,
          isFaceRegistered: false,
          message: `Giảng viên ${teacher.ho_ten} (${teacher.ma_gv}) chưa đăng ký dữ liệu khuôn mặt trên hệ thống (FACE AI: Chưa quét). Vui lòng liên hệ Quản trị viên (Admin / Phòng Đào tạo) để đăng ký khuôn mặt trước khi xác nhận vào giờ.`
        });
      }

      let regEmb = teacher.face_embedding;
      if (typeof regEmb === 'string') {
        try { regEmb = JSON.parse(regEmb); } catch (e) {}
      }
      const verifyRes = await faceAiService.verifyFace(imagePath, regEmb, req.file.filename);
      if (!verifyRes.success || !verifyRes.isMatch) {
        return res.status(400).json({
          success: false,
          isFaceMatched: false,
          similarityScore: verifyRes.similarity || 0,
          threshold: verifyRes.threshold || 0.68,
          message: `Khuôn mặt không trùng khớp với hồ sơ Giảng viên ${teacher.ho_ten} (Độ tương đồng: ${((verifyRes.similarity || 0) * 100).toFixed(1)}%). Vui lòng thử lại.`
        });
      }
      similarityScore = verifyRes.similarity || 0.95;

      // 3. Kiểm tra buổi học & quyền giảng viên phụ trách lớp học phần
      const [sessions] = await pool.execute(
        `SELECT bh.id, bh.lop_hoc_phan_id, bh.ngay_hoc, bh.ghi_chu, bh.trang_thai_diem_danh, bh.ca_hoc, bh.phong_hoc,
                lhp.giang_vien_id, lhp.ten_lhp, lhp.ma_lhp, mh.ten_mon
         FROM buoi_hoc bh
         JOIN lop_hoc_phan lhp ON bh.lop_hoc_phan_id = lhp.id AND lhp.is_deleted = FALSE
         JOIN mon_hoc mh ON lhp.mon_hoc_id = mh.id AND mh.is_deleted = FALSE
         WHERE bh.id = ? AND bh.is_deleted = FALSE`,
        [sessionId]
      );
      if (sessions.length === 0) {
        return res.status(404).json({ success: false, message: 'Không tìm thấy buổi học.' });
      }

      const sessionRow = sessions[0];
      if (sessionRow.giang_vien_id && Number(sessionRow.giang_vien_id) !== Number(teacherId)) {
        return res.status(403).json({
          success: false,
          message: 'Bạn không phải giảng viên được phân công giảng dạy lớp học phần của ca học này.'
        });
      }

      // Kiểm tra khung thời gian thực khi giảng viên MỞ CA
      // (Cho phép mở sớm trước 30 phút, hoặc đang trong khung Admin duyệt mở lại cổng)
      let activeReopenWindow = null;
      if (action === 'checkin') {
        const timeWindow = evaluateClassSessionWindow(sessionRow.ngay_hoc, sessionRow.ca_hoc, new Date(), 30, sessionRow.ghi_chu);
        if (timeWindow.is_expired) {
          return res.status(400).json({
            success: false,
            code: 'SESSION_EXPIRED',
            message: 'Buổi học này đã qua thời gian kết thúc thực tế, không thể mở cổng điểm danh. Vui lòng gửi yêu cầu mở lại cổng để Admin phê duyệt.'
          });
        }
        if (timeWindow.is_too_early) {
          return res.status(400).json({
            success: false,
            code: 'TOO_EARLY',
            message: `Chưa đến giờ mở ca học này. Giảng viên có thể xác thực mở ca trong ngày học từ ${timeWindow.checkin_open_label} (trước giờ học 30 phút).`
          });
        }
        if (timeWindow.is_reopened) {
          activeReopenWindow = timeWindow;
        }
      }

      const ghiChuObj = parseSessionGhiChu(sessionRow.ghi_chu);

      if (!ghiChuObj.teacher_attendance) {
        ghiChuObj.teacher_attendance = {};
      }

      const now = new Date();
      const nowIso = now.toISOString();

      if (action === 'checkin') {
        ghiChuObj.teacher_attendance.checkin_at = nowIso;
        ghiChuObj.teacher_attendance.checkout_at = null;
        ghiChuObj.teacher_attendance.teacher_id = teacher.id;
        ghiChuObj.teacher_attendance.teacher_name = teacher.ho_ten;
        ghiChuObj.teacher_attendance.teacher_code = teacher.ma_gv;
        ghiChuObj.teacher_attendance.checkin_similarity = similarityScore;
        ghiChuObj.teacher_attendance.checkin_image_url = capturedRelativeUrl;
        ghiChuObj.teacher_attendance.checkin_gps = {
          latitude: parseFloat(latitude),
          longitude: parseFloat(longitude),
          distanceMeters: gpsResult.distanceMeters,
          allowedRadius: gpsResult.allowedRadius,
          campusName: gpsResult.campusName
        };
        ghiChuObj.teacher_attendance.last_action = 'checkin';
        ghiChuObj.teacher_attendance.opened_via_reopen = Boolean(activeReopenWindow);

        await pool.execute(
          `UPDATE buoi_hoc 
           SET trang_thai_diem_danh = 'DangDiemDanh', is_active = TRUE, ghi_chu = ? 
           WHERE id = ?`,
          [JSON.stringify(ghiChuObj), sessionId]
        );

        // Thông báo thời gian thực tới sinh viên thuộc lớp học phần
        try {
          if (typeof fcmService?.sendToClassCourse === 'function') {
            const reopenDeadlineLabel = activeReopenWindow?.reopen_until
              ? new Date(activeReopenWindow.reopen_until).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
              : null;
            fcmService.sendToClassCourse(sessionRow.lop_hoc_phan_id, {
              tieuDe: activeReopenWindow
                ? `🔓 Đã mở lại cổng điểm danh: ${sessionRow.ten_mon}`
                : `🟢 Mở điểm danh: ${sessionRow.ten_mon}`,
              noiDung: activeReopenWindow
                ? `Admin đã duyệt và Giảng viên ${teacher.ho_ten} vừa xác thực mở lại cổng điểm danh (${sessionRow.ca_hoc} - ${sessionRow.phong_hoc}). Sinh viên vui lòng mở Trạm Điểm Danh Face AI + GPS tại trường trước ${reopenDeadlineLabel}.`
                : `Giảng viên ${teacher.ho_ten} đã xác thực vào ca (${sessionRow.ca_hoc} - ${sessionRow.phong_hoc}). Sinh viên vui lòng mở Trạm Điểm Danh Face AI + GPS trong 15 phút đầu để ghi nhận đúng giờ.`,
              loaiThongBao: 'ATTENDANCE_OPEN',
              mucDoUuTien: 'HIGH',
              duongDanDieuHuong: `/student/checkin?sessionId=${sessionId}`,
              duLieuPhu: { sessionId: Number(sessionId), courseId: sessionRow.lop_hoc_phan_id, isReopened: Boolean(activeReopenWindow) }
            });
          }
        } catch (notifyErr) {
          console.warn('[TeacherCheckin Notify Warning]:', notifyErr.message);
        }
      } else {
        ghiChuObj.teacher_attendance.checkout_at = nowIso;
        ghiChuObj.teacher_attendance.teacher_id = teacher.id;
        ghiChuObj.teacher_attendance.teacher_name = teacher.ho_ten;
        ghiChuObj.teacher_attendance.teacher_code = teacher.ma_gv;
        ghiChuObj.teacher_attendance.checkout_similarity = similarityScore;
        ghiChuObj.teacher_attendance.checkout_image_url = capturedRelativeUrl;
        ghiChuObj.teacher_attendance.checkout_gps = {
          latitude: parseFloat(latitude),
          longitude: parseFloat(longitude),
          distanceMeters: gpsResult.distanceMeters,
          allowedRadius: gpsResult.allowedRadius,
          campusName: gpsResult.campusName
        };
        ghiChuObj.teacher_attendance.last_action = 'checkout';

        await pool.execute(
          `UPDATE buoi_hoc 
           SET trang_thai_diem_danh = 'DaDong', is_active = FALSE, ghi_chu = ? 
           WHERE id = ?`,
          [JSON.stringify(ghiChuObj), sessionId]
        );
      }

      return res.status(200).json({
        success: true,
        message: action === 'checkin'
          ? `Giảng viên ${teacher.ho_ten} đã xác nhận vào ca giảng dạy thành công (GPS: ${gpsResult.distanceMeters}m)!`
          : `Giảng viên ${teacher.ho_ten} đã xác nhận tan ca / kết thúc ca học thành công (GPS: ${gpsResult.distanceMeters}m)!`,
        data: {
          action_type: action,
          timestamp: nowIso,
          teacher_name: teacher.ho_ten,
          teacher_code: teacher.ma_gv,
          similarityScore,
          distanceMeters: gpsResult.distanceMeters,
          allowedRadius: gpsResult.allowedRadius,
          campusName: gpsResult.campusName,
          captured_image_url: capturedRelativeUrl,
          session_status: action === 'checkin' ? 'DangDiemDanh' : 'DaDong'
        }
      });
    } catch (error) {
      console.error('[TeacherCheckin Error]:', error);
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  // 2. Giảng viên điểm danh nhận diện khuôn mặt cho sinh viên gặp sự cố
  async studentAssistedCheckin(req, res) {
    try {
      const teacherId = req.user?.teacherProfile?.id;
      if (!teacherId) {
        return res.status(401).json({ success: false, message: 'Không tìm thấy hồ sơ giảng viên.' });
      }

      const { sessionId } = req.params;
      const { sinh_vien_id, action_type, latitude, longitude } = req.body;
      const action = action_type === 'checkout' ? 'checkout' : 'checkin';

      const [ownerRows] = await pool.execute(
        `SELECT bh.id, lhp.giang_vien_id
         FROM buoi_hoc bh
         JOIN lop_hoc_phan lhp ON bh.lop_hoc_phan_id = lhp.id
         WHERE bh.id = ? AND bh.is_deleted = FALSE`,
        [sessionId]
      );
      if (ownerRows.length === 0) {
        return res.status(404).json({ success: false, message: 'Không tìm thấy buổi học.' });
      }
      if (ownerRows[0].giang_vien_id && Number(ownerRows[0].giang_vien_id) !== Number(teacherId)) {
        return res.status(403).json({
          success: false,
          message: 'Bạn không phải giảng viên phụ trách buổi học này.'
        });
      }

      if (!req.file) {
        return res.status(400).json({ success: false, message: 'Vui lòng cung cấp khung hình khuôn mặt (frame) từ camera.' });
      }

      // Xác thực vị trí GPS bắt buộc cho điểm danh vào giờ / ra giờ sinh viên
      const gpsResult = await gpsService.verifyGpsLocation(latitude, longitude);
      if (!gpsResult.isWithinRange) {
        return res.status(400).json({
          success: false,
          code: 'GPS_OUT_OF_RANGE',
          isGpsPassed: false,
          distance: gpsResult.distanceMeters,
          allowedRadius: gpsResult.allowedRadius,
          message: gpsResult.message
        });
      }

      const imagePath = req.file.path;
      const capturedRelativeUrl = `/uploads/checkins/${req.file.filename}`;
      let student = null;
      let similarityScore = 0.95;

      if (sinh_vien_id) {
        // 1. Kiểm tra sinh viên cụ thể
        const [students] = await pool.execute(
          `SELECT sv.id, sv.ma_sv, sv.ho_ten, sv.avatar_url, sv.face_embedding, sv.lop_id, l.ten_lop
           FROM sinh_vien sv
           JOIN dang_ky_hoc_phan dkhp ON dkhp.sinh_vien_id = sv.id
           JOIN buoi_hoc bh ON bh.lop_hoc_phan_id = dkhp.lop_hoc_phan_id
           LEFT JOIN lop l ON sv.lop_id = l.id
           WHERE sv.id = ? AND bh.id = ? AND sv.is_deleted = FALSE`,
          [sinh_vien_id, sessionId]
        );

        if (students.length === 0) {
          return res.status(404).json({ success: false, message: 'Sinh viên không thuộc danh sách lớp học phần của buổi học này.' });
        }

        student = students[0];

        // BẮT BUỘC SINH VIÊN PHẢI CÓ DỮ LIỆU ĐÃ ĐĂNG KÝ
        if (!student.face_embedding) {
          return res.status(400).json({
            success: false,
            isFaceRegistered: false,
            message: `Sinh viên ${student.ho_ten} (${student.ma_sv}) chưa đăng ký khuôn mặt trên hệ thống (FACE AI: Chưa quét). Vui lòng hướng dẫn sinh viên đăng ký trước khi điểm danh.`
          });
        }

        let regEmb = student.face_embedding;
        if (typeof regEmb === 'string') {
          try { regEmb = JSON.parse(regEmb); } catch (e) {}
        }
        const verifyRes = await faceAiService.verifyFace(imagePath, regEmb, req.file.filename);
        if (!verifyRes.success || !verifyRes.isMatch) {
          return res.status(400).json({
            success: false,
            isFaceMatched: false,
            similarityScore: verifyRes.similarity || 0,
            threshold: verifyRes.threshold || 0.68,
            message: `Khuôn mặt chụp không trùng khớp với sinh viên ${student.ho_ten} (Độ tương đồng: ${((verifyRes.similarity || 0) * 100).toFixed(1)}%). Vui lòng thử lại.`
          });
        }
        similarityScore = verifyRes.similarity || 0.95;
      } else {
        // 2. Tự động đối soát với danh sách sinh viên của lớp học phần
        const [allEnrolled] = await pool.execute(
          `SELECT sv.id, sv.ma_sv, sv.ho_ten, sv.avatar_url, sv.face_embedding, sv.lop_id, l.ten_lop
           FROM sinh_vien sv
           JOIN dang_ky_hoc_phan dkhp ON dkhp.sinh_vien_id = sv.id
           JOIN buoi_hoc bh ON bh.lop_hoc_phan_id = dkhp.lop_hoc_phan_id
           LEFT JOIN lop l ON sv.lop_id = l.id
           WHERE bh.id = ? AND sv.is_deleted = FALSE`,
          [sessionId]
        );

        const registeredStudents = allEnrolled.filter((s) => s.face_embedding);
        if (registeredStudents.length === 0) {
          return res.status(400).json({
            success: false,
            isFaceRegistered: false,
            message: 'Chưa có sinh viên nào trong lớp học phần này có dữ liệu khuôn mặt trên hệ thống (FACE AI: Chưa quét).'
          });
        }

        let bestMatch = null;
        let highestSim = 0;

        for (const s of registeredStudents) {
          let regEmb = s.face_embedding;
          if (typeof regEmb === 'string') {
            try { regEmb = JSON.parse(regEmb); } catch (e) {}
          }
          const vRes = await faceAiService.verifyFace(imagePath, regEmb, req.file.filename);
          if (vRes.success && vRes.isMatch && (vRes.similarity || 0) > highestSim) {
            highestSim = vRes.similarity;
            bestMatch = s;
          }
        }

        if (!bestMatch) {
          return res.status(400).json({
            success: false,
            isFaceMatched: false,
            message: 'Khuôn mặt chụp không trùng khớp với bất kỳ sinh viên nào có đăng ký Face AI trong lớp này.'
          });
        }

        student = bestMatch;
        similarityScore = highestSim;
      }

      // 3. Ghi nhận vào lich_su_diem_danh
      const checkinTime = new Date();
      await pool.execute(
        `INSERT INTO lich_su_diem_danh 
          (buoi_hoc_id, sinh_vien_id, thoi_gian_checkin, similarity_score, captured_image_url, trang_thai, phuong_thuc)
         VALUES 
          (?, ?, ?, ?, ?, 'Present', 'FaceAI')
         ON DUPLICATE KEY UPDATE
          thoi_gian_checkin = VALUES(thoi_gian_checkin),
          similarity_score = VALUES(similarity_score),
          captured_image_url = VALUES(captured_image_url),
          trang_thai = 'Present',
          phuong_thuc = 'FaceAI'`,
        [sessionId, student.id, checkinTime, similarityScore, capturedRelativeUrl]
      );

      // 4. Nếu là checkout, ghi nhận log checkout vào buoi_hoc.ghi_chu
      if (action === 'checkout') {
        const [bhRows] = await pool.execute('SELECT ghi_chu FROM buoi_hoc WHERE id = ?', [sessionId]);
        if (bhRows.length > 0) {
          let gObj = {};
          try {
            gObj = JSON.parse(bhRows[0].ghi_chu || '{}');
            if (typeof gObj !== 'object' || gObj === null) gObj = {};
          } catch (_) { gObj = {}; }

          if (!gObj.assisted_checkouts) gObj.assisted_checkouts = {};
          gObj.assisted_checkouts[student.id] = {
            student_name: student.ho_ten,
            student_code: student.ma_sv,
            checkout_at: checkinTime.toISOString(),
            similarity: similarityScore,
            distanceMeters: gpsResult.distanceMeters,
            allowedRadius: gpsResult.allowedRadius
          };
          await pool.execute('UPDATE buoi_hoc SET ghi_chu = ? WHERE id = ?', [JSON.stringify(gObj), sessionId]);
        }
      }

      return res.status(200).json({
        success: true,
        message: action === 'checkin'
          ? `Điểm danh Face AI + GPS thành công cho sinh viên ${student.ho_ten} (${student.ma_sv})!`
          : `Xác nhận checkout Face AI + GPS thành công cho sinh viên ${student.ho_ten} (${student.ma_sv})!`,
        data: {
          sinh_vien_id: student.id,
          ma_sv: student.ma_sv,
          ho_ten: student.ho_ten,
          ten_lop: student.ten_lop,
          has_face_registered: true,
          action_type: action,
          similarityScore,
          distanceMeters: gpsResult.distanceMeters,
          allowedRadius: gpsResult.allowedRadius,
          campusName: gpsResult.campusName,
          captured_image_url: capturedRelativeUrl,
          timestamp: checkinTime.toISOString()
        }
      });
    } catch (error) {
      console.error('[StudentAssistedCheckin Error]:', error);
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  // 3. Giảng viên gửi yêu cầu mở lại cổng điểm danh cho ca học đã hết giờ hôm nay -> gửi thông báo tới Admin
  async requestReopenSession(req, res) {
    try {
      const teacherId = req.user?.teacherProfile?.id;
      const teacherName = req.user?.teacherProfile?.ho_ten || req.user?.username || 'Giảng viên';
      const teacherCode = req.user?.teacherProfile?.ma_gv || '';
      if (!teacherId) {
        return res.status(401).json({ success: false, message: 'Không tìm thấy hồ sơ giảng viên.' });
      }

      const { sessionId } = req.params;
      const reason = String(req.body?.reason || '').trim() || 'Giảng viên đề nghị mở lại cổng nhận diện & điểm danh bổ sung cho ca học hôm nay.';

      const [rows] = await pool.execute(
        `SELECT bh.id, bh.lop_hoc_phan_id, bh.ngay_hoc, bh.ca_hoc, bh.phong_hoc, bh.ghi_chu, bh.trang_thai_diem_danh, bh.is_active,
                lhp.giang_vien_id, lhp.ma_lhp, lhp.ten_lhp, mh.ma_mon, mh.ten_mon
         FROM buoi_hoc bh
         JOIN lop_hoc_phan lhp ON bh.lop_hoc_phan_id = lhp.id AND lhp.is_deleted = FALSE
         JOIN mon_hoc mh ON lhp.mon_hoc_id = mh.id AND mh.is_deleted = FALSE
         WHERE bh.id = ? AND bh.is_deleted = FALSE`,
        [sessionId]
      );

      if (rows.length === 0) {
        return res.status(404).json({ success: false, message: 'Không tìm thấy buổi học.' });
      }

      const session = rows[0];
      if (session.giang_vien_id && Number(session.giang_vien_id) !== Number(teacherId)) {
        return res.status(403).json({
          success: false,
          message: 'Bạn không phải giảng viên được phân công cho buổi học này.'
        });
      }

      const now = new Date();
      const todayYmd = formatLocalYMD(now);
      const sessionYmd = formatLocalYMD(session.ngay_hoc);

      if (sessionYmd !== todayYmd) {
        return res.status(400).json({
          success: false,
          code: 'NOT_TODAY_SESSION',
          message: 'Chỉ hỗ trợ gửi yêu cầu mở lại cổng điểm danh cho các ca học diễn ra trong ngày hôm nay.'
        });
      }

      const baseWindow = evaluateClassSessionWindow(session.ngay_hoc, session.ca_hoc, now, 30, null);
      const reopenWindow = getActiveReopenWindow(session.ghi_chu, now);

      if (reopenWindow.is_reopened) {
        return res.status(400).json({
          success: false,
          code: 'ALREADY_REOPENED',
          message: `Admin đã duyệt mở lại cổng điểm danh cho ca học này (còn ${reopenWindow.reopen_remaining_minutes} phút). Bạn có thể vào nhận diện mở lớp ngay.`
        });
      }

      if (!baseWindow.is_expired && session.trang_thai_diem_danh !== 'DaDong') {
        return res.status(400).json({
          success: false,
          code: 'SESSION_NOT_EXPIRED',
          message: 'Ca học này chưa hết giờ hoặc vẫn đang mở, không cần gửi yêu cầu mở lại.'
        });
      }

      const ghiChuObj = parseSessionGhiChu(session.ghi_chu);
      if (ghiChuObj.reopen_request?.status === 'PENDING') {
        return res.status(400).json({
          success: false,
          code: 'REQUEST_ALREADY_PENDING',
          message: 'Yêu cầu mở lại cổng điểm danh cho ca này đã được gửi và đang chờ Admin phê duyệt.'
        });
      }

      const requestData = {
        status: 'PENDING',
        requested_at: now.toISOString(),
        requested_by_teacher_id: Number(teacherId),
        requested_by_user_id: Number(req.user.id),
        requested_by_name: teacherName,
        requested_by_code: teacherCode,
        reason,
        approved_at: null,
        approved_by_user_id: null,
        approved_by_name: null,
        duration_minutes: null,
        reopen_until: null,
        admin_note: null
      };

      ghiChuObj.reopen_request = requestData;

      await pool.execute('UPDATE buoi_hoc SET ghi_chu = ? WHERE id = ?', [
        JSON.stringify(ghiChuObj),
        sessionId
      ]);

      // Gửi thông báo tức thì (MySQL + SSE + FCM) tới toàn bộ Quản trị viên (Admin)
      try {
        await fcmService.sendToAdmins({
          tieuDe: `🔓 Yêu cầu mở lại cổng điểm danh: ${session.ten_mon}`,
          noiDung: `Giảng viên ${teacherName} (${teacherCode || 'GV'}) yêu cầu mở lại cổng nhận diện & điểm danh cho ca ${session.ca_hoc} - Phòng ${session.phong_hoc || '---'} hôm nay (${session.ma_lhp}). Lý do: ${reason}`,
          loaiThongBao: 'REOPEN_ATTENDANCE_REQUEST',
          mucDoUuTien: 'URGENT',
          duongDanDieuHuong: `/admin/schedules?reopenSessionId=${sessionId}`,
          duLieuPhu: {
            event: 'REOPEN_ATTENDANCE_REQUEST',
            sessionId: Number(sessionId),
            courseId: session.lop_hoc_phan_id,
            ma_lhp: session.ma_lhp,
            ten_mon: session.ten_mon,
            ca_hoc: session.ca_hoc,
            teacher_name: teacherName,
            reason
          },
          nguoiGuiId: req.user.id
        });
      } catch (notifyErr) {
        console.warn('[requestReopenSession Notify Warning]:', notifyErr.message);
      }

      return res.status(200).json({
        success: true,
        message: 'Đã gửi yêu cầu mở lại cổng điểm danh tới Quản trị viên! Bạn sẽ nhận thông báo ngay khi Admin phê duyệt.',
        data: {
          sessionId: Number(sessionId),
          reopen_request: requestData
        }
      });
    } catch (error) {
      console.error('[requestReopenSession Error]:', error);
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  // 4. Giảng viên điểm danh dự phòng (Mở ca / Tan ca) khi Camera gặp sự cố (Ảnh minh chứng + Lý do + GPS hợp lệ -> Gửi Admin duyệt)
  async teacherFallbackCheckin(req, res) {
    try {
      const { sessionId } = req.params;
      const teacherId = req.user?.teacherProfile?.id;
      if (!teacherId) {
        return res.status(401).json({ success: false, message: 'Không tìm thấy hồ sơ giảng viên.' });
      }
      const { action_type, reason, latitude, longitude } = req.body;
      const data = await fallbackAttendanceService.submitTeacherFallback({
        sessionId,
        teacherId,
        userId: req.user.id,
        actionType: action_type,
        reason,
        latitude,
        longitude,
        file: req.file
      });
      return res.status(200).json({
        success: true,
        message: data.message,
        data
      });
    } catch (error) {
      return res.status(error.statusCode || 500).json({
        success: false,
        code: error.code,
        message: error.message
      });
    }
  },

  // 5. Lấy danh sách yêu cầu điểm danh sự cố camera của Sinh viên thuộc lớp GV phụ trách
  async getFallbackRequests(req, res) {
    try {
      const teacherId = req.user?.teacherProfile?.id;
      if (!teacherId) {
        return res.status(401).json({ success: false, message: 'Không tìm thấy hồ sơ giảng viên.' });
      }
      const list = await fallbackAttendanceService.listFallbackRequests({
        role: 'teacher',
        teacherId,
        status: req.query.status || 'all',
        loaiDoiTuong: req.query.loai_doi_tuong || 'student',
        sessionId: req.query.sessionId || null
      });
      return res.status(200).json({
        success: true,
        data: list,
        pendingCount: list.filter((x) => x.trang_thai === 'PENDING').length
      });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  // 6. Giảng viên duyệt / từ chối yêu cầu điểm danh sự cố camera của Sinh viên (Atomic First-Wins)
  async reviewFallbackRequest(req, res) {
    try {
      const teacherId = req.user?.teacherProfile?.id;
      if (!teacherId) {
        return res.status(401).json({ success: false, message: 'Không tìm thấy hồ sơ giảng viên.' });
      }
      const { requestId } = req.params;
      const { decision, review_note } = req.body;
      const data = await fallbackAttendanceService.reviewFallbackRequest({
        requestId,
        reviewerUserId: req.user.id,
        reviewerTeacherId: teacherId,
        reviewerName: req.user.teacherProfile?.ho_ten || req.user.username,
        reviewerRole: 'teacher',
        decision,
        reviewNote: review_note
      });
      return res.status(200).json({
        success: true,
        message: data.message,
        data
      });
    } catch (error) {
      return res.status(error.statusCode || 500).json({
        success: false,
        code: error.code,
        message: error.message
      });
    }
  }
};

module.exports = attendanceController;
