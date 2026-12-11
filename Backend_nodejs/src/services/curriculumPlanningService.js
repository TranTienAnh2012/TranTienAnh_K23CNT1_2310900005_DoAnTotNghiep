/**
 * CURRICULUM PLANNING SYNC SERVICE (SSOT + SOLID)
 *
 * Đồng bộ 3 phân hệ Quản lý theo Kế hoạch Khung Chương trình Đào tạo (Khoa + Khóa/Đợt + Kỳ 1..8):
 *  1. Môn học đào tạo (mon_hoc) <-> ctdt_hoc_phan
 *  2. Lớp sinh hoạt (lop) <-> chuong_trinh_dao_tao + tiến độ mở/hoàn thành LHP theo từng kỳ
 *  3. Lớp học phần (lop_hoc_phan) <-> kế hoạch mở lớp hàng loạt theo kỳ CTĐT & tự động ghi danh sinh viên lớp
 */

const { pool } = require('../config/db');
const { parseCohortMeta } = require('../utils/semesterHelper');
const { ensureCourseDateColumns, evaluateCourseCompletion, validateCourseDateRange } = require('../utils/courseCompletionHelper');
const { ensureNonGpaColumn, isNonGpaCourse } = require('../utils/gradeCalculator');

/**
 * Tìm Khung CTĐT phù hợp nhất cho 1 Lớp sinh hoạt dựa trên (khoa_id, ma_nganh, khoa_hoc/năm nhập học)
 */
function matchCurriculumForClass(classRow, curriculums = []) {
  if (!classRow || !Array.isArray(curriculums) || curriculums.length === 0) return null;
  const cohortMeta = parseCohortMeta(classRow.kh_nien_khoa || classRow.khoa_hoc);
  const startYearStr = cohortMeta.startYear ? String(cohortMeta.startYear) : '';
  const kCode = cohortMeta.code || '';

  const sameFaculty = curriculums.filter((c) => Number(c.khoa_id) === Number(classRow.khoa_id));
  if (sameFaculty.length === 0) return null;

  const scored = sameFaculty.map((c) => {
    let score = 0;
    const cCohort = String(c.khoa_tuyen_sinh || '').trim();
    const cCode = String(c.ma_ctdt || '').toUpperCase();
    if (classRow.ma_nganh && c.ma_nganh && String(c.ma_nganh) === String(classRow.ma_nganh)) {
      score += 5;
    }
    if (startYearStr && (cCohort === startYearStr || cCohort.includes(startYearStr))) {
      score += 10;
    } else if (kCode && (cCohort.toUpperCase().includes(kCode) || cCode.includes(kCode))) {
      score += 8;
    }
    return { c, score };
  });

  scored.sort((a, b) => b.score - a.score || b.c.id - a.c.id);
  return scored[0]?.c || null;
}

/**
 * 1. Lấy danh sách Môn học đã đồng bộ metadata từ Khung CTĐT (Khoa, Khóa/CTĐT, Kỳ thứ, Loại HP, số LHP đã mở)
 */
