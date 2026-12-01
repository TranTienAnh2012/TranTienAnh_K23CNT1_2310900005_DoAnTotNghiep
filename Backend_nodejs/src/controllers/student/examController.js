const { pool } = require('../../config/db');
const gpsService = require('../../services/gpsService');
const faceAiService = require('../../services/faceAiService');
const sharedQueryService = require('../../services/sharedQueryService');
const { evaluateExamWindow } = require('../../utils/scheduleTimeHelper');
const { syncExpiredSchedulesAndExams } = require('../../services/scheduleLifecycleService');

const EXAM_EARLY_OPEN_MINUTES = 30;

function formatYmdToVi(ymd) {
  if (!ymd) return '';
  const parts = String(ymd).split('-');
  return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : ymd;
}

/**
 * Controller Check-in Ca Thi (Student)
 * Luồng thời gian thực:
 * - Ẩn hoàn toàn các ca thi đã quá ngày / đã kết thúc
 * - Chặn check-in sớm (chỉ mở trong ngày thi, trước giờ phát đề tối đa 30 phút)
 * - Chỉ cho phép check-in khi đúng khung giờ thực + Giám thị đã mở cổng + đủ điều kiện dự thi
 */
const studentExamController = {
  // Lấy thông tin thí sinh & danh sách lịch phòng thi còn hiệu lực (hôm nay & sắp tới)
  async getMyExams(req, res) {
    try {
      await syncExpiredSchedulesAndExams();
      const studentId = req.user.studentProfile?.id;
      if (!studentId) {
        return res.status(404).json({ success: false, message: 'Không tìm thấy hồ sơ sinh viên.' });
      }

      const now = new Date();

      // 1. Lấy hồ sơ thí sinh
      const [studentRows] = await pool.execute(
        `SELECT 
           sv.id, sv.ma_sv, sv.ho_ten, sv.avatar_url,
           (sv.face_embedding IS NOT NULL) AS has_face_registered,
           l.ma_lop, l.ten_lop, l.khoa_hoc,
           k.ten_khoa
         FROM sinh_vien sv
         LEFT JOIN lop l ON sv.lop_id = l.id
         LEFT JOIN khoa k ON l.khoa_id = k.id
         WHERE sv.id = ? AND sv.is_deleted = FALSE`,
        [studentId]
      );
      const studentInfo = studentRows[0] || null;

      // 2. Chỉ lấy các ca thi từ HÔM NAY trở đi (loại bỏ hoàn toàn lịch thi cũ các tháng/ngày trước)
      const query = `
        SELECT 
          dk.id AS registration_id, dk.so_bao_danh, dk.vi_tri_ngoi, dk.dieu_kien_du_thi,
          dk.thoi_gian_checkin_thi AS thoi_gian_checkin, dk.similarity_score_thi AS similarity_score, dk.captured_image_url_thi AS captured_image_url,
          dk.trang_thai_thi AS trang_thai,
          ct.id AS ca_thi_id, ct.id AS id, ct.ngay_thi, ct.gio_bat_dau, ct.gio_ket_thuc, ct.phong_thi, ct.is_active,
          lhp.ma_lhp, lhp.ten_lhp,
          mh.ten_mon, mh.ma_mon, mh.so_tin_chi,
          hk.ten_hoc_ky, hk.nam_hoc,
          gv.ho_ten AS ten_giam_thi
        FROM dang_ky_hoc_phan dk
        JOIN ca_thi ct ON dk.ca_thi_id = ct.id AND ct.is_deleted = FALSE
        JOIN mon_hoc mh ON ct.mon_hoc_id = mh.id AND mh.is_deleted = FALSE
        JOIN hoc_ky hk ON ct.hoc_ky_id = hk.id AND hk.is_deleted = FALSE
        LEFT JOIN lop_hoc_phan lhp ON dk.lop_hoc_phan_id = lhp.id
        LEFT JOIN \`tk_khoa_&_giang_vien\` gv ON ct.giang_vien_id = gv.id AND gv.is_deleted = FALSE
        WHERE dk.sinh_vien_id = ? AND ct.ngay_thi >= CURDATE()
        ORDER BY ct.ngay_thi ASC, ct.gio_bat_dau ASC
      `;
      const [rows] = await pool.execute(query, [studentId]);

      // Đánh giá theo giờ thực tế và ẨN hoàn toàn các ca thi đã hết giờ kết thúc
      const activeAndUpcomingExams = rows
        .map((row) => {
          const timeWindow = evaluateExamWindow(
            row.ngay_thi,
            row.gio_bat_dau,
            row.gio_ket_thuc,
            now,
            EXAM_EARLY_OPEN_MINUTES
          );
          const isForbidden = row.dieu_kien_du_thi === 'cam_thi';
          const isCheckedIn = row.trang_thai === 'checkin';
          const isSuspicious = row.trang_thai === 'suspicious';
          const isGateOpen = Boolean(row.is_active);

          let examGateStatus = 'CLOSED';
          if (timeWindow.is_expired) examGateStatus = 'EXPIRED';
          else if (isForbidden) examGateStatus = 'FORBIDDEN';
          else if (isCheckedIn) examGateStatus = 'CHECKED_IN';
          else if (timeWindow.is_too_early) examGateStatus = 'TOO_EARLY';
          else if (isSuspicious && isGateOpen) examGateStatus = 'SUSPICIOUS';
          else if (isGateOpen) examGateStatus = 'OPEN';

          return {
            ...row,
            ...timeWindow,
            is_forbidden: isForbidden,
            can_checkin: timeWindow.is_in_window && isGateOpen && !isForbidden && !isCheckedIn,
            exam_gate_status: examGateStatus
          };
        })
        .filter((row) => !row.is_expired)
        .sort((a, b) => {
          if (a.can_checkin !== b.can_checkin) return a.can_checkin ? -1 : 1;
          if (a.is_in_window !== b.is_in_window) return a.is_in_window ? -1 : 1;
          return new Date(a.start_at || 0).getTime() - new Date(b.start_at || 0).getTime();
        });

      return res.status(200).json({
        success: true,
        serverTime: now.toISOString(),
        data: activeAndUpcomingExams,
        studentInfo
      });
    } catch (error) {
      console.error('[studentExamController.getMyExams]', error);
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  // THỰC HIỆN CHECK-IN CA THI
  async checkinExam(req, res) {
    try {
      const studentId = req.user.studentProfile?.id;
      if (!studentId) {
        return res.status(404).json({ success: false, message: 'Không tìm thấy hồ sơ sinh viên.' });
      }

      const { examId, latitude, longitude } = req.body;

      if (!examId) {
        return res.status(400).json({ success: false, message: 'Thiếu mã ca thi (examId).' });
      }

      if (!req.file) {
        return res.status(400).json({ success: false, message: 'Vui lòng cung cấp ảnh chụp từ camera để xác minh danh tính thí sinh.' });
      }

      // 1. Kiểm tra ca thi tồn tại
      const exam = await sharedQueryService.getExamById(examId);
      if (!exam) {
        return res.status(404).json({ success: false, message: 'Ca thi không tồn tại.' });
      }

      // 2. Kiểm tra khung thời gian thực của phòng thi (chặn lịch cũ & chặn check-in quá sớm)
      const now = new Date();
      const timeWindow = evaluateExamWindow(
        exam.ngay_thi,
        exam.gio_bat_dau,
        exam.gio_ket_thuc,
        now,
        EXAM_EARLY_OPEN_MINUTES
      );

      if (timeWindow.is_expired) {
        return res.status(400).json({
          success: false,
          code: 'EXAM_EXPIRED',
          message: `Ca thi ngày ${formatYmdToVi(timeWindow.date_ymd)} (${String(exam.gio_bat_dau).substring(0, 5)} – ${String(exam.gio_ket_thuc).substring(0, 5)}) đã kết thúc theo thời gian thực, không thể check-in.`
        });
      }
      if (timeWindow.is_too_early) {
        return res.status(400).json({
          success: false,
          code: 'EXAM_TOO_EARLY',
          message: `Còn quá sớm để check-in phòng thi. Cổng check-in chỉ mở trong ngày thi từ ${timeWindow.checkin_open_label} ngày ${formatYmdToVi(timeWindow.date_ymd)} (trước giờ phát đề ${EXAM_EARLY_OPEN_MINUTES} phút).`
        });
      }

      // 3. Kiểm tra trạng thái mở cổng của giám thị
      if (!exam.is_active) {
        return res.status(400).json({
          success: false,
          code: 'EXAM_GATE_CLOSED',
          message: 'Cổng check-in phòng thi hiện đang đóng. Vui lòng chờ giám thị mở cổng phòng thi.'
        });
      }

      // 4. Kiểm tra danh sách thí sinh, điều kiện dự thi & trạng thái đã check-in
      const [candidateRows] = await pool.execute(
        `SELECT id, so_bao_danh, vi_tri_ngoi, dieu_kien_du_thi, trang_thai_thi AS trang_thai
         FROM dang_ky_hoc_phan
         WHERE ca_thi_id = ? AND sinh_vien_id = ?`,
        [examId, studentId]
      );
      if (candidateRows.length === 0) {
        return res.status(403).json({
          success: false,
          code: 'NOT_CANDIDATE',
          message: 'Bạn không có tên trong danh sách thí sinh của phòng thi này.'
        });
      }

      const candidate = candidateRows[0];
      if (candidate.dieu_kien_du_thi === 'cam_thi') {
        return res.status(403).json({
          success: false,
          code: 'EXAM_FORBIDDEN',
          message: 'Bạn thuộc diện không đủ điều kiện dự thi (cấm thi) học phần này. Vui lòng liên hệ Phòng Đào tạo.'
        });
      }
      if (candidate.trang_thai === 'checkin') {
        return res.status(400).json({
          success: false,
          code: 'ALREADY_CHECKED_IN',
          message: 'Bạn đã xác thực và check-in vào phòng thi này trước đó.'
        });
      }

      // 5. Kiểm tra tọa độ GPS
      const gpsResult = await gpsService.verifyGpsLocation(latitude, longitude);
      if (!gpsResult.isWithinRange) {
        return res.status(400).json({
          success: false,
          isGpsPassed: false,
          distance: gpsResult.distanceMeters,
          message: gpsResult.message
        });
      }

      // 6. Lấy vector khuôn mặt đã đăng ký của sinh viên
      const [students] = await pool.execute(
        'SELECT face_embedding, ho_ten, ma_sv FROM sinh_vien WHERE id = ?',
        [studentId]
      );
      if (students.length === 0 || !students[0].face_embedding) {
        return res.status(400).json({
          success: false,
          isGpsPassed: true,
          message: 'Bạn chưa đăng ký mẫu khuôn mặt trên hệ thống để tham gia check-in phòng thi.'
        });
      }

      let registeredEmbedding = students[0].face_embedding;
      if (typeof registeredEmbedding === 'string') {
        registeredEmbedding = JSON.parse(registeredEmbedding);
      }

      // 7. Gọi Face AI Microservice để đối soát khuôn mặt
      const imagePath = req.file.path;
      const capturedRelativeUrl = `/uploads/checkins/${req.file.filename}`;

      const aiResult = await faceAiService.verifyFace(
        imagePath,
        registeredEmbedding,
        req.file.filename
      );

      if (!aiResult.success || !aiResult.isMatch) {
        await pool.execute(
          `UPDATE dang_ky_hoc_phan 
           SET similarity_score_thi = ?, captured_image_url_thi = ?, trang_thai_thi = 'suspicious' 
           WHERE ca_thi_id = ? AND sinh_vien_id = ?`,
          [aiResult.similarity, capturedRelativeUrl, examId, studentId]
        );

        return res.status(400).json({
          success: false,
          isGpsPassed: true,
          isFaceMatched: false,
          similarityScore: aiResult.similarity,
          threshold: aiResult.threshold,
          message:
            'Khuôn mặt không khớp với hồ sơ thí sinh! Hệ thống đã ghi nhận trạng thái khả nghi cần giám thị kiểm tra trực tiếp.'
        });
      }

      // 8. Check-in phòng thi thành công
      const checkinTime = new Date();
      await pool.execute(
        `UPDATE dang_ky_hoc_phan 
         SET thoi_gian_checkin_thi = ?, similarity_score_thi = ?, captured_image_url_thi = ?, trang_thai_thi = 'checkin'
         WHERE ca_thi_id = ? AND sinh_vien_id = ?`,
        [checkinTime, aiResult.similarity, capturedRelativeUrl, examId, studentId]
      );

      return res.status(200).json({
        success: true,
        message: 'Xác thực thí sinh và check-in phòng thi thành công!',
        data: {
          ho_ten: students[0].ho_ten,
          ma_sv: students[0].ma_sv,
          mon_thi: exam.ten_mon,
          ma_mon: exam.ma_mon,
          so_bao_danh: candidate.so_bao_danh,
          vi_tri_ngoi: candidate.vi_tri_ngoi,
          phong_thi: exam.phong_thi,
          ngay_thi: exam.ngay_thi,
          gio_bat_dau: exam.gio_bat_dau,
          gio_ket_thuc: exam.gio_ket_thuc,
          ten_giam_thi: exam.ten_giam_thi,
          thoi_gian_checkin: checkinTime,
          similarityScore: aiResult.similarity,
          distanceMeters: gpsResult.distanceMeters,
          capturedImageUrl: capturedRelativeUrl
        }
      });
    } catch (error) {
      console.error('[studentExamController.checkinExam]', error);
      return res.status(500).json({
        success: false,
        message: 'Lỗi trong quá trình check-in ca thi: ' + error.message
      });
    }
  }
};

module.exports = studentExamController;
