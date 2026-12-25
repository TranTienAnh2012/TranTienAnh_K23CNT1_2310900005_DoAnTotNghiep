const { pool } = require('../config/db');

let ensurePromise = null;

/**
 * Đảm bảo 4 bảng học vụ mở rộng luôn tồn tại trong MySQL (idempotent, an toàn dữ liệu):
 * - tong_ket_hoc_ky (tổng kết GPA/CPA theo học kỳ)
 * - diem_ren_luyen (điểm rèn luyện SV & duyệt cấp Khoa)
 * - khen_thuong_ky_luat (quyết định khen thưởng / kỷ luật)
 * - y_kien_sinh_vien (ý kiến / phản ánh sinh viên gửi Khoa)
 */
async function ensureAcademicSupportTables() {
  if (ensurePromise) return ensurePromise;

  ensurePromise = (async () => {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS tong_ket_hoc_ky (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        sinh_vien_id INT NOT NULL,
        hoc_ky_id INT NOT NULL,
        so_tin_chi_hoc_ky INT NOT NULL DEFAULT 0,
        gpa_he10 FLOAT NOT NULL DEFAULT 0,
        gpa_he4 FLOAT NOT NULL DEFAULT 0,
        so_tin_chi_tich_luy INT NOT NULL DEFAULT 0,
        cpa_tich_luy_he4 FLOAT NOT NULL DEFAULT 0,
        xep_loai_hoc_luc ENUM('XuatSac', 'Gioi', 'Kha', 'TrungBinh', 'Yeu', 'Kem') NOT NULL DEFAULT 'TrungBinh',
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        CONSTRAINT fk_tkhk_sinhvien FOREIGN KEY (sinh_vien_id)
          REFERENCES sinh_vien(id) ON DELETE CASCADE ON UPDATE CASCADE,
        CONSTRAINT fk_tkhk_hocky FOREIGN KEY (hoc_ky_id)
          REFERENCES hoc_ky(id) ON DELETE RESTRICT ON UPDATE CASCADE,
        UNIQUE KEY uq_sv_hocky_tongket (sinh_vien_id, hoc_ky_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS diem_ren_luyen (
        id INT AUTO_INCREMENT PRIMARY KEY,
        sinh_vien_id INT NOT NULL,
        hoc_ky_id INT NOT NULL,
        diem_tu_danh_gia INT NOT NULL DEFAULT 0,
        diem_lop_danh_gia INT NOT NULL DEFAULT 0,
        diem_khoa_duyet INT NOT NULL DEFAULT 0,
        xep_loai ENUM('XuatSac', 'Tot', 'Kha', 'TrungBinh', 'Yeu', 'Kem') NOT NULL DEFAULT 'Kha',
        trang_thai_duyet ENUM('ChoSinhVienCham', 'ChoLopDuyet', 'ChoKhoaDuyet', 'DaKhoaDiem') NOT NULL DEFAULT 'ChoSinhVienCham',
        ngay_duyet DATETIME NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT fk_drl_sinhvien FOREIGN KEY (sinh_vien_id)
          REFERENCES sinh_vien(id) ON DELETE CASCADE ON UPDATE CASCADE,
        CONSTRAINT fk_drl_hocky FOREIGN KEY (hoc_ky_id)
          REFERENCES hoc_ky(id) ON DELETE RESTRICT ON UPDATE CASCADE,
        UNIQUE KEY uq_sv_hocky_drl (sinh_vien_id, hoc_ky_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS khen_thuong_ky_luat (
        id INT AUTO_INCREMENT PRIMARY KEY,
        sinh_vien_id INT NOT NULL,
        loai ENUM('KhenThuong', 'KyLuat') NOT NULL,
        hinh_thuc VARCHAR(150) NOT NULL,
        noi_dung TEXT NOT NULL,
        so_quyet_dinh VARCHAR(100) NULL,
        ngay_quyet_dinh DATE NULL,
        co_quan_ban_hanh VARCHAR(150) DEFAULT 'Trường / Khoa',
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT fk_ktkl_sinhvien FOREIGN KEY (sinh_vien_id)
          REFERENCES sinh_vien(id) ON DELETE CASCADE ON UPDATE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS y_kien_sinh_vien (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        sinh_vien_id INT NOT NULL,
        tieu_de VARCHAR(255) NOT NULL,
        noi_dung TEXT NOT NULL,
        danh_muc ENUM('HocTap', 'HocPhi', 'LichThi', 'DiemDanh', 'HoSoCaNhan', 'Khac') NOT NULL DEFAULT 'HocTap',
        file_dinh_kem VARCHAR(255) NULL,
        trang_thai ENUM('TiepNhan', 'DangXuLy', 'DaPhanHoi', 'Dong') NOT NULL DEFAULT 'TiepNhan',
        noi_dung_phan_hoi TEXT NULL,
        nguoi_phan_hoi_id INT NULL,
        ngay_phan_hoi DATETIME NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT fk_yksv_sinhvien FOREIGN KEY (sinh_vien_id)
          REFERENCES sinh_vien(id) ON DELETE CASCADE ON UPDATE CASCADE,
        CONSTRAINT fk_yksv_nguoiphanhoi FOREIGN KEY (nguoi_phan_hoi_id)
          REFERENCES users(id) ON DELETE SET NULL ON UPDATE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    return true;
  })().catch((err) => {
    ensurePromise = null;
    throw err;
  });

  return ensurePromise;
}

module.exports = { ensureAcademicSupportTables };