async function getEnrichedSubjects(filters = {}) {
  await ensureNonGpaColumn();
  const { khoa_id, ctdt_id, hoc_ky_goi_y, loai_hoc_phan } = filters;

  const [subjects] = await pool.query(`
    SELECT
      mh.*,
      k.ten_khoa,
      k.ma_khoa,
      (SELECT COUNT(*) FROM lop_hoc_phan lhp WHERE lhp.mon_hoc_id = mh.id AND lhp.is_deleted = FALSE) AS total_lhp_opened
    FROM mon_hoc mh
    LEFT JOIN khoa k ON mh.khoa_id = k.id
    WHERE mh.is_deleted = FALSE
    ORDER BY mh.id ASC
  `);

  const [ctdtMappings] = await pool.query(`
    SELECT
      chp.mon_hoc_id,
      chp.chuong_trinh_dao_tao_id AS ctdt_id,
      chp.hoc_ky_goi_y,
      chp.khoi_kien_thuc,
      chp.loai_hoc_phan,
      chp.nhom_tu_chon,
      chp.dieu_kien_tien_quyet,
      chp.so_tiet AS ctdt_so_tiet,
      ctdt.ma_ctdt,
      ctdt.ten_ctdt,
      ctdt.khoa_tuyen_sinh,
      ctdt.khoa_id AS ctdt_khoa_id
    FROM ctdt_hoc_phan chp
    JOIN chuong_trinh_dao_tao ctdt ON chp.chuong_trinh_dao_tao_id = ctdt.id AND ctdt.is_deleted = FALSE
    ORDER BY ctdt.id ASC, chp.hoc_ky_goi_y ASC
  `);

  const mapBySubject = new Map();
  ctdtMappings.forEach((m) => {
    if (!mapBySubject.has(m.mon_hoc_id)) mapBySubject.set(m.mon_hoc_id, []);
    mapBySubject.get(m.mon_hoc_id).push(m);
  });

  let enriched = subjects.map((s) => {
    const plans = mapBySubject.get(s.id) || [];
    const primaryPlan = ctdt_id && ctdt_id !== 'all'
      ? plans.find((p) => String(p.ctdt_id) === String(ctdt_id)) || plans[0] || null
      : plans[0] || null;

    return {
      ...s,
      khong_tinh_tbc: isNonGpaCourse(s),
      curriculum_plans: plans.map((p) => ({
        ctdt_id: p.ctdt_id,
        ma_ctdt: p.ma_ctdt,
        ten_ctdt: p.ten_ctdt,
        khoa_tuyen_sinh: p.khoa_tuyen_sinh,
        hoc_ky_goi_y: p.hoc_ky_goi_y,
        khoi_kien_thuc: p.khoi_kien_thuc,
        loai_hoc_phan: p.loai_hoc_phan,
        nhom_tu_chon: p.nhom_tu_chon
      })),
      ctdt_id: primaryPlan?.ctdt_id || null,
      ma_ctdt: primaryPlan?.ma_ctdt || null,
      hoc_ky_goi_y: primaryPlan?.hoc_ky_goi_y || null,
      khoi_kien_thuc: primaryPlan?.khoi_kien_thuc || null,
      loai_hoc_phan: primaryPlan?.loai_hoc_phan || null,
      nhom_tu_chon: primaryPlan?.nhom_tu_chon || null,
      dieu_kien_tien_quyet: primaryPlan?.dieu_kien_tien_quyet || null,
      in_curriculum: plans.length > 0
    };
  });

  if (khoa_id && khoa_id !== 'all') {
    enriched = enriched.filter((s) => String(s.khoa_id) === String(khoa_id));
  }
  if (ctdt_id && ctdt_id !== 'all') {
    if (ctdt_id === 'unassigned') {
      enriched = enriched.filter((s) => !s.in_curriculum);
    } else {
      enriched = enriched.filter((s) => s.curriculum_plans.some((p) => String(p.ctdt_id) === String(ctdt_id)));
    }
  }
  if (hoc_ky_goi_y && hoc_ky_goi_y !== 'all') {
    enriched = enriched.filter((s) =>
      s.curriculum_plans.some(
        (p) =>
          (!ctdt_id || ctdt_id === 'all' || String(p.ctdt_id) === String(ctdt_id)) &&
          String(p.hoc_ky_goi_y) === String(hoc_ky_goi_y)
      )
    );
  }
  if (loai_hoc_phan && loai_hoc_phan !== 'all') {
    enriched = enriched.filter((s) =>
      s.curriculum_plans.some(
        (p) =>
          (!ctdt_id || ctdt_id === 'all' || String(p.ctdt_id) === String(ctdt_id)) &&
          p.loai_hoc_phan === loai_hoc_phan
      )
    );
  }

  return enriched;
}

/**
 * 2. Gắn Khung CTĐT & tiến độ mở Lớp học phần cho danh sách Lớp sinh hoạt
 */
