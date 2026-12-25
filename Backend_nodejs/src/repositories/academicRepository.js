/**
 * REPOSITORY LAYER — Truy vấn dữ liệu Học vụ, Bảng điểm & Chương trình đào tạo (MySQL)
 *
 * Nguyên lý SOLID:
 * - SRP: Chỉ chịu trách nhiệm truy xuất & lưu trữ dữ liệu (SQL), không chứa công thức GPA/CPA.
 * - DIP: Hỗ trợ nhận `executor` (pool mặc định hoặc connection transaction) để dễ mở rộng/test.
 */

const { pool } = require('../config/db');
const { ensureAcademicSupportTables } = require('../services/academicTablesSetupService');

let nonGpaColumnReady = false;

/**
 * Đảm bảo bảng `mon_hoc` có cột `khong_tinh_tbc` và tự đánh dấu nhóm môn điều kiện (GDQP, GDTC, chứng chỉ)
 */
async function ensureNonGpaColumn(executor = pool) {
  if (nonGpaColumnReady) return true;
  try {
    const [cols] = await executor.query("SHOW COLUMNS FROM mon_hoc LIKE 'khong_tinh_tbc'");
    if (cols.length === 0) {
      await executor.query('ALTER TABLE mon_hoc ADD COLUMN khong_tinh_tbc TINYINT(1) NOT NULL DEFAULT 0 AFTER loai_mon');
      await executor.query(`
        UPDATE mon_hoc
        SET khong_tinh_tbc = 1
        WHERE UPPER(ma_mon) REGEXP '^(MILED|PHED|GDQP|GDTC|PET|CDR)'
           OR LOWER(ten_mon) LIKE '%quốc phòng%'
           OR LOWER(ten_mon) LIKE '%thể chất%'
           OR LOWER(ten_mon) LIKE '%chuẩn đầu ra%'
           OR LOWER(ten_mon) LIKE '%chứng chỉ%'
      `);
    }
    nonGpaColumnReady = true;
    return true;
  } catch (err) {
    console.warn('[academicRepository.ensureNonGpaColumn]', err.message);
    return false;
  }
}

async function getStudentAcademicContext(studentId, executor = pool) {
  const [rows] = await executor.execute(
    `SELECT sv.id, sv.lop_id, l.khoa_hoc, l.khoa_id, l.ma_nganh, k.ten_khoa
     FROM sinh_vien sv
     LEFT JOIN lop l ON sv.lop_id = l.id
     LEFT JOIN khoa k ON l.khoa_id = k.id
     WHERE sv.id = ?
     LIMIT 1`,
    [studentId]
  );
  return rows[0] || null;
}

async function findMatchingCurriculum({ khoa_id, khoa_hoc, ma_nganh }, executor = pool) {
  const yearMatch = khoa_hoc ? (khoa_hoc.match(/\d{4}/)?.[0] || khoa_hoc) : '2023';
  const [rows] = await executor.execute(
    `SELECT ctdt.id, ctdt.ma_ctdt, ctdt.ten_ctdt, ctdt.khoa_tuyen_sinh, ctdt.tong_tin_chi_yeu_cau,
            ctdt.chuyen_nganh, ctdt.he_dao_tao,
            n.ma_nganh, n.ten_nganh
     FROM chuong_trinh_dao_tao ctdt
     JOIN nganh_hoc n ON ctdt.nganh_hoc_id = n.id
     WHERE ctdt.is_deleted = FALSE
       AND (ctdt.khoa_id = ? OR ? IS NULL)
     ORDER BY
       CASE WHEN n.ma_nganh = ? THEN 1 ELSE 2 END,
       CASE WHEN ctdt.khoa_tuyen_sinh = ? OR ctdt.khoa_tuyen_sinh LIKE CONCAT('%', ?, '%') THEN 1 ELSE 2 END,
       ctdt.id DESC
     LIMIT 1`,
    [khoa_id || null, khoa_id || null, ma_nganh || '', yearMatch, yearMatch]
  );
  return rows[0] || null;
}

