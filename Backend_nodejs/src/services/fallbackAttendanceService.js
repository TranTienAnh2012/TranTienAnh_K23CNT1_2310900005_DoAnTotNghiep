const { pool } = require('../config/db');
const gpsService = require('./gpsService');
const fcmService = require('./fcmService');
const {
  evaluateClassSessionWindow,
  parseSessionGhiChu
} = require('../utils/scheduleTimeHelper');

let tableEnsured = false;

/**
 * Tự động tạo bảng yeu_cau_diem_danh_du_phong nếu chưa tồn tại (An toàn, không ảnh hưởng dữ liệu cũ)
 */
async function ensureFallbackTable() {
  if (tableEnsured) return;
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS yeu_cau_diem_danh_du_phong (
      id BIGINT AUTO_INCREMENT PRIMARY KEY,
      buoi_hoc_id INT NOT NULL,
      loai_doi_tuong ENUM('teacher', 'student') NOT NULL,
      action_type ENUM('checkin', 'checkout') NOT NULL DEFAULT 'checkin',
      user_id INT NOT NULL,
      sinh_vien_id INT NULL,
      giang_vien_id INT NULL,
      anh_minh_chung_url VARCHAR(255) NOT NULL,
      ly_do VARCHAR(500) NOT NULL,
      latitude DECIMAL(10, 7) NOT NULL,
      longitude DECIMAL(10, 7) NOT NULL,
      distance_meters DECIMAL(10, 2) NOT NULL DEFAULT 0,
      campus_name VARCHAR(255) NULL,
      submitted_at DATETIME NOT NULL,
      trang_thai ENUM('PENDING', 'APPROVED', 'REJECTED') NOT NULL DEFAULT 'PENDING',
      nguoi_duyet_id INT NULL,
      nguoi_duyet_ten VARCHAR(150) NULL,
      vai_tro_duyet ENUM('teacher', 'admin') NULL,
      ghi_chu_duyet VARCHAR(500) NULL,
      reviewed_at DATETIME NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_fb_buoi_hoc (buoi_hoc_id),
      INDEX idx_fb_status_type (trang_thai, loai_doi_tuong),
      INDEX idx_fb_sv_session (sinh_vien_id, buoi_hoc_id),
      INDEX idx_fb_gv_session (giang_vien_id, buoi_hoc_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `);
  tableEnsured = true;
}

function makeError(statusCode, message, extra = {}) {
  const err = new Error(message);
  err.statusCode = statusCode;
  Object.assign(err, extra);
  return err;
}

function formatTimeVi(dateInput) {
  if (!dateInput) return '';
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
}

/**
 * 1. GIẢNG VIÊN gửi điểm danh dự phòng khi Camera gặp sự cố (Phương án C: Mở/Đóng ca tạm ngay + Admin hậu kiểm)
 */
async function submitTeacherFallback({
  sessionId,
  teacherId,
  userId,
  actionType = 'checkin',
  reason,
  latitude,
  longitude,
  file
}) {
  await ensureFallbackTable();
  const action = actionType === 'checkout' ? 'checkout' : 'checkin';
  const cleanReason = String(reason || '').trim();

  if (!file) {
    throw makeError(400, 'Vui lòng chụp hoặc tải lên ảnh minh chứng tại lớp học khi camera gặp sự cố.');
  }
  if (cleanReason.length < 6) {
    throw makeError(400, 'Vui lòng nhập lý do sự cố camera (tối thiểu 6 ký tự).');
  }

  // Lớp bảo vệ 1: Kiểm tra GPS nghiêm ngặt theo tọa độ Admin cấu hình trong DB
  const gpsResult = await gpsService.verifyGpsLocation(latitude, longitude);
  if (!gpsResult.isWithinRange) {
    throw makeError(400, gpsResult.message, {
      code: 'GPS_OUT_OF_RANGE',
      isGpsPassed: false,
      distance: gpsResult.distanceMeters,
      allowedRadius: gpsResult.allowedRadius
    });
  }

  // Lớp bảo vệ 2: Kiểm tra giảng viên & quyền sở hữu buổi học
  const [teacherRows] = await pool.execute(
    'SELECT id, ma_gv, ho_ten FROM `tk_khoa_&_giang_vien` WHERE id = ? AND is_deleted = FALSE',
    [teacherId]
  );
  if (teacherRows.length === 0) {
    throw makeError(404, 'Không tìm thấy hồ sơ giảng viên.');
  }
  const teacher = teacherRows[0];

  const [sessionRows] = await pool.execute(
    `SELECT bh.id, bh.lop_hoc_phan_id, bh.ngay_hoc, bh.ca_hoc, bh.phong_hoc, bh.ghi_chu, bh.is_active, bh.trang_thai_diem_danh,
            lhp.giang_vien_id, lhp.ma_lhp, lhp.ten_lhp, mh.ma_mon, mh.ten_mon
     FROM buoi_hoc bh
     JOIN lop_hoc_phan lhp ON bh.lop_hoc_phan_id = lhp.id AND lhp.is_deleted = FALSE
     JOIN mon_hoc mh ON lhp.mon_hoc_id = mh.id AND mh.is_deleted = FALSE
     WHERE bh.id = ? AND bh.is_deleted = FALSE`,
    [sessionId]
  );
  if (sessionRows.length === 0) {
    throw makeError(404, 'Không tìm thấy buổi học.');
  }
  const sessionRow = sessionRows[0];
  if (sessionRow.giang_vien_id && Number(sessionRow.giang_vien_id) !== Number(teacherId)) {
    throw makeError(403, 'Bạn không phải giảng viên được phân công giảng dạy lớp học phần này.');
  }

  // Lớp bảo vệ 3: Kiểm tra khung giờ thực tế khi mở ca (checkin)
  const now = new Date();
  let activeReopenWindow = null;
  if (action === 'checkin') {
    const timeWindow = evaluateClassSessionWindow(sessionRow.ngay_hoc, sessionRow.ca_hoc, now, 30, sessionRow.ghi_chu);
    if (timeWindow.is_expired) {
      throw makeError(
        400,
        'Buổi học đã quá thời gian kết thúc thực tế. Vui lòng dùng chức năng "Yêu cầu mở lại cổng điểm danh" để Admin phê duyệt trước.',
        { code: 'SESSION_EXPIRED' }
      );
    }
    if (timeWindow.is_too_early) {
      throw makeError(
        400,
        `Chưa đến giờ mở ca học này. Giảng viên chỉ có thể mở ca từ ${timeWindow.checkin_open_label} (trước giờ học 30 phút).`,
        { code: 'TOO_EARLY' }
      );
    }
    if (timeWindow.is_reopened) {
      activeReopenWindow = timeWindow;
    }
  }

  // Lớp bảo vệ 4: Chặn spam gửi trùng yêu cầu PENDING cho cùng buổi & tác vụ
  const [dupRows] = await pool.execute(
    `SELECT id FROM yeu_cau_diem_danh_du_phong
     WHERE buoi_hoc_id = ? AND giang_vien_id = ? AND loai_doi_tuong = 'teacher' AND action_type = ? AND trang_thai = 'PENDING'
     LIMIT 1`,
    [sessionId, teacherId, action]
  );
  if (dupRows.length > 0) {
    throw makeError(409, 'Bạn đã gửi yêu cầu điểm danh sự cố camera cho tác vụ này và đang chờ Admin hậu kiểm.');
  }

  const evidenceUrl = `/uploads/checkins/${file.filename}`;

  // 1. Lưu yêu cầu duyệt dự phòng vào bảng chuyên biệt
  const [insertRes] = await pool.execute(
    `INSERT INTO yeu_cau_diem_danh_du_phong
      (buoi_hoc_id, loai_doi_tuong, action_type, user_id, sinh_vien_id, giang_vien_id,
       anh_minh_chung_url, ly_do, latitude, longitude, distance_meters, campus_name, submitted_at, trang_thai)
     VALUES (?, 'teacher', ?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING')`,
    [
      sessionId,
      action,
      userId,
      teacherId,
      evidenceUrl,
      cleanReason,
      parseFloat(latitude),
      parseFloat(longitude),
      gpsResult.distanceMeters,
      gpsResult.campusName || null,
      now
    ]
  );
  const requestId = insertRes.insertId;

  // 2. Mở/đóng ca tạm ngay (Provisional) để KHÔNG làm gián đoạn cả lớp 40-60 SV
  const ghiChuObj = parseSessionGhiChu(sessionRow.ghi_chu);
  if (!ghiChuObj.teacher_attendance) ghiChuObj.teacher_attendance = {};
  const nowIso = now.toISOString();

  if (action === 'checkin') {
    ghiChuObj.teacher_attendance.checkin_at = nowIso;
    ghiChuObj.teacher_attendance.checkout_at = null;
    ghiChuObj.teacher_attendance.teacher_id = teacher.id;
    ghiChuObj.teacher_attendance.teacher_name = teacher.ho_ten;
    ghiChuObj.teacher_attendance.teacher_code = teacher.ma_gv;
    ghiChuObj.teacher_attendance.checkin_image_url = evidenceUrl;
    ghiChuObj.teacher_attendance.checkin_gps = {
      latitude: parseFloat(latitude),
      longitude: parseFloat(longitude),
      distanceMeters: gpsResult.distanceMeters,
      allowedRadius: gpsResult.allowedRadius,
      campusName: gpsResult.campusName
    };
    ghiChuObj.teacher_attendance.last_action = 'checkin';
    ghiChuObj.teacher_attendance.verification_mode = 'FALLBACK_PENDING';
    ghiChuObj.teacher_attendance.fallback_request_id = requestId;
    ghiChuObj.teacher_attendance.fallback_reason = cleanReason;
    ghiChuObj.teacher_attendance.opened_via_reopen = Boolean(activeReopenWindow);

    await pool.execute(
      `UPDATE buoi_hoc
       SET trang_thai_diem_danh = 'DangDiemDanh', is_active = TRUE, ghi_chu = ?
       WHERE id = ?`,
      [JSON.stringify(ghiChuObj), sessionId]
    );

    // Báo cho sinh viên trong lớp biết ca học đã mở điểm danh
    try {
      await fcmService.sendToClassCourse(sessionRow.lop_hoc_phan_id, {
        tieuDe: `🟢 Mở điểm danh: ${sessionRow.ten_mon}`,
        noiDung: `Giảng viên ${teacher.ho_ten} đã mở ca (${sessionRow.ca_hoc} - ${sessionRow.phong_hoc}). Sinh viên vui lòng mở Trạm Điểm Danh Face AI + GPS để điểm danh.`,
        loaiThongBao: 'ATTENDANCE_OPEN',
        mucDoUuTien: 'HIGH',
        duongDanDieuHuong: `/student/checkin?sessionId=${sessionId}`,
        duLieuPhu: { sessionId: Number(sessionId), courseId: sessionRow.lop_hoc_phan_id }
      });
    } catch (e) {
      console.warn('[FallbackTeacherCheckin notify students]:', e.message);
    }
  } else {
    ghiChuObj.teacher_attendance.checkout_at = nowIso;
    ghiChuObj.teacher_attendance.teacher_id = teacher.id;
    ghiChuObj.teacher_attendance.teacher_name = teacher.ho_ten;
    ghiChuObj.teacher_attendance.teacher_code = teacher.ma_gv;
    ghiChuObj.teacher_attendance.checkout_image_url = evidenceUrl;
    ghiChuObj.teacher_attendance.checkout_gps = {
      latitude: parseFloat(latitude),
      longitude: parseFloat(longitude),
      distanceMeters: gpsResult.distanceMeters,
      allowedRadius: gpsResult.allowedRadius,
      campusName: gpsResult.campusName
    };
    ghiChuObj.teacher_attendance.last_action = 'checkout';
    ghiChuObj.teacher_attendance.checkout_verification_mode = 'FALLBACK_PENDING';
    ghiChuObj.teacher_attendance.checkout_fallback_request_id = requestId;

    await pool.execute(
      `UPDATE buoi_hoc
       SET trang_thai_diem_danh = 'DaDong', is_active = FALSE, ghi_chu = ?
       WHERE id = ?`,
      [JSON.stringify(ghiChuObj), sessionId]
    );
  }

  // 3. Gửi thông báo Firebase (FCM + SSE In-App) tới Admin để hậu kiểm duyệt ảnh & lý do
  try {
    await fcmService.sendToAdmins({
      tieuDe: `📸 GV ${teacher.ho_ten} điểm danh sự cố camera (${action === 'checkin' ? 'Mở ca' : 'Tan ca'})`,
      noiDung: `Môn ${sessionRow.ten_mon} (${sessionRow.ca_hoc} - ${sessionRow.phong_hoc}). GPS hợp lệ (${gpsResult.distanceMeters}m tại ${gpsResult.campusName}). Lý do: ${cleanReason}. Bấm để kiểm tra ảnh minh chứng và duyệt.`,
      loaiThongBao: 'FALLBACK_ATTENDANCE_REQUEST',
      mucDoUuTien: 'URGENT',
      duongDanDieuHuong: `/admin/schedules?fallbackRequestId=${requestId}`,
      duLieuPhu: {
        event: 'TEACHER_FALLBACK_ATTENDANCE',
        requestId,
        sessionId: Number(sessionId),
        actionType: action
      },
      nguoiGuiId: userId
    });
  } catch (e) {
    console.warn('[FallbackTeacher notify admins]:', e.message);
  }

  return {
    request_id: requestId,
    action_type: action,
    timestamp: nowIso,
    teacher_name: teacher.ho_ten,
    teacher_code: teacher.ma_gv,
    distanceMeters: gpsResult.distanceMeters,
    allowedRadius: gpsResult.allowedRadius,
    campusName: gpsResult.campusName,
    evidence_url: evidenceUrl,
    status: 'PENDING',
    session_status: action === 'checkin' ? 'DangDiemDanh' : 'DaDong',
    message:
      action === 'checkin'
        ? `Đã mở ca tạm thành công (GPS: ${gpsResult.distanceMeters}m) và gửi ảnh minh chứng tới Admin duyệt hậu kiểm!`
        : `Đã đóng ca tạm thành công (GPS: ${gpsResult.distanceMeters}m) và gửi ảnh minh chứng tan ca tới Admin duyệt!`
  };
}

/**
 * 2. SINH VIÊN gửi điểm danh dự phòng khi Camera gặp sự cố
 * (Phương án C: Chốt cứng giờ gửi submitted_at + GPS + Ảnh minh chứng, trạng thái PENDING chờ GV hoặc Admin duyệt)
 */
async function submitStudentFallback({
  sessionId,
  studentId,
  userId,
  actionType = 'checkin',
  reason,
  latitude,
  longitude,
  file
}) {
  await ensureFallbackTable();
  const action = actionType === 'checkout' ? 'checkout' : 'checkin';
  const cleanReason = String(reason || '').trim();

  if (!sessionId) {
    throw makeError(400, 'Thiếu thông tin buổi học cần điểm danh.');
  }
  if (!file) {
    throw makeError(400, 'Vui lòng chụp hoặc tải lên ảnh minh chứng tại lớp học khi camera gặp sự cố.');
  }
  if (cleanReason.length < 6) {
    throw makeError(400, 'Vui lòng nhập lý do sự cố camera (tối thiểu 6 ký tự).');
  }

  // Lớp bảo vệ 1: Kiểm tra GPS nghiêm ngặt theo tọa độ Admin cấu hình trong DB
  const gpsResult = await gpsService.verifyGpsLocation(latitude, longitude);
  if (!gpsResult.isWithinRange) {
    throw makeError(400, gpsResult.message, {
      code: 'GPS_OUT_OF_RANGE',
      isGpsPassed: false,
      distance: gpsResult.distanceMeters,
      allowedRadius: gpsResult.allowedRadius
    });
  }

  // Lớp bảo vệ 2: Kiểm tra sinh viên & quyền ghi danh lớp học phần
  const [svRows] = await pool.execute(
    `SELECT sv.id, sv.ma_sv, sv.ho_ten, l.ten_lop
     FROM sinh_vien sv
     LEFT JOIN lop l ON sv.lop_id = l.id
     WHERE sv.id = ? AND sv.is_deleted = FALSE`,
    [studentId]
  );
  if (svRows.length === 0) {
    throw makeError(404, 'Không tìm thấy hồ sơ sinh viên.');
  }
  const student = svRows[0];

  const [sessionRows] = await pool.execute(
    `SELECT bh.id, bh.lop_hoc_phan_id, bh.ngay_hoc, bh.ca_hoc, bh.phong_hoc, bh.ghi_chu, bh.is_active, bh.trang_thai_diem_danh,
            lhp.giang_vien_id, lhp.ma_lhp, lhp.ten_lhp, mh.ma_mon, mh.ten_mon
     FROM buoi_hoc bh
     JOIN lop_hoc_phan lhp ON bh.lop_hoc_phan_id = lhp.id AND lhp.is_deleted = FALSE
     JOIN dang_ky_hoc_phan dkhp ON dkhp.lop_hoc_phan_id = lhp.id AND dkhp.sinh_vien_id = ?
     JOIN mon_hoc mh ON lhp.mon_hoc_id = mh.id AND mh.is_deleted = FALSE
     WHERE bh.id = ? AND bh.is_deleted = FALSE`,
    [studentId, sessionId]
  );
  if (sessionRows.length === 0) {
    throw makeError(403, 'Bạn không nằm trong danh sách đăng ký của buổi học này.');
  }
  const sessionRow = sessionRows[0];

  // Lớp bảo vệ 3: Kiểm tra khung giờ & giảng viên đã mở ca
  const now = new Date();
  const timeWindow = evaluateClassSessionWindow(sessionRow.ngay_hoc, sessionRow.ca_hoc, now, 15, sessionRow.ghi_chu);
  if (timeWindow.is_expired) {
    throw makeError(400, 'Buổi học đã kết thúc theo thời gian thực, không thể gửi điểm danh dự phòng.');
  }
  if (timeWindow.is_too_early) {
    throw makeError(400, `Chưa đến giờ điểm danh (mở từ ${timeWindow.checkin_open_label}).`);
  }

  const ghiChuObj = parseSessionGhiChu(sessionRow.ghi_chu);
  const teacherStarted =
    Boolean(sessionRow.is_active) &&
    sessionRow.trang_thai_diem_danh === 'DangDiemDanh' &&
    Boolean(ghiChuObj?.teacher_attendance?.checkin_at);

  if (!teacherStarted) {
    throw makeError(400, 'Giảng viên chưa mở cổng điểm danh cho ca học này. Vui lòng chờ giảng viên mở lớp.');
  }

  // Lớp bảo vệ 4: Chặn gửi lại nếu SV đã điểm danh thành công rồi (với checkin) hoặc đã có yêu cầu PENDING
  if (action === 'checkin') {
    const [existingAtt] = await pool.execute(
      `SELECT id, trang_thai FROM lich_su_diem_danh
       WHERE buoi_hoc_id = ? AND sinh_vien_id = ? AND trang_thai IN ('Present', 'Late')
       LIMIT 1`,
      [sessionId, studentId]
    );
    if (existingAtt.length > 0) {
      throw makeError(409, 'Bạn đã được ghi nhận điểm danh cho buổi học này trước đó.');
    }
  }

  const [dupRows] = await pool.execute(
    `SELECT id FROM yeu_cau_diem_danh_du_phong
     WHERE buoi_hoc_id = ? AND sinh_vien_id = ? AND loai_doi_tuong = 'student' AND action_type = ? AND trang_thai = 'PENDING'
     LIMIT 1`,
    [sessionId, studentId, action]
  );
  if (dupRows.length > 0) {
    throw makeError(
      409,
      'Yêu cầu điểm danh dự phòng của bạn đã được gửi và đang chờ Giảng viên hoặc Admin phê duyệt.'
    );
  }

  const evidenceUrl = `/uploads/checkins/${file.filename}`;

  // Chốt cứng submitted_at ngay lúc SV gửi (để khi duyệt sau vẫn tính Đúng giờ / Đi muộn chính xác!)
  const [insertRes] = await pool.execute(
    `INSERT INTO yeu_cau_diem_danh_du_phong
      (buoi_hoc_id, loai_doi_tuong, action_type, user_id, sinh_vien_id, giang_vien_id,
       anh_minh_chung_url, ly_do, latitude, longitude, distance_meters, campus_name, submitted_at, trang_thai)
     VALUES (?, 'student', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING')`,
    [
      sessionId,
      action,
      userId,
      studentId,
      sessionRow.giang_vien_id || null,
      evidenceUrl,
      cleanReason,
      parseFloat(latitude),
      parseFloat(longitude),
      gpsResult.distanceMeters,
      gpsResult.campusName || null,
      now
    ]
  );
  const requestId = insertRes.insertId;
  const submittedLabel = formatTimeVi(now);

  // Gửi đồng thời thông báo Firebase tới GIẢNG VIÊN phụ trách lớp & ADMIN (1 trong 2 duyệt)
  const notifyTitle = `📸 SV ${student.ho_ten} (${student.ma_sv}) xin duyệt điểm danh sự cố camera`;
  const notifyBody = `Môn ${sessionRow.ten_mon} (${sessionRow.ca_hoc} - ${sessionRow.phong_hoc}). Gửi lúc ${submittedLabel}, GPS hợp lệ (${gpsResult.distanceMeters}m tại ${gpsResult.campusName}). Lý do: ${cleanReason}.`;

  if (sessionRow.giang_vien_id) {
    try {
      await fcmService.sendToTeachers([sessionRow.giang_vien_id], {
        tieuDe: notifyTitle,
        noiDung: notifyBody,
        loaiThongBao: 'FALLBACK_ATTENDANCE_REQUEST',
        mucDoUuTien: 'HIGH',
        duongDanDieuHuong: `/teacher/attendance?sessionId=${sessionId}&fallbackRequestId=${requestId}`,
        duLieuPhu: {
          event: 'STUDENT_FALLBACK_ATTENDANCE',
          requestId,
          sessionId: Number(sessionId),
          studentId: Number(studentId)
        },
        nguoiGuiId: userId
      });
    } catch (e) {
      console.warn('[FallbackStudent notify teacher]:', e.message);
    }
  }

  try {
    await fcmService.sendToAdmins({
      tieuDe: notifyTitle,
      noiDung: `${notifyBody} (Giảng viên hoặc Admin đều có thể duyệt).`,
      loaiThongBao: 'FALLBACK_ATTENDANCE_REQUEST',
      mucDoUuTien: 'HIGH',
      duongDanDieuHuong: `/admin/schedules?fallbackRequestId=${requestId}`,
      duLieuPhu: {
        event: 'STUDENT_FALLBACK_ATTENDANCE',
        requestId,
        sessionId: Number(sessionId),
        studentId: Number(studentId)
      },
      nguoiGuiId: userId
    });
  } catch (e) {
    console.warn('[FallbackStudent notify admins]:', e.message);
  }

  return {
    request_id: requestId,
    buoi_hoc_id: Number(sessionId),
    action_type: action,
    submitted_at: now.toISOString(),
    submitted_label: submittedLabel,
    distanceMeters: gpsResult.distanceMeters,
    allowedRadius: gpsResult.allowedRadius,
    campusName: gpsResult.campusName,
    evidence_url: evidenceUrl,
    status: 'PENDING',
    message: `Đã gửi minh chứng điểm danh lúc ${submittedLabel} (GPS: ${gpsResult.distanceMeters}m) tới Giảng viên và Admin. Mốc giờ của bạn đã được chốt — vui lòng chờ phê duyệt!`
  };
}

/**
 * 3. LẤY DANH SÁCH YÊU CẦU ĐIỂM DANH DỰ PHÒNG (phân quyền theo role)
 */
async function listFallbackRequests({
  role,
  teacherId = null,
  studentId = null,
  status = 'all',
  loaiDoiTuong = 'all',
  sessionId = null
}) {
  await ensureFallbackTable();
  const where = ['bh.is_deleted = FALSE'];
  const params = [];

  if (role === 'teacher') {
    if (loaiDoiTuong === 'teacher') {
      where.push("yc.loai_doi_tuong = 'teacher' AND yc.giang_vien_id = ?");
      params.push(teacherId);
    } else {
      where.push("yc.loai_doi_tuong = 'student' AND lhp.giang_vien_id = ?");
      params.push(teacherId);
    }
  } else if (role === 'student') {
    where.push("yc.loai_doi_tuong = 'student' AND yc.sinh_vien_id = ?");
    params.push(studentId);
  } else if (role === 'admin') {
    if (loaiDoiTuong === 'teacher' || loaiDoiTuong === 'student') {
      where.push('yc.loai_doi_tuong = ?');
      params.push(loaiDoiTuong);
    }
  }

  if (status && status !== 'all' && ['PENDING', 'APPROVED', 'REJECTED'].includes(status.toUpperCase())) {
    where.push('yc.trang_thai = ?');
    params.push(status.toUpperCase());
  }

  if (sessionId) {
    where.push('yc.buoi_hoc_id = ?');
    params.push(sessionId);
  }

  const [rows] = await pool.execute(
    `SELECT
       yc.*,
       bh.ngay_hoc, bh.ca_hoc, bh.phong_hoc, bh.trang_thai_diem_danh,
       lhp.id AS lop_hoc_phan_id, lhp.ma_lhp, lhp.ten_lhp,
       mh.ma_mon, mh.ten_mon,
       sv.ma_sv, sv.ho_ten AS ten_sinh_vien, l.ten_lop AS lop_sinh_vien,
       gv.ma_gv, gv.ho_ten AS ten_giang_vien
     FROM yeu_cau_diem_danh_du_phong yc
     JOIN buoi_hoc bh ON yc.buoi_hoc_id = bh.id
     JOIN lop_hoc_phan lhp ON bh.lop_hoc_phan_id = lhp.id
     JOIN mon_hoc mh ON lhp.mon_hoc_id = mh.id
     LEFT JOIN sinh_vien sv ON yc.sinh_vien_id = sv.id
     LEFT JOIN lop l ON sv.lop_id = l.id
     LEFT JOIN \`tk_khoa_&_giang_vien\` gv ON COALESCE(yc.giang_vien_id, lhp.giang_vien_id) = gv.id
     WHERE ${where.join(' AND ')}
     ORDER BY FIELD(yc.trang_thai, 'PENDING', 'APPROVED', 'REJECTED'), yc.submitted_at DESC
     LIMIT 100`,
    params
  );

  return rows;
}

/**
 * 4. DUYỆT / TỪ CHỐI YÊU CẦU ĐIỂM DANH DỰ PHÒNG (Atomic First-Wins chống duyệt trùng giữa GV & Admin)
 */
async function reviewFallbackRequest({
  requestId,
  reviewerUserId,
  reviewerTeacherId = null,
  reviewerName,
  reviewerRole,
  decision,
  reviewNote = '',
  closeSessionOnReject = false
}) {
  await ensureFallbackTable();
  const normalizedDecision = String(decision || '').toUpperCase();
  if (!['APPROVED', 'REJECTED'].includes(normalizedDecision)) {
    throw makeError(400, 'Trạng thái duyệt không hợp lệ (chỉ chấp nhận APPROVED hoặc REJECTED).');
  }

  const [rows] = await pool.execute(
    `SELECT
       yc.*,
       bh.ngay_hoc, bh.ca_hoc, bh.phong_hoc, bh.ghi_chu, bh.lop_hoc_phan_id,
       lhp.giang_vien_id AS course_teacher_id, lhp.ten_lhp,
       mh.ten_mon, mh.ma_mon,
       sv.ho_ten AS ten_sinh_vien, sv.ma_sv,
       gv.ho_ten AS ten_giang_vien, gv.ma_gv
     FROM yeu_cau_diem_danh_du_phong yc
     JOIN buoi_hoc bh ON yc.buoi_hoc_id = bh.id
     JOIN lop_hoc_phan lhp ON bh.lop_hoc_phan_id = lhp.id
     JOIN mon_hoc mh ON lhp.mon_hoc_id = mh.id
     LEFT JOIN sinh_vien sv ON yc.sinh_vien_id = sv.id
     LEFT JOIN \`tk_khoa_&_giang_vien\` gv ON COALESCE(yc.giang_vien_id, lhp.giang_vien_id) = gv.id
     WHERE yc.id = ?`,
    [requestId]
  );

  if (rows.length === 0) {
    throw makeError(404, 'Không tìm thấy yêu cầu điểm danh dự phòng.');
  }
  const reqRow = rows[0];

  // Kiểm tra quyền duyệt
  if (reqRow.loai_doi_tuong === 'teacher' && reviewerRole !== 'admin') {
    throw makeError(403, 'Chỉ Quản trị viên (Admin) mới có quyền duyệt yêu cầu điểm danh dự phòng của Giảng viên.');
  }
  if (reqRow.loai_doi_tuong === 'student' && reviewerRole === 'teacher') {
    if (Number(reqRow.course_teacher_id) !== Number(reviewerTeacherId)) {
      throw makeError(403, 'Bạn không phải giảng viên phụ trách lớp học phần của yêu cầu này.');
    }
  }

  const cleanNote = String(reviewNote || '').trim();
  const roleLabel = reviewerRole === 'admin' ? 'Admin' : 'Giảng viên';

  // ATOMIC FIRST-WINS UPDATE: Chặn race condition nếu GV và Admin cùng bấm duyệt gần như đồng thời
  const [updateRes] = await pool.execute(
    `UPDATE yeu_cau_diem_danh_du_phong
     SET trang_thai = ?,
         nguoi_duyet_id = ?,
         nguoi_duyet_ten = ?,
         vai_tro_duyet = ?,
         ghi_chu_duyet = ?,
         reviewed_at = NOW()
     WHERE id = ? AND trang_thai = 'PENDING'`,
    [
      normalizedDecision,
      reviewerUserId,
      reviewerName || roleLabel,
      reviewerRole === 'admin' ? 'admin' : 'teacher',
      cleanNote || null,
      requestId
    ]
  );

  if (updateRes.affectedRows === 0) {
    const prevRoleLabel = reqRow.vai_tro_duyet === 'admin' ? 'Admin' : 'Giảng viên';
    const prevDecisionLabel = reqRow.trang_thai === 'APPROVED' ? 'đã duyệt' : 'đã từ chối';
    throw makeError(
      409,
      `Yêu cầu này ${prevDecisionLabel} trước đó bởi ${prevRoleLabel} ${reqRow.nguoi_duyet_ten || ''} lúc ${formatTimeVi(reqRow.reviewed_at)}.`,
      { code: 'ALREADY_REVIEWED' }
    );
  }

  const submittedDate = new Date(reqRow.submitted_at);
  const submittedLabel = formatTimeVi(submittedDate);

  // Xử lý nghiệp vụ sau khi duyệt theo từng đối tượng
  if (reqRow.loai_doi_tuong === 'student') {
    let attendanceStatus = 'Absent';
    if (normalizedDecision === 'APPROVED') {
      // Tính Đúng giờ / Đi muộn theo ĐÚNG MỐC submitted_at lúc SV gửi (không bị thiệt khi duyệt trễ!)
      const sessionWindow = evaluateClassSessionWindow(reqRow.ngay_hoc, reqRow.ca_hoc, submittedDate, 15, reqRow.ghi_chu);
      const startAt = sessionWindow.start_at ? new Date(sessionWindow.start_at) : null;
      const isLate =
        !sessionWindow.is_reopened &&
        startAt &&
        !Number.isNaN(startAt.getTime()) &&
        submittedDate.getTime() > startAt.getTime() + 15 * 60000;
      attendanceStatus = isLate ? 'Late' : 'Present';

      await pool.execute(
        `INSERT INTO lich_su_diem_danh
          (buoi_hoc_id, sinh_vien_id, thoi_gian_checkin, similarity_score, captured_image_url, trang_thai, phuong_thuc)
         VALUES (?, ?, ?, 1.0, ?, ?, 'Manual_Override')
         ON DUPLICATE KEY UPDATE
           thoi_gian_checkin = VALUES(thoi_gian_checkin),
           captured_image_url = VALUES(captured_image_url),
           trang_thai = VALUES(trang_thai),
           phuong_thuc = 'Manual_Override'`,
        [
          reqRow.buoi_hoc_id,
          reqRow.sinh_vien_id,
          submittedDate,
          reqRow.anh_minh_chung_url,
          attendanceStatus
        ]
      );
    }

    // Bắn thông báo Firebase cho Sinh viên
    if (reqRow.sinh_vien_id) {
      try {
        await fcmService.sendToStudents([reqRow.sinh_vien_id], {
          tieuDe:
            normalizedDecision === 'APPROVED'
              ? `✅ Điểm danh dự phòng được duyệt: ${reqRow.ten_mon}`
              : `❌ Điểm danh dự phòng bị từ chối: ${reqRow.ten_mon}`,
          noiDung:
            normalizedDecision === 'APPROVED'
              ? `${roleLabel} ${reviewerName || ''} đã duyệt yêu cầu điểm danh sự cố camera gửi lúc ${submittedLabel} (${reqRow.ca_hoc}). Trạng thái ghi nhận: ${attendanceStatus === 'Late' ? 'Đi muộn' : 'Có mặt đúng giờ'}.`
              : `${roleLabel} ${reviewerName || ''} đã từ chối yêu cầu điểm danh sự cố camera gửi lúc ${submittedLabel} (${reqRow.ca_hoc}).${cleanNote ? ' Lý do: ' + cleanNote : ''}`,
          loaiThongBao:
            normalizedDecision === 'APPROVED'
              ? 'FALLBACK_ATTENDANCE_APPROVED'
              : 'FALLBACK_ATTENDANCE_REJECTED',
          mucDoUuTien: 'HIGH',
          duongDanDieuHuong: '/student/checkin',
          duLieuPhu: {
            requestId: Number(requestId),
            sessionId: Number(reqRow.buoi_hoc_id),
            decision: normalizedDecision,
            attendanceStatus
          },
          nguoiGuiId: reviewerUserId
        });
      } catch (e) {
        console.warn('[reviewFallbackRequest notify student]:', e.message);
      }
    }

    return {
      id: Number(requestId),
      loai_doi_tuong: 'student',
      decision: normalizedDecision,
      attendance_status: attendanceStatus,
      message:
        normalizedDecision === 'APPROVED'
          ? `Đã duyệt điểm danh cho SV ${reqRow.ten_sinh_vien} (${attendanceStatus === 'Late' ? 'Đi muộn' : 'Có mặt'} theo mốc ${submittedLabel}) và gửi thông báo!`
          : `Đã từ chối yêu cầu điểm danh dự phòng của SV ${reqRow.ten_sinh_vien} và gửi thông báo!`
    };
  }

  // Trường hợp Admin duyệt yêu cầu của GIẢNG VIÊN
  const ghiChuObj = parseSessionGhiChu(reqRow.ghi_chu);
  if (!ghiChuObj.teacher_attendance) ghiChuObj.teacher_attendance = {};
  const modeKey = reqRow.action_type === 'checkout' ? 'checkout_verification_mode' : 'verification_mode';
  ghiChuObj.teacher_attendance[modeKey] =
    normalizedDecision === 'APPROVED' ? 'FALLBACK_APPROVED' : 'FALLBACK_REJECTED';
  ghiChuObj.teacher_attendance.admin_reviewed_at = new Date().toISOString();
  ghiChuObj.teacher_attendance.admin_reviewed_by = reviewerName || 'Admin';
  ghiChuObj.teacher_attendance.admin_review_note = cleanNote || null;

  if (normalizedDecision === 'REJECTED' && closeSessionOnReject && reqRow.action_type === 'checkin') {
    await pool.execute(
      `UPDATE buoi_hoc
       SET is_active = FALSE, trang_thai_diem_danh = 'DaDong', ghi_chu = ?
       WHERE id = ?`,
      [JSON.stringify(ghiChuObj), reqRow.buoi_hoc_id]
    );
  } else {
    await pool.execute('UPDATE buoi_hoc SET ghi_chu = ? WHERE id = ?', [
      JSON.stringify(ghiChuObj),
      reqRow.buoi_hoc_id
    ]);
  }

  // Bắn thông báo Firebase cho Giảng viên
  const targetTeacherId = reqRow.giang_vien_id || reqRow.course_teacher_id;
  if (targetTeacherId) {
    try {
      await fcmService.sendToTeachers([targetTeacherId], {
        tieuDe:
          normalizedDecision === 'APPROVED'
            ? `✅ Admin đã duyệt điểm danh sự cố camera: ${reqRow.ten_mon}`
            : `❌ Admin từ chối điểm danh sự cố camera: ${reqRow.ten_mon}`,
        noiDung:
          normalizedDecision === 'APPROVED'
            ? `Admin ${reviewerName || ''} đã xác nhận hợp lệ cho lần ${reqRow.action_type === 'checkout' ? 'tan ca' : 'mở ca'} lúc ${submittedLabel} (${reqRow.ca_hoc}).`
            : `Admin ${reviewerName || ''} đã từ chối minh chứng ${reqRow.action_type === 'checkout' ? 'tan ca' : 'mở ca'} lúc ${submittedLabel} (${reqRow.ca_hoc}).${cleanNote ? ' Ghi chú: ' + cleanNote : ''}`,
        loaiThongBao:
          normalizedDecision === 'APPROVED'
            ? 'FALLBACK_ATTENDANCE_APPROVED'
            : 'FALLBACK_ATTENDANCE_REJECTED',
        mucDoUuTien: 'URGENT',
        duongDanDieuHuong: `/teacher/schedule?sessionId=${reqRow.buoi_hoc_id}`,
        duLieuPhu: {
          requestId: Number(requestId),
          sessionId: Number(reqRow.buoi_hoc_id),
          decision: normalizedDecision
        },
        nguoiGuiId: reviewerUserId
      });
    } catch (e) {
      console.warn('[reviewFallbackRequest notify teacher]:', e.message);
    }
  }

  return {
    id: Number(requestId),
    loai_doi_tuong: 'teacher',
    decision: normalizedDecision,
    message:
      normalizedDecision === 'APPROVED'
        ? `Đã phê duyệt điểm danh sự cố camera cho GV ${reqRow.ten_giang_vien} và gửi thông báo!`
        : `Đã từ chối minh chứng sự cố camera của GV ${reqRow.ten_giang_vien} và gửi thông báo!`
  };
}

module.exports = {
  ensureFallbackTable,
  submitTeacherFallback,
  submitStudentFallback,
  listFallbackRequests,
  reviewFallbackRequest
};
