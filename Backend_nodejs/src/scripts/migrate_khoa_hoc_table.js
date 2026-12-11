/**
 * Migration: Tạo bảng danh mục riêng `khoa_hoc` (Khóa đào tạo: K23, K24, K25, K26...)
 * và gắn khóa ngoại `lop.khoa_hoc_id -> khoa_hoc.id` (idempotent - chạy nhiều lần an toàn)
 */
require('dotenv').config({ path: require('path').resolve(__dirname, '../../.env') });
const { pool } = require('../config/db');
const { parseCohortMeta } = require('../utils/semesterHelper');

async function run() {
  const connection = await pool.getConnection();
  try {
    console.log('[Migrate khoa_hoc] Bắt đầu tạo bảng khoa_hoc...');

    // 1. Tạo bảng khoa_hoc nếu chưa tồn tại
    await connection.query(`
      CREATE TABLE IF NOT EXISTS khoa_hoc (
        id INT AUTO_INCREMENT PRIMARY KEY,
        ma_khoa_hoc VARCHAR(20) NOT NULL UNIQUE,
        ten_khoa_hoc VARCHAR(120) NOT NULL,
        nam_nhap_hoc INT NOT NULL,
        nam_tot_nghiep INT NOT NULL,
        nien_khoa VARCHAR(20) NOT NULL UNIQUE,
        trang_thai ENUM('DangTuyenSinh', 'DangDaoTao', 'DaTotNghiep') NOT NULL DEFAULT 'DangDaoTao',
        ghi_chu TEXT NULL,
        is_active BOOLEAN NOT NULL DEFAULT TRUE,
        is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_khoa_hoc_nien_khoa (nien_khoa),
        INDEX idx_khoa_hoc_active (is_deleted, is_active)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    // 2. Thêm cột khoa_hoc_id vào bảng lop nếu chưa có
    const [cols] = await connection.query(`
      SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
      WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'lop' AND COLUMN_NAME = 'khoa_hoc_id'
    `);
    if (cols.length === 0) {
      await connection.query('ALTER TABLE lop ADD COLUMN khoa_hoc_id INT NULL AFTER khoa_hoc');
      console.log('[Migrate khoa_hoc] Đã thêm cột lop.khoa_hoc_id');
    }

    // 3. Thêm khóa ngoại fk_lop_khoa_hoc nếu chưa có
    const [fks] = await connection.query(`
      SELECT CONSTRAINT_NAME FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS
      WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'lop' AND CONSTRAINT_NAME = 'fk_lop_khoa_hoc'
    `);
    if (fks.length === 0) {
      await connection.query(`
        ALTER TABLE lop
        ADD CONSTRAINT fk_lop_khoa_hoc
        FOREIGN KEY (khoa_hoc_id) REFERENCES khoa_hoc(id) ON DELETE SET NULL
      `);
      console.log('[Migrate khoa_hoc] Đã tạo khóa ngoại fk_lop_khoa_hoc');
    }

    // 4. Nạp các khóa từ dữ liệu lop.khoa_hoc hiện có + các khóa chuẩn K23..K26
    const [existingLopCohorts] = await connection.query(`
      SELECT DISTINCT TRIM(khoa_hoc) AS kh
      FROM lop
      WHERE khoa_hoc IS NOT NULL AND TRIM(khoa_hoc) != ''
    `);

    const seedMap = new Map();
    const defaultSeeds = [
      { start: 2023, end: 2027, status: 'DangDaoTao', note: 'Khóa tuyển sinh năm 2023 (hệ Đại học chính quy 4 năm)' },
      { start: 2024, end: 2028, status: 'DangDaoTao', note: 'Khóa tuyển sinh năm 2024 (hệ Đại học chính quy 4 năm)' },
      { start: 2025, end: 2029, status: 'DangDaoTao', note: 'Khóa tuyển sinh năm 2025 (hệ Đại học chính quy 4 năm)' },
      { start: 2026, end: 2030, status: 'DangTuyenSinh', note: 'Khóa tuyển sinh năm 2026 (hệ Đại học chính quy 4 năm)' }
    ];
    for (const s of defaultSeeds) {
      const code = `K${String(s.start).slice(-2)}`;
      const nienKhoa = `${s.start}-${s.end}`;
      seedMap.set(nienKhoa, {
        ma_khoa_hoc: code,
        ten_khoa_hoc: `Khóa ${String(s.start).slice(-2)}`,
        nam_nhap_hoc: s.start,
        nam_tot_nghiep: s.end,
        nien_khoa: nienKhoa,
        trang_thai: s.status,
        ghi_chu: s.note
      });
    }

    for (const row of existingLopCohorts) {
      const meta = parseCohortMeta(row.kh);
      if (meta.raw && !seedMap.has(meta.raw) && meta.startYear && meta.endYear) {
        seedMap.set(meta.raw, {
          ma_khoa_hoc: meta.code,
          ten_khoa_hoc: `Khóa ${String(meta.startYear).slice(-2)}`,
          nam_nhap_hoc: meta.startYear,
          nam_tot_nghiep: meta.endYear,
          nien_khoa: meta.raw,
          trang_thai: 'DangDaoTao',
          ghi_chu: 'Tự động đồng bộ từ dữ liệu lớp sinh hoạt'
        });
      }
    }

    await connection.beginTransaction();
    for (const item of seedMap.values()) {
      await connection.execute(
        `INSERT INTO khoa_hoc (ma_khoa_hoc, ten_khoa_hoc, nam_nhap_hoc, nam_tot_nghiep, nien_khoa, trang_thai, ghi_chu)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           ten_khoa_hoc = VALUES(ten_khoa_hoc),
           nam_nhap_hoc = VALUES(nam_nhap_hoc),
           nam_tot_nghiep = VALUES(nam_tot_nghiep)`,
        [
          item.ma_khoa_hoc,
          item.ten_khoa_hoc,
          item.nam_nhap_hoc,
          item.nam_tot_nghiep,
          item.nien_khoa,
          item.trang_thai,
          item.ghi_chu
        ]
      );
    }

    // 5. Liên kết toàn bộ lop hiện tại với khoa_hoc.id và chuẩn hóa cột lop.khoa_hoc
    const [allCohorts] = await connection.query('SELECT id, ma_khoa_hoc, nien_khoa FROM khoa_hoc WHERE is_deleted = FALSE');
    const [allClasses] = await connection.query('SELECT id, khoa_hoc, khoa_hoc_id FROM lop');
    for (const cls of allClasses) {
      const meta = parseCohortMeta(cls.khoa_hoc);
      const match = allCohorts.find((kh) => kh.nien_khoa === meta.raw || kh.ma_khoa_hoc === meta.code);
      if (match) {
        await connection.execute(
          'UPDATE lop SET khoa_hoc_id = ?, khoa_hoc = ? WHERE id = ?',
          [match.id, match.nien_khoa, cls.id]
        );
      }
    }

    await connection.commit();

    const [finalCohorts] = await connection.query(`
      SELECT kh.id, kh.ma_khoa_hoc, kh.ten_khoa_hoc, kh.nien_khoa, kh.trang_thai,
             COUNT(DISTINCT l.id) AS total_classes
      FROM khoa_hoc kh
      LEFT JOIN lop l ON l.khoa_hoc_id = kh.id AND l.is_deleted = FALSE
      WHERE kh.is_deleted = FALSE
      GROUP BY kh.id
      ORDER BY kh.nam_nhap_hoc DESC
    `);
    console.log('=== KHOA_HOC TABLE READY ===');
    console.table(finalCohorts);

    const [finalLops] = await connection.query(
      'SELECT id, ma_lop, ten_lop, khoa_hoc, khoa_hoc_id FROM lop WHERE is_deleted = FALSE ORDER BY id'
    );
    console.log('=== LOP LINKED TO KHOA_HOC ===');
    console.table(finalLops);
  } catch (err) {
    await connection.rollback();
    console.error('[Migrate khoa_hoc] Lỗi:', err);
    process.exitCode = 1;
  } finally {
    connection.release();
    await pool.end();
  }
}

run();
