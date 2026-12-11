/**
 * Helper chuẩn hóa nghiệp vụ Học kỳ & Khung thời gian (Single Source of Truth)
 * - Chuẩn hóa ngày YYYY-MM-DD theo giờ địa phương (tránh lỗi lệch -1 ngày UTC/GMT+7)
 * - Đảm bảo chỉ có DUY NHẤT 1 học kỳ hiện hành (is_active = 1)
 * - Kiểm tra khung ngày bắt đầu < ngày kết thúc & chống trùng lặp thời gian giữa các học kỳ
 * - Kiểm tra mọi buổi học (buoi_hoc) và ca thi (ca_thi) phải nằm gọn trong khung thời gian học kỳ
 */

function normalizeYmd(dateInput) {
  if (!dateInput) return '';
  if (typeof dateInput === 'string') {
    const trimmed = dateInput.trim();
    // Chuỗi ngày thuần YYYY-MM-DD -> giữ nguyên
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
      return trimmed;
    }
    // Chuỗi ISO có thời gian/timezone (vd: 2025-08-31T17:00:00.000Z từ MySQL DATE) -> parse theo local
    const d = new Date(trimmed);
    if (!Number.isNaN(d.getTime())) {
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return `${y}-${m}-${day}`;
    }
    return '';
  }
  if (dateInput instanceof Date && !Number.isNaN(dateInput.getTime())) {
    const y = dateInput.getFullYear();
    const m = String(dateInput.getMonth() + 1).padStart(2, '0');
    const day = String(dateInput.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }
  return '';
}

function getTodayYmd(now = new Date()) {
  return normalizeYmd(now);
}

function formatYmdToVi(ymd) {
  const clean = normalizeYmd(ymd);
  if (!clean) return '';
  const [y, m, d] = clean.split('-');
  return `${d}/${m}/${y}`;
}

function computeSemesterMeta(semester, now = new Date()) {
  if (!semester) return semester;
  const start = normalizeYmd(semester.ngay_bat_dau);
  const end = normalizeYmd(semester.ngay_ket_thuc);
  const today = getTodayYmd(now);

  let time_status = 'unknown';
  let time_status_label = 'Chưa xác định';
  let is_current_by_date = false;

  if (start && end) {
    if (today < start) {
      time_status = 'upcoming';
      time_status_label = 'Sắp diễn ra';
    } else if (today > end) {
      time_status = 'ended';
      time_status_label = 'Đã kết thúc';
    } else {
      time_status = 'ongoing';
      time_status_label = 'Đang diễn ra';
      is_current_by_date = true;
    }
  }

  return {
    ...semester,
    ngay_bat_dau: start || semester.ngay_bat_dau,
    ngay_ket_thuc: end || semester.ngay_ket_thuc,
    is_active: Boolean(semester.is_active),
    time_status,
    time_status_label,
    is_current_by_date
  };
}

/**
 * Kiểm tra tính hợp lệ ngày bắt đầu/kết thúc và không trùng lặp với học kỳ khác
 */
async function validateSemesterDates(executor, rawStart, rawEnd, excludeId = null) {
  const start = normalizeYmd(rawStart);
  const end = normalizeYmd(rawEnd);

  if (!start || !end) {
    return {
      ok: false,
      message: 'Ngày bắt đầu và Ngày kết thúc không hợp lệ (định dạng chuẩn YYYY-MM-DD).'
    };
  }

  if (start >= end) {
    return {
      ok: false,
      message: `Ngày bắt đầu (${formatYmdToVi(start)}) phải nhỏ hơn Ngày kết thúc (${formatYmdToVi(end)}).`
    };
  }

  let sql = `
    SELECT id, ten_hoc_ky, nam_hoc, ngay_bat_dau, ngay_ket_thuc
    FROM hoc_ky
    WHERE is_deleted = FALSE
      AND ngay_bat_dau <= ?
      AND ngay_ket_thuc >= ?
  `;
  const params = [end, start];
  if (excludeId !== null && excludeId !== undefined) {
    sql += ' AND id != ?';
    params.push(Number(excludeId));
  }

  const [conflicts] = await executor.execute(sql, params);
  if (conflicts.length > 0) {
    const c = conflicts[0];
    return {
      ok: false,
      message: `Khoảng thời gian (${formatYmdToVi(start)} - ${formatYmdToVi(end)}) bị chồng lấn với "${c.ten_hoc_ky} (${c.nam_hoc})" (${formatYmdToVi(c.ngay_bat_dau)} - ${formatYmdToVi(c.ngay_ket_thuc)}). Vui lòng điều chỉnh để các học kỳ không giao nhau.`
    };
  }

  return { ok: true, start, end };
}

