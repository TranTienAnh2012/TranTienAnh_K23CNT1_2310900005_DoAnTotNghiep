/**
 * UNIT TESTS ĐỘC LẬP (KHÔNG CẦN MYSQL) — Chứng minh kiến trúc SOLID + SSOT
 * Chạy trực tiếp: `node --test Backend_nodejs/tests/gradingPolicy.test.js`
 */

const test = require('node:test');
const assert = require('node:assert/strict');

const policy = require('../src/domain/gradingPolicy');
const { createAcademicGradingService } = require('../src/services/academicGradingService');

test('1. [SSOT] Thang quy đổi 9 bậc chuẩn Đại học Nguyễn Trãi (NTU)', () => {
  const cases = [
    [9.5, 4.0, 'A+', 'Dat'],
    [9.0, 4.0, 'A+', 'Dat'],
    [8.5, 3.7, 'A', 'Dat'],
    [8.4, 3.5, 'B+', 'Dat'],
    [7.2, 3.0, 'B', 'Dat'],
    [6.5, 2.5, 'C+', 'Dat'],
    [5.8, 2.0, 'C', 'Dat'],
    [5.0, 1.5, 'D+', 'Dat'],
    [4.0, 1.0, 'D', 'Dat'],
    [3.9, 0.0, 'F', 'KhongDat']
  ];

  for (const [he10, exp4, expLetter, expResult] of cases) {
    const out = policy.convertHe10ToNtuScale(he10);
    assert.equal(out.diem_tong_ket_he4, exp4, `Sai điểm hệ 4 cho ${he10}`);
    assert.equal(out.diem_chu, expLetter, `Sai điểm chữ cho ${he10}`);
    assert.equal(out.ket_qua, expResult, `Sai kết quả cho ${he10}`);
  }
});

test('2. [OCP] Mở rộng thang điểm khác qua Strategy mà không sửa lõi tính toán', () => {
  const moET8BracketScale = [
    { min: 8.5, he4: 4.0, letter: 'A', passed: true },
    { min: 8.0, he4: 3.5, letter: 'B+', passed: true },
    { min: 4.0, he4: 1.0, letter: 'D', passed: true },
    { min: 0.0, he4: 0.0, letter: 'F', passed: false }
  ];

  const out = policy.convertHe10ToScale(8.5, { scale: moET8BracketScale });
  assert.equal(out.diem_tong_ket_he4, 4.0);
  assert.equal(out.diem_chu, 'A');
});

test('3. [Quy chế NTU] Điểm liệt cuối kỳ (< 4.0) và Cấm thi luôn trả về F / Không đạt', () => {
  const failedExam = policy.calculateGrades(10, 10, 3.5);
  assert.equal(failedExam.diem_chu, 'F');
  assert.equal(failedExam.diem_tong_ket_he4, 0);
  assert.equal(failedExam.ket_qua, 'KhongDat');

  const banned = policy.calculateGrades(10, 10, 10, 0.1, 0.3, 0.6, 'CamThi');
  assert.equal(banned.diem_tong_ket_he10, 0);
  assert.equal(banned.diem_chu, 'F');
  assert.equal(banned.ket_qua, 'KhongDat');
});

test('4. [GPA vs CPA] Tách biệt GPA học tập & CPA tích lũy (học lại, không tính TBC, chưa công bố)', () => {
  const rows = [
    // Môn 1 lần 1: Trượt F (3 TC) -> tính vào GPA, KHÔNG tính vào CPA
    {
      mon_hoc_id: 1, ma_mon: 'CSN27', ten_mon: 'Lập trình C', so_tin_chi: 3,
      hoc_ky_id: 1, trang_thai_nhap_diem: 'DaCongBo', diem_tong_ket_he10: 3.0, diem_cuoi_ky: 3.0
    },
    // Môn 1 lần 2: Học lại đạt 8.6 (A = 3.7, 3 TC) -> CPA chỉ lấy điểm cao nhất, không cộng trùng thành 6 TC
    {
      mon_hoc_id: 1, ma_mon: 'CSN27', ten_mon: 'Lập trình C', so_tin_chi: 3,
      hoc_ky_id: 2, trang_thai_nhap_diem: 'DaCongBo', diem_tong_ket_he10: 8.6, diem_cuoi_ky: 8.5
    },
    // Môn điều kiện GDQP (MILED 02): KHÔNG tính vào GPA, CPA và Tín chỉ tích lũy
    {
      mon_hoc_id: 2, ma_mon: 'MILED 02', ten_mon: 'Giáo dục Quốc phòng - An ninh 2', so_tin_chi: 2,
      hoc_ky_id: 2, trang_thai_nhap_diem: 'DaCongBo', diem_tong_ket_he10: 9.5, diem_cuoi_ky: 9.5
    },
    // Môn chưa công bố điểm thi -> cộng vào Số môn chờ điểm, không tính vào GPA/CPA
    {
      mon_hoc_id: 3, ma_mon: 'DB101', ten_mon: 'Cơ sở Dữ liệu', so_tin_chi: 3,
      hoc_ky_id: 2, trang_thai_nhap_diem: 'DangNhap', diem_tong_ket_he10: 9.0, diem_cuoi_ky: 9.0
    }
  ].map((r) => policy.normalizeGradeRow(r));

  const summary = policy.computeSummaryBlock(rows, rows, 1);

  // GPA_4 = (0.0*3 + 3.7*3) / (3 + 3) = 1.85
  assert.equal(summary.gpa_he4, 1.85);
  // CPA_4 = (3.7*3) / 3 = 3.70 (không cộng trùng tín chỉ học lại & loại GDQP)
  assert.equal(summary.cpa_tich_luy_he4, 3.7);
  assert.equal(summary.so_tin_chi_tich_luy, 3);
  assert.equal(summary.so_mon_cho_diem, 1);
  assert.equal(summary.so_mon_hoc_lai, 1);
});

