const { pool } = require('../../config/db');
const fcmService = require('../../services/fcmService');
const {
  syncExpiredSchedulesAndExams,
  enrichExamLifecycle
} = require('../../services/scheduleLifecycleService');
const { evaluateExamWindow } = require('../../utils/scheduleTimeHelper');
const { normalizeYmd, assertDateInSemester } = require('../../utils/semesterHelper');

// Ngưỡng tiến độ tối thiểu (%) để môn học được xem là "học gần xong" và được phép tạo lịch thi
const MIN_EXAM_COMPLETION_PCT = 75;

let rescheduleTableEnsured = false;

async function ensureRescheduleHistoryTable() {
  if (rescheduleTableEnsured) return;
  await pool.query(`
    CREATE TABLE IF NOT EXISTS lich_su_doi_lich_thi (
      id INT AUTO_INCREMENT PRIMARY KEY,
      ca_thi_id INT NOT NULL,
      ngay_thi_cu DATE NOT NULL,
      gio_bat_dau_cu TIME NOT NULL,
      gio_ket_thuc_cu TIME NOT NULL,
      phong_thi_cu VARCHAR(100) NULL,
      giang_vien_cu_id INT NULL,
      ngay_thi_moi DATE NOT NULL,
      gio_bat_dau_moi TIME NOT NULL,
      gio_ket_thuc_moi TIME NOT NULL,
      phong_thi_moi VARCHAR(100) NULL,
      giang_vien_moi_id INT NULL,
      ly_do TEXT NOT NULL,
      loai_doi ENUM('single', 'bulk') NOT NULL DEFAULT 'single',
      nguoi_thuc_hien_id INT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_ca_thi_id (ca_thi_id),
      INDEX idx_created_at (created_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  rescheduleTableEnsured = true;
}

function addDaysYmd(ymd, days) {
  if (!ymd) return null;
  const [y, m, d] = String(ymd).slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return null;
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + Number(days || 0));
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

function formatViDate(ymd) {
  if (!ymd) return '';
  const parts = String(ymd).slice(0, 10).split('-');
  if (parts.length !== 3) return String(ymd);
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function timeToMinutes(t) {
  if (!t) return 0;
  const parts = String(t).split(':').map(Number);
  return (parts[0] || 0) * 60 + (parts[1] || 0);
}

/**
 * Tính toán tiến độ học tập của các môn học trong 1 học kỳ để xác định môn nào học gần xong (đủ điều kiện xếp lịch thi)
 */
async function computeSubjectsReadiness(hocKyId = null, monHocId = null) {
  const params = [];
  let lhpSemesterClause = '';
  let examSemesterClause = '';

  if (hocKyId) {
    lhpSemesterClause = 'AND lhp.hoc_ky_id = ?';
    params.push(Number(hocKyId));
  }

  let whereMonClause = 'WHERE mh.is_deleted = FALSE';
  if (monHocId) {
    whereMonClause += ' AND mh.id = ?';
    params.push(Number(monHocId));
  }

  const [classRows] = await pool.query(
    `
    SELECT
      mh.id AS mon_hoc_id,
      mh.ma_mon,
      mh.ten_mon,
      mh.so_tin_chi,
      COALESCE(mh.so_buoi_hoc, 15) AS so_buoi_chuan,
      mh.loai_mon,
      k.ten_khoa,
      lhp.id AS lop_hoc_phan_id,
      lhp.hoc_ky_id,
      lhp.ma_lhp,
      lhp.ten_lhp,
      DATE_FORMAT(lhp.ngay_bat_dau, '%Y-%m-%d') AS lhp_ngay_bat_dau,
      DATE_FORMAT(lhp.ngay_ket_thuc, '%Y-%m-%d') AS lhp_ngay_ket_thuc,
      gv.ho_ten AS ten_giang_vien,
      COUNT(bh.id) AS scheduled_sessions,
      SUM(
        CASE
          WHEN bh.id IS NOT NULL AND (
            bh.ngay_hoc < CURDATE()
            OR (
              bh.ngay_hoc = CURDATE()
              AND (bh.trang_thai_diem_danh = 'DaDong' OR bh.gio_ket_thuc <= CURTIME())
            )
          ) THEN 1
          ELSE 0
        END
      ) AS completed_sessions,
      DATE_FORMAT(MAX(bh.ngay_hoc), '%Y-%m-%d') AS last_session_date,
      DATE_FORMAT(MIN(bh.ngay_hoc), '%Y-%m-%d') AS first_session_date,
      (SELECT COUNT(*) FROM dang_ky_hoc_phan dk WHERE dk.lop_hoc_phan_id = lhp.id) AS student_count
    FROM mon_hoc mh
    LEFT JOIN khoa k ON k.id = mh.khoa_id
    LEFT JOIN lop_hoc_phan lhp ON lhp.mon_hoc_id = mh.id AND lhp.is_deleted = FALSE ${lhpSemesterClause}
    LEFT JOIN \`tk_khoa_&_giang_vien\` gv ON gv.id = lhp.giang_vien_id AND gv.is_deleted = FALSE
    LEFT JOIN buoi_hoc bh ON bh.lop_hoc_phan_id = lhp.id AND bh.is_deleted = FALSE
    ${whereMonClause}
    GROUP BY mh.id, lhp.id
    ORDER BY mh.ten_mon ASC, lhp.id ASC
    `,
    params
  );

  // Đếm số ca thi đã tạo cho từng môn (theo học kỳ nếu có)
  const examParams = [];
  if (hocKyId) {
    examSemesterClause = 'AND hoc_ky_id = ?';
    examParams.push(Number(hocKyId));
  }
  if (monHocId) {
    examSemesterClause += ' AND mon_hoc_id = ?';
    examParams.push(Number(monHocId));
  }
  const [examCountRows] = await pool.query(
    `SELECT mon_hoc_id, COUNT(*) AS exam_count
     FROM ca_thi
     WHERE is_deleted = FALSE ${examSemesterClause}
     GROUP BY mon_hoc_id`,
    examParams
  );
  const examCountMap = new Map(examCountRows.map((r) => [Number(r.mon_hoc_id), Number(r.exam_count || 0)]));

  // Gom nhóm theo mon_hoc_id
  const subjectMap = new Map();
  for (const row of classRows) {
    const mid = Number(row.mon_hoc_id);
    if (!subjectMap.has(mid)) {
      subjectMap.set(mid, {
        mon_hoc_id: mid,
        ma_mon: row.ma_mon,
        ten_mon: row.ten_mon,
        so_tin_chi: Number(row.so_tin_chi || 0),
        so_buoi_chuan: Number(row.so_buoi_chuan || 15),
        loai_mon: row.loai_mon,
        ten_khoa: row.ten_khoa || '',
        existing_exam_count: examCountMap.get(mid) || 0,
        classes: []
      });
    }
    if (row.lop_hoc_phan_id) {
      const scheduled = Number(row.scheduled_sessions || 0);
      const completed = Number(row.completed_sessions || 0);
      const standard = Number(row.so_buoi_chuan || 15);
      const target = Math.max(standard, scheduled, 1);
      const pct = Math.min(100, Math.round((completed / target) * 100));

      subjectMap.get(mid).classes.push({
        lop_hoc_phan_id: Number(row.lop_hoc_phan_id),
        hoc_ky_id: row.hoc_ky_id ? Number(row.hoc_ky_id) : null,
        ma_lhp: row.ma_lhp,
        ten_lhp: row.ten_lhp,
        ten_giang_vien: row.ten_giang_vien || null,
        scheduled_sessions: scheduled,
        completed_sessions: completed,
        target_sessions: target,
        remaining_sessions: Math.max(0, target - completed),
        completion_pct: pct,
        first_session_date: row.first_session_date || row.lhp_ngay_bat_dau || null,
        last_session_date: row.last_session_date || row.lhp_ngay_ket_thuc || null,
        student_count: Number(row.student_count || 0)
      });
    }
  }

  const todayYmd = normalizeYmd(new Date());
  const results = [];

  for (const item of subjectMap.values()) {
    const classCount = item.classes.length;
    const totalScheduled = item.classes.reduce((acc, c) => acc + c.scheduled_sessions, 0);
    const totalCompleted = item.classes.reduce((acc, c) => acc + c.completed_sessions, 0);
    const totalTarget = item.classes.reduce((acc, c) => acc + c.target_sessions, 0);
    const enrolledStudents = item.classes.reduce((acc, c) => acc + c.student_count, 0);

    const completionPct =
      classCount > 0 && totalTarget > 0
        ? Math.min(100, Math.round((totalCompleted / totalTarget) * 100))
        : 0;
    const remainingSessions = Math.max(0, totalTarget - totalCompleted);

    const lastDates = item.classes.map((c) => c.last_session_date).filter(Boolean).sort();
    const lastSessionDate = lastDates.length > 0 ? lastDates[lastDates.length - 1] : null;
    const suggestedExamDate = lastSessionDate
      ? addDaysYmd(lastSessionDate, 1) > todayYmd
        ? addDaysYmd(lastSessionDate, 1)
        : addDaysYmd(todayYmd, 1)
      : addDaysYmd(todayYmd, 1);

    let readinessStatus = 'NOT_STARTED';
    let readinessLabel = classCount === 0 ? 'Chưa mở lớp học phần' : 'Chưa có lịch học';

    if (classCount > 0 && totalScheduled > 0) {
      if (completionPct >= 100) {
        readinessStatus = 'COMPLETED';
        readinessLabel = 'Đã hoàn thành chương trình';
      } else if (completionPct >= MIN_EXAM_COMPLETION_PCT) {
        readinessStatus = 'NEAR_DONE';
        readinessLabel = 'Học gần xong — Đủ điều kiện thi';
      } else {
        readinessStatus = 'IN_PROGRESS';
        readinessLabel = `Đang học (${completionPct}% < ${MIN_EXAM_COMPLETION_PCT}%)`;
      }
    }

    const isEligible = classCount > 0 && totalScheduled > 0 && completionPct >= MIN_EXAM_COMPLETION_PCT;

    results.push({
      ...item,
      class_count: classCount,
      total_scheduled_sessions: totalScheduled,
      total_completed_sessions: totalCompleted,
      total_target_sessions: totalTarget,
      remaining_sessions: remainingSessions,
      enrolled_students: enrolledStudents,
      completion_pct: completionPct,
      min_required_pct: MIN_EXAM_COMPLETION_PCT,
      last_session_date: lastSessionDate,
      suggested_exam_date: suggestedExamDate,
      readiness_status: readinessStatus,
      readiness_label: readinessLabel,
      is_eligible: isEligible
    });
  }

  // Sắp xếp: môn đủ điều kiện lên trước (ưu tiên % cao), tiếp theo là môn đang học, cuối cùng chưa mở lớp
  const orderWeight = { COMPLETED: 0, NEAR_DONE: 1, IN_PROGRESS: 2, NOT_STARTED: 3 };
  results.sort((a, b) => {
    const wa = orderWeight[a.readiness_status] ?? 9;
    const wb = orderWeight[b.readiness_status] ?? 9;
    if (wa !== wb) return wa - wb;
    if (b.completion_pct !== a.completion_pct) return b.completion_pct - a.completion_pct;
    return String(a.ten_mon || '').localeCompare(String(b.ten_mon || ''));
  });

  return results;
}

