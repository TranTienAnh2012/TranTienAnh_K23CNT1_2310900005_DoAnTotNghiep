const { pool } = require('../config/db');
const { normalizeYmd, getTodayYmd, formatYmdToVi } = require('./semesterHelper');

let courseDateColumnsReady = false;

/**
 * Đảm bảo bảng lop_hoc_phan có cột ngay_bat_dau và ngay_ket_thuc (tự động migrate & backfill an toàn)
 */
async function ensureCourseDateColumns() {
  if (courseDateColumnsReady) return true;

  try {
    const [cols] = await pool.query("SHOW COLUMNS FROM lop_hoc_phan LIKE 'ngay_bat_dau'");
    if (cols.length === 0) {
      await pool.query('ALTER TABLE lop_hoc_phan ADD COLUMN ngay_bat_dau DATE NULL AFTER nam_hoc');
    }

    const [colsEnd] = await pool.query("SHOW COLUMNS FROM lop_hoc_phan LIKE 'ngay_ket_thuc'");
    if (colsEnd.length === 0) {
      await pool.query('ALTER TABLE lop_hoc_phan ADD COLUMN ngay_ket_thuc DATE NULL AFTER ngay_bat_dau');
    }

    // Backfill các LHP chưa có ngay_bat_dau / ngay_ket_thuc theo khoảng học kỳ hoặc lịch buổi học thực tế
    await pool.query(`
      UPDATE lop_hoc_phan lhp
      JOIN hoc_ky hk ON lhp.hoc_ky_id = hk.id
      LEFT JOIN (
        SELECT lop_hoc_phan_id, MIN(DATE(ngay_hoc)) AS min_ngay, MAX(DATE(ngay_hoc)) AS max_ngay
        FROM buoi_hoc
        WHERE is_deleted = FALSE
        GROUP BY lop_hoc_phan_id
      ) bh_range ON bh_range.lop_hoc_phan_id = lhp.id
      SET
        lhp.ngay_bat_dau = COALESCE(lhp.ngay_bat_dau, bh_range.min_ngay, hk.ngay_bat_dau),
        lhp.ngay_ket_thuc = COALESCE(lhp.ngay_ket_thuc, GREATEST(COALESCE(bh_range.max_ngay, hk.ngay_ket_thuc), COALESCE(lhp.ngay_bat_dau, bh_range.min_ngay, hk.ngay_bat_dau)))
      WHERE lhp.ngay_bat_dau IS NULL OR lhp.ngay_ket_thuc IS NULL
    `);

    courseDateColumnsReady = true;
    return true;
  } catch (err) {
    console.warn('[courseCompletionHelper.ensureCourseDateColumns]', err.message);
    return false;
  }
}

/**
 * Xác định một Lớp học phần đã đủ điều kiện xét/công nhận hoàn thành tín chỉ hay chưa:
 * Nghiệp vụ đại học chuẩn:
 *  - Đã công bố hoặc khóa bảng điểm (trang_thai_nhap_diem IN ('DaCongBo', 'DaKhoa')) -> CHẮC CHẮN ĐƯỢC TÍNH TÍN CHỈ
 *  - Hoặc đã qua ngày kết thúc lớp học phần (today >= ngay_ket_thuc) VÀ có kết quả tổng kết
 */
