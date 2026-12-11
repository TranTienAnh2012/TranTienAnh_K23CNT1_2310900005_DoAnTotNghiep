/**
 * Tiện ích chuẩn hóa ngày & học kỳ phía Frontend (tránh lệch múi giờ UTC -1 ngày ở GMT+7)
 */

export function toLocalYmd(dateInput) {
  if (!dateInput) return '';
  if (typeof dateInput === 'string') {
    const trimmed = dateInput.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
      return trimmed;
    }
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

export function getTodayLocalYmd() {
  return toLocalYmd(new Date());
}

export function formatYmdVi(dateInput) {
  const ymd = toLocalYmd(dateInput);
  if (!ymd) return '---';
  const [y, m, d] = ymd.split('-');
  return `${d}/${m}/${y}`;
}

export function getSemesterTimeMeta(semester) {
  if (!semester) {
    return { status: 'unknown', label: 'Chưa xác định', isCurrentByDate: false };
  }
  const start = toLocalYmd(semester.ngay_bat_dau);
  const end = toLocalYmd(semester.ngay_ket_thuc);
  const today = getTodayLocalYmd();

  if (start && end) {
    if (today < start) {
      return { status: 'upcoming', label: 'Sắp diễn ra', isCurrentByDate: false, start, end };
    }
    if (today > end) {
      return { status: 'ended', label: 'Đã kết thúc', isCurrentByDate: false, start, end };
    }
    return { status: 'ongoing', label: 'Đang diễn ra', isCurrentByDate: true, start, end };
  }
  return { status: 'unknown', label: 'Chưa xác định', isCurrentByDate: false, start, end };
}

export function formatSemesterOptionLabel(semester, { includeDateRange = true } = {}) {
  if (!semester) return '';
  const base = `${semester.ten_hoc_ky} (${semester.nam_hoc})`;
  const start = toLocalYmd(semester.ngay_bat_dau);
  const end = toLocalYmd(semester.ngay_ket_thuc);
  const datePart = includeDateRange && start && end ? ` • ${formatYmdVi(start)} - ${formatYmdVi(end)}` : '';
  const activePart = semester.is_active ? ' • Hiện tại' : '';
  return `${base}${datePart}${activePart}`;
}

export function findActiveSemester(semesters = []) {
  if (!Array.isArray(semesters) || semesters.length === 0) return null;
  const active = semesters.find((s) => Boolean(s.is_active));
  if (active) return active;
  const ongoing = semesters.find((s) => getSemesterTimeMeta(s).isCurrentByDate);
  if (ongoing) return ongoing;
  return semesters[0];
}

/**
 * Tính weekOffset (số tuần chênh lệch so với tuần hiện tại) cho một ngày YYYY-MM-DD
 */
export function computeWeekOffsetForDate(targetYmd) {
  const clean = toLocalYmd(targetYmd);
  if (!clean) return 0;
  const [ty, tm, td] = clean.split('-').map(Number);
  const target = new Date(ty, tm - 1, td);
  const getMonday = (dt) => {
    const c = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate());
    const day = c.getDay();
    const diff = c.getDate() - day + (day === 0 ? -6 : 1);
    return new Date(c.getFullYear(), c.getMonth(), diff);
  };
  const targetMon = getMonday(target);
  const currentMon = getMonday(new Date());
  const diffDays = Math.round((targetMon.getTime() - currentMon.getTime()) / (24 * 60 * 60 * 1000));
  return Math.round(diffDays / 7);
}

/**
 * Chuẩn hóa Khóa học (VD: '2023-2027' -> { raw: '2023-2027', code: 'K23', label: 'K23 (2023-2027)' })
 */
export function parseCohortMeta(input) {
  const raw = String(input || '').trim();
  if (!raw) return { raw: '', code: '', label: 'Chưa phân khóa', startYear: null, endYear: null };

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
  return { raw, code: raw.toUpperCase(), label: raw, startYear: null, endYear: null };
}

export const COHORT_PRESETS = [
  { value: '2022-2026', label: 'K22 (2022-2026)' },
  { value: '2023-2027', label: 'K23 (2023-2027)' },
  { value: '2024-2028', label: 'K24 (2024-2028)' },
  { value: '2025-2029', label: 'K25 (2025-2029)' },
  { value: '2026-2030', label: 'K26 (2026-2030)' },
  { value: '2027-2031', label: 'K27 (2027-2031)' }
];
