const { pool } = require('../config/db');

async function runOptimization() {
  console.log('=== BẮT ĐẦU TỐI ƯU CƠ SỞ DỮ LIỆU SMARTEDU ===');
  let connection;
  try {
    connection = await pool.getConnection();
    await connection.beginTransaction();

    // -------------------------------------------------------------
    // BƯỚC 1: TỐI ƯU BẢNG USERS (LƯU OTP & FCM TOKEN)
    // -------------------------------------------------------------
    console.log('\n[1/4] Cập nhật bảng users...');
    const [userCols] = await connection.query('SHOW COLUMNS FROM users');
    const userColNames = userCols.map(c => c.Field);

    if (!userColNames.includes('fcm_token')) {
      await connection.query('ALTER TABLE users ADD COLUMN fcm_token VARCHAR(500) NULL AFTER role');
      console.log('  + Đã thêm cột fcm_token vào users');
    }
    if (!userColNames.includes('reset_otp')) {
      await connection.query('ALTER TABLE users ADD COLUMN reset_otp VARCHAR(10) NULL');
      console.log('  + Đã thêm cột reset_otp vào users');
    }
    if (!userColNames.includes('reset_otp_expires_at')) {
      await connection.query('ALTER TABLE users ADD COLUMN reset_otp_expires_at DATETIME NULL');
      console.log('  + Đã thêm cột reset_otp_expires_at vào users');
    }
    if (!userColNames.includes('reset_token')) {
      await connection.query('ALTER TABLE users ADD COLUMN reset_token VARCHAR(255) NULL');
      console.log('  + Đã thêm cột reset_token vào users');
    }
    if (!userColNames.includes('reset_otp_action')) {
      await connection.query('ALTER TABLE users ADD COLUMN reset_otp_action VARCHAR(50) NULL');
      console.log('  + Đã thêm cột reset_otp_action vào users');
    }

    // Xóa bảng password_reset_otps nếu tồn tại
    await connection.query('DROP TABLE IF EXISTS password_reset_otps');
    console.log('  + Đã xóa bảng password_reset_otps (đã tích hợp hoàn toàn vào users)');

    // -------------------------------------------------------------
    // BƯỚC 2: HỢP NHẤT quan_ly_khoa & giang_vien VÀO tk_khoa_&_giang_vien
    // -------------------------------------------------------------
    console.log('\n[2/4] Hợp nhất dữ liệu vào bảng \`tk_khoa_&_giang_vien\`...');

    // Kiểm tra xem bảng tk_khoa_&_giang_vien đã có chưa
    const [tablesTk] = await connection.query("SHOW TABLES LIKE 'tk_khoa_&_giang_vien'");
    const [tablesGv] = await connection.query("SHOW TABLES LIKE 'giang_vien'");
    const [tablesQlk] = await connection.query("SHOW TABLES LIKE 'quan_ly_khoa'");

    if (tablesTk.length === 0) {
      if (tablesGv.length > 0) {
        // Tắt tạm foreign key check để rename an toàn
        await connection.query('SET FOREIGN_KEY_CHECKS = 0');
        await connection.query('RENAME TABLE giang_vien TO \`tk_khoa_&_giang_vien\`');
        await connection.query('SET FOREIGN_KEY_CHECKS = 1');
        console.log('  + Đã đổi tên bảng `giang_vien` thành \`tk_khoa_&_giang_vien\`');
      } else {
        // Tạo bảng mới nếu chưa có
        await connection.query(`
          CREATE TABLE IF NOT EXISTS \`tk_khoa_&_giang_vien\` (
            id INT AUTO_INCREMENT PRIMARY KEY,
            user_id INT NULL UNIQUE,
            khoa_id INT NOT NULL,
            ma_gv VARCHAR(50) NOT NULL UNIQUE,
            ho_ten VARCHAR(100) NOT NULL,
            email VARCHAR(100) NOT NULL,
            so_dien_thoai VARCHAR(20),
            hoc_ham_hoc_vi VARCHAR(50) DEFAULT 'Thạc sĩ',
            chuc_vu VARCHAR(100) DEFAULT 'GiangVien',
            chuyen_mon VARCHAR(150),
            avatar_url VARCHAR(255),
            face_embedding JSON,
            face_updated_at TIMESTAMP NULL,
            is_active BOOLEAN DEFAULT TRUE,
            is_deleted BOOLEAN DEFAULT FALSE,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
          ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
        `);
        console.log('  + Đã tạo bảng \`tk_khoa_&_giang_vien\`');
      }
    }

    // Đảm bảo cột chuc_vu trong tk_khoa_&_giang_vien có thể lưu chuỗi dài (không bị gò bó ENUM)
    await connection.query('ALTER TABLE \`tk_khoa_&_giang_vien\` MODIFY COLUMN chuc_vu VARCHAR(100) DEFAULT \'GiangVien\'');
    await connection.query('ALTER TABLE \`tk_khoa_&_giang_vien\` MODIFY COLUMN ma_gv VARCHAR(50) NOT NULL');

    // Chuyển toàn bộ dữ liệu từ quan_ly_khoa sang tk_khoa_&_giang_vien (nếu quan_ly_khoa là bảng thực)
    // Kiểm tra xem quan_ly_khoa có phải là VIEW hay TABLE
    const [viewCheckQlk] = await connection.query(`
      SELECT TABLE_TYPE 
      FROM information_schema.TABLES 
      WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'quan_ly_khoa'
    `);

    if (viewCheckQlk.length > 0 && viewCheckQlk[0].TABLE_TYPE === 'BASE TABLE') {
      console.log('  + Đang di chuyển dữ liệu cán bộ từ bảng `quan_ly_khoa` sang \`tk_khoa_&_giang_vien\`...');
      const [qlkRows] = await connection.query('SELECT * FROM quan_ly_khoa');
      for (const qlk of qlkRows) {
        // Kiểm tra xem đã có bản ghi theo user_id hoặc ma_can_bo chưa
        const [existing] = await connection.query(
          'SELECT id FROM \`tk_khoa_&_giang_vien\` WHERE (user_id IS NOT NULL AND user_id = ?) OR ma_gv = ?',
          [qlk.user_id, qlk.ma_can_bo]
        );

        if (existing.length > 0) {
          // Update chuc_vu và thông tin
          await connection.query(
            'UPDATE \`tk_khoa_&_giang_vien\` SET chuc_vu = COALESCE(?, chuc_vu), khoa_id = COALESCE(?, khoa_id), so_dien_thoai = COALESCE(?, so_dien_thoai) WHERE id = ?',
            [qlk.chuc_vu, qlk.khoa_id, qlk.so_dien_thoai, existing[0].id]
          );
        } else {
          // Insert mới cán bộ vào tk_khoa_&_giang_vien
          await connection.query(
            `INSERT INTO \`tk_khoa_&_giang_vien\` 
             (user_id, khoa_id, ma_gv, ho_ten, email, so_dien_thoai, chuc_vu, is_active, is_deleted)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              qlk.user_id,
              qlk.khoa_id || 1,
              qlk.ma_can_bo,
              qlk.ho_ten,
              qlk.email,
              qlk.so_dien_thoai,
              qlk.chuc_vu || 'Trợ lý Giáo vụ Khoa',
              qlk.is_active !== undefined ? qlk.is_active : 1,
              qlk.is_deleted !== undefined ? qlk.is_deleted : 0
            ]
          );
        }
      }
      // Xóa bảng vật lý cũ quan_ly_khoa
      await connection.query('DROP TABLE IF EXISTS quan_ly_khoa');
      console.log('  + Đã di chuyển xong dữ liệu và giải phóng bảng vật lý quan_ly_khoa.');
    }

    // -------------------------------------------------------------
    // BƯỚC 3: TẠO COMPATIBILITY VIEWS CHO giang_vien VÀ quan_ly_khoa
    // -------------------------------------------------------------
    console.log('\n[3/4] Tạo View tương thích ngược giang_vien & quan_ly_khoa...');
    // View giang_vien (dành cho mọi query cũ chưa kịp sửa)
    await connection.query('DROP VIEW IF EXISTS giang_vien');
    await connection.query('CREATE OR REPLACE VIEW giang_vien AS SELECT * FROM \`tk_khoa_&_giang_vien\`');
    console.log('  + Đã tạo VIEW giang_vien -> \`tk_khoa_&_giang_vien\`');

    // View quan_ly_khoa (dành cho query cán bộ quản lý khoa)
    await connection.query('DROP VIEW IF EXISTS quan_ly_khoa');
    await connection.query(`
      CREATE OR REPLACE VIEW quan_ly_khoa AS 
      SELECT 
        id, 
        user_id, 
        ma_gv AS ma_can_bo, 
        ho_ten, 
        email, 
        so_dien_thoai, 
        khoa_id, 
        chuc_vu, 
        avatar_url, 
        is_active, 
        is_deleted, 
        created_at 
      FROM \`tk_khoa_&_giang_vien\`
    `);
    console.log('  + Đã tạo VIEW quan_ly_khoa -> \`tk_khoa_&_giang_vien\`');

    // -------------------------------------------------------------
    // BƯỚC 4: TẠO BẢNG thong_bao_he_thong
    // -------------------------------------------------------------
    console.log('\n[4/4] Khởi tạo bảng thong_bao_he_thong...');
    await connection.query(`
      CREATE TABLE IF NOT EXISTS thong_bao_he_thong (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL,
        nguoi_gui_id INT NULL,
        vai_tro_nguoi_nhan ENUM('admin', 'faculty_manager', 'teacher', 'student') NOT NULL,
        tieu_de VARCHAR(255) NOT NULL,
        noi_dung TEXT NOT NULL,
        loai_thong_bao VARCHAR(50) NOT NULL,
        muc_do_uu_tien ENUM('LOW', 'NORMAL', 'HIGH', 'URGENT') DEFAULT 'NORMAL',
        duong_dan_dieu_huong VARCHAR(255) NULL,
        du_lieu_phu JSON NULL,
        da_doc BOOLEAN DEFAULT FALSE,
        thoi_gian_doc DATETIME NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_user_unread (user_id, da_doc),
        INDEX idx_user_created (user_id, created_at DESC)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);
    console.log('  + Đã tạo bảng thong_bao_he_thong thành công!');

    await connection.commit();
    console.log('\n=== TỐI ƯU DATABASE THÀNH CÔNG RỰC RỠ 100%! ===');
    process.exit(0);
  } catch (err) {
    if (connection) await connection.rollback();
    console.error('Lỗi trong quá trình tối ưu database:', err);
    process.exit(1);
  } finally {
    if (connection) connection.release();
  }
}

runOptimization();