/**
 * Kiểm tra khi thu hẹp khung ngày học kỳ xem có buổi học / ca thi nào bị lọt ra ngoài không
 */
async function checkSemesterChildrenOutOfRange(executor, hocKyId, start, end) {
  const [[sessionStats]] = await executor.execute(
    `SELECT COUNT(*) AS cnt,
            MIN(bh.ngay_hoc) AS min_date,
            MAX(bh.ngay_hoc) AS max_date
     FROM buoi_hoc bh
     JOIN lop_hoc_phan lhp ON bh.lop_hoc_phan_id = lhp.id AND lhp.is_deleted = FALSE
     WHERE lhp.hoc_ky_id = ?
       AND bh.is_deleted = FALSE
       AND (DATE(bh.ngay_hoc) < ? OR DATE(bh.ngay_hoc) > ?)`,
    [hocKyId, start, end]
  );

  const [[examStats]] = await executor.execute(
    `SELECT COUNT(*) AS cnt,
            MIN(ct.ngay_thi) AS min_date,
            MAX(ct.ngay_thi) AS max_date
     FROM ca_thi ct
     WHERE ct.hoc_ky_id = ?
       AND ct.is_deleted = FALSE
       AND (DATE(ct.ngay_thi) < ? OR DATE(ct.ngay_thi) > ?)`,
    [hocKyId, start, end]
  );

  const outSessions = Number(sessionStats?.cnt || 0);
  const outExams = Number(examStats?.cnt || 0);

  if (outSessions > 0 || outExams > 0) {
    const details = [];
    if (outSessions > 0) {
      details.push(`${outSessions} buổi học (${formatYmdToVi(sessionStats.min_date)} → ${formatYmdToVi(sessionStats.max_date)})`);
    }
    if (outExams > 0) {
      details.push(`${outExams} ca thi (${formatYmdToVi(examStats.min_date)} → ${formatYmdToVi(examStats.max_date)})`);
    }
    return {
      ok: false,
      outSessions,
      outExams,
      message: `Không thể thu hẹp thời gian học kỳ xuống ${formatYmdToVi(start)} - ${formatYmdToVi(end)} vì hiện còn ${details.join(' và ')} nằm ngoài khung thời gian này. Vui lòng cập nhật lịch học/lịch thi trước.`
    };
  }

  return { ok: true, outSessions: 0, outExams: 0 };
}

/**
 * Kiểm tra một ngày cụ thể (ngay_hoc / ngay_thi) có nằm trong khung thời gian học kỳ hay không
 */
async function assertDateInSemester(executor, hocKyId, rawDate, entityLabel = 'Ngày') {
  const ymd = normalizeYmd(rawDate);
  if (!ymd) {
    return { ok: false, message: `${entityLabel} không hợp lệ.` };
  }

  const [rows] = await executor.execute(
    'SELECT id, ten_hoc_ky, nam_hoc, ngay_bat_dau, ngay_ket_thuc FROM hoc_ky WHERE id = ? AND is_deleted = FALSE',
    [hocKyId]
  );
  if (rows.length === 0) {
    return { ok: false, message: 'Không tìm thấy học kỳ tương ứng hoặc học kỳ đã bị xóa.' };
  }

  const sem = computeSemesterMeta(rows[0]);
  if (sem.ngay_bat_dau && sem.ngay_ket_thuc) {
    if (ymd < sem.ngay_bat_dau || ymd > sem.ngay_ket_thuc) {
      return {
        ok: false,
        semester: sem,
        message: `${entityLabel} (${formatYmdToVi(ymd)}) nằm ngoài khung thời gian của ${sem.ten_hoc_ky} (${sem.nam_hoc}): từ ${formatYmdToVi(sem.ngay_bat_dau)} đến ${formatYmdToVi(sem.ngay_ket_thuc)}.`
      };
    }
  }

  return { ok: true, ymd, semester: sem };
}

