/**
 * DOMAIN LAYER — Quy chế tính điểm & học lực chuẩn Đại học Nguyễn Trãi (NTU)
 *
 * Nguyên lý SOLID áp dụng:
 * - SRP (Single Responsibility): 100% logic nghiệp vụ thuần túy, KHÔNG phụ thuộc DB hay HTTP.
 * - OCP (Open/Closed): Mốc quy đổi điểm & xếp loại được cấu hình hóa (Strategy/Table),
 *   có thể mở rộng quy chế mới bằng cách truyền cấu hình mà không sửa lõi tính toán.
 * - DIP (Dependency Inversion): Không phụ thuộc trực tiếp vào tầng hạ tầng; nhận hàm kiểm tra
 *   hoàn thành lớp học phần qua tham số mặc định có thể tiêm (inject) khi test.
 */

const NTU_GRADING_SCALE = Object.freeze([
  { min: 9.0, he4: 4.0, letter: 'A+', passed: true },
  { min: 8.5, he4: 3.7, letter: 'A', passed: true },
  { min: 8.0, he4: 3.5, letter: 'B+', passed: true },
  { min: 7.0, he4: 3.0, letter: 'B', passed: true },
  { min: 6.5, he4: 2.5, letter: 'C+', passed: true },
  { min: 5.5, he4: 2.0, letter: 'C', passed: true },
  { min: 5.0, he4: 1.5, letter: 'D+', passed: true },
  { min: 4.0, he4: 1.0, letter: 'D', passed: true },
  { min: 0.0, he4: 0.0, letter: 'F', passed: false }
]);

const RANK_THRESHOLDS_HE4 = Object.freeze([
  { min: 3.6, label: 'Xuất sắc', code: 'XuatSac' },
  { min: 3.2, label: 'Giỏi', code: 'Gioi' },
  { min: 2.5, label: 'Khá', code: 'Kha' },
  { min: 2.0, label: 'Trung bình', code: 'TrungBinh' },
  { min: 1.0, label: 'Yếu', code: 'Yeu' },
  { min: -Infinity, label: 'Kém', code: 'Kem' }
]);

const RANK_THRESHOLDS_HE10 = Object.freeze([
  { min: 9.0, label: 'Xuất sắc', code: 'XuatSac' },
  { min: 8.0, label: 'Giỏi', code: 'Gioi' },
  { min: 7.0, label: 'Khá', code: 'Kha' },
  { min: 5.0, label: 'Trung bình', code: 'TrungBinh' },
  { min: 4.0, label: 'Yếu', code: 'Yeu' },
  { min: -Infinity, label: 'Kém', code: 'Kem' }
]);

const NON_GPA_CODE_REGEX = /^(MILED|PHED|GDQP|GDTC|PET|CDR)/;
const NON_GPA_KEYWORDS = Object.freeze([
  'quốc phòng',
  'thể chất',
  'chuẩn đầu ra',
  'chứng chỉ'
]);

const PUBLISHED_GRADE_STATUSES = Object.freeze(['DaCongBo', 'DaKhoa']);

function isBannedExamCondition(dieuKienDuThi) {
  const norm = String(dieuKienDuThi || '').trim().toLowerCase();
  return norm === 'cam_thi' || norm === 'camthi';
}

function isGradePublished(status) {
  return PUBLISHED_GRADE_STATUSES.includes(status);
}

/**
 * Kiểm tra học phần có thuộc nhóm KHÔNG TÍNH TBC (GDQP, GDTC, chứng chỉ đầu ra...)
 */
function isNonGpaCourse(row = {}) {
  if (row.khong_tinh_tbc === 1 || row.khong_tinh_tbc === true || row.khong_tinh_tbc === '1') {
    return true;
  }
  const code = String(row.ma_mon || '').trim().toUpperCase();
  const name = String(row.ten_mon || '').trim().toLowerCase();
  if (NON_GPA_CODE_REGEX.test(code)) return true;
  return NON_GPA_KEYWORDS.some((kw) => name.includes(kw));
}

/**
 * Quy đổi điểm Hệ 10 sang Hệ 4 & Điểm chữ theo bảng quy chế (mặc định: NTU_GRADING_SCALE)
 */
