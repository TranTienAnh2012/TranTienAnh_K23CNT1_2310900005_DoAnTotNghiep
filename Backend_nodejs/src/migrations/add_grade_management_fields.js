const { pool } = require('../config/db');

async function migrateGradeManagement() {
  console.log('--- Bắt đầu Migration Quản lý Điểm & Trọng số ---');
  const connection = await pool.getConnection();

  try {
    // 1. Kiểm tra & thêm cột trọng số điểm vào bảng mon_hoc
    const [colsMh] = await connection.query('SHOW COLUMNS FROM mon_hoc');
    const mhColNames = colsMh.map(c => c.Field);

    if (!mhColNames.includes('ty_le_chuyen_can')) {
      await connection.query('ALTER TABLE mon_hoc ADD COLUMN ty_le_chuyen_can FLOAT NOT NULL DEFAULT 0.10 AFTER so_buoi_hoc');
      console.log('✅ Đã thêm cột ty_le_chuyen_can vào bảng mon_hoc (Mặc định 10%)');
    }
    if (!mhColNames.includes('ty_le_giua_ky')) {
      await connection.query('ALTER TABLE mon_hoc ADD COLUMN ty_le_giua_ky FLOAT NOT NULL DEFAULT 0.30 AFTER ty_le_chuyen_can');
      console.log('✅ Đã thêm cột ty_le_giua_ky vào bảng mon_hoc (Mặc định 30%)');
    }
    if (!mhColNames.includes('ty_le_cuoi_ky')) {
      await connection.query('ALTER TABLE mon_hoc ADD COLUMN ty_le_cuoi_ky FLOAT NOT NULL DEFAULT 0.60 AFTER ty_le_giua_ky');
      console.log('✅ Đã thêm cột ty_le_cuoi_ky vào bảng mon_hoc (Mặc định 60%)');
    }

    // 2. Kiểm tra & thêm các trường quản lý điểm vào bảng lop_hoc_phan
    const [colsLhp] = await connection.query('SHOW COLUMNS FROM lop_hoc_phan');
    const lhpColNames = colsLhp.map(c => c.Field);

    if (!lhpColNames.includes('ty_le_chuyen_can')) {
      await connection.query('ALTER TABLE lop_hoc_phan ADD COLUMN ty_le_chuyen_can FLOAT NULL AFTER so_luong_toi_da');
      console.log('✅ Đã thêm cột ty_le_chuyen_can vào bảng lop_hoc_phan');
    }
    if (!lhpColNames.includes('ty_le_giua_ky')) {
      await connection.query('ALTER TABLE lop_hoc_phan ADD COLUMN ty_le_giua_ky FLOAT NULL AFTER ty_le_chuyen_can');
      console.log('✅ Đã thêm cột ty_le_giua_ky vào bảng lop_hoc_phan');
    }
    if (!lhpColNames.includes('ty_le_cuoi_ky')) {
      await connection.query('ALTER TABLE lop_hoc_phan ADD COLUMN ty_le_cuoi_ky FLOAT NULL AFTER ty_le_giua_ky');
      console.log('✅ Đã thêm cột ty_le_cuoi_ky vào bảng lop_hoc_phan');
    }
    if (!lhpColNames.includes('trang_thai_nhap_diem')) {
      await connection.query(`
        ALTER TABLE lop_hoc_phan 
        ADD COLUMN trang_thai_nhap_diem ENUM('ChuaNhap', 'DangNhap', 'ChoKhoaDuyet', 'KhoaDaDuyet', 'DaCongBo', 'DaKhoa') 
        NOT NULL DEFAULT 'ChuaNhap' AFTER ty_le_cuoi_ky
      `);
      console.log('✅ Đã thêm cột trang_thai_nhap_diem vào bảng lop_hoc_phan');
    }
    if (!lhpColNames.includes('ngay_nop_diem')) {
      await connection.query('ALTER TABLE lop_hoc_phan ADD COLUMN ngay_nop_diem DATETIME NULL AFTER trang_thai_nhap_diem');
      console.log('✅ Đã thêm cột ngay_nop_diem vào bảng lop_hoc_phan');
    }
    if (!lhpColNames.includes('ngay_duyet_diem')) {
      await connection.query('ALTER TABLE lop_hoc_phan ADD COLUMN ngay_duyet_diem DATETIME NULL AFTER ngay_nop_diem');
      console.log('✅ Đã thêm cột ngay_duyet_diem vào bảng lop_hoc_phan');
    }
    if (!lhpColNames.includes('nguoi_duyet_id')) {
      await connection.query('ALTER TABLE lop_hoc_phan ADD COLUMN nguoi_duyet_id INT NULL AFTER ngay_duyet_diem');
      console.log('✅ Đã thêm cột nguoi_duyet_id vào bảng lop_hoc_phan');
    }
    if (!lhpColNames.includes('ghi_chu_duyet')) {
      await connection.query('ALTER TABLE lop_hoc_phan ADD COLUMN ghi_chu_duyet TEXT NULL AFTER nguoi_duyet_id');
      console.log('✅ Đã thêm cột ghi_chu_duyet vào bảng lop_hoc_phan');
    }
    if (!lhpColNames.includes('han_nhap_diem')) {
      await connection.query('ALTER TABLE lop_hoc_phan ADD COLUMN han_nhap_diem DATE NULL AFTER ghi_chu_duyet');
      console.log('✅ Đã thêm cột han_nhap_diem vào bảng lop_hoc_phan');
    }

    console.log('🎉 Migration hoàn tất thành công 100%!');
  } catch (error) {
    console.error('❌ Lỗi migration:', error);
    throw error;
  } finally {
    connection.release();
  }
}

if (require.main === module) {
  migrateGradeManagement()
    .then(() => process.exit(0))
    .catch(() => process.exit(1));
}

module.exports = migrateGradeManagement;
