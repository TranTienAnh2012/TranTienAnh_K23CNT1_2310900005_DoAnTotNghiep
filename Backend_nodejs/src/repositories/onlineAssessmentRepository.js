/**
 * MYSQL REPOSITORY LAYER — Chỉ lưu đúng 2 bảng ACID cốt lõi (Polyglot Persistence):
 *  1. `bai_tap_kiem_tra` (metadata đề thi/bài tập gắn FK với lop_hoc_phan & giang_vien)
 *  2. `bai_lam_sinh_vien` (kết quả điểm & trạng thái bài làm gắn FK với sinh_vien, đồng bộ vào dang_ky_hoc_phan)
 */

const { pool } = require('../config/db');
const { calculateGrades } = require('../domain/gradingPolicy');

let tablesReady = false;

async function ensureOnlineAssessmentTables() {
  if (tablesReady) return true;
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS bai_tap_kiem_tra (
        id INT AUTO_INCREMENT PRIMARY KEY,
        lop_hoc_phan_id INT NOT NULL,
        giang_vien_id INT NOT NULL,
        tieu_de VARCHAR(255) NOT NULL,
        mo_ta TEXT NULL,
        loai_bai ENUM('TracNghiem', 'TuLuan', 'HonHop') NOT NULL DEFAULT 'TracNghiem',
        hang_muc_diem ENUM('ChuyenCan', 'GiuaKy', 'Khac') NOT NULL DEFAULT 'GiuaKy',
        thoi_luong_phut INT NOT NULL DEFAULT 30,
        thoi_gian_mo DATETIME NULL,
        thoi_gian_dong DATETIME NULL,
        so_lan_lam_toi_da INT NOT NULL DEFAULT 1,
        che_do_face_ai ENUM('Off', 'VerifyStart', 'FullProctoring') NOT NULL DEFAULT 'FullProctoring',
        che_do_xu_ly_vi_pham ENUM('FlagForReview', 'AutoSubmit') NOT NULL DEFAULT 'FlagForReview',
        gioi_han_vi_pham INT NOT NULL DEFAULT 5,
        xao_tron_cau_hoi TINYINT(1) NOT NULL DEFAULT 1,
        cho_xem_dap_an TINYINT(1) NOT NULL DEFAULT 1,
        tong_diem DECIMAL(5,2) NOT NULL DEFAULT 10.00,
        trang_thai ENUM('Nhap', 'DaMo', 'DaDong') NOT NULL DEFAULT 'DaMo',
        is_deleted TINYINT(1) NOT NULL DEFAULT 0,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_btkt_lhp (lop_hoc_phan_id),
        INDEX idx_btkt_gv (giang_vien_id),
        CONSTRAINT fk_btkt_lhp FOREIGN KEY (lop_hoc_phan_id) REFERENCES lop_hoc_phan(id) ON DELETE CASCADE ON UPDATE CASCADE,
        CONSTRAINT fk_btkt_gv FOREIGN KEY (giang_vien_id) REFERENCES \`tk_khoa_&_giang_vien\`(id) ON DELETE CASCADE ON UPDATE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS bai_lam_sinh_vien (
        id INT AUTO_INCREMENT PRIMARY KEY,
        bai_tap_id INT NOT NULL,
        sinh_vien_id INT NOT NULL,
        lan_thu INT NOT NULL DEFAULT 1,
        thoi_gian_bat_dau DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        thoi_gian_nop DATETIME NULL,
        cau_tra_loi_json LONGTEXT NULL,
        nhan_xet_giang_vien TEXT NULL,
        diem_trac_nghiem DECIMAL(5,2) NULL,
        diem_tu_luan DECIMAL(5,2) NULL,
        tong_diem DECIMAL(5,2) NULL,
        trang_thai ENUM('DangLam', 'DaNop', 'DaCham', 'BiDinhChi') NOT NULL DEFAULT 'DangLam',
        start_face_similarity DECIMAL(5,4) NULL,
        integrity_score INT NOT NULL DEFAULT 100,
        so_vi_pham INT NOT NULL DEFAULT 0,
        da_dong_bo_bang_diem TINYINT(1) NOT NULL DEFAULT 0,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        UNIQUE KEY uq_blsv_attempt (bai_tap_id, sinh_vien_id, lan_thu),
        INDEX idx_blsv_sv (sinh_vien_id),
        CONSTRAINT fk_blsv_bt FOREIGN KEY (bai_tap_id) REFERENCES bai_tap_kiem_tra(id) ON DELETE CASCADE ON UPDATE CASCADE,
        CONSTRAINT fk_blsv_sv FOREIGN KEY (sinh_vien_id) REFERENCES sinh_vien(id) ON DELETE CASCADE ON UPDATE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    tablesReady = true;
    return true;
  } catch (err) {
    console.warn('[onlineAssessmentRepository.ensureOnlineAssessmentTables]', err.message);
    return false;
  }
}

async function verifyTeacherOwnsLhp(teacherId, lhpId) {
  const [rows] = await pool.execute(
    `SELECT lhp.id, lhp.ma_lhp, lhp.ten_lhp, lhp.mon_hoc_id, mh.ma_mon, mh.ten_mon, hk.ten_hoc_ky, hk.nam_hoc
     FROM lop_hoc_phan lhp
     JOIN mon_hoc mh ON lhp.mon_hoc_id = mh.id
     JOIN hoc_ky hk ON lhp.hoc_ky_id = hk.id
     WHERE lhp.id = ? AND lhp.giang_vien_id = ? AND lhp.is_deleted = FALSE
     LIMIT 1`,
    [lhpId, teacherId]
  );
  return rows[0] || null;
}

async function verifyStudentEnrolledInLhp(studentId, lhpId) {
  const [rows] = await pool.execute(
    `SELECT dkhp.id, lhp.id AS lop_hoc_phan_id, lhp.ma_lhp, lhp.ten_lhp, mh.ma_mon, mh.ten_mon
     FROM dang_ky_hoc_phan dkhp
     JOIN lop_hoc_phan lhp ON dkhp.lop_hoc_phan_id = lhp.id AND lhp.is_deleted = FALSE
     JOIN mon_hoc mh ON lhp.mon_hoc_id = mh.id
     WHERE dkhp.sinh_vien_id = ? AND dkhp.lop_hoc_phan_id = ?
     LIMIT 1`,
    [studentId, lhpId]
  );
  return rows[0] || null;
}

/**
 * Đồng bộ điểm bài kiểm tra đã chấm sang cột `diem_giua_ky` hoặc `diem_chuyen_can` của `dang_ky_hoc_phan`
 * và tự động tính lại tổng kết theo chuẩn 9 bậc NTU (`gradingPolicy.calculateGrades`)
 */
async function syncAssignmentScoresToGradebook(assignmentId, teacherId) {
  const [btRows] = await pool.execute(
    `SELECT bt.*, lhp.ty_le_chuyen_can, lhp.ty_le_giua_ky, lhp.ty_le_cuoi_ky,
            mh.ty_le_chuyen_can AS mh_cc, mh.ty_le_giua_ky AS mh_gk, mh.ty_le_cuoi_ky AS mh_ck
     FROM bai_tap_kiem_tra bt
     JOIN lop_hoc_phan lhp ON bt.lop_hoc_phan_id = lhp.id
     JOIN mon_hoc mh ON lhp.mon_hoc_id = mh.id
     WHERE bt.id = ? AND bt.giang_vien_id = ? AND bt.is_deleted = FALSE
     LIMIT 1`,
    [assignmentId, teacherId]
  );
  if (btRows.length === 0) throw new Error('Không tìm thấy bài tập/kiểm tra thuộc quyền quản lý của bạn.');
  const bt = btRows[0];

  if (!['ChuyenCan', 'GiuaKy'].includes(bt.hang_muc_diem)) {
    throw new Error('Bài tập này thuộc hạng mục "Khác", chỉ các bài hạng mục Chuyên cần hoặc Giữa kỳ mới đồng bộ trực tiếp vào bảng điểm.');
  }

  // Lấy điểm cao nhất của mỗi sinh viên đã nộp/chấm bài này
  const [attempts] = await pool.execute(
    `SELECT sinh_vien_id, MAX(tong_diem) AS best_score
     FROM bai_lam_sinh_vien
     WHERE bai_tap_id = ? AND tong_diem IS NOT NULL AND trang_thai IN ('DaNop', 'DaCham', 'BiDinhChi')
     GROUP BY sinh_vien_id`,
    [assignmentId]
  );

  const targetCol = bt.hang_muc_diem === 'ChuyenCan' ? 'diem_chuyen_can' : 'diem_giua_ky';
  const wCC = bt.ty_le_chuyen_can || bt.mh_cc || 0.1;
  const wGK = bt.ty_le_giua_ky || bt.mh_gk || 0.3;
  const wCK = bt.ty_le_cuoi_ky || bt.mh_ck || 0.6;

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    let syncedCount = 0;

    for (const row of attempts) {
      const score = Math.max(0, Math.min(10, Number(row.best_score)));
      const [dkRows] = await conn.execute(
        `SELECT id, diem_chuyen_can, diem_giua_ky, diem_cuoi_ky, dieu_kien_du_thi
         FROM dang_ky_hoc_phan
         WHERE lop_hoc_phan_id = ? AND sinh_vien_id = ?
         LIMIT 1`,
        [bt.lop_hoc_phan_id, row.sinh_vien_id]
      );
      if (dkRows.length === 0) continue;
      const dk = dkRows[0];

      const nextCC = targetCol === 'diem_chuyen_can' ? score : dk.diem_chuyen_can;
      const nextGK = targetCol === 'diem_giua_ky' ? score : dk.diem_giua_ky;
      const nextCK = dk.diem_cuoi_ky;

      const calc = calculateGrades(nextCC, nextGK, nextCK, wCC, wGK, wCK, dk.dieu_kien_du_thi);

      await conn.execute(
        `UPDATE dang_ky_hoc_phan
         SET ${targetCol} = ?,
             diem_tong_ket_he10 = COALESCE(?, diem_tong_ket_he10),
             diem_tong_ket_he4 = COALESCE(?, diem_tong_ket_he4),
             diem_chu = COALESCE(?, diem_chu),
             ket_qua = CASE WHEN ? IS NOT NULL THEN ? ELSE ket_qua END
         WHERE id = ?`,
        [
          score,
          calc.diem_tong_ket_he10,
          calc.diem_tong_ket_he4,
          calc.diem_chu,
          calc.diem_tong_ket_he10,
          calc.ket_qua,
          dk.id
        ]
      );

      await conn.execute(
        'UPDATE bai_lam_sinh_vien SET da_dong_bo_bang_diem = 1 WHERE bai_tap_id = ? AND sinh_vien_id = ?',
        [assignmentId, row.sinh_vien_id]
      );
      syncedCount++;
    }

    await conn.commit();
    return { syncedCount, targetColumn: targetCol, assignmentTitle: bt.tieu_de };
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

module.exports = {
  ensureOnlineAssessmentTables,
  verifyTeacherOwnsLhp,
  verifyStudentEnrolledInLhp,
  syncAssignmentScoresToGradebook
};