async function enrichClassesWithCurriculum(classRows = []) {
  if (!Array.isArray(classRows) || classRows.length === 0) return [];

  const [curriculums] = await pool.query(`
    SELECT
      ctdt.id, ctdt.ma_ctdt, ctdt.ten_ctdt, ctdt.khoa_id, ctdt.nganh_hoc_id,
      ctdt.khoa_tuyen_sinh, ctdt.tong_tin_chi_yeu_cau, ctdt.he_dao_tao, ctdt.chuyen_nganh,
      n.ma_nganh, n.ten_nganh,
      (SELECT COUNT(*) FROM ctdt_hoc_phan chp WHERE chp.chuong_trinh_dao_tao_id = ctdt.id) AS total_ctdt_courses,
      (SELECT COUNT(*) FROM ctdt_hoc_phan chp2 WHERE chp2.chuong_trinh_dao_tao_id = ctdt.id AND chp2.loai_hoc_phan = 'BatBuoc') AS total_mandatory_courses
    FROM chuong_trinh_dao_tao ctdt
    LEFT JOIN nganh_hoc n ON ctdt.nganh_hoc_id = n.id
    WHERE ctdt.is_deleted = FALSE
  `);

  // Đếm số môn học (thuộc CTĐT) đã được mở LHP cho từng lớp sinh hoạt
  const [openedByClassRows] = await pool.query(`
    SELECT
      sv.lop_id,
      lhp.mon_hoc_id,
      MAX(CASE WHEN lhp.trang_thai_nhap_diem IN ('DaCongBo', 'DaKhoa') THEN 1 ELSE 0 END) AS is_completed
    FROM dang_ky_hoc_phan dkhp
    JOIN sinh_vien sv ON dkhp.sinh_vien_id = sv.id AND sv.is_deleted = FALSE
    JOIN lop_hoc_phan lhp ON dkhp.lop_hoc_phan_id = lhp.id AND lhp.is_deleted = FALSE
    GROUP BY sv.lop_id, lhp.mon_hoc_id
  `);

  const [ctdtCourseRows] = await pool.query('SELECT chuong_trinh_dao_tao_id, mon_hoc_id FROM ctdt_hoc_phan');
  const ctdtSubjectSets = new Map();
  ctdtCourseRows.forEach((r) => {
    if (!ctdtSubjectSets.has(r.chuong_trinh_dao_tao_id)) ctdtSubjectSets.set(r.chuong_trinh_dao_tao_id, new Set());
    ctdtSubjectSets.get(r.chuong_trinh_dao_tao_id).add(Number(r.mon_hoc_id));
  });

  const openedMap = new Map();
  openedByClassRows.forEach((r) => {
    if (!openedMap.has(r.lop_id)) openedMap.set(r.lop_id, []);
    openedMap.get(r.lop_id).push({ mon_hoc_id: Number(r.mon_hoc_id), is_completed: Boolean(r.is_completed) });
  });

  return classRows.map((cls) => {
    const matched = matchCurriculumForClass(cls, curriculums);
    if (!matched) {
      return {
        ...cls,
        curriculum: null,
        ctdt_id: null,
        ma_ctdt: null,
        ten_ctdt: null,
        total_ctdt_courses: 0,
        opened_ctdt_courses: 0,
        completed_ctdt_courses: 0,
        plan_progress_percent: 0
      };
    }

    const validSubjectSet = ctdtSubjectSets.get(matched.id) || new Set();
    const classOpened = (openedMap.get(cls.id) || []).filter((x) => validSubjectSet.has(x.mon_hoc_id));
    const openedCount = classOpened.length;
    const completedCount = classOpened.filter((x) => x.is_completed).length;
    const totalCourses = Number(matched.total_ctdt_courses) || 0;
    const mandatoryCount = Number(matched.total_mandatory_courses) || totalCourses;
    const denominator = mandatoryCount > 0 ? mandatoryCount : totalCourses;

    return {
      ...cls,
      curriculum: {
        id: matched.id,
        ma_ctdt: matched.ma_ctdt,
        ten_ctdt: matched.ten_ctdt,
        khoa_tuyen_sinh: matched.khoa_tuyen_sinh,
        tong_tin_chi_yeu_cau: matched.tong_tin_chi_yeu_cau,
        total_ctdt_courses: totalCourses,
        total_mandatory_courses: mandatoryCount
      },
      ctdt_id: matched.id,
      ma_ctdt: matched.ma_ctdt,
      ten_ctdt: matched.ten_ctdt,
      total_ctdt_courses: totalCourses,
      total_mandatory_courses: mandatoryCount,
      opened_ctdt_courses: openedCount,
      completed_ctdt_courses: completedCount,
      plan_progress_percent: denominator > 0 ? Math.min(100, Math.round((openedCount / denominator) * 100)) : 0
    };
  });
}