async function getCurriculumCourses(curriculumId, executor = pool) {
  const [rows] = await executor.execute(
    `SELECT
      chp.id, chp.hoc_ky_goi_y, chp.khoi_kien_thuc, chp.loai_hoc_phan,
      COALESCE(chp.so_tiet, mh.so_tin_chi * 15) AS so_tiet,
      chp.dieu_kien_tien_quyet, chp.nhom_tu_chon, chp.ghi_chu, chp.de_cuong_url,
      mh.id AS mon_hoc_id, mh.ma_mon, mh.ten_mon, mh.so_tin_chi, mh.so_buoi_hoc,
      mh.khong_tinh_tbc,
      tq.ma_mon AS ma_mon_tien_quyet, tq.ten_mon AS ten_mon_tien_quyet,
      sh.ma_mon AS ma_mon_song_hanh, sh.ten_mon AS ten_mon_song_hanh
     FROM ctdt_hoc_phan chp
     JOIN mon_hoc mh ON chp.mon_hoc_id = mh.id
     LEFT JOIN mon_hoc tq ON chp.mon_tien_quyet_id = tq.id
     LEFT JOIN mon_hoc sh ON chp.mon_song_hanh_id = sh.id
     WHERE chp.chuong_trinh_dao_tao_id = ?
     ORDER BY chp.hoc_ky_goi_y ASC, chp.loai_hoc_phan ASC, mh.ma_mon ASC`,
    [curriculumId]
  );
  return rows;
}

async function getStudentCourseAttempts(studentId, executor = pool) {
  const [rows] = await executor.execute(
    `SELECT
      dkhp.id AS dang_ky_hoc_phan_id,
      lhp.mon_hoc_id, lhp.ma_lhp, lhp.trang_thai_nhap_diem,
      DATE_FORMAT(lhp.ngay_bat_dau, '%Y-%m-%d') AS ngay_bat_dau,
      DATE_FORMAT(lhp.ngay_ket_thuc, '%Y-%m-%d') AS ngay_ket_thuc,
      DATE_FORMAT(hk.ngay_bat_dau, '%Y-%m-%d') AS hoc_ky_ngay_bat_dau,
      DATE_FORMAT(hk.ngay_ket_thuc, '%Y-%m-%d') AS hoc_ky_ngay_ket_thuc,
      hk.ten_hoc_ky, hk.nam_hoc,
      mh.ma_mon, mh.ten_mon, mh.so_tin_chi, mh.khong_tinh_tbc,
      ROUND(dkhp.diem_chuyen_can, 1) AS diem_chuyen_can,
      ROUND(dkhp.diem_giua_ky, 1) AS diem_giua_ky,
      ROUND(dkhp.diem_cuoi_ky, 1) AS diem_cuoi_ky,
      ROUND(dkhp.diem_tong_ket_he10, 1) AS diem_tong_ket_he10,
      ROUND(dkhp.diem_tong_ket_he4, 1) AS diem_tong_ket_he4,
      dkhp.diem_chu,
      dkhp.ket_qua, dkhp.dieu_kien_du_thi, dkhp.ghi_chu AS ghi_chu_diem
     FROM dang_ky_hoc_phan dkhp
     JOIN lop_hoc_phan lhp ON dkhp.lop_hoc_phan_id = lhp.id AND lhp.is_deleted = FALSE
     JOIN hoc_ky hk ON lhp.hoc_ky_id = hk.id
     JOIN mon_hoc mh ON lhp.mon_hoc_id = mh.id
     WHERE dkhp.sinh_vien_id = ?
     ORDER BY dkhp.id DESC`,
    [studentId]
  );
  return rows;
}