function convertHe10ToScale(diemHe10Raw, options = {}) {
  const { isFailedExam = false, scale = NTU_GRADING_SCALE } = options;

  if (diemHe10Raw === null || diemHe10Raw === undefined || Number.isNaN(Number(diemHe10Raw))) {
    return {
      diem_tong_ket_he10: null,
      diem_tong_ket_he4: null,
      diem_chu: null,
      ket_qua: 'ChuaXet'
    };
  }

  const diemHe10 = Math.round(Math.max(0, Math.min(10, Number(diemHe10Raw))) * 10) / 10;

  if (isFailedExam || diemHe10 < 4.0) {
    return {
      diem_tong_ket_he10: diemHe10,
      diem_tong_ket_he4: 0.0,
      diem_chu: 'F',
      ket_qua: 'KhongDat'
    };
  }

  const bracket = scale.find((b) => diemHe10 >= b.min) || scale[scale.length - 1];
  return {
    diem_tong_ket_he10: diemHe10,
    diem_tong_ket_he4: bracket.he4,
    diem_chu: bracket.letter,
    ket_qua: bracket.passed ? 'Dat' : 'KhongDat'
  };
}

function convertHe10ToNtuScale(diemHe10Raw, isFailedExam = false) {
  return convertHe10ToScale(diemHe10Raw, { isFailedExam, scale: NTU_GRADING_SCALE });
}

function classifyRank(score, thresholds = RANK_THRESHOLDS_HE4) {
  if (score === null || score === undefined || Number.isNaN(Number(score))) {
    return { label: 'Đang học', code: 'TrungBinh' };
  }
  const s = Number(score);
  return thresholds.find((t) => s >= t.min) || thresholds[thresholds.length - 1];
}

function classifyRankHe4(score) {
  return classifyRank(score, RANK_THRESHOLDS_HE4).label;
}

function classifyRankHe4Code(score) {
  return classifyRank(score, RANK_THRESHOLDS_HE4).code;
}

function classifyRankHe10(score) {
  return classifyRank(score, RANK_THRESHOLDS_HE10).label;
}

/**
 * Tính điểm học phần từ 3 đầu điểm thành phần (CC, GK, CK) theo trọng số
 */
function calculateGrades(
  diemCC,
  diemGK,
  diemCK,
  tyLeCC = 0.1,
  tyLeGK = 0.3,
  tyLeCK = 0.6,
  dieuKienDuThi = 'du_dieu_kien',
  scale = NTU_GRADING_SCALE
) {
  if (isBannedExamCondition(dieuKienDuThi)) {
    return {
      diem_tong_ket_he10: 0,
      diem_tong_ket_he4: 0,
      diem_chu: 'F',
      ket_qua: 'KhongDat',
      ghi_chu: 'Cấm thi do vắng quá số tiết quy định'
    };
  }

  const hasCC = diemCC !== null && diemCC !== undefined && !Number.isNaN(Number(diemCC));
  const hasGK = diemGK !== null && diemGK !== undefined && !Number.isNaN(Number(diemGK));
  const hasCK = diemCK !== null && diemCK !== undefined && !Number.isNaN(Number(diemCK));

  if (!hasCC || !hasGK || !hasCK) {
    return {
      diem_tong_ket_he10: null,
      diem_tong_ket_he4: null,
      diem_chu: null,
      ket_qua: 'ChuaXet',
      ghi_chu: 'Chưa đủ điểm các thành phần'
    };
  }

  const cc = Math.max(0, Math.min(10, parseFloat(diemCC)));
  const gk = Math.max(0, Math.min(10, parseFloat(diemGK)));
  const ck = Math.max(0, Math.min(10, parseFloat(diemCK)));

  const sumWeights = Number(tyLeCC) + Number(tyLeGK) + Number(tyLeCK);
  const wCC = sumWeights > 0 ? Number(tyLeCC) / sumWeights : 0.1;
  const wGK = sumWeights > 0 ? Number(tyLeGK) / sumWeights : 0.3;
  const wCK = sumWeights > 0 ? Number(tyLeCK) / sumWeights : 0.6;

  const rawHe10 = cc * wCC + gk * wGK + ck * wCK;
  const diemHe10 = Math.round(rawHe10 * 10) / 10;
  const isFailedExam = ck < 4.0;
  const converted = convertHe10ToScale(diemHe10, { isFailedExam, scale });

  return {
    ...converted,
    ghi_chu: isFailedExam ? 'Điểm thi cuối kỳ < 4.0 (Điểm liệt)' : ''
  };
}