/**
 * Gửi thông báo FCM khi dời lịch thi tới Thí sinh & Cán bộ coi thi
 */
async function notifyExamRescheduled({ examRow, oldSchedule, newSchedule, reason }) {
  try {
    const tenMon = examRow.ten_mon || 'Học phần';
    const oldText = `${String(oldSchedule.gio_bat_dau).slice(0, 5)}–${String(oldSchedule.gio_ket_thuc).slice(0, 5)} ngày ${formatViDate(oldSchedule.ngay_thi)} (${oldSchedule.phong_thi})`;
    const newText = `${String(newSchedule.gio_bat_dau).slice(0, 5)}–${String(newSchedule.gio_ket_thuc).slice(0, 5)} ngày ${formatViDate(newSchedule.ngay_thi)} (${newSchedule.phong_thi})`;

    // Ưu tiên danh sách thí sinh đã xếp vào ca thi; nếu chưa xếp thì thông báo cho SV học môn này trong học kỳ
    const [assignedSv] = await pool.query(
      'SELECT DISTINCT sinh_vien_id FROM dang_ky_hoc_phan WHERE ca_thi_id = ?',
      [examRow.id]
    );
    let svIds = assignedSv.map((r) => r.sinh_vien_id);

    if (svIds.length === 0) {
      const [courseSv] = await pool.query(
        `SELECT DISTINCT dk.sinh_vien_id
         FROM dang_ky_hoc_phan dk
         JOIN lop_hoc_phan lhp ON dk.lop_hoc_phan_id = lhp.id
         WHERE lhp.mon_hoc_id = ? AND lhp.hoc_ky_id = ? AND lhp.is_deleted = FALSE`,
        [examRow.mon_hoc_id, examRow.hoc_ky_id]
      );
      svIds = courseSv.map((r) => r.sinh_vien_id);
    }

    if (svIds.length > 0) {
      fcmService.sendToStudents(svIds, {
        tieuDe: `🔄 Dời lịch thi môn ${tenMon}`,
        noiDung: `Lịch thi đã dời từ ${oldText} sang ${newText}. Lý do: ${reason}`,
        loaiThongBao: 'EXAM_RESCHEDULED',
        mucDoUuTien: 'HIGH',
        duongDanDieuHuong: '/student/exams',
        duLieuPhu: {
          examId: examRow.id,
          oldDate: oldSchedule.ngay_thi,
          newDate: newSchedule.ngay_thi,
          reason
        }
      });
    }

    const teacherIds = new Set();
    if (oldSchedule.giang_vien_id) teacherIds.add(Number(oldSchedule.giang_vien_id));
    if (newSchedule.giang_vien_id) teacherIds.add(Number(newSchedule.giang_vien_id));

    if (teacherIds.size > 0) {
      fcmService.sendToTeachers(Array.from(teacherIds), {
        tieuDe: `🔄 Điều chỉnh lịch coi thi môn ${tenMon}`,
        noiDung: `Ca thi đã dời từ ${oldText} sang ${newText}. Lý do: ${reason}`,
        loaiThongBao: 'EXAM_RESCHEDULED',
        mucDoUuTien: 'HIGH',
        duongDanDieuHuong: '/teacher/exams',
        duLieuPhu: {
          examId: examRow.id,
          oldDate: oldSchedule.ngay_thi,
          newDate: newSchedule.ngay_thi,
          reason
        }
      });
    }
  } catch (notifyErr) {
    console.warn('[Notification Error in notifyExamRescheduled]:', notifyErr.message);
  }
}