async function getStudentEnrolledSemesters(studentId, executor = pool) {
  const [rows] = await executor.execute(
    `SELECT DISTINCT hk.id, hk.ten_hoc_ky, hk.nam_hoc, hk.ngay_bat_dau, hk.ngay_ket_thuc, hk.is_active
     FROM dang_ky_hoc_phan dkhp
     JOIN lop_hoc_phan lhp ON dkhp.lop_hoc_phan_id = lhp.id AND lhp.is_deleted = FALSE
     JOIN hoc_ky hk ON lhp.hoc_ky_id = hk.id
     WHERE dkhp.sinh_vien_id = ?
     ORDER BY hk.is_active DESC, hk.ngay_bat_dau DESC, hk.id DESC`,
    [studentId]
  );
  return rows;
}

async function getStudentDetailedGrades(studentId, executor = pool) {
  const [rows] = await executor.execute(
    `SELECT
      dkhp.id AS dang_ky_hoc_phan_id,
      hk.id AS hoc_ky_id, hk.ten_hoc_ky, hk.nam_hoc,
      DATE_FORMAT(hk.ngay_bat_dau, '%Y-%m-%d') AS hoc_ky_ngay_bat_dau,
      DATE_FORMAT(hk.ngay_ket_thuc, '%Y-%m-%d') AS hoc_ky_ngay_ket_thuc,
      lhp.id AS lop_hoc_phan_id,
      lhp.ma_lhp, lhp.ten_lhp, lhp.phong_hoc_mac_dinh,
      DATE_FORMAT(lhp.ngay_bat_dau, '%Y-%m-%d') AS ngay_bat_dau,
      DATE_FORMAT(lhp.ngay_ket_thuc, '%Y-%m-%d') AS ngay_ket_thuc,
      lhp.trang_thai_nhap_diem,
      COALESCE(lhp.ty_le_chuyen_can, mh.ty_le_chuyen_can, 0.1) AS ty_le_chuyen_can,
      COALESCE(lhp.ty_le_giua_ky, mh.ty_le_giua_ky, 0.3) AS ty_le_giua_ky,
      COALESCE(lhp.ty_le_cuoi_ky, mh.ty_le_cuoi_ky, 0.6) AS ty_le_cuoi_ky,
      mh.id AS mon_hoc_id, mh.ma_mon, mh.ten_mon, mh.so_tin_chi, mh.khong_tinh_tbc,
      gv.ho_ten AS ten_giang_vien, gv.email AS email_giang_vien,
      ROUND(dkhp.diem_chuyen_can, 1) AS diem_chuyen_can,
      ROUND(dkhp.diem_giua_ky, 1) AS diem_giua_ky,
      ROUND(dkhp.diem_cuoi_ky, 1) AS diem_cuoi_ky,
      ROUND(dkhp.diem_tong_ket_he10, 1) AS diem_tong_ket_he10,
      ROUND(dkhp.diem_tong_ket_he4, 1) AS diem_tong_ket_he4,
      dkhp.diem_chu,
      dkhp.ket_qua,
      dkhp.dieu_kien_du_thi,
      dkhp.ghi_chu AS ghi_chu_diem,
      dkhp.so_bao_danh,
      dkhp.vi_tri_ngoi,
      dkhp.thoi_gian_checkin_thi,
      dkhp.trang_thai_thi,
      ct.ngay_thi, ct.gio_bat_dau AS gio_thi, ct.gio_ket_thuc, ct.phong_thi,
      (SELECT COUNT(*) FROM lich_su_diem_danh dd
       JOIN buoi_hoc bh ON dd.buoi_hoc_id = bh.id
       WHERE bh.lop_hoc_phan_id = lhp.id AND dd.sinh_vien_id = ? AND dd.trang_thai = 'Present') AS so_buoi_co_mat,
      (SELECT COUNT(*) FROM buoi_hoc bh
       WHERE bh.lop_hoc_phan_id = lhp.id AND bh.is_deleted = FALSE) AS tong_so_buoi_da_hoc
     FROM dang_ky_hoc_phan dkhp
     JOIN lop_hoc_phan lhp ON dkhp.lop_hoc_phan_id = lhp.id AND lhp.is_deleted = FALSE
     JOIN mon_hoc mh ON lhp.mon_hoc_id = mh.id
     JOIN hoc_ky hk ON lhp.hoc_ky_id = hk.id
     LEFT JOIN \`tk_khoa_&_giang_vien\` gv ON lhp.giang_vien_id = gv.id
     LEFT JOIN ca_thi ct ON dkhp.ca_thi_id = ct.id
     WHERE dkhp.sinh_vien_id = ?
     ORDER BY hk.ngay_bat_dau DESC, hk.id DESC, mh.ma_mon ASC`,
    [studentId, studentId]
  );
  return rows;
}

