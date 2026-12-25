const { pool } = require('../../config/db');
const gpsService = require('../../services/gpsService');
const faceAiService = require('../../services/faceAiService');
const sharedQueryService = require('../../services/sharedQueryService');
const fallbackAttendanceService = require('../../services/fallbackAttendanceService');
const { evaluateClassSessionWindow } = require('../../utils/scheduleTimeHelper');
const { syncExpiredSchedulesAndExams } = require('../../services/scheduleLifecycleService');

const LATE_GRACE_MINUTES = 15;
const CLASS_EARLY_OPEN_MINUTES = 15;

function formatYmdToVi(ymd) {
  if (!ymd) return '';
  const parts = String(ymd).split('-');
  return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : ymd;
}

/**
 * Helper trích xuất thông tin giảng viên xác thực mở/đóng ca từ buoi_hoc.ghi_chu (JSON)
 */
function parseTeacherAttendance(ghiChu) {
  if (!ghiChu) return null;
  try {
    const parsed = typeof ghiChu === 'string' ? JSON.parse(ghiChu) : ghiChu;
    if (parsed && typeof parsed === 'object' && parsed.teacher_attendance) {
      return parsed.teacher_attendance;
    }
  } catch (_) {
    return null;
  }
  return null;
}

/**
 * Chuẩn hóa trạng thái cổng điểm danh của 1 ca học kết hợp:
 * 1. Khung giờ thực tế (đúng ngày hôm nay, trong khoảng [giờ bắt đầu - 15 phút .. giờ kết thúc])
 * 2. Xác thực khuôn mặt mở ca từ giảng viên phụ trách
 */
function buildSessionGateMeta(row, now = new Date()) {
  const teacherAttendance = parseTeacherAttendance(row.ghi_chu);
  const timeWindow = evaluateClassSessionWindow(
    row.ngay_hoc,
    row.ca_hoc,
    now,
    CLASS_EARLY_OPEN_MINUTES,
    row.ghi_chu
  );

  const statusCol = row.trang_thai_diem_danh || 'ChuaDiemDanh';
  const hasTeacherCheckin = Boolean(teacherAttendance?.checkin_at);
  const hasTeacherCheckout = Boolean(teacherAttendance?.checkout_at);
  const isActive = Boolean(row.is_active);

  const isClosed = statusCol === 'DaDong' || (!isActive && hasTeacherCheckout);
  const teacherStarted = !isClosed && isActive && statusCol === 'DangDiemDanh' && hasTeacherCheckin;
  const alreadyAttended = row.trang_thai === 'Present' || row.trang_thai === 'Late';

  let gateStatus = 'WAITING_TEACHER';
  if (timeWindow.is_expired) {
    gateStatus = 'EXPIRED';
  } else if (isClosed) {
    gateStatus = 'CLOSED';
  } else if (timeWindow.is_too_early) {
    gateStatus = 'TOO_EARLY';
  } else if (teacherStarted) {
    gateStatus = 'OPEN';
  }

  return {
    ...timeWindow,
    trang_thai_diem_danh: statusCol,
    teacher_started: teacherStarted,
    teacher_checkin_at: teacherAttendance?.checkin_at || null,
    teacher_checkout_at: teacherAttendance?.checkout_at || null,
    teacher_verified_name: teacherAttendance?.teacher_name || row.ten_giang_vien || null,
    session_gate_status: gateStatus,
    already_attended: alreadyAttended,
    can_checkin: timeWindow.is_in_window && teacherStarted && !alreadyAttended
  };
}

/**
 * Controller Điểm danh Buổi học (Student)
 * Luồng chuẩn:
 * 1. Xác định chính xác tài khoản SV thuộc lớp sinh hoạt & các lớp học phần đã đăng ký (dang_ky_hoc_phan)
 * 2. Lọc bỏ hoàn toàn lịch cũ (quá ngày hoặc đã qua giờ kết thúc ca)
 * 3. Chặn check-in sớm (trước giờ bắt đầu > 15 phút hoặc chưa tới ngày)
 * 4. Chỉ mở khóa điểm danh khi giảng viên phụ trách đã nhận diện khuôn mặt mở ca (DangDiemDanh + checkin_at)
 * 5. Đối soát 2 lớp: GPS giảng đường + Nhận diện khuôn mặt Face AI (YuNet + ArcFace)
 */
