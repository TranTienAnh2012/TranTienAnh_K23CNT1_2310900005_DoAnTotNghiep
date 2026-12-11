/**
 * APPLICATION SERVICE LAYER — Điều phối Nghiệp vụ Bảng điểm, GPA/CPA & Tiến độ CTĐT
 *
 * Kết hợp SSOT + SOLID:
 * - SSOT: Dùng chung cho cả Cổng Sinh viên và Admin (tính tổng kết học kỳ toàn trường).
 * - SRP: Điều phối luồng nghiệp vụ; SQL thuộc Repository, công thức thuộc Domain Policy.
 * - DIP: Factory `createAcademicGradingService({ repository, policy, completionHelper, semesterHelper })`
 *   cho phép tiêm mock dependency để chạy Unit Test độc lập không cần MySQL.
 */

const defaultRepository = require('../repositories/academicRepository');
const defaultPolicy = require('../domain/gradingPolicy');
const defaultCompletionHelper = require('../utils/courseCompletionHelper');
const defaultSemesterHelper = require('../utils/semesterHelper');

function createAcademicGradingService(deps = {}) {
  const repository = deps.repository || defaultRepository;
  const policy = deps.policy || defaultPolicy;
  const completionHelper = deps.completionHelper || defaultCompletionHelper;
  const semesterHelper = deps.semesterHelper || defaultSemesterHelper;

  const completionDeps = {
    evaluateCourseCompletion: completionHelper.evaluateCourseCompletion,
    isStudentCourseCreditCompleted: completionHelper.isStudentCourseCreditCompleted
  };

  /**
   * 1. Lấy Khung CTĐT kèm tiến độ tích lũy & liên kết LHP thực tế cho sinh viên
   */
  async function getStudentCurriculumProgress(studentId) {
    const svContext = await repository.getStudentAcademicContext(studentId);
    if (!svContext) return null;

    await completionHelper.ensureCourseDateColumns();
    await repository.ensureNonGpaColumn();

    const curriculum = await repository.findMatchingCurriculum(svContext);
    let courses = [];

    if (curriculum) {
      const [courseRows, attemptRows] = await Promise.all([
        repository.getCurriculumCourses(curriculum.id),
        repository.getStudentCourseAttempts(studentId)
      ]);

      const bestAttemptBySubject = new Map();
      attemptRows.forEach((raw) => {
        const norm = policy.normalizeGradeRow(raw, completionDeps);
        const key = norm.mon_hoc_id;
        const prev = bestAttemptBySubject.get(key);
        if (!prev) {
          bestAttemptBySubject.set(key, norm);
        } else if (
          norm.is_credit_completed &&
          (!prev.is_credit_completed || (norm.diem_tong_ket_he4 || 0) > (prev.diem_tong_ket_he4 || 0))
        ) {
          bestAttemptBySubject.set(key, norm);
        }
      });

      courses = courseRows.map((row) => {
        const attempt = bestAttemptBySubject.get(row.mon_hoc_id) || null;
        const nonGpa = policy.isNonGpaCourse(row);
        let trangThaiHoc = null;
        let isCompleted = false;

        if (attempt) {
          isCompleted = Boolean(attempt.is_credit_completed);
          if (isCompleted) trangThaiHoc = 'Dat';
          else if (attempt.da_cong_bo && attempt.ket_qua === 'KhongDat') trangThaiHoc = 'KhongDat';
          else trangThaiHoc = 'DangHoc';
        }

        return {
          ...row,
          khong_tinh_tbc: nonGpa,
          trang_thai_hoc: trangThaiHoc,
          is_credit_completed: isCompleted,
          linked_lhp: attempt
            ? {
                ma_lhp: attempt.ma_lhp,
                ten_hoc_ky: attempt.ten_hoc_ky,
                nam_hoc: attempt.nam_hoc,
                ngay_bat_dau: attempt.ngay_bat_dau,
                ngay_ket_thuc: attempt.ngay_ket_thuc,
                da_cong_bo: attempt.da_cong_bo,
                diem_tong_ket_he10: attempt.diem_tong_ket_he10,
                diem_tong_ket_he4: attempt.diem_tong_ket_he4,
                diem_chu: attempt.diem_chu,
                ket_qua: attempt.ket_qua
              }
            : null
        };
      });
    }

    const accumulatedCredits = courses
      .filter((c) => c.trang_thai_hoc === 'Dat' && !c.khong_tinh_tbc)
      .reduce((sum, c) => sum + (Number(c.so_tin_chi) || 0), 0);

    return {
      curriculum,
      facultyName: svContext.ten_khoa,
      courses,
      accumulatedCredits
    };
  }

  /**
   * 2. Lấy Bảng điểm chi tiết, Tổng kết GPA/CPA từng kỳ + toàn khóa & Danh sách học phần chưa tích lũy
   */
  async function getStudentTranscript(studentId, hocKyId = null) {
    await completionHelper.ensureCourseDateColumns();
    await repository.ensureNonGpaColumn();

    const [semestersRaw, rawGrades] = await Promise.all([
      repository.getStudentEnrolledSemesters(studentId),
      repository.getStudentDetailedGrades(studentId)
    ]);

    const semesters = semestersRaw.map((hk) => semesterHelper.computeSemesterMeta(hk));
    const formattedGrades = rawGrades.map((g) => policy.normalizeGradeRow(g, completionDeps));
    const { summaries, overallSummary } = policy.buildTranscriptSummaries(formattedGrades, studentId);

    // Đối soát CTĐT để lấy Danh sách học phần chưa tích lũy (chuẩn cổng SV NTU)
    let curriculumTotalCredits = 135;
    let uncompletedCourses = [];
    try {
      const svContext = await repository.getStudentAcademicContext(studentId);
      if (svContext) {
        const curriculum = await repository.findMatchingCurriculum(svContext);
        if (curriculum) {
          curriculumTotalCredits = Number(curriculum.tong_tin_chi_yeu_cau) || 135;
          const passedSubjectIds = new Set(
            formattedGrades.filter((g) => g.is_credit_completed).map((g) => Number(g.mon_hoc_id))
          );
          const ctdtCourses = await repository.getCurriculumCourses(curriculum.id);
          uncompletedCourses = ctdtCourses
            .filter((c) => !passedSubjectIds.has(Number(c.mon_hoc_id)))
            .map((c) => ({
              ...c,
              khong_tinh_tbc: policy.isNonGpaCourse(c)
            }));
        }
      }
    } catch (ctdtErr) {
      console.warn('[academicGradingService.getStudentTranscript uncompletedCourses]', ctdtErr.message);
    }

    const filteredGrades =
      hocKyId && hocKyId !== 'all'
        ? formattedGrades.filter((g) => String(g.hoc_ky_id) === String(hocKyId))
        : formattedGrades;

    return {
      grades: filteredGrades,
      allGrades: formattedGrades,
      semesters,
      summaries,
      overallSummary,
      curriculumTotalCredits,
      uncompletedCourses
    };
  }

  /**
   * 3. Tính và lưu bảng tổng kết học kỳ (tong_ket_hoc_ky) cho 1 sinh viên (dùng trong Admin batch)
   */
  async function computeAndSaveStudentSemesterSummary(studentId, hocKyId, targetSemesterStartDate, executor) {
    const rawCumGrades = await repository.getStudentCumulativeGradesUpToSemester(
      studentId,
      hocKyId,
      targetSemesterStartDate,
      executor
    );
    const normCum = rawCumGrades.map((g) => policy.normalizeGradeRow(g, completionDeps));
    const normSem = normCum.filter((g) => String(g.hoc_ky_id) === String(hocKyId));
    const summary = policy.computeSummaryBlock(normSem, normCum, studentId, { hoc_ky_id: hocKyId });

    await repository.upsertStudentSemesterSummary(
      {
        sinh_vien_id: studentId,
        hoc_ky_id: hocKyId,
        so_tin_chi_hoc_ky: summary.so_tin_chi_hoc_ky,
        gpa_he10: summary.gpa_he10,
        gpa_he4: summary.gpa_he4,
        so_tin_chi_tich_luy: summary.so_tin_chi_tich_luy,
        cpa_tich_luy_he4: summary.cpa_tich_luy_he4,
        xep_loai_hoc_luc: summary.xep_loai_hoc_luc_code
      },
      executor
    );

    return summary;
  }

  return {
    getStudentCurriculumProgress,
    getStudentTranscript,
    computeAndSaveStudentSemesterSummary
  };
}

const defaultService = createAcademicGradingService();

module.exports = {
  ...defaultService,
  createAcademicGradingService
};