/**
 * 3. Lấy Kế hoạch Đào tạo chi tiết theo từng Kỳ (Kỳ 1..8) của 1 Lớp sinh hoạt dựa trên Khung CTĐT
 */
async function getClassCurriculumPlan(classId, optionalCtdtId = null) {
  await ensureCourseDateColumns();
  await ensureNonGpaColumn();

  const [classRows] = await pool.execute(
    `SELECT l.*, k.ten_khoa, k.ma_khoa,
            kh.ma_khoa_hoc AS kh_ma, kh.ten_khoa_hoc AS kh_ten, kh.nien_khoa AS kh_nien_khoa,
            (SELECT COUNT(*) FROM sinh_vien sv WHERE sv.lop_id = l.id AND sv.is_deleted = FALSE) AS total_students
     FROM lop l
     LEFT JOIN khoa k ON l.khoa_id = k.id
     LEFT JOIN khoa_hoc kh ON l.khoa_hoc_id = kh.id
     WHERE l.id = ? AND l.is_deleted = FALSE
     LIMIT 1`,
    [classId]
  );
  if (classRows.length === 0) return null;
  const cls = classRows[0];

  const [curriculums] = await pool.query(`
    SELECT ctdt.*, n.ma_nganh, n.ten_nganh
    FROM chuong_trinh_dao_tao ctdt
    LEFT JOIN nganh_hoc n ON ctdt.nganh_hoc_id = n.id
    WHERE ctdt.is_deleted = FALSE
  `);

  const curriculum = optionalCtdtId
    ? curriculums.find((c) => Number(c.id) === Number(optionalCtdtId)) || matchCurriculumForClass(cls, curriculums)
    : matchCurriculumForClass(cls, curriculums);

  if (!curriculum) {
    return {
      classInfo: cls,
      curriculum: null,
      semestersPlan: [],
      summary: { totalCourses: 0, mandatoryCourses: 0, openedCourses: 0, completedCourses: 0, pendingCourses: 0 }
    };
  }

  const [ctdtCourses] = await pool.execute(
    `SELECT
      chp.id AS ctdt_hoc_phan_id,
      chp.hoc_ky_goi_y,
      chp.khoi_kien_thuc,
      chp.loai_hoc_phan,
      COALESCE(chp.so_tiet, mh.so_tin_chi * 15) AS so_tiet,
      chp.dieu_kien_tien_quyet,
      chp.nhom_tu_chon,
      chp.ghi_chu,
      mh.id AS mon_hoc_id,
      mh.ma_mon,
      mh.ten_mon,
      mh.so_tin_chi,
      mh.so_buoi_hoc,
      mh.khong_tinh_tbc
     FROM ctdt_hoc_phan chp
     JOIN mon_hoc mh ON chp.mon_hoc_id = mh.id AND mh.is_deleted = FALSE
     WHERE chp.chuong_trinh_dao_tao_id = ?
     ORDER BY chp.hoc_ky_goi_y ASC, chp.loai_hoc_phan ASC, mh.ma_mon ASC`,
    [curriculum.id]
  );

  // Tìm tất cả LHP đã mở liên quan tới lớp này (có SV của lớp đăng ký HOẶC tên/mã LHP chứa mã lớp)
  const [lhpRows] = await pool.execute(
    `SELECT
      lhp.id, lhp.ma_lhp, lhp.ten_lhp, lhp.mon_hoc_id, lhp.hoc_ky_id,
      lhp.trang_thai_nhap_diem,
      DATE_FORMAT(lhp.ngay_bat_dau, '%Y-%m-%d') AS ngay_bat_dau,
      DATE_FORMAT(lhp.ngay_ket_thuc, '%Y-%m-%d') AS ngay_ket_thuc,
      hk.ten_hoc_ky, hk.nam_hoc,
      DATE_FORMAT(hk.ngay_bat_dau, '%Y-%m-%d') AS hoc_ky_ngay_bat_dau,
      DATE_FORMAT(hk.ngay_ket_thuc, '%Y-%m-%d') AS hoc_ky_ngay_ket_thuc,
      gv.ho_ten AS ten_giang_vien,
      (SELECT COUNT(*) FROM dang_ky_hoc_phan dkhp
       JOIN sinh_vien sv ON dkhp.sinh_vien_id = sv.id
       WHERE dkhp.lop_hoc_phan_id = lhp.id AND sv.lop_id = ?) AS class_enrolled_count,
      (SELECT COUNT(*) FROM buoi_hoc bh WHERE bh.lop_hoc_phan_id = lhp.id AND bh.is_deleted = FALSE) AS total_sessions
     FROM lop_hoc_phan lhp
     JOIN hoc_ky hk ON lhp.hoc_ky_id = hk.id AND hk.is_deleted = FALSE
     LEFT JOIN \`tk_khoa_&_giang_vien\` gv ON lhp.giang_vien_id = gv.id
     WHERE lhp.is_deleted = FALSE
       AND (
         EXISTS (
           SELECT 1 FROM dang_ky_hoc_phan dkhp2
           JOIN sinh_vien sv2 ON dkhp2.sinh_vien_id = sv2.id
           WHERE dkhp2.lop_hoc_phan_id = lhp.id AND sv2.lop_id = ?
         )
         OR lhp.ma_lhp LIKE CONCAT('%', ?, '%')
         OR lhp.ten_lhp LIKE CONCAT('%', ?, '%')
       )
     ORDER BY lhp.id DESC`,
    [classId, classId, cls.ma_lop, cls.ten_lop]
  );

  const lhpByMonId = new Map();
  lhpRows.forEach((lhp) => {
    const comp = evaluateCourseCompletion(lhp);
    const enrichedLhp = { ...lhp, ...comp };
    if (!lhpByMonId.has(lhp.mon_hoc_id)) lhpByMonId.set(lhp.mon_hoc_id, []);
    lhpByMonId.get(lhp.mon_hoc_id).push(enrichedLhp);
  });

  // Gom nhóm theo Kỳ kế hoạch (1..8)
  const semMap = new Map();
  let totalOpened = 0;
  let totalCompleted = 0;
  let totalMandatory = 0;

  ctdtCourses.forEach((c) => {
    const ky = Number(c.hoc_ky_goi_y) || 1;
    if (!semMap.has(ky)) {
      semMap.set(ky, {
        hoc_ky_goi_y: ky,
        nam_thu: Math.ceil(ky / 2),
        courses: [],
        totalCourses: 0,
        mandatoryCourses: 0,
        openedCourses: 0,
        completedCourses: 0,
        pendingCourses: 0,
        totalCredits: 0
      });
    }
    const bucket = semMap.get(ky);
    const linkedLhps = lhpByMonId.get(c.mon_hoc_id) || [];
    const hasCompleted = linkedLhps.some((l) => l.is_course_completed);
    const hasOpened = linkedLhps.length > 0;
    const planStatus = hasCompleted ? 'da_hoan_thanh' : hasOpened ? 'dang_mo' : 'chua_mo';

    const item = {
      ...c,
      khong_tinh_tbc: isNonGpaCourse(c),
      plan_status: planStatus,
      linked_lhps: linkedLhps
    };

    bucket.courses.push(item);
    bucket.totalCourses++;
    if (c.loai_hoc_phan === 'BatBuoc') {
      bucket.mandatoryCourses++;
      totalMandatory++;
      if (!item.khong_tinh_tbc) bucket.totalCredits += Number(c.so_tin_chi) || 0;
    }
    if (hasOpened) {
      bucket.openedCourses++;
      totalOpened++;
    } else {
      bucket.pendingCourses++;
    }
    if (hasCompleted) {
      bucket.completedCourses++;
      totalCompleted++;
    }
  });

  const semestersPlan = Array.from(semMap.values()).sort((a, b) => a.hoc_ky_goi_y - b.hoc_ky_goi_y);

  return {
    classInfo: {
      ...cls,
      khoa_hoc_label: parseCohortMeta(cls.kh_nien_khoa || cls.khoa_hoc).label
    },
    curriculum,
    semestersPlan,
    summary: {
      totalCourses: ctdtCourses.length,
      mandatoryCourses: totalMandatory,
      openedCourses: totalOpened,
      completedCourses: totalCompleted,
      pendingCourses: ctdtCourses.length - totalOpened
    }
  };
}