/**
 * Chuẩn hóa 1 dòng điểm thô theo quy chế NTU & trạng thái công bố
 * (hỗ trợ DI cho bộ đánh giá hoàn thành lớp học phần để dễ Unit Test không cần DB)
 */
function normalizeGradeRow(g, deps = {}) {
  const evaluateCompletion =
    deps.evaluateCourseCompletion ||
    ((row) => ({
      is_course_completed: isGradePublished(row.trang_thai_nhap_diem),
      is_credit_eligible: isGradePublished(row.trang_thai_nhap_diem),
      course_completion_status: isGradePublished(row.trang_thai_nhap_diem) ? 'completed_graded' : 'ongoing',
      course_completion_label: isGradePublished(row.trang_thai_nhap_diem) ? 'Hoàn thành (Đã tính tín chỉ)' : 'Đang học'
    }));
  const checkCreditCompleted =
    deps.isStudentCourseCreditCompleted ||
    ((row) => Boolean(row.ket_qua === 'Dat' && evaluateCompletion(row).is_credit_eligible));
  const scale = deps.scale || NTU_GRADING_SCALE;

  const isPublished = isGradePublished(g.trang_thai_nhap_diem);
  const nonGpa = isNonGpaCourse(g);
  const completion = evaluateCompletion(g);
  const isBanned = isBannedExamCondition(g.dieu_kien_du_thi);

  let he10 = null;
  let he4 = null;
  let diemChu = null;
  let ketQua = isBanned ? 'CamThi' : 'DangHoc';

  if (isPublished && g.diem_tong_ket_he10 !== null && g.diem_tong_ket_he10 !== undefined) {
    const isFailedFinal =
      isBanned || (g.diem_cuoi_ky !== null && g.diem_cuoi_ky !== undefined && Number(g.diem_cuoi_ky) < 4.0);
    const converted = convertHe10ToScale(Number(g.diem_tong_ket_he10), { isFailedExam: isFailedFinal, scale });
    he10 = converted.diem_tong_ket_he10;
    he4 = converted.diem_tong_ket_he4;
    diemChu = converted.diem_chu;
    ketQua = isBanned ? 'KhongDat' : converted.ket_qua;
  }

  const enriched = {
    ...g,
    da_cong_bo: isPublished,
    khong_tinh_tbc: nonGpa,
    trang_thai_nhap_diem: g.trang_thai_nhap_diem || 'ChuaNhap',
    diem_chuyen_can:
      g.diem_chuyen_can !== null && g.diem_chuyen_can !== undefined ? Number(Number(g.diem_chuyen_can).toFixed(1)) : null,
    diem_giua_ky:
      g.diem_giua_ky !== null && g.diem_giua_ky !== undefined ? Number(Number(g.diem_giua_ky).toFixed(1)) : null,
    diem_cuoi_ky:
      isPublished && g.diem_cuoi_ky !== null && g.diem_cuoi_ky !== undefined
        ? Number(Number(g.diem_cuoi_ky).toFixed(1))
        : null,
    diem_tong_ket_he10: he10,
    diem_tong_ket_he4: he4,
    diem_chu: diemChu,
    ket_qua: ketQua,
    is_course_completed: completion.is_course_completed,
    is_credit_eligible: completion.is_credit_eligible,
    course_completion_status: completion.course_completion_status,
    course_completion_label: completion.course_completion_label,
    ghi_chu_hien_thi: !isPublished
      ? 'Chưa công bố điểm thi'
      : isBanned
        ? 'Cấm thi do vắng quá quy định'
        : g.ghi_chu_diem || ''
  };

  enriched.is_credit_completed = isPublished && checkCreditCompleted(enriched);
  return enriched;
}

/**
 * Tính khối chỉ số GPA Học tập & CPA Tích lũy chuẩn NTU
 */