const studentAttendanceController = {
  // Lấy thông tin SV, danh sách Lớp học phần đang theo học và các Ca học còn hiệu lực theo thời gian thực
  async getTodaySessions(req, res) {
    try {
      await syncExpiredSchedulesAndExams();
      const studentId = req.user.studentProfile?.id;
      if (!studentId) {
        return res.status(404).json({ success: false, message: 'Không tìm thấy hồ sơ sinh viên.' });
      }

      const scope = req.query.scope === 'all' ? 'all' : 'today';
      const now = new Date();

      // 1. Lấy hồ sơ định danh sinh viên (Lớp sinh hoạt, Khoa, trạng thái đăng ký Face AI)
      const [studentRows] = await pool.execute(
        `SELECT 
           sv.id, sv.ma_sv, sv.ho_ten, sv.avatar_url,
           (sv.face_embedding IS NOT NULL) AS has_face_registered,
           l.id AS lop_id, l.ma_lop, l.ten_lop, l.khoa_hoc,
           k.ma_khoa, k.ten_khoa
         FROM sinh_vien sv
         LEFT JOIN lop l ON sv.lop_id = l.id
         LEFT JOIN khoa k ON l.khoa_id = k.id
         WHERE sv.id = ? AND sv.is_deleted = FALSE`,
        [studentId]
      );
      const studentInfo = studentRows[0] || null;

      // 2. Lấy danh sách các lớp học phần sinh viên thực sự đã đăng ký
      const [enrolledClassesRaw] = await pool.execute(
        `SELECT 
           lhp.id AS lop_hoc_phan_id, lhp.ma_lhp, lhp.ten_lhp, lhp.phong_hoc_mac_dinh,
           mh.id AS mon_hoc_id, mh.ma_mon, mh.ten_mon, mh.so_tin_chi,
           hk.ten_hoc_ky, hk.nam_hoc,
           gv.ho_ten AS ten_giang_vien,
           (SELECT COUNT(*) FROM buoi_hoc bh2 WHERE bh2.lop_hoc_phan_id = lhp.id AND bh2.is_deleted = FALSE) AS total_sessions,
           (SELECT COUNT(*) FROM lich_su_diem_danh dd2 
              JOIN buoi_hoc bh3 ON dd2.buoi_hoc_id = bh3.id 
             WHERE bh3.lop_hoc_phan_id = lhp.id AND dd2.sinh_vien_id = ? AND dd2.trang_thai IN ('Present', 'Late')
           ) AS attended_sessions_count
         FROM dang_ky_hoc_phan dkhp
         JOIN lop_hoc_phan lhp ON dkhp.lop_hoc_phan_id = lhp.id AND lhp.is_deleted = FALSE
         JOIN mon_hoc mh ON lhp.mon_hoc_id = mh.id AND mh.is_deleted = FALSE
         LEFT JOIN hoc_ky hk ON lhp.hoc_ky_id = hk.id AND hk.is_deleted = FALSE
         LEFT JOIN \`tk_khoa_&_giang_vien\` gv ON lhp.giang_vien_id = gv.id AND gv.is_deleted = FALSE
         WHERE dkhp.sinh_vien_id = ?
         ORDER BY lhp.ten_lhp ASC`,
        [studentId, studentId]
      );

      // 3. Chỉ lấy các buổi học từ HÔM NAY trở đi thuộc đúng các lớp học phần sinh viên đăng ký
      // (Lịch cũ từ các ngày trước tuyệt đối không trả về danh sách điểm danh)
      const dateFilter = scope === 'today' ? 'AND bh.ngay_hoc = CURDATE()' : 'AND bh.ngay_hoc >= CURDATE()';

      const sessionsQuery = `
        SELECT 
          bh.id AS buoi_hoc_id, bh.ngay_hoc, bh.ca_hoc, bh.phong_hoc, bh.ghi_chu, bh.is_active, bh.trang_thai_diem_danh,
          lhp.id AS lop_hoc_phan_id, lhp.ma_lhp, lhp.ten_lhp,
          mh.ma_mon, mh.ten_mon, mh.so_tin_chi,
          gv.ho_ten AS ten_giang_vien,
          dd.trang_thai, dd.thoi_gian_checkin, dd.similarity_score, dd.phuong_thuc, dd.captured_image_url
        FROM dang_ky_hoc_phan dkhp
        JOIN lop_hoc_phan lhp ON dkhp.lop_hoc_phan_id = lhp.id AND lhp.is_deleted = FALSE
        JOIN buoi_hoc bh ON bh.lop_hoc_phan_id = lhp.id AND bh.is_deleted = FALSE
        JOIN mon_hoc mh ON lhp.mon_hoc_id = mh.id AND mh.is_deleted = FALSE
        LEFT JOIN \`tk_khoa_&_giang_vien\` gv ON lhp.giang_vien_id = gv.id AND gv.is_deleted = FALSE
        LEFT JOIN lich_su_diem_danh dd ON dd.buoi_hoc_id = bh.id AND dd.sinh_vien_id = ?
        WHERE dkhp.sinh_vien_id = ? ${dateFilter}
        ORDER BY bh.ngay_hoc ASC, bh.ca_hoc ASC
      `;
      const [rows] = await pool.execute(sessionsQuery, [studentId, studentId]);

      // Đánh giá theo giờ thực tế và ẨN hoàn toàn các ca học đã quá giờ kết thúc
      const activeAndUpcomingSessions = rows
        .map((row) => ({
          ...row,
          ...buildSessionGateMeta(row, now)
        }))
        .filter((row) => !row.is_expired)
        .sort((a, b) => {
          // Ưu tiên: Đang mở điểm danh -> Trong khung giờ hôm nay -> Hôm nay -> Sắp tới
          if (a.can_checkin !== b.can_checkin) return a.can_checkin ? -1 : 1;
          if (a.is_in_window !== b.is_in_window) return a.is_in_window ? -1 : 1;
          return new Date(a.start_at || 0).getTime() - new Date(b.start_at || 0).getTime();
        });

      // Đồng bộ số lượng ca sắp tới / đang mở thực tế trên từng lớp học phần
      const enrolledClasses = enrolledClassesRaw
        .map((cls) => {
          const clsSessions = activeAndUpcomingSessions.filter(
            (s) => Number(s.lop_hoc_phan_id) === Number(cls.lop_hoc_phan_id)
          );
          return {
            ...cls,
            upcoming_sessions_count: clsSessions.length,
            today_sessions_count: clsSessions.filter((s) => s.is_today).length,
            open_sessions_count: clsSessions.filter((s) => s.can_checkin).length
          };
        })
        .sort(
          (a, b) =>
            b.open_sessions_count - a.open_sessions_count ||
            b.today_sessions_count - a.today_sessions_count ||
            b.upcoming_sessions_count - a.upcoming_sessions_count
        );

      return res.status(200).json({
        success: true,
        serverTime: now.toISOString(),
        data: activeAndUpcomingSessions,
        studentInfo,
        enrolledClasses
      });
    } catch (error) {
      console.error('[studentAttendanceController.getTodaySessions]', error);
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  // Lịch sử điểm danh toàn bộ của sinh viên (giữ đầy đủ các buổi đã học trong quá khứ để tra cứu)
  async getAttendanceHistory(req, res) {
    try {
      const studentId = req.user.studentProfile?.id;
      if (!studentId) {
        return res.status(404).json({ success: false, message: 'Không tìm thấy hồ sơ sinh viên.' });
      }

      const query = `
        SELECT 
          dd.*,
          bh.ngay_hoc, bh.ca_hoc, bh.phong_hoc,
          lhp.ma_lhp, lhp.ten_lhp,
          mh.ten_mon, mh.ma_mon,
          gv.ho_ten AS ten_giang_vien
        FROM lich_su_diem_danh dd
        JOIN buoi_hoc bh ON dd.buoi_hoc_id = bh.id
        JOIN lop_hoc_phan lhp ON bh.lop_hoc_phan_id = lhp.id
        JOIN mon_hoc mh ON lhp.mon_hoc_id = mh.id
        LEFT JOIN \`tk_khoa_&_giang_vien\` gv ON lhp.giang_vien_id = gv.id
        WHERE dd.sinh_vien_id = ?
        ORDER BY bh.ngay_hoc DESC, dd.thoi_gian_checkin DESC
      `;
      const [rows] = await pool.execute(query, [studentId]);
      return res.status(200).json({ success: true, data: rows });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  // THỰC HIỆN ĐIỂM DANH: QUYỀN THUỘC LỚP -> ĐÚNG NGÀY & KHUNG GIỜ THỰC -> GIẢNG VIÊN MỞ CA FACE AI -> GPS -> FACE AI SV
  async checkinSession(req, res) {
    try {
      const studentId = req.user.studentProfile?.id;
      if (!studentId) {
        return res.status(404).json({ success: false, message: 'Không tìm thấy hồ sơ sinh viên.' });
      }

      const { sessionId, latitude, longitude } = req.body;

      if (!sessionId) {
        return res.status(400).json({ success: false, message: 'Thiếu mã buổi học (sessionId).' });
      }

      if (!req.file) {
        return res.status(400).json({ success: false, message: 'Vui lòng cung cấp ảnh chụp từ camera để xác thực khuôn mặt.' });
      }

      // 1. Kiểm tra buổi học tồn tại
      const session = await sharedQueryService.getSessionById(sessionId);
      if (!session) {
        return res.status(404).json({ success: false, message: 'Buổi học không tồn tại hoặc đã bị hủy.' });
      }

      // 2. Kiểm tra sinh viên có đăng ký lớp học phần của ca học này không
      const [enrollmentRows] = await pool.execute(
        'SELECT id FROM dang_ky_hoc_phan WHERE lop_hoc_phan_id = ? AND sinh_vien_id = ?',
        [session.lop_hoc_phan_id, studentId]
      );
      if (enrollmentRows.length === 0) {
        return res.status(403).json({
          success: false,
          code: 'NOT_ENROLLED',
          message: 'Tài khoản sinh viên của bạn không thuộc danh sách lớp học phần của ca học này.'
        });
      }

      // 3. Kiểm tra khung thời gian thực (chặn lịch cũ & chặn check-in quá sớm)
      const now = new Date();
      const gateMeta = buildSessionGateMeta(session, now);

      if (gateMeta.is_expired) {
        return res.status(400).json({
          success: false,
          code: 'SESSION_EXPIRED',
          message: `Ca học ngày ${formatYmdToVi(gateMeta.date_ymd)} (${session.ca_hoc}) đã kết thúc theo thời gian thực, không thể điểm danh.`
        });
      }
      if (gateMeta.is_too_early) {
        return res.status(400).json({
          success: false,
          code: 'TOO_EARLY',
          message: `Chưa đến giờ điểm danh ca học này. Cổng chỉ mở trong ngày học từ ${gateMeta.checkin_open_label} ngày ${formatYmdToVi(gateMeta.date_ymd)} (trước giờ học ${CLASS_EARLY_OPEN_MINUTES} phút).`
        });
      }

      // 4. Kiểm tra trạng thái Giảng viên đã nhận diện khuôn mặt mở ca học chưa
      if (gateMeta.session_gate_status === 'CLOSED') {
        return res.status(400).json({
          success: false,
          code: 'SESSION_CLOSED',
          message: 'Giảng viên đã đóng cổng / kết thúc ca điểm danh của buổi học này.'
        });
      }
      if (!gateMeta.teacher_started) {
        return res.status(400).json({
          success: false,
          code: 'TEACHER_NOT_STARTED',
          message: 'Giảng viên chưa nhận diện khuôn mặt để bắt đầu ca học. Vui lòng chờ giảng viên mở ca điểm danh.'
        });
      }

      // 5. Chặn điểm danh lặp lại nếu đã có mặt/đi muộn trước đó
      const [existingAttendance] = await pool.execute(
        'SELECT trang_thai, thoi_gian_checkin FROM lich_su_diem_danh WHERE buoi_hoc_id = ? AND sinh_vien_id = ?',
        [sessionId, studentId]
      );
      if (
        existingAttendance.length > 0 &&
        (existingAttendance[0].trang_thai === 'Present' || existingAttendance[0].trang_thai === 'Late')
      ) {
        return res.status(400).json({
          success: false,
          code: 'ALREADY_CHECKED_IN',
          message: 'Bạn đã điểm danh thành công buổi học này trước đó.'
        });
      }

      // 6. Kiểm tra tọa độ GPS
      const gpsResult = await gpsService.verifyGpsLocation(latitude, longitude);
      if (!gpsResult.isWithinRange) {
        return res.status(400).json({
          success: false,
          isGpsPassed: false,
          distance: gpsResult.distanceMeters,
          message: gpsResult.message
        });
      }

      // 7. Lấy vector khuôn mặt đã đăng ký của sinh viên
      const [students] = await pool.execute(
        'SELECT face_embedding, ho_ten, ma_sv FROM sinh_vien WHERE id = ?',
        [studentId]
      );
      if (students.length === 0 || !students[0].face_embedding) {
        return res.status(400).json({
          success: false,
          isGpsPassed: true,
          message: 'Bạn chưa có dữ liệu khuôn mặt trên hệ thống. Vui lòng liên hệ Quản trị viên (Admin / Phòng Đào tạo) để đăng ký khuôn mặt mẫu Face AI.'
        });
      }

      let registeredEmbedding = students[0].face_embedding;
      if (typeof registeredEmbedding === 'string') {
        registeredEmbedding = JSON.parse(registeredEmbedding);
      }

      // 8. Gọi Face AI Microservice để đối soát khuôn mặt
      const imagePath = req.file.path;
      const capturedRelativeUrl = `/uploads/checkins/${req.file.filename}`;

      const aiResult = await faceAiService.verifyFace(
        imagePath,
        registeredEmbedding,
        req.file.filename
      );

      if (!aiResult.success || !aiResult.isMatch) {
        return res.status(400).json({
          success: false,
          isGpsPassed: true,
          isFaceMatched: false,
          similarityScore: aiResult.similarity,
          threshold: aiResult.threshold,
          message:
            'Nhận diện khuôn mặt không trùng khớp (Độ tương đồng: ' +
            ((aiResult.similarity || 0) * 100).toFixed(1) +
            '%). Vui lòng điều chỉnh góc mặt và chụp lại.'
        });
      }

      // 9. Tự động xác định Present (trong 15 phút đầu kể từ lúc GV mở ca) hoặc Late (sau 15 phút)
      const checkinTime = new Date();
      let minutesAfterOpen = 0;
      if (gateMeta.teacher_checkin_at) {
        const openedAt = new Date(gateMeta.teacher_checkin_at);
        if (!Number.isNaN(openedAt.getTime())) {
          minutesAfterOpen = Math.max(0, (checkinTime.getTime() - openedAt.getTime()) / 60000);
        }
      }
      const status = minutesAfterOpen > LATE_GRACE_MINUTES ? 'Late' : 'Present';

      await pool.execute(
        `INSERT INTO lich_su_diem_danh 
          (buoi_hoc_id, sinh_vien_id, thoi_gian_checkin, similarity_score, captured_image_url, trang_thai, phuong_thuc)
         VALUES 
          (?, ?, ?, ?, ?, ?, 'FaceAI')
         ON DUPLICATE KEY UPDATE
          thoi_gian_checkin = VALUES(thoi_gian_checkin),
          similarity_score = VALUES(similarity_score),
          captured_image_url = VALUES(captured_image_url),
          trang_thai = VALUES(trang_thai),
          phuong_thuc = 'FaceAI'`,
        [sessionId, studentId, checkinTime, aiResult.similarity, capturedRelativeUrl, status]
      );

      return res.status(200).json({
        success: true,
        message:
          status === 'Late'
            ? `Điểm danh thành công (Ghi nhận Đi muộn - sau mốc GV mở ca ${Math.round(minutesAfterOpen)} phút).`
            : 'Điểm danh đúng giờ thành công bằng Face AI + GPS!',
        data: {
          sinh_vien: students[0].ho_ten,
          ma_sv: students[0].ma_sv,
          mon_hoc: session.ten_mon,
          ten_lhp: session.ten_lhp,
          ma_lhp: session.ma_lhp,
          ca_hoc: session.ca_hoc,
          phong_hoc: session.phong_hoc,
          ten_giang_vien: gateMeta.teacher_verified_name || session.ten_giang_vien,
          teacher_checkin_at: gateMeta.teacher_checkin_at,
          minutes_after_open: Math.round(minutesAfterOpen),
          thoi_gian: checkinTime,
          trang_thai: status,
          similarityScore: aiResult.similarity,
          distanceMeters: gpsResult.distanceMeters,
          capturedImageUrl: capturedRelativeUrl
        }
      });
    } catch (error) {
      console.error('[studentAttendanceController.checkinSession]', error);
      return res.status(500).json({
        success: false,
        message: 'Lỗi trong quá trình điểm danh: ' + error.message
      });
    }
  },

  // Lấy cấu hình GPS giảng đường phục vụ đối soát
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

  // Sinh viên điểm danh dự phòng khi Camera gặp sự cố (Chụp ảnh + Lý do + GPS -> Chờ GV hoặc Admin duyệt)
  async fallbackCheckinSession(req, res) {
    try {
      const studentId = req.user.studentProfile?.id;
      if (!studentId) {
        return res.status(404).json({ success: false, message: 'Không tìm thấy hồ sơ sinh viên.' });
      }
      const { sessionId, action_type, reason, latitude, longitude } = req.body;
      const data = await fallbackAttendanceService.submitStudentFallback({
        sessionId,
        studentId,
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

  // Lấy danh sách yêu cầu điểm danh dự phòng của chính sinh viên đang đăng nhập
  async getMyFallbackRequests(req, res) {
    try {
      const studentId = req.user.studentProfile?.id;
      if (!studentId) {
        return res.status(404).json({ success: false, message: 'Không tìm thấy hồ sơ sinh viên.' });
      }
      const list = await fallbackAttendanceService.listFallbackRequests({
        role: 'student',
        studentId,
        status: req.query.status || 'all',
        sessionId: req.query.sessionId || null
      });
      return res.status(200).json({
        success: true,
        data: list
      });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  }
};

module.exports = studentAttendanceController;