function evaluateCourseCompletion(row = {}, todayYmd = getTodayYmd()) {
  const startYmd = normalizeYmd(row.ngay_bat_dau || row.lhp_ngay_bat_dau || row.hoc_ky_ngay_bat_dau);
  const endYmd = normalizeYmd(row.ngay_ket_thuc || row.lhp_ngay_ket_thuc || row.hoc_ky_ngay_ket_thuc);
  const gradeStatus = row.trang_thai_nhap_diem || 'ChuaNhap';
  const isGradeFinalized = gradeStatus === 'DaCongBo' || gradeStatus === 'DaKhoa';

  const isNotStarted = Boolean(startYmd && todayYmd < startYmd && !isGradeFinalized);
  const isTimeEnded = Boolean(endYmd && todayYmd > endYmd);
  const isEndingTodayOrPast = Boolean(endYmd && todayYmd >= endYmd);
  const isCourseCompleted = isGradeFinalized || isTimeEnded;

  // Điều kiện tính hoàn thành tín chỉ: Đã chốt/công bố điểm HOẶC đã kết thúc thời gian học phần
  const isCreditEligible = isGradeFinalized || isEndingTodayOrPast;

  let statusCode = 'ongoing';
  let statusLabel = 'Đang học';

  if (isGradeFinalized) {
    statusCode = 'completed_graded';
    statusLabel = 'Hoàn thành (Đã tính tín chỉ)';
  } else if (isNotStarted) {
    statusCode = 'upcoming';
    statusLabel = 'Chưa bắt đầu';
  } else if (isTimeEnded) {
    statusCode = 'ended_pending_grade';
    statusLabel = 'Đã kết thúc (Chờ chốt điểm)';
  } else {
    statusCode = 'ongoing';
    statusLabel = 'Đang học';
  }

  return {
    ngay_bat_dau: startYmd,
    ngay_ket_thuc: endYmd,
    is_grade_finalized: isGradeFinalized,
    is_time_ended: isTimeEnded,
    is_course_completed: isCourseCompleted,
    is_credit_eligible: isCreditEligible,
    course_completion_status: statusCode,
    course_completion_label: statusLabel,
    thoi_gian_label:
      startYmd && endYmd ? `${formatYmdToVi(startYmd)} - ${formatYmdToVi(endYmd)}` : 'Chưa thiết lập'
  };
}

/**
 * Kiểm tra kết quả hoàn thành tín chỉ của 1 sinh viên đối với 1 lớp học phần
 */
function isStudentCourseCreditCompleted(row = {}, todayYmd = getTodayYmd()) {
  const completion = evaluateCourseCompletion(row, todayYmd);
  const isPassed = row.ket_qua === 'Dat';
  return Boolean(isPassed && completion.is_credit_eligible);
}

/**
 * Kiểm tra hợp lệ khoảng ngày bắt đầu / kết thúc của LHP so với Học kỳ chứa nó
 */
function validateCourseDateRange(rawStart, rawEnd, semesterRow) {
  const semStart = normalizeYmd(semesterRow?.ngay_bat_dau);
  const semEnd = normalizeYmd(semesterRow?.ngay_ket_thuc);

  const startYmd = normalizeYmd(rawStart) || semStart;
  const endYmd = normalizeYmd(rawEnd) || semEnd;

  if (!startYmd || !endYmd) {
    return {
      ok: false,
      message: 'Vui lòng nhập đầy đủ Ngày bắt đầu và Ngày kết thúc cho lớp học phần.'
    };
  }
  if (startYmd > endYmd) {
    return {
      ok: false,
      message: `Ngày bắt đầu lớp học phần (${formatYmdToVi(startYmd)}) không được lớn hơn ngày kết thúc (${formatYmdToVi(endYmd)}).`
    };
  }
  if (semStart && semEnd && (startYmd < semStart || endYmd > semEnd)) {
    return {
      ok: false,
      message: `Thời gian lớp học phần (${formatYmdToVi(startYmd)} → ${formatYmdToVi(endYmd)}) phải nằm trong thời gian của ${semesterRow.ten_hoc_ky} (${semesterRow.nam_hoc}: ${formatYmdToVi(semStart)} → ${formatYmdToVi(semEnd)}).`
    };
  }

  return { ok: true, ngay_bat_dau: startYmd, ngay_ket_thuc: endYmd };
}

module.exports = {
  ensureCourseDateColumns,
  evaluateCourseCompletion,
  isStudentCourseCreditCompleted,
  validateCourseDateRange
};