test('5. [DIP] AcademicGradingService chạy hoàn toàn bằng Mock Repository không cần MySQL', async () => {
  const mockRepository = {
    ensureNonGpaColumn: async () => true,
    getStudentAcademicContext: async () => ({ id: 1, khoa_id: 1, khoa_hoc: '2023-2027', ma_nganh: 'CNTT', ten_khoa: 'Khoa CNTT' }),
    findMatchingCurriculum: async () => ({ id: 10, tong_tin_chi_yeu_cau: 135 }),
    getCurriculumCourses: async () => [
      { id: 101, mon_hoc_id: 1, ma_mon: 'IT301', ten_mon: 'AI', so_tin_chi: 3, hoc_ky_goi_y: 3, khong_tinh_tbc: 0 },
      { id: 102, mon_hoc_id: 2, ma_mon: 'MILED 02', ten_mon: 'GDQP 2', so_tin_chi: 2, hoc_ky_goi_y: 2, khong_tinh_tbc: 1 },
      { id: 103, mon_hoc_id: 3, ma_mon: 'DB101', ten_mon: 'CSDL', so_tin_chi: 3, hoc_ky_goi_y: 2, khong_tinh_tbc: 0 }
    ],
    getStudentEnrolledSemesters: async () => [{ id: 2, ten_hoc_ky: 'Học kỳ 2', nam_hoc: '2025-2026', ngay_bat_dau: '2026-02-01', ngay_ket_thuc: '2026-12-31', is_active: 1 }],
    getStudentDetailedGrades: async () => [
      {
        dang_ky_hoc_phan_id: 1, hoc_ky_id: 2, ten_hoc_ky: 'Học kỳ 2', nam_hoc: '2025-2026',
        hoc_ky_ngay_bat_dau: '2026-02-01', mon_hoc_id: 1, ma_mon: 'IT301', ten_mon: 'AI',
        so_tin_chi: 3, trang_thai_nhap_diem: 'DaCongBo', diem_tong_ket_he10: 8.8, diem_cuoi_ky: 9.0
      },
      {
        dang_ky_hoc_phan_id: 2, hoc_ky_id: 2, ten_hoc_ky: 'Học kỳ 2', nam_hoc: '2025-2026',
        hoc_ky_ngay_bat_dau: '2026-02-01', mon_hoc_id: 2, ma_mon: 'MILED 02', ten_mon: 'GDQP 2',
        so_tin_chi: 2, trang_thai_nhap_diem: 'DaCongBo', diem_tong_ket_he10: 9.2, diem_cuoi_ky: 9.0
      }
    ],
    getStudentCourseAttempts: async () => []
  };

  const mockCompletionHelper = {
    ensureCourseDateColumns: async () => true,
    evaluateCourseCompletion: () => ({ is_course_completed: true, is_credit_eligible: true, course_completion_status: 'completed_graded', course_completion_label: 'Hoàn thành' }),
    isStudentCourseCreditCompleted: (r) => r.ket_qua === 'Dat'
  };

  const service = createAcademicGradingService({
    repository: mockRepository,
    completionHelper: mockCompletionHelper
  });

  const transcript = await service.getStudentTranscript(1, 'all');
  assert.equal(transcript.overallSummary.cpa_tich_luy_he4, 3.7);
  assert.equal(transcript.overallSummary.so_tin_chi_tich_luy, 3); // Chỉ tính IT301 (3 TC), loại MILED 02
  assert.equal(transcript.uncompletedCourses.length, 1); // Chỉ còn DB101 chưa tích lũy
  assert.equal(transcript.uncompletedCourses[0].ma_mon, 'DB101');
});