function computeSummaryBlock(scopeCourses = [], cumulativeCourses = scopeCourses, studentId = null, meta = {}) {
  let gpaWeighted4 = 0;
  let gpaWeighted10 = 0;
  let gpaCredits = 0;
  let totalRegisteredCredits = 0;

  let soMonThiLai = 0;
  let soMonHocLai = 0;
  let soMonChoDiem = 0;
  let soMonTinhTbc = 0;

  // 1. GPA học tập (mọi lượt học đã công bố, tính TBC, kể cả F)
  scopeCourses.forEach((c) => {
    const tc = Number(c.so_tin_chi) || 0;
    const isPublished = Boolean(c.da_cong_bo);
    const nonGpa = Boolean(c.khong_tinh_tbc);
    const hasScore = isPublished && c.diem_tong_ket_he10 !== null && c.diem_tong_ket_he10 !== undefined;

    totalRegisteredCredits += tc;

    if (!hasScore) {
      soMonChoDiem += 1;
      return;
    }

    const isBanned = isBannedExamCondition(c.dieu_kien_du_thi);
    const isFailedFinal = c.diem_cuoi_ky !== null && c.diem_cuoi_ky !== undefined && Number(c.diem_cuoi_ky) < 4.0;

    if (c.ket_qua === 'KhongDat' || c.diem_chu === 'F' || isBanned) {
      soMonHocLai += 1;
    }
    if (isBanned || isFailedFinal || c.ket_qua === 'KhongDat') {
      soMonThiLai += 1;
    }

    if (!nonGpa && tc > 0) {
      gpaWeighted10 += Number(c.diem_tong_ket_he10) * tc;
      gpaWeighted4 += Number(c.diem_tong_ket_he4) * tc;
      gpaCredits += tc;
      soMonTinhTbc += 1;
    }
  });

  // 2. CPA tích lũy & Tín chỉ tích lũy (chỉ môn Đạt, tính TBC, lấy điểm cao nhất theo mon_hoc_id)
  const bestPassedBySubject = new Map();
  cumulativeCourses.forEach((c) => {
    const tc = Number(c.so_tin_chi) || 0;
    const hasScore = Boolean(c.da_cong_bo) && c.diem_tong_ket_he10 !== null && c.diem_tong_ket_he10 !== undefined;

    if (!hasScore || c.khong_tinh_tbc || tc <= 0 || !c.is_credit_completed) return;

    const subjectKey = c.mon_hoc_id || c.ma_mon;
    const h4 = Number(c.diem_tong_ket_he4);
    const h10 = Number(c.diem_tong_ket_he10);
    const prev = bestPassedBySubject.get(subjectKey);

    if (!prev || h4 > prev.h4 || (h4 === prev.h4 && h10 > prev.h10)) {
      bestPassedBySubject.set(subjectKey, { tc, h4, h10 });
    }
  });

  let cpaWeighted4 = 0;
  let cpaWeighted10 = 0;
  let cpaPassedCredits = 0;
  bestPassedBySubject.forEach(({ tc, h4, h10 }) => {
    cpaWeighted4 += h4 * tc;
    cpaWeighted10 += h10 * tc;
    cpaPassedCredits += tc;
  });

  // Tín chỉ đạt trong phạm vi scope (không cộng trùng môn)
  const scopePassedSet = new Map();
  scopeCourses.forEach((c) => {
    const tc = Number(c.so_tin_chi) || 0;
    if (c.da_cong_bo && !c.khong_tinh_tbc && c.is_credit_completed && tc > 0) {
      scopePassedSet.set(c.mon_hoc_id || c.ma_mon, tc);
    }
  });
  let scopePassedCredits = 0;
  scopePassedSet.forEach((tc) => {
    scopePassedCredits += tc;
  });

  const gpa_he4 = gpaCredits > 0 ? Number((gpaWeighted4 / gpaCredits).toFixed(2)) : null;
  const gpa_he10 = gpaCredits > 0 ? Number((gpaWeighted10 / gpaCredits).toFixed(2)) : null;
  const cpa_tich_luy_he4 = cpaPassedCredits > 0 ? Number((cpaWeighted4 / cpaPassedCredits).toFixed(2)) : null;
  const cpa_tich_luy_he10 = cpaPassedCredits > 0 ? Number((cpaWeighted10 / cpaPassedCredits).toFixed(2)) : null;

  const xep_hang_hoc_luc = classifyRankHe4(cpa_tich_luy_he4);
  const xep_loai_he4 = classifyRankHe4(gpa_he4);
  const xep_loai_he10 = classifyRankHe10(gpa_he10);

  return {
    id: meta.hoc_ky_id || 'all',
    sinh_vien_id: studentId,
    hoc_ky_id: meta.hoc_ky_id || 'all',
    ten_hoc_ky: meta.ten_hoc_ky || 'Tất cả các học kỳ',
    nam_hoc: meta.nam_hoc || '',
    so_tin_chi_hoc_ky: totalRegisteredCredits,
    so_tin_chi_tinh_tbc: gpaCredits,
    so_tin_chi_dat: scopePassedCredits,
    so_tin_chi_tich_luy: cpaPassedCredits,
    so_mon_tinh_tbc: soMonTinhTbc,
    gpa_he10: gpa_he10 !== null ? gpa_he10 : 0,
    gpa_he4: gpa_he4 !== null ? gpa_he4 : 0,
    cpa_tich_luy_he4: cpa_tich_luy_he4 !== null ? cpa_tich_luy_he4 : 0,
    cpa_tich_luy_he10: cpa_tich_luy_he10 !== null ? cpa_tich_luy_he10 : 0,
    xep_loai_hoc_luc: xep_hang_hoc_luc,
    xep_loai_hoc_luc_code: classifyRankHe4Code(cpa_tich_luy_he4),
    xep_hang_hoc_luc,
    xep_loai_he4,
    xep_loai_he10,
    so_mon_thi_lai: soMonThiLai,
    so_mon_hoc_lai: soMonHocLai,
    so_mon_cho_diem: soMonChoDiem
  };
}