/**
 * 4. Mở hàng loạt Lớp học phần theo Kế hoạch Khung CTĐT (1 chạm theo Lớp + Kỳ CTĐT + Học kỳ thực tế + Tự ghi danh SV)
 */
async function batchOpenCoursesFromPlan(payload = {}) {
  await ensureCourseDateColumns();
  const {
    class_id,
    ctdt_id = null,
    hoc_ky_id,
    ngay_bat_dau,
    ngay_ket_thuc,
    giang_vien_id = null,
    phong_hoc_mac_dinh = '',
    so_luong_toi_da = 60,
    mon_hoc_ids = [],
    auto_enroll_class = true
  } = payload;

  if (!class_id || !hoc_ky_id || !Array.isArray(mon_hoc_ids) || mon_hoc_ids.length === 0) {
    throw new Error('Vui lòng chọn đầy đủ Lớp sinh hoạt, Học kỳ triển khai và ít nhất 1 môn học từ kế hoạch CTĐT.');
  }

  const [hkRows] = await pool.execute(
    'SELECT id, ten_hoc_ky, nam_hoc, ngay_bat_dau, ngay_ket_thuc FROM hoc_ky WHERE id = ? AND is_deleted = FALSE',
    [hoc_ky_id]
  );
  if (hkRows.length === 0) throw new Error('Học kỳ triển khai không tồn tại.');
  const targetSemester = hkRows[0];

  const dateCheck = validateCourseDateRange(ngay_bat_dau, ngay_ket_thuc, targetSemester);
  if (!dateCheck.ok) throw new Error(dateCheck.message);

  const [clsRows] = await pool.execute('SELECT id, ma_lop, ten_lop, khoa_id FROM lop WHERE id = ? AND is_deleted = FALSE', [class_id]);
  if (clsRows.length === 0) throw new Error('Không tìm thấy Lớp sinh hoạt.');
  const cls = clsRows[0];

  const [classStudents] = await pool.execute(
    'SELECT id FROM sinh_vien WHERE lop_id = ? AND is_deleted = FALSE',
    [class_id]
  );

  // Mã học kỳ rút gọn (VD: HK2)
  const hkShort = /1/.test(targetSemester.ten_hoc_ky) ? 'HK1' : /2/.test(targetSemester.ten_hoc_ky) ? 'HK2' : 'HKH';
  const cleanClassCode = String(cls.ma_lop || cls.ten_lop || 'LOP').replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 10);

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const created = [];
    const skipped = [];
    let totalEnrolled = 0;

    for (const rawMonId of mon_hoc_ids) {
      const monId = Number(rawMonId);
      if (!monId) continue;

      const [monRows] = await connection.execute(
        'SELECT id, ma_mon, ten_mon, so_tin_chi FROM mon_hoc WHERE id = ? AND is_deleted = FALSE',
        [monId]
      );
      if (monRows.length === 0) continue;
      const mon = monRows[0];

      // Kiểm tra lớp này đã có LHP cho môn này trong học kỳ này chưa
      const [existingLhp] = await connection.execute(
        `SELECT lhp.id, lhp.ma_lhp
         FROM lop_hoc_phan lhp
         WHERE lhp.mon_hoc_id = ? AND lhp.hoc_ky_id = ? AND lhp.is_deleted = FALSE
           AND (
             EXISTS (
               SELECT 1 FROM dang_ky_hoc_phan dk
               JOIN sinh_vien sv ON dk.sinh_vien_id = sv.id
               WHERE dk.lop_hoc_phan_id = lhp.id AND sv.lop_id = ?
             )
             OR lhp.ma_lhp LIKE CONCAT('%', ?, '%')
           )
         LIMIT 1`,
        [monId, hoc_ky_id, class_id, cleanClassCode]
      );

      if (existingLhp.length > 0) {
        skipped.push({ ma_mon: mon.ma_mon, ten_mon: mon.ten_mon, reason: `Đã mở (${existingLhp[0].ma_lhp})` });
        continue;
      }

      // Sinh mã LHP duy nhất (<= 30 ký tự)
      const cleanMon = String(mon.ma_mon || '').replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 10);
      let maLhp = `LHP_${cleanMon}_${cleanClassCode}_${hkShort}`.slice(0, 30);
      const [dupCode] = await connection.execute('SELECT id FROM lop_hoc_phan WHERE ma_lhp = ? LIMIT 1', [maLhp]);
      if (dupCode.length > 0) {
        maLhp = `${maLhp.slice(0, 25)}_${String(Date.now()).slice(-4)}`;
      }

      const tenLhp = `Lớp ${cls.ten_lop} - ${mon.ten_mon}`.slice(0, 150);
      const [insLhp] = await connection.execute(
        `INSERT INTO lop_hoc_phan
          (ma_lhp, ten_lhp, mon_hoc_id, hoc_ky_id, hoc_ky, nam_hoc, ngay_bat_dau, ngay_ket_thuc, giang_vien_id, phong_hoc_mac_dinh, so_luong_toi_da)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          maLhp,
          tenLhp,
          monId,
          hoc_ky_id,
          targetSemester.ten_hoc_ky,
          targetSemester.nam_hoc,
          dateCheck.ngay_bat_dau,
          dateCheck.ngay_ket_thuc,
          giang_vien_id || null,
          phong_hoc_mac_dinh || null,
          parseInt(so_luong_toi_da, 10) || 60
        ]
      );
      const newLhpId = insLhp.insertId;

      if (auto_enroll_class && classStudents.length > 0) {
        for (const sv of classStudents) {
          await connection.execute(
            'INSERT IGNORE INTO dang_ky_hoc_phan (lop_hoc_phan_id, sinh_vien_id) VALUES (?, ?)',
            [newLhpId, sv.id]
          );
          totalEnrolled++;
        }
      }

      created.push({ id: newLhpId, ma_lhp: maLhp, ma_mon: mon.ma_mon, ten_mon: mon.ten_mon });
    }

    await connection.commit();
    return {
      createdCount: created.length,
      skippedCount: skipped.length,
      totalEnrolled,
      className: cls.ten_lop,
      semesterLabel: `${targetSemester.ten_hoc_ky} (${targetSemester.nam_hoc})`,
      ctdtId: ctdt_id,
      created,
      skipped
    };
  } catch (err) {
    await connection.rollback();
    throw err;
  } finally {
    connection.release();
  }
}

/**
 * 5. Gắn thông tin kế hoạch CTĐT (Kỳ gợi ý, Mã CTĐT, Loại HP) vào danh sách Lớp học phần
 */
async function enrichCoursesWithCurriculum(courseRows = []) {
  if (!Array.isArray(courseRows) || courseRows.length === 0) return [];

  const [ctdtMaps] = await pool.query(`
    SELECT chp.mon_hoc_id, chp.hoc_ky_goi_y, chp.loai_hoc_phan, chp.khoi_kien_thuc,
           ctdt.id AS ctdt_id, ctdt.ma_ctdt, ctdt.khoa_tuyen_sinh
    FROM ctdt_hoc_phan chp
    JOIN chuong_trinh_dao_tao ctdt ON chp.chuong_trinh_dao_tao_id = ctdt.id AND ctdt.is_deleted = FALSE
    ORDER BY ctdt.id ASC, chp.hoc_ky_goi_y ASC
  `);

  const byMon = new Map();
  ctdtMaps.forEach((m) => {
    if (!byMon.has(m.mon_hoc_id)) byMon.set(m.mon_hoc_id, []);
    byMon.get(m.mon_hoc_id).push(m);
  });

  return courseRows.map((c) => {
    const plans = byMon.get(c.mon_hoc_id) || [];
    const primary = plans[0] || null;
    return {
      ...c,
      ctdt_id: primary?.ctdt_id || null,
      ctdt_ma: primary?.ma_ctdt || null,
      ctdt_khoa_tuyen_sinh: primary?.khoa_tuyen_sinh || null,
      ctdt_hoc_ky_goi_y: primary?.hoc_ky_goi_y || null,
      ctdt_loai_hoc_phan: primary?.loai_hoc_phan || null,
      ctdt_khoi_kien_thuc: primary?.khoi_kien_thuc || null,
      ctdt_plans: plans
    };
  });
}

module.exports = {
  matchCurriculumForClass,
  getEnrichedSubjects,
  enrichClassesWithCurriculum,
  getClassCurriculumPlan,
  batchOpenCoursesFromPlan,
  enrichCoursesWithCurriculum
};