async function getStudentCumulativeGradesUpToSemester(studentId, hocKyId, targetSemesterStartDate, executor = pool) {
  const [rows] = await executor.execute(
    `SELECT
        dkhp.id AS dang_ky_hoc_phan_id,
        lhp.hoc_ky_id,
        lhp.trang_thai_nhap_diem,
        DATE_FORMAT(lhp.ngay_bat_dau, '%Y-%m-%d') AS ngay_bat_dau,
        DATE_FORMAT(lhp.ngay_ket_thuc, '%Y-%m-%d') AS ngay_ket_thuc,
        DATE_FORMAT(hk.ngay_ket_thuc, '%Y-%m-%d') AS hoc_ky_ngay_ket_thuc,
        mh.id AS mon_hoc_id, mh.ma_mon, mh.ten_mon, mh.so_tin_chi, mh.khong_tinh_tbc,
        dkhp.diem_chuyen_can, dkhp.diem_giua_ky, dkhp.diem_cuoi_ky,
        dkhp.diem_tong_ket_he10, dkhp.diem_tong_ket_he4, dkhp.diem_chu,
        dkhp.ket_qua, dkhp.dieu_kien_du_thi
     FROM dang_ky_hoc_phan dkhp
     JOIN lop_hoc_phan lhp ON dkhp.lop_hoc_phan_id = lhp.id AND lhp.is_deleted = FALSE
     JOIN hoc_ky hk ON lhp.hoc_ky_id = hk.id
     JOIN mon_hoc mh ON lhp.mon_hoc_id = mh.id
     WHERE dkhp.sinh_vien_id = ?
       AND (hk.ngay_bat_dau < ? OR hk.id = ?)`,
    [studentId, targetSemesterStartDate, hocKyId]
  );
  return rows;
}

async function upsertStudentSemesterSummary(summaryRow, executor = pool) {
  await ensureAcademicSupportTables();
  await executor.execute(
    `INSERT INTO tong_ket_hoc_ky
      (sinh_vien_id, hoc_ky_id, so_tin_chi_hoc_ky, gpa_he10, gpa_he4, so_tin_chi_tich_luy, cpa_tich_luy_he4, xep_loai_hoc_luc)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
      so_tin_chi_hoc_ky = VALUES(so_tin_chi_hoc_ky),
      gpa_he10 = VALUES(gpa_he10),
      gpa_he4 = VALUES(gpa_he4),
      so_tin_chi_tich_luy = VALUES(so_tin_chi_tich_luy),
      cpa_tich_luy_he4 = VALUES(cpa_tich_luy_he4),
      xep_loai_hoc_luc = VALUES(xep_loai_hoc_luc),
      updated_at = NOW()`,
    [
      summaryRow.sinh_vien_id,
      summaryRow.hoc_ky_id,
      summaryRow.so_tin_chi_hoc_ky,
      summaryRow.gpa_he10,
      summaryRow.gpa_he4,
      summaryRow.so_tin_chi_tich_luy,
      summaryRow.cpa_tich_luy_he4,
      summaryRow.xep_loai_hoc_luc
    ]
  );
}

module.exports = {
  ensureNonGpaColumn,
  getStudentAcademicContext,
  findMatchingCurriculum,
  getCurriculumCourses,
  getStudentCourseAttempts,
  getStudentEnrolledSemesters,
  getStudentDetailedGrades,
  getStudentCumulativeGradesUpToSemester,
  upsertStudentSemesterSummary
};