/**
 * Tổng hợp toàn bộ bảng điểm theo tiến trình thời gian (Cũ -> Mới) & trả về summaries + overallSummary
 */
function buildTranscriptSummaries(formattedGrades = [], studentId = null) {
  const semesterOrderMap = new Map();
  [...formattedGrades]
    .sort((a, b) => {
      const da = a.hoc_ky_ngay_bat_dau || '';
      const db = b.hoc_ky_ngay_bat_dau || '';
      if (da !== db) return da.localeCompare(db);
      return Number(a.hoc_ky_id || 0) - Number(b.hoc_ky_id || 0);
    })
    .forEach((g) => {
      const hkId = g.hoc_ky_id || 1;
      if (!semesterOrderMap.has(hkId)) {
        semesterOrderMap.set(hkId, {
          hoc_ky_id: hkId,
          ten_hoc_ky: g.ten_hoc_ky || 'Học kỳ 1',
          nam_hoc: g.nam_hoc || '2025-2026',
          courses: []
        });
      }
      semesterOrderMap.get(hkId).courses.push(g);
    });

  const runningCumulativeCourses = [];
  const chronologicalSummaries = [];
  semesterOrderMap.forEach((sem) => {
    runningCumulativeCourses.push(...sem.courses);
    chronologicalSummaries.push(
      computeSummaryBlock(sem.courses, [...runningCumulativeCourses], studentId, {
        hoc_ky_id: sem.hoc_ky_id,
        ten_hoc_ky: sem.ten_hoc_ky,
        nam_hoc: sem.nam_hoc
      })
    );
  });

  const overallSummary = computeSummaryBlock(formattedGrades, formattedGrades, studentId, {
    hoc_ky_id: 'all',
    ten_hoc_ky: 'Tất cả các học kỳ',
    nam_hoc: ''
  });

  const summaries = chronologicalSummaries.reverse();
  if (summaries.length === 0) {
    summaries.push(overallSummary);
  }

  return { summaries, overallSummary };
}

module.exports = {
  NTU_GRADING_SCALE,
  RANK_THRESHOLDS_HE4,
  RANK_THRESHOLDS_HE10,
  PUBLISHED_GRADE_STATUSES,
  isBannedExamCondition,
  isGradePublished,
  isNonGpaCourse,
  convertHe10ToScale,
  convertHe10ToNtuScale,
  classifyRank,
  classifyRankHe4,
  classifyRankHe4Code,
  classifyRankHe10,
  calculateGrades,
  normalizeGradeRow,
  computeSummaryBlock,
  buildTranscriptSummaries
};
