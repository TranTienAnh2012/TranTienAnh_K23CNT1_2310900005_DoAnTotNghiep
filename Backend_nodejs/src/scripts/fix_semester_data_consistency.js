/**
 * Script chuẩn hóa dữ liệu Học kỳ, Lớp học phần, Buổi học & Ca thi trong MySQL
 * - Đảm bảo chỉ có DUY NHẤT 1 học kỳ có is_active = 1 (khớp ngày hiện tại)
 * - Gắn lại hoc_ky_id đúng cho các lớp học phần có buổi học nằm trong khung thời gian học kỳ tương ứng
 * - Đồng bộ các cột văn bản lop_hoc_phan.hoc_ky & nam_hoc theo bảng hoc_ky
 * - Kiểm tra toàn vẹn: 0 học kỳ trùng nhau, 0 buổi học lệch kỳ, 0 ca thi lệch kỳ
 */
require('dotenv').config({ path: require('path').resolve(__dirname, '../../.env') });
const { pool } = require('../config/db');
const { normalizeYmd, getTodayYmd } = require('../utils/semesterHelper');

async function run() {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const today = getTodayYmd();
    console.log(`[Semester Sync] Ngày hệ thống hiện tại: ${today}`);

    // 1. Lấy danh sách học kỳ hiện có (chưa xóa)
    const [semestersRaw] = await connection.execute(
      `SELECT id, ten_hoc_ky, nam_hoc, ngay_bat_dau, ngay_ket_thuc, is_active
       FROM hoc_ky
       WHERE is_deleted = FALSE
       ORDER BY ngay_bat_dau ASC, id ASC`
    );

    const semesters = semestersRaw.map((s) => ({
      ...s,
      start: normalizeYmd(s.ngay_bat_dau),
      end: normalizeYmd(s.ngay_ket_thuc)
    }));

    // 2. Xác định học kỳ hiện hành duy nhất dựa theo ngày hôm nay
    let activeSem = semesters.find((s) => s.start && s.end && today >= s.start && today <= s.end);
    if (!activeSem && semesters.length > 0) {
      activeSem = semesters[semesters.length - 1];
    }

    if (activeSem) {
      await connection.execute('UPDATE hoc_ky SET is_active = FALSE WHERE is_deleted = FALSE');
      await connection.execute('UPDATE hoc_ky SET is_active = TRUE WHERE id = ?', [activeSem.id]);
      console.log(
        `[Semester Sync] Đặt duy nhất học kỳ hiện hành: #${activeSem.id} "${activeSem.ten_hoc_ky} (${activeSem.nam_hoc})" [${activeSem.start} -> ${activeSem.end}]`
      );
    }

    // 3. Rà soát từng lớp học phần và căn chỉnh hoc_ky_id theo dải ngày thực tế của buổi học
    const [courses] = await connection.execute(`
      SELECT lhp.id, lhp.ma_lhp, lhp.hoc_ky_id,
             COUNT(bh.id) AS so_buoi,
             MIN(bh.ngay_hoc) AS min_ngay,
             MAX(bh.ngay_hoc) AS max_ngay
      FROM lop_hoc_phan lhp
      LEFT JOIN buoi_hoc bh ON bh.lop_hoc_phan_id = lhp.id AND bh.is_deleted = FALSE
      WHERE lhp.is_deleted = FALSE
      GROUP BY lhp.id
      ORDER BY lhp.id ASC
    `);

    let reassignedCourses = 0;
    for (const c of courses) {
      if (Number(c.so_buoi) === 0) continue;
      const minD = normalizeYmd(c.min_ngay);
      const maxD = normalizeYmd(c.max_ngay);
      const currentSem = semesters.find((s) => Number(s.id) === Number(c.hoc_ky_id));
      const fitsCurrent = currentSem && minD >= currentSem.start && maxD <= currentSem.end;

      if (!fitsCurrent) {
        const matchingSem = semesters.find((s) => s.start && s.end && minD >= s.start && maxD <= s.end);
        if (matchingSem) {
          await connection.execute(
            'UPDATE lop_hoc_phan SET hoc_ky_id = ?, hoc_ky = ?, nam_hoc = ? WHERE id = ?',
            [matchingSem.id, matchingSem.ten_hoc_ky, matchingSem.nam_hoc, c.id]
          );
          reassignedCourses += 1;
          console.log(
            `[Semester Sync] Chuyển LHP #${c.id} (${c.ma_lhp}, buổi học ${minD}..${maxD}): hoc_ky_id ${c.hoc_ky_id} -> ${matchingSem.id} (${matchingSem.ten_hoc_ky} ${matchingSem.nam_hoc})`
          );
        }
      }
    }

    // 4. Đồng bộ cột text lop_hoc_phan.hoc_ky & nam_hoc theo đúng bảng hoc_ky cho 100% lớp học phần
    await connection.execute(`
      UPDATE lop_hoc_phan lhp
      JOIN hoc_ky hk ON lhp.hoc_ky_id = hk.id
      SET lhp.hoc_ky = hk.ten_hoc_ky,
          lhp.nam_hoc = hk.nam_hoc
      WHERE lhp.is_deleted = FALSE
    `);

    // 5. Kiểm tra ca_thi lệch học kỳ và căn chỉnh nếu có
    const [exams] = await connection.execute(
      'SELECT id, hoc_ky_id, ngay_thi FROM ca_thi WHERE is_deleted = FALSE'
    );
    let reassignedExams = 0;
    for (const ex of exams) {
      const exDate = normalizeYmd(ex.ngay_thi);
      const currentSem = semesters.find((s) => Number(s.id) === Number(ex.hoc_ky_id));
      const fitsCurrent = currentSem && exDate >= currentSem.start && exDate <= currentSem.end;
      if (!fitsCurrent) {
        const matchingSem = semesters.find((s) => s.start && s.end && exDate >= s.start && exDate <= s.end);
        if (matchingSem) {
          await connection.execute('UPDATE ca_thi SET hoc_ky_id = ? WHERE id = ?', [matchingSem.id, ex.id]);
          reassignedExams += 1;
          console.log(`[Semester Sync] Chuyển Ca thi #${ex.id} (${exDate}): hoc_ky_id ${ex.hoc_ky_id} -> ${matchingSem.id}`);
        }
      }
    }

    await connection.commit();
    console.log(`[Semester Sync] Hoàn tất! Đã căn chỉnh ${reassignedCourses} LHP và ${reassignedExams} ca thi.`);

    // 6. Báo cáo kiểm toán toàn vẹn sau đồng bộ
    const [[audit]] = await connection.query(`
      SELECT
        (SELECT COUNT(*) FROM hoc_ky WHERE is_deleted = FALSE AND is_active = TRUE) AS active_semesters,
        (SELECT COUNT(*) FROM hoc_ky a JOIN hoc_ky b ON a.id < b.id AND a.is_deleted = FALSE AND b.is_deleted = FALSE
          WHERE a.ngay_bat_dau <= b.ngay_ket_thuc AND a.ngay_ket_thuc >= b.ngay_bat_dau) AS overlapping_semesters,
        (SELECT COUNT(*) FROM buoi_hoc bh
          JOIN lop_hoc_phan lhp ON bh.lop_hoc_phan_id = lhp.id AND lhp.is_deleted = FALSE
          JOIN hoc_ky hk ON lhp.hoc_ky_id = hk.id AND hk.is_deleted = FALSE
          WHERE bh.is_deleted = FALSE
            AND (DATE(bh.ngay_hoc) < DATE(hk.ngay_bat_dau) OR DATE(bh.ngay_hoc) > DATE(hk.ngay_ket_thuc))) AS out_of_range_sessions,
        (SELECT COUNT(*) FROM ca_thi ct
          JOIN hoc_ky hk ON ct.hoc_ky_id = hk.id AND hk.is_deleted = FALSE
          WHERE ct.is_deleted = FALSE
            AND (DATE(ct.ngay_thi) < DATE(hk.ngay_bat_dau) OR DATE(ct.ngay_thi) > DATE(hk.ngay_ket_thuc))) AS out_of_range_exams,
        (SELECT COUNT(*) FROM lop_hoc_phan lhp
          JOIN hoc_ky hk ON lhp.hoc_ky_id = hk.id
          WHERE lhp.is_deleted = FALSE AND (lhp.hoc_ky != hk.ten_hoc_ky OR lhp.nam_hoc != hk.nam_hoc)) AS mismatched_course_labels
    `);
    console.log('=== POST-MIGRATION INTEGRITY AUDIT ===');
    console.table([audit]);

    const [finalSem] = await connection.query(
      'SELECT id, ten_hoc_ky, nam_hoc, DATE_FORMAT(ngay_bat_dau, "%Y-%m-%d") AS ngay_bat_dau, DATE_FORMAT(ngay_ket_thuc, "%Y-%m-%d") AS ngay_ket_thuc, is_active FROM hoc_ky WHERE is_deleted = FALSE ORDER BY ngay_bat_dau ASC'
    );
    console.log('=== FINAL HOC_KY ===');
    console.table(finalSem);

    const [finalCourses] = await connection.query(`
      SELECT lhp.id, lhp.ma_lhp, lhp.hoc_ky_id, lhp.hoc_ky, lhp.nam_hoc,
             COUNT(bh.id) AS so_buoi,
             DATE_FORMAT(MIN(bh.ngay_hoc), "%Y-%m-%d") AS min_ngay,
             DATE_FORMAT(MAX(bh.ngay_hoc), "%Y-%m-%d") AS max_ngay
      FROM lop_hoc_phan lhp
      LEFT JOIN buoi_hoc bh ON bh.lop_hoc_phan_id = lhp.id AND bh.is_deleted = FALSE
      WHERE lhp.is_deleted = FALSE
      GROUP BY lhp.id ORDER BY lhp.id
    `);
    console.log('=== FINAL LOP_HOC_PHAN ===');
    console.table(finalCourses);
  } catch (err) {
    await connection.rollback();
    console.error('[Semester Sync] Lỗi:', err);
    process.exitCode = 1;
  } finally {
    connection.release();
    await pool.end();
  }
}

run();
