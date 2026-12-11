/**
 * Helper đảm bảo bảng `canh_bao_hoc_vu` luôn tồn tại trong MySQL (idempotent auto-migrate)
 * Dùng chung cho cả 3 phân hệ: Admin, Quản lý Khoa, Sinh viên và RAG Live Context.
 */

const { pool } = require('../config/db');

let warningsTableReady = false;

async function ensureAcademicWarningsTable() {
  if (warningsTableReady) return true;
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS canh_bao_hoc_vu (
        id INT AUTO_INCREMENT PRIMARY KEY,
        sinh_vien_id INT NOT NULL,
        hoc_ky_id INT NOT NULL,
        muc_canh_bao ENUM('NhacNho', 'CanhBao_Muc1', 'CanhBao_Muc2', 'BuocThoiHoc') NOT NULL,
        ly_do TEXT NOT NULL,
        so_quyet_dinh VARCHAR(100) NULL,
        ngay_ra_quyet_dinh DATE NULL,
        nguoi_ky_id INT NULL,
        trang_thai_khac_phuc ENUM('DangTheoDoi', 'DaKhacPhuc', 'ThiHanhKyLuat') NOT NULL DEFAULT 'DangTheoDoi',
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_cbhv_sv (sinh_vien_id),
        INDEX idx_cbhv_hk (hoc_ky_id),
        INDEX idx_cbhv_status (trang_thai_khac_phuc),
        CONSTRAINT fk_cbhv_sinhvien FOREIGN KEY (sinh_vien_id)
          REFERENCES sinh_vien(id) ON DELETE CASCADE ON UPDATE CASCADE,
        CONSTRAINT fk_cbhv_hocky FOREIGN KEY (hoc_ky_id)
          REFERENCES hoc_ky(id) ON DELETE RESTRICT ON UPDATE CASCADE,
        CONSTRAINT fk_cbhv_nguoiky FOREIGN KEY (nguoi_ky_id)
          REFERENCES users(id) ON DELETE SET NULL ON UPDATE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
    warningsTableReady = true;
    return true;
  } catch (err) {
    console.warn('[academicWarningHelper.ensureAcademicWarningsTable]', err.message);
    return false;
  }
}

module.exports = {
  ensureAcademicWarningsTable
};