/**
 * Controller Quản lý Thi cử (Admin)
 * Quản lý các bảng: ca_thi, dang_ky_hoc_phan, lich_su_doi_lich_thi
 */
const examController = {
  // Theo dõi tiến độ học phần để biết môn nào học gần xong (đủ điều kiện xếp lịch thi)
  async getSubjectsReadiness(req, res) {
    try {
      const { hoc_ky_id } = req.query;
      const data = await computeSubjectsReadiness(hoc_ky_id || null, null);
      const summary = {
        min_required_pct: MIN_EXAM_COMPLETION_PCT,
        total_subjects: data.length,
        eligible_count: data.filter((d) => d.is_eligible).length,
        completed_count: data.filter((d) => d.readiness_status === 'COMPLETED').length,
        near_done_count: data.filter((d) => d.readiness_status === 'NEAR_DONE').length,
        in_progress_count: data.filter((d) => d.readiness_status === 'IN_PROGRESS').length,
        not_started_count: data.filter((d) => d.readiness_status === 'NOT_STARTED').length
      };
      return res.status(200).json({
        success: true,
        summary,
        data
      });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  // Lấy danh sách ca thi (kèm thông tin đã từng dời lịch nếu có)
  async getAllExams(req, res) {
    try {
      await Promise.all([syncExpiredSchedulesAndExams(), ensureRescheduleHistoryTable()]);
      const query = `
        SELECT 
          ct.*,
          mh.ten_mon, mh.ma_mon,
          hk.ten_hoc_ky, hk.nam_hoc,
          DATE_FORMAT(hk.ngay_bat_dau, '%Y-%m-%d') AS hoc_ky_ngay_bat_dau,
          DATE_FORMAT(hk.ngay_ket_thuc, '%Y-%m-%d') AS hoc_ky_ngay_ket_thuc,
          gv.ho_ten AS ten_giam_thi, gv.ma_gv AS ma_giam_thi,
          (SELECT COUNT(*) FROM dang_ky_hoc_phan dk WHERE dk.ca_thi_id = ct.id) AS total_candidates,
          (SELECT COUNT(*) FROM dang_ky_hoc_phan dk WHERE dk.ca_thi_id = ct.id AND dk.trang_thai_thi = 'checkin') AS checked_in_count,
          (SELECT COUNT(*) FROM lich_su_doi_lich_thi ls WHERE ls.ca_thi_id = ct.id) AS reschedule_count,
          (SELECT DATE_FORMAT(ls.ngay_thi_cu, '%Y-%m-%d') FROM lich_su_doi_lich_thi ls WHERE ls.ca_thi_id = ct.id ORDER BY ls.id DESC LIMIT 1) AS last_old_date,
          (SELECT ls.ly_do FROM lich_su_doi_lich_thi ls WHERE ls.ca_thi_id = ct.id ORDER BY ls.id DESC LIMIT 1) AS last_reschedule_reason
        FROM ca_thi ct
        JOIN mon_hoc mh ON ct.mon_hoc_id = mh.id AND mh.is_deleted = FALSE
        JOIN hoc_ky hk ON ct.hoc_ky_id = hk.id AND hk.is_deleted = FALSE
        LEFT JOIN \`tk_khoa_&_giang_vien\` gv ON ct.giang_vien_id = gv.id AND gv.is_deleted = FALSE
        WHERE ct.is_deleted = FALSE
        ORDER BY ct.ngay_thi DESC, ct.gio_bat_dau DESC
      `;
      const [rows] = await pool.query(query);
      const now = new Date();
      return res.status(200).json({
        success: true,
        data: rows.map((row) => enrichExamLifecycle(row, now))
      });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  // Tạo ca thi mới (có kiểm tra điều kiện môn học đã học gần xong >= 75%)
  async createExam(req, res) {
    try {
      const { mon_hoc_id, hoc_ky_id, giang_vien_id, ngay_thi, gio_bat_dau, gio_ket_thuc, phong_thi } = req.body;
      if (!mon_hoc_id || !hoc_ky_id || !ngay_thi || !gio_bat_dau || !gio_ket_thuc || !phong_thi) {
        return res.status(400).json({ success: false, message: 'Vui lòng điền đủ các trường bắt buộc của ca thi.' });
      }

      if (timeToMinutes(gio_ket_thuc) <= timeToMinutes(gio_bat_dau)) {
        return res.status(400).json({ success: false, message: 'Giờ kết thúc phải lớn hơn giờ bắt đầu.' });
      }

      const formattedExamDate = normalizeYmd(ngay_thi);
      const dateCheck = await assertDateInSemester(pool, hoc_ky_id, formattedExamDate, 'Ngày thi');
      if (!dateCheck.ok) {
        return res.status(400).json({ success: false, message: dateCheck.message });
      }

      // Kiểm tra tiến độ hoàn thành môn học trong học kỳ — chỉ cho tạo lịch thi khi môn đã học gần xong (>= 75%)
      const readinessList = await computeSubjectsReadiness(hoc_ky_id, mon_hoc_id);
      const readiness = readinessList[0];
      if (!readiness) {
        return res.status(404).json({ success: false, message: 'Không tìm thấy môn học được chọn.' });
      }
      if (!readiness.is_eligible) {
        const detailReason =
          readiness.class_count === 0
            ? `Môn "${readiness.ten_mon}" chưa mở lớp học phần nào trong học kỳ này nên chưa thể tạo lịch thi.`
            : readiness.total_scheduled_sessions === 0
              ? `Môn "${readiness.ten_mon}" chưa có buổi học nào được xếp lịch trong học kỳ này.`
              : `Môn "${readiness.ten_mon}" mới hoàn thành ${readiness.total_completed_sessions}/${readiness.total_target_sessions} buổi (${readiness.completion_pct}%). Môn học cần hoàn thành tối thiểu ${MIN_EXAM_COMPLETION_PCT}% tiến độ (học gần xong) mới được phép tạo lịch thi.`;
        return res.status(400).json({
          success: false,
          code: 'SUBJECT_NOT_READY_FOR_EXAM',
          message: detailReason,
          readiness
        });
      }

      const [result] = await pool.execute(
        'INSERT INTO ca_thi (mon_hoc_id, hoc_ky_id, giang_vien_id, ngay_thi, gio_bat_dau, gio_ket_thuc, phong_thi) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [mon_hoc_id, hoc_ky_id, giang_vien_id || null, formattedExamDate, gio_bat_dau, gio_ket_thuc, phong_thi]
      );

      // Tự động bắn thông báo FCM
      try {
        const tenMon = readiness.ten_mon || 'Học phần';

        // Gửi thông báo cho sinh viên học môn này
        const [svRows] = await pool.query(
          `SELECT DISTINCT dk.sinh_vien_id 
           FROM dang_ky_hoc_phan dk
           JOIN lop_hoc_phan lhp ON dk.lop_hoc_phan_id = lhp.id
           WHERE lhp.mon_hoc_id = ? AND lhp.hoc_ky_id = ? AND lhp.is_deleted = FALSE`,
          [mon_hoc_id, hoc_ky_id]
        );
        const svIds = svRows.map((r) => r.sinh_vien_id);
        if (svIds.length > 0) {
          fcmService.sendToStudents(svIds, {
            tieuDe: `📅 Có lịch thi mới môn ${tenMon}`,
            noiDung: `Ca thi bắt đầu lúc ${String(gio_bat_dau).slice(0, 5)} ngày ${formatViDate(formattedExamDate)} tại ${phong_thi}. Vui lòng kiểm tra phòng thi và chuẩn bị nhận diện Face AI.`,
            loaiThongBao: 'EXAM_SCHEDULE',
            mucDoUuTien: 'HIGH',
            duongDanDieuHuong: '/student/exams',
            duLieuPhu: { examId: result.insertId, monHocId: mon_hoc_id }
          });
        }

        // Nếu có phân công cán bộ coi thi, thông báo cho giảng viên
        if (giang_vien_id) {
          fcmService.sendToTeachers([giang_vien_id], {
            tieuDe: `📋 Phân công điểm danh coi thi môn ${tenMon}`,
            noiDung: `Thầy/Cô được phân công coi thi ca thi lúc ${String(gio_bat_dau).slice(0, 5)} ngày ${formatViDate(formattedExamDate)} tại ${phong_thi}.`,
            loaiThongBao: 'EXAM_PROCTOR',
            mucDoUuTien: 'HIGH',
            duongDanDieuHuong: '/teacher/exams',
            duLieuPhu: { examId: result.insertId }
          });
        }
      } catch (notifyErr) {
        console.warn('[Notification Error in createExam]:', notifyErr.message);
      }

      return res.status(201).json({
        success: true,
        message: 'Tạo ca thi thành công!',
        data: { id: result.insertId }
      });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  // Dời lịch thi cho 1 ca thi cụ thể (kèm lý do, lưu lịch sử & gửi thông báo FCM)
  async rescheduleExam(req, res) {
    try {
      await ensureRescheduleHistoryTable();
      const { id } = req.params;
      const { ngay_thi_moi, gio_bat_dau_moi, gio_ket_thuc_moi, phong_thi_moi, giang_vien_id_moi, ly_do } = req.body;

      if (!ngay_thi_moi) {
        return res.status(400).json({ success: false, message: 'Vui lòng chọn ngày thi mới.' });
      }
      const trimmedReason = String(ly_do || '').trim();
      if (trimmedReason.length < 5) {
        return res.status(400).json({ success: false, message: 'Vui lòng nhập lý do dời lịch thi (tối thiểu 5 ký tự).' });
      }

      const [rows] = await pool.query(
        `SELECT ct.*, mh.ten_mon, mh.ma_mon
         FROM ca_thi ct
         JOIN mon_hoc mh ON mh.id = ct.mon_hoc_id
         WHERE ct.id = ? AND ct.is_deleted = FALSE`,
        [id]
      );
      if (rows.length === 0) {
        return res.status(404).json({ success: false, message: 'Không tìm thấy ca thi.' });
      }
      const exam = rows[0];

      const oldDate = normalizeYmd(exam.ngay_thi);
      const newDate = normalizeYmd(ngay_thi_moi);
      const newStart = gio_bat_dau_moi || exam.gio_bat_dau;
      const newEnd = gio_ket_thuc_moi || exam.gio_ket_thuc;
      const newRoom = String(phong_thi_moi || exam.phong_thi || '').trim();
      const newTeacherId =
        typeof giang_vien_id_moi !== 'undefined'
          ? (giang_vien_id_moi ? Number(giang_vien_id_moi) : null)
          : exam.giang_vien_id;

      if (timeToMinutes(newEnd) <= timeToMinutes(newStart)) {
        return res.status(400).json({ success: false, message: 'Giờ kết thúc mới phải lớn hơn giờ bắt đầu mới.' });
      }

      const dateCheck = await assertDateInSemester(pool, exam.hoc_ky_id, newDate, 'Ngày thi mới');
      if (!dateCheck.ok) {
        return res.status(400).json({ success: false, message: dateCheck.message });
      }

      const nothingChanged =
        oldDate === newDate &&
        String(exam.gio_bat_dau).slice(0, 5) === String(newStart).slice(0, 5) &&
        String(exam.gio_ket_thuc).slice(0, 5) === String(newEnd).slice(0, 5) &&
        String(exam.phong_thi || '').trim() === newRoom &&
        Number(exam.giang_vien_id || 0) === Number(newTeacherId || 0);

      if (nothingChanged) {
        return res.status(400).json({ success: false, message: 'Lịch thi mới đang trùng khớp hoàn toàn với lịch thi hiện tại.' });
      }

      await pool.execute(
        `UPDATE ca_thi
         SET ngay_thi = ?, gio_bat_dau = ?, gio_ket_thuc = ?, phong_thi = ?, giang_vien_id = ?
         WHERE id = ?`,
        [newDate, newStart, newEnd, newRoom, newTeacherId, id]
      );

      await pool.execute(
        `INSERT INTO lich_su_doi_lich_thi
          (ca_thi_id, ngay_thi_cu, gio_bat_dau_cu, gio_ket_thuc_cu, phong_thi_cu, giang_vien_cu_id,
           ngay_thi_moi, gio_bat_dau_moi, gio_ket_thuc_moi, phong_thi_moi, giang_vien_moi_id,
           ly_do, loai_doi, nguoi_thuc_hien_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'single', ?)`,
        [
          id,
          oldDate,
          exam.gio_bat_dau,
          exam.gio_ket_thuc,
          exam.phong_thi,
          exam.giang_vien_id || null,
          newDate,
          newStart,
          newEnd,
          newRoom,
          newTeacherId || null,
          trimmedReason,
          req.user?.id || null
        ]
      );

      await notifyExamRescheduled({
        examRow: exam,
        oldSchedule: {
          ngay_thi: oldDate,
          gio_bat_dau: exam.gio_bat_dau,
          gio_ket_thuc: exam.gio_ket_thuc,
          phong_thi: exam.phong_thi,
          giang_vien_id: exam.giang_vien_id
        },
        newSchedule: {
          ngay_thi: newDate,
          gio_bat_dau: newStart,
          gio_ket_thuc: newEnd,
          phong_thi: newRoom,
          giang_vien_id: newTeacherId
        },
        reason: trimmedReason
      });

      return res.status(200).json({
        success: true,
        message: `Đã dời lịch thi "${exam.ten_mon}" từ ${formatViDate(oldDate)} sang ${formatViDate(newDate)} và gửi thông báo tự động!`
      });
    } catch (error) {
      return res.status(500).json({ success: false, message: 'Lỗi dời lịch thi: ' + error.message });
    }
  },

  // Dời hàng loạt nhiều ca thi hoặc toàn bộ ca thi của một ngày sang ngày khác / cộng thêm N ngày
  async bulkRescheduleExams(req, res) {
    try {
      await ensureRescheduleHistoryTable();
      const { exam_ids, from_date, to_date, shift_days, ly_do, hoc_ky_id } = req.body;

      const trimmedReason = String(ly_do || '').trim();
      if (trimmedReason.length < 5) {
        return res.status(400).json({ success: false, message: 'Vui lòng nhập lý do dời lịch thi (tối thiểu 5 ký tự).' });
      }

      const hasExplicitIds = Array.isArray(exam_ids) && exam_ids.length > 0;
      const normalizedFrom = from_date ? normalizeYmd(from_date) : null;
      const normalizedTo = to_date ? normalizeYmd(to_date) : null;
      const shiftNum = shift_days !== undefined && shift_days !== null && shift_days !== '' ? Number(shift_days) : null;

      if (!hasExplicitIds && !normalizedFrom) {
        return res.status(400).json({ success: false, message: 'Vui lòng chọn ngày thi cần dời hoặc danh sách ca thi.' });
      }
      if (!normalizedTo && (!shiftNum || Number.isNaN(shiftNum) || shiftNum === 0)) {
        return res.status(400).json({ success: false, message: 'Vui lòng chọn ngày thi mới hoặc số ngày cần dời (khác 0).' });
      }

      let query = `
        SELECT ct.*, mh.ten_mon, mh.ma_mon
        FROM ca_thi ct
        JOIN mon_hoc mh ON mh.id = ct.mon_hoc_id
        WHERE ct.is_deleted = FALSE
      `;
      const queryParams = [];
      if (hasExplicitIds) {
        const cleanIds = exam_ids.map(Number).filter((n) => Number.isFinite(n) && n > 0);
        if (cleanIds.length === 0) {
          return res.status(400).json({ success: false, message: 'Danh sách ca thi không hợp lệ.' });
        }
        query += ` AND ct.id IN (${cleanIds.map(() => '?').join(',')})`;
        queryParams.push(...cleanIds);
      } else {
        query += ' AND DATE(ct.ngay_thi) = ?';
        queryParams.push(normalizedFrom);
        if (hoc_ky_id && hoc_ky_id !== 'all') {
          query += ' AND ct.hoc_ky_id = ?';
          queryParams.push(Number(hoc_ky_id));
        }
      }

      const [targetExams] = await pool.query(query, queryParams);
      if (targetExams.length === 0) {
        return res.status(404).json({ success: false, message: 'Không tìm thấy ca thi nào phù hợp để dời lịch.' });
      }

      // Kiểm tra trước tất cả ngày thi mới có hợp lệ trong học kỳ hay không
      const plannedMoves = [];
      for (const ex of targetExams) {
        const oldDate = normalizeYmd(ex.ngay_thi);
        const newDate = normalizedTo || addDaysYmd(oldDate, shiftNum);
        if (!newDate || newDate === oldDate) {
          return res.status(400).json({
            success: false,
            message: `Ca thi "${ex.ten_mon}" (${formatViDate(oldDate)}) có ngày mới trùng với ngày cũ.`
          });
        }
        const dateCheck = await assertDateInSemester(pool, ex.hoc_ky_id, newDate, `Ngày thi mới của môn ${ex.ten_mon}`);
        if (!dateCheck.ok) {
          return res.status(400).json({ success: false, message: dateCheck.message });
        }
        plannedMoves.push({ exam: ex, oldDate, newDate });
      }

      const conn = await pool.getConnection();
      try {
        await conn.beginTransaction();
        for (const move of plannedMoves) {
          await conn.execute('UPDATE ca_thi SET ngay_thi = ? WHERE id = ?', [move.newDate, move.exam.id]);
          await conn.execute(
            `INSERT INTO lich_su_doi_lich_thi
              (ca_thi_id, ngay_thi_cu, gio_bat_dau_cu, gio_ket_thuc_cu, phong_thi_cu, giang_vien_cu_id,
               ngay_thi_moi, gio_bat_dau_moi, gio_ket_thuc_moi, phong_thi_moi, giang_vien_moi_id,
               ly_do, loai_doi, nguoi_thuc_hien_id)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'bulk', ?)`,
            [
              move.exam.id,
              move.oldDate,
              move.exam.gio_bat_dau,
              move.exam.gio_ket_thuc,
              move.exam.phong_thi,
              move.exam.giang_vien_id || null,
              move.newDate,
              move.exam.gio_bat_dau,
              move.exam.gio_ket_thuc,
              move.exam.phong_thi,
              move.exam.giang_vien_id || null,
              trimmedReason,
              req.user?.id || null
            ]
          );
        }
        await conn.commit();
      } catch (txErr) {
        await conn.rollback();
        throw txErr;
      } finally {
        conn.release();
      }

      // Gửi thông báo bất đồng bộ tới từng ca thi đã dời
      for (const move of plannedMoves) {
        await notifyExamRescheduled({
          examRow: move.exam,
          oldSchedule: {
            ngay_thi: move.oldDate,
            gio_bat_dau: move.exam.gio_bat_dau,
            gio_ket_thuc: move.exam.gio_ket_thuc,
            phong_thi: move.exam.phong_thi,
            giang_vien_id: move.exam.giang_vien_id
          },
          newSchedule: {
            ngay_thi: move.newDate,
            gio_bat_dau: move.exam.gio_bat_dau,
            gio_ket_thuc: move.exam.gio_ket_thuc,
            phong_thi: move.exam.phong_thi,
            giang_vien_id: move.exam.giang_vien_id
          },
          reason: trimmedReason
        });
      }

      return res.status(200).json({
        success: true,
        count: plannedMoves.length,
        message: `Đã dời lịch thành công ${plannedMoves.length} ca thi và tự động thông báo tới thí sinh & cán bộ coi thi!`
      });
    } catch (error) {
      return res.status(500).json({ success: false, message: 'Lỗi dời lịch hàng loạt: ' + error.message });
    }
  },

  // Lấy lịch sử dời lịch thi của 1 ca thi
  async getExamRescheduleHistory(req, res) {
    try {
      await ensureRescheduleHistoryTable();
      const { id } = req.params;
      const [rows] = await pool.query(
        `SELECT
           ls.id,
           ls.ca_thi_id,
           DATE_FORMAT(ls.ngay_thi_cu, '%Y-%m-%d') AS ngay_thi_cu,
           ls.gio_bat_dau_cu,
           ls.gio_ket_thuc_cu,
           ls.phong_thi_cu,
           DATE_FORMAT(ls.ngay_thi_moi, '%Y-%m-%d') AS ngay_thi_moi,
           ls.gio_bat_dau_moi,
           ls.gio_ket_thuc_moi,
           ls.phong_thi_moi,
           ls.ly_do,
           ls.loai_doi,
           ls.created_at,
           u.username AS nguoi_thuc_hien
         FROM lich_su_doi_lich_thi ls
         LEFT JOIN users u ON u.id = ls.nguoi_thuc_hien_id
         WHERE ls.ca_thi_id = ?
         ORDER BY ls.id DESC`,
        [id]
      );
      return res.status(200).json({ success: true, data: rows });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  // Lấy danh sách thí sinh trong ca thi
  async getExamCandidates(req, res) {
    try {
      const { examId } = req.params;
      const query = `
        SELECT 
          dk.id, dk.ca_thi_id, dk.sinh_vien_id, dk.so_bao_danh, dk.vi_tri_ngoi,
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
      const [rows] = await pool.execute(query, [examId]);
      return res.status(200).json({ success: true, data: rows });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  // Gán thí sinh vào ca thi
  async assignCandidate(req, res) {
    try {
      const { examId } = req.params;
      const { sinh_vien_id, so_bao_danh, vi_tri_ngoi } = req.body;

      if (!sinh_vien_id || !so_bao_danh) {
        return res.status(400).json({ success: false, message: 'Vui lòng cung cấp sinh viên và số báo danh.' });
      }

      await pool.execute(
        `UPDATE dang_ky_hoc_phan 
         SET ca_thi_id = ?, so_bao_danh = ?, vi_tri_ngoi = ?
         WHERE sinh_vien_id = ? AND (ca_thi_id = ? OR ca_thi_id IS NULL)
         LIMIT 1`,
        [examId, so_bao_danh, vi_tri_ngoi || null, sinh_vien_id, examId]
      );

      return res.status(200).json({
        success: true,
        message: 'Đã xếp sinh viên vào ca thi thành công!'
      });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  // Đóng/Mở cổng check-in phòng thi
  async toggleExamActive(req, res) {
    try {
      const { id } = req.params;
      const [rows] = await pool.execute('SELECT is_active, ngay_thi, gio_bat_dau, gio_ket_thuc FROM ca_thi WHERE id = ?', [id]);
      if (rows.length === 0) return res.status(404).json({ success: false, message: 'Ca thi không tồn tại.' });

      const newStatus = !rows[0].is_active;
      if (newStatus) {
        const w = evaluateExamWindow(rows[0].ngay_thi, rows[0].gio_bat_dau, rows[0].gio_ket_thuc, new Date(), 30);
        if (w.is_expired) {
          return res.status(400).json({
            success: false,
            message: 'Ca thi này đã hết giờ kết thúc theo thời gian thực, không thể mở lại cổng check-in. Nếu cần tổ chức lại, hãy dùng tính năng Dời lịch thi.'
          });
        }
      }

      await pool.execute('UPDATE ca_thi SET is_active = ? WHERE id = ?', [newStatus, id]);

      return res.status(200).json({
        success: true,
        message: `Đã ${newStatus ? 'mở' : 'đóng'} cổng check-in ca thi thành công!`,
        is_active: newStatus
      });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  // Cập nhật ca thi
  async updateExam(req, res) {
    try {
      const { id } = req.params;
      const { mon_hoc_id, hoc_ky_id, giang_vien_id, ngay_thi, gio_bat_dau, gio_ket_thuc, phong_thi, is_active } = req.body;
      if (!mon_hoc_id || !hoc_ky_id || !ngay_thi || !gio_bat_dau || !gio_ket_thuc || !phong_thi) {
        return res.status(400).json({ success: false, message: 'Vui lòng điền đủ các trường bắt buộc của ca thi.' });
      }

      const formattedDate = normalizeYmd(ngay_thi);
      const dateCheck = await assertDateInSemester(pool, hoc_ky_id, formattedDate, 'Ngày thi');
      if (!dateCheck.ok) {
        return res.status(400).json({ success: false, message: dateCheck.message });
      }

      await pool.execute(
        'UPDATE ca_thi SET mon_hoc_id = ?, hoc_ky_id = ?, giang_vien_id = ?, ngay_thi = ?, gio_bat_dau = ?, gio_ket_thuc = ?, phong_thi = ?, is_active = ? WHERE id = ?',
        [mon_hoc_id, hoc_ky_id, giang_vien_id || null, formattedDate, gio_bat_dau, gio_ket_thuc, phong_thi, typeof is_active !== 'undefined' ? (is_active ? 1 : 0) : 1, id]
      );

      return res.status(200).json({ success: true, message: 'Cập nhật ca thi thành công!' });
    } catch (error) {
      return res.status(500).json({ success: false, message: 'Lỗi cập nhật ca thi: ' + error.message });
    }
  },

  // Xóa mềm ca thi
  async deleteExam(req, res) {
    try {
      const { id } = req.params;
      await pool.execute('UPDATE ca_thi SET is_deleted = TRUE, is_active = FALSE WHERE id = ?', [id]);
      return res.status(200).json({ success: true, message: 'Xóa ca thi thành công!' });
    } catch (error) {
      return res.status(500).json({ success: false, message: 'Lỗi xóa ca thi: ' + error.message });
    }
  }
};

module.exports = examController;