/**
 * Kiểm tra ngày buổi học có nằm trong học kỳ của lớp học phần đó không
 */
async function assertCourseDateInSemester(executor, lopHocPhanId, rawDate, entityLabel = 'Ngày học') {
  const [rows] = await executor.execute(
    `SELECT lhp.id, lhp.ma_lhp, lhp.hoc_ky_id
     FROM lop_hoc_phan lhp
     WHERE lhp.id = ? AND lhp.is_deleted = FALSE`,
    [lopHocPhanId]
  );
  if (rows.length === 0) {
    return { ok: false, message: 'Không tìm thấy lớp học phần tương ứng.' };
  }
  return assertDateInSemester(executor, rows[0].hoc_ky_id, rawDate, entityLabel);
}

/**
 * Đảm bảo chỉ có DUY NHẤT 1 học kỳ có is_active = 1 trên toàn hệ thống
 */
async function setSingleActiveSemester(executor, activeSemesterId) {
  await executor.execute(
    'UPDATE hoc_ky SET is_active = FALSE WHERE is_deleted = FALSE AND id != ?',
    [activeSemesterId]
  );
  await executor.execute(
    'UPDATE hoc_ky SET is_active = TRUE WHERE id = ? AND is_deleted = FALSE',
    [activeSemesterId]
  );
}

/**
 * Chuẩn hóa Khóa học (Cohort) từ chuỗi '2023-2027' hoặc 'K23' -> { raw, code, label, startYear, endYear }
 */
function parseCohortMeta(input) {
  const raw = String(input || '').trim();
  if (!raw) {
    return { raw: '', code: '', label: 'Chưa phân khóa', startYear: null, endYear: null };
  }
  const rangeMatch = raw.match(/(\d{4})\s*[-–]\s*(\d{4})/);
  if (rangeMatch) {
    const startYear = parseInt(rangeMatch[1], 10);
    const endYear = parseInt(rangeMatch[2], 10);
    const code = `K${String(startYear).slice(-2)}`;
    const canonical = `${startYear}-${endYear}`;
    return { raw: canonical, code, label: `${code} (${canonical})`, startYear, endYear };
  }
  const kMatch = raw.match(/^[kK]\s*(\d{2})$/);
  if (kMatch) {
    const startYear = 2000 + parseInt(kMatch[1], 10);
    const endYear = startYear + 4;
    const code = `K${kMatch[1]}`;
    const canonical = `${startYear}-${endYear}`;
    return { raw: canonical, code, label: `${code} (${canonical})`, startYear, endYear };
  }
  const yearMatch = raw.match(/(\d{4})/);
  if (yearMatch) {
    const startYear = parseInt(yearMatch[1], 10);
    const endYear = startYear + 4;
    const code = `K${String(startYear).slice(-2)}`;
    const canonical = `${startYear}-${endYear}`;
    return { raw: canonical, code, label: `${code} (${canonical})`, startYear, endYear };
  }
  return { raw, code: raw.toUpperCase(), label: raw, startYear: null, endYear: null };
}

function normalizeCohortInput(input) {
  const meta = parseCohortMeta(input);
  return meta.raw || String(input || '').trim();
}

module.exports = {
  normalizeYmd,
  getTodayYmd,
  getTodayLocalYmd: getTodayYmd,
  formatYmdToVi,
  computeSemesterMeta,
  validateSemesterDates,
  checkSemesterChildrenOutOfRange,
  assertDateInSemester,
  assertCourseDateInSemester,
  setSingleActiveSemester,
  parseCohortMeta,
  normalizeCohortInput
};
