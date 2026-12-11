const { pool } = require('../../config/db');
const fcmService = require('../../services/fcmService');
const {
  syncExpiredSchedulesAndExams,
  enrichSessionLifecycle
} = require('../../services/scheduleLifecycleService');
const { evaluateClassSessionWindow } = require('../../utils/scheduleTimeHelper');
const {
  normalizeYmd,
  formatYmdToVi,
  assertCourseDateInSemester,
  normalizeCohortInput
} = require('../../utils/semesterHelper');
const {
  ensureCourseDateColumns,
  evaluateCourseCompletion,
  validateCourseDateRange
} = require('../../utils/courseCompletionHelper');

/**
 * Controller Quản lý Học phần & Buổi học (Admin)
 * Quản lý các bảng: lop_hoc_phan, buoi_hoc
 */
const courseController = {
  // --- LỚP HỌC PHẦN ---
  async getAllCourses(req, res) {
    try {
      await ensureCourseDateColumns();
      const { facultyId, classId, semesterId, cohort } = req.query;
      let query = `
        SELECT 
          lhp.*,
          DATE_FORMAT(lhp.ngay_bat_dau, '%Y-%m-%d') AS ngay_bat_dau,
          DATE_FORMAT(lhp.ngay_ket_thuc, '%Y-%m-%d') AS ngay_ket_thuc,
          mh.ten_mon, mh.ma_mon, mh.so_tin_chi, mh.so_buoi_hoc, mh.khoa_id,
          k.ten_khoa, k.ma_khoa,
          hk.ten_hoc_ky, hk.nam_hoc,
          DATE_FORMAT(hk.ngay_bat_dau, '%Y-%m-%d') AS hoc_ky_ngay_bat_dau,
          DATE_FORMAT(hk.ngay_ket_thuc, '%Y-%m-%d') AS hoc_ky_ngay_ket_thuc,
          hk.is_active AS hoc_ky_is_active,
          gv.ho_ten AS ten_giang_vien, gv.email AS email_giang_vien,
          (SELECT COUNT(*) FROM buoi_hoc bh WHERE bh.lop_hoc_phan_id = lhp.id AND bh.is_deleted = FALSE) AS total_sessions,
          (SELECT COUNT(*) FROM dang_ky_hoc_phan dkhp WHERE dkhp.lop_hoc_phan_id = lhp.id) AS total_enrolled_students,
          (SELECT COUNT(*) FROM dang_ky_hoc_phan dkhp_p WHERE dkhp_p.lop_hoc_phan_id = lhp.id AND dkhp_p.ket_qua = 'Dat') AS total_passed_students,
          (
            SELECT GROUP_CONCAT(DISTINCT sv.lop_id)
            FROM dang_ky_hoc_phan dkhp3
            JOIN sinh_vien sv ON dkhp3.sinh_vien_id = sv.id
            WHERE dkhp3.lop_hoc_phan_id = lhp.id
          ) AS enrolled_class_ids,
          (
            SELECT GROUP_CONCAT(DISTINCT l.ten_lop SEPARATOR ', ')
            FROM dang_ky_hoc_phan dkhp2
            JOIN sinh_vien sv2 ON dkhp2.sinh_vien_id = sv2.id
            JOIN lop l ON sv2.lop_id = l.id
            WHERE dkhp2.lop_hoc_phan_id = lhp.id
          ) AS enrolled_class_names,
          (
            SELECT GROUP_CONCAT(DISTINCT l.khoa_hoc ORDER BY l.khoa_hoc SEPARATOR ',')
            FROM dang_ky_hoc_phan dkhp4
            JOIN sinh_vien sv4 ON dkhp4.sinh_vien_id = sv4.id
            JOIN lop l ON sv4.lop_id = l.id
            WHERE dkhp4.lop_hoc_phan_id = lhp.id AND l.khoa_hoc IS NOT NULL
          ) AS enrolled_cohorts
        FROM lop_hoc_phan lhp
        JOIN mon_hoc mh ON lhp.mon_hoc_id = mh.id AND mh.is_deleted = FALSE
        LEFT JOIN khoa k ON mh.khoa_id = k.id AND k.is_deleted = FALSE
        JOIN hoc_ky hk ON lhp.hoc_ky_id = hk.id AND hk.is_deleted = FALSE
        LEFT JOIN \`tk_khoa_&_giang_vien\` gv ON lhp.giang_vien_id = gv.id AND gv.is_deleted = FALSE
        WHERE lhp.is_deleted = FALSE
      `;
      const params = [];

      if (facultyId && facultyId !== 'all') {
        query += ' AND mh.khoa_id = ?';
        params.push(facultyId);
      }
      if (semesterId && semesterId !== 'all') {
        query += ' AND lhp.hoc_ky_id = ?';
        params.push(semesterId);
      }
      if (cohort && cohort !== 'all') {
        query += ` AND EXISTS (
          SELECT 1 FROM dang_ky_hoc_phan dkhp_c
          JOIN sinh_vien sv_c ON dkhp_c.sinh_vien_id = sv_c.id
          JOIN lop l_c ON sv_c.lop_id = l_c.id
          WHERE dkhp_c.lop_hoc_phan_id = lhp.id AND l_c.khoa_hoc = ?
        )`;
        params.push(normalizeCohortInput(cohort));
      }
      if (classId && classId !== 'all') {
        query += ` AND EXISTS (
          SELECT 1 FROM dang_ky_hoc_phan dkhp_sub
          JOIN sinh_vien sv_sub ON dkhp_sub.sinh_vien_id = sv_sub.id
          WHERE dkhp_sub.lop_hoc_phan_id = lhp.id AND sv_sub.lop_id = ?
        )`;
        params.push(classId);
      }

      query += ' ORDER BY lhp.id DESC';
      const [rows] = await pool.query(query, params);
      const enriched = rows.map((row) => ({
        ...row,
        ...evaluateCourseCompletion(row)
      }));
      const { enrichCoursesWithCurriculum } = require('../../services/curriculumPlanningService');
      const withCurriculum = await enrichCoursesWithCurriculum(enriched);
      return res.status(200).json({ success: true, data: withCurriculum });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  async openCoursesFromPlan(req, res) {
    try {
      const { batchOpenCoursesFromPlan } = require('../../services/curriculumPlanningService');
      const result = await batchOpenCoursesFromPlan(req.body);
      return res.status(201).json({
        success: true,
        message: `Đã mở thành công ${result.createdCount} Lớp học phần cho lớp ${result.className} (${result.semesterLabel})${result.totalEnrolled > 0 ? ` và tự động ghi danh ${result.totalEnrolled} lượt sinh viên` : ''}${result.skippedCount > 0 ? ` (bỏ qua ${result.skippedCount} môn đã mở trước đó)` : ''}!`,
        data: result
      });
    } catch (error) {
      console.error('[courseController.openCoursesFromPlan]', error);
      return res.status(400).json({ success: false, message: error.message });
    }
  },

  async createCourse(req, res) {
    try {
      await ensureCourseDateColumns();
      const {
        ma_lhp,
        ten_lhp,
        mon_hoc_id,
        hoc_ky_id,
        giang_vien_id,
        phong_hoc_mac_dinh,
        so_luong_toi_da,
        lop_id,
        ngay_bat_dau,
        ngay_ket_thuc
      } = req.body;
      if (!ma_lhp || !ten_lhp || !mon_hoc_id || !hoc_ky_id) {
        return res.status(400).json({ success: false, message: 'Vui lòng điền đủ các trường bắt buộc của Lớp học phần.' });
      }

      const [hkRows] = await pool.execute(
        'SELECT id, ten_hoc_ky, nam_hoc, ngay_bat_dau, ngay_ket_thuc FROM hoc_ky WHERE id = ? AND is_deleted = FALSE',
        [hoc_ky_id]
      );
      if (hkRows.length === 0) {
        return res.status(400).json({ success: false, message: 'Học kỳ được chọn không tồn tại hoặc đã bị xóa.' });
      }
      const targetSemester = hkRows[0];

      const dateCheck = validateCourseDateRange(ngay_bat_dau, ngay_ket_thuc, targetSemester);
      if (!dateCheck.ok) {
        return res.status(400).json({ success: false, message: dateCheck.message });
      }

      const [result] = await pool.execute(
        `INSERT INTO lop_hoc_phan
          (ma_lhp, ten_lhp, mon_hoc_id, hoc_ky_id, hoc_ky, nam_hoc, ngay_bat_dau, ngay_ket_thuc, giang_vien_id, phong_hoc_mac_dinh, so_luong_toi_da)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          ma_lhp,
          ten_lhp,
          mon_hoc_id,
          hoc_ky_id,
          targetSemester.ten_hoc_ky,
          targetSemester.nam_hoc,
          dateCheck.ngay_bat_dau,
          dateCheck.ngay_ket_thuc,
          giang_vien_id || null,
          phong_hoc_mac_dinh || null,
          so_luong_toi_da || 50
        ]
      );

      const newCourseId = result.insertId;
      let enrolledCount = 0;

      // Nếu có chọn lớp sinh hoạt, tự động ghi danh tất cả sinh viên của lớp vào LHP này
      if (lop_id) {
        const [students] = await pool.query(
          'SELECT id FROM sinh_vien WHERE lop_id = ? AND is_deleted = FALSE',
          [lop_id]
        );
        for (const sv of students) {
          await pool.execute(
            `INSERT INTO dang_ky_hoc_phan (lop_hoc_phan_id, sinh_vien_id, phuong_thuc, ghi_chu) 
             VALUES (?, ?, 'admin', 'Ghi danh theo lớp sinh hoạt khi tạo LHP') 
             ON DUPLICATE KEY UPDATE ngay_dang_ky = NOW()`,
            [newCourseId, sv.id]
          );
        }
        enrolledCount = students.length;
      }

      return res.status(201).json({
        success: true,
        message: `Tạo lớp học phần thành công!${enrolledCount > 0 ? ` Đã tự động ghi danh ${enrolledCount} sinh viên của lớp vào học phần.` : ''}`,
        data: { id: newCourseId, enrolledCount }
      });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  // --- BUỔI HỌC (SESSIONS) ---
  // Lấy tất cả buổi học toàn hệ thống có lọc theo LHP, Khoa, Khóa (K23/K24...), Lớp, Ngày hoặc Học kỳ
  async getAllSessions(req, res) {
    try {
      await syncExpiredSchedulesAndExams();
      const { courseId, date, semesterId, facultyId, classId, cohort } = req.query;
      let query = `
        SELECT 
          bh.*,
          lhp.ma_lhp, lhp.ten_lhp,
          mh.ten_mon, mh.ma_mon, mh.so_buoi_hoc, mh.khoa_id,
          k.ten_khoa, k.ma_khoa,
          hk.id AS hoc_ky_id, hk.ten_hoc_ky, hk.nam_hoc,
          DATE_FORMAT(hk.ngay_bat_dau, '%Y-%m-%d') AS hoc_ky_ngay_bat_dau,
          DATE_FORMAT(hk.ngay_ket_thuc, '%Y-%m-%d') AS hoc_ky_ngay_ket_thuc,
          gv.ho_ten AS ten_giang_vien,
          (SELECT COUNT(*) FROM dang_ky_hoc_phan dkhp WHERE dkhp.lop_hoc_phan_id = lhp.id) AS total_enrolled,
          (SELECT COUNT(*) FROM lich_su_diem_danh dd WHERE dd.buoi_hoc_id = bh.id AND dd.trang_thai = 'Present') AS count_present,
          (SELECT COUNT(*) FROM lich_su_diem_danh dd WHERE dd.buoi_hoc_id = bh.id AND dd.trang_thai = 'Late') AS count_late,
          (SELECT COUNT(*) FROM lich_su_diem_danh dd WHERE dd.buoi_hoc_id = bh.id AND dd.trang_thai = 'Absent') AS count_absent,
          (
            SELECT GROUP_CONCAT(DISTINCT sv.lop_id)
            FROM dang_ky_hoc_phan dkhp3
            JOIN sinh_vien sv ON dkhp3.sinh_vien_id = sv.id
            WHERE dkhp3.lop_hoc_phan_id = lhp.id
          ) AS enrolled_class_ids,
          (
            SELECT GROUP_CONCAT(DISTINCT l.ten_lop SEPARATOR ', ')
            FROM dang_ky_hoc_phan dkhp2
            JOIN sinh_vien sv2 ON dkhp2.sinh_vien_id = sv2.id
            JOIN lop l ON sv2.lop_id = l.id
            WHERE dkhp2.lop_hoc_phan_id = lhp.id
          ) AS enrolled_class_names,
          (
            SELECT GROUP_CONCAT(DISTINCT l.khoa_hoc ORDER BY l.khoa_hoc SEPARATOR ',')
            FROM dang_ky_hoc_phan dkhp4
            JOIN sinh_vien sv4 ON dkhp4.sinh_vien_id = sv4.id
            JOIN lop l ON sv4.lop_id = l.id
            WHERE dkhp4.lop_hoc_phan_id = lhp.id AND l.khoa_hoc IS NOT NULL
          ) AS enrolled_cohorts
        FROM buoi_hoc bh
        JOIN lop_hoc_phan lhp ON bh.lop_hoc_phan_id = lhp.id AND lhp.is_deleted = FALSE
        JOIN mon_hoc mh ON lhp.mon_hoc_id = mh.id AND mh.is_deleted = FALSE
        LEFT JOIN khoa k ON mh.khoa_id = k.id AND k.is_deleted = FALSE
        JOIN hoc_ky hk ON lhp.hoc_ky_id = hk.id AND hk.is_deleted = FALSE
        LEFT JOIN \`tk_khoa_&_giang_vien\` gv ON lhp.giang_vien_id = gv.id AND gv.is_deleted = FALSE
        WHERE bh.is_deleted = FALSE
      `;
      const params = [];

      if (courseId && courseId !== 'all') {
        query += ' AND bh.lop_hoc_phan_id = ?';
        params.push(courseId);
      }
      if (date) {
        query += ' AND bh.ngay_hoc = ?';
        params.push(date);
      }
      if (semesterId && semesterId !== 'all') {
        query += ' AND lhp.hoc_ky_id = ?';
        params.push(semesterId);
      }
      if (facultyId && facultyId !== 'all') {
        query += ' AND mh.khoa_id = ?';
        params.push(facultyId);
      }
      if (cohort && cohort !== 'all') {
        query += ` AND EXISTS (
          SELECT 1 FROM dang_ky_hoc_phan dkhp_c
          JOIN sinh_vien sv_c ON dkhp_c.sinh_vien_id = sv_c.id
          JOIN lop l_c ON sv_c.lop_id = l_c.id
          WHERE dkhp_c.lop_hoc_phan_id = lhp.id AND l_c.khoa_hoc = ?
        )`;
        params.push(normalizeCohortInput(cohort));
      }
      if (classId && classId !== 'all') {
        query += ` AND EXISTS (
          SELECT 1 FROM dang_ky_hoc_phan dkhp_sub
          JOIN sinh_vien sv_sub ON dkhp_sub.sinh_vien_id = sv_sub.id
          WHERE dkhp_sub.lop_hoc_phan_id = lhp.id AND sv_sub.lop_id = ?
        )`;
        params.push(classId);
      }

      query += ' ORDER BY bh.ngay_hoc DESC, bh.ca_hoc ASC';

      const [rows] = await pool.query(query, params);
      const now = new Date();
      return res.status(200).json({
        success: true,
        data: rows.map((row) => enrichSessionLifecycle(row, now))
      });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  async getSessionsByCourse(req, res) {
    try {
      const { courseId } = req.params;
      const query = `
        SELECT 
          bh.*,
          (SELECT COUNT(*) FROM lich_su_diem_danh dd WHERE dd.buoi_hoc_id = bh.id AND dd.trang_thai = 'Present') AS count_present,
          (SELECT COUNT(*) FROM lich_su_diem_danh dd WHERE dd.buoi_hoc_id = bh.id AND dd.trang_thai = 'Late') AS count_late,
          (SELECT COUNT(*) FROM lich_su_diem_danh dd WHERE dd.buoi_hoc_id = bh.id AND dd.trang_thai = 'Absent') AS count_absent
        FROM buoi_hoc bh
        WHERE bh.lop_hoc_phan_id = ? AND bh.is_deleted = FALSE
        ORDER BY bh.ngay_hoc ASC
      `;
      const [rows] = await pool.execute(query, [courseId]);
      return res.status(200).json({ success: true, data: rows });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  async createSession(req, res) {
    try {
      // Hỗ trợ tạo hàng loạt nhiều buổi học cùng lúc (Batch/Weekly Multi-subject)
      const rawSessions = Array.isArray(req.body)
        ? req.body
        : (Array.isArray(req.body?.sessions) ? req.body.sessions : null);

      if (rawSessions && rawSessions.length > 0) {
        const prepared = [];
        for (const item of rawSessions) {
          const { lop_hoc_phan_id, ngay_hoc, ca_hoc, phong_hoc, ghi_chu, gio_bat_dau, gio_ket_thuc } = item;
          if (!lop_hoc_phan_id || !ngay_hoc || !ca_hoc || !phong_hoc) continue;

          const formattedDate = normalizeYmd(ngay_hoc);
          const dateCheck = await assertCourseDateInSemester(pool, lop_hoc_phan_id, formattedDate, 'Ngày học');
          if (!dateCheck.ok) {
            return res.status(400).json({ success: false, message: dateCheck.message });
          }

          let startTime = gio_bat_dau || '07:00:00';
          let endTime = gio_ket_thuc || '09:15:00';
          if (ca_hoc) {
            const timeMatch = String(ca_hoc).match(/(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})/);
            if (timeMatch) {
              startTime = `${timeMatch[1].padStart(2, '0')}:${timeMatch[2]}:00`;
              endTime = `${timeMatch[3].padStart(2, '0')}:${timeMatch[4]}:00`;
            }
          }

          prepared.push([lop_hoc_phan_id, formattedDate, String(ca_hoc), startTime, endTime, phong_hoc, ghi_chu || null]);
        }

        const insertedIds = [];
        for (const values of prepared) {
          const [result] = await pool.execute(
            'INSERT INTO buoi_hoc (lop_hoc_phan_id, ngay_hoc, ca_hoc, gio_bat_dau, gio_ket_thuc, phong_hoc, ghi_chu) VALUES (?, ?, ?, ?, ?, ?, ?)',
            values
          );
          insertedIds.push(result.insertId);
        }

        return res.status(201).json({
          success: true,
          message: `Thêm thành công ${insertedIds.length} buổi học vào lịch trình!`,
          data: { insertedIds, count: insertedIds.length }
        });
      }

      const { lop_hoc_phan_id, ngay_hoc, ca_hoc, phong_hoc, ghi_chu, gio_bat_dau, gio_ket_thuc } = req.body;
      if (!lop_hoc_phan_id || !ngay_hoc || !ca_hoc || !phong_hoc) {
        return res.status(400).json({ success: false, message: 'Vui lòng nhập đủ lớp học phần, ngày học, ca học và phòng học.' });
      }

      const formattedDate = normalizeYmd(ngay_hoc);
      const dateCheck = await assertCourseDateInSemester(pool, lop_hoc_phan_id, formattedDate, 'Ngày học');
      if (!dateCheck.ok) {
        return res.status(400).json({ success: false, message: dateCheck.message });
      }

      // Trích xuất giờ bắt đầu và kết thúc từ ca_hoc nếu chưa có
      let startTime = gio_bat_dau || '07:00:00';
      let endTime = gio_ket_thuc || '09:15:00';
      if (ca_hoc) {
        const timeMatch = String(ca_hoc).match(/(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})/);
        if (timeMatch) {
          startTime = `${timeMatch[1].padStart(2, '0')}:${timeMatch[2]}:00`;
          endTime = `${timeMatch[3].padStart(2, '0')}:${timeMatch[4]}:00`;
        }
      }

      const [result] = await pool.execute(
        'INSERT INTO buoi_hoc (lop_hoc_phan_id, ngay_hoc, ca_hoc, gio_bat_dau, gio_ket_thuc, phong_hoc, ghi_chu) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [lop_hoc_phan_id, formattedDate, String(ca_hoc), startTime, endTime, phong_hoc, ghi_chu || null]
      );

      return res.status(201).json({
        success: true,
        message: 'Thêm buổi học thành công!',
        data: { id: result.insertId }
      });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  async updateSession(req, res) {
    try {
      const { id } = req.params;
      const { lop_hoc_phan_id, ngay_hoc, ca_hoc, phong_hoc, ghi_chu, is_active, gio_bat_dau, gio_ket_thuc } = req.body;
      if (!ngay_hoc || !ca_hoc || !phong_hoc) {
        return res.status(400).json({ success: false, message: 'Vui lòng nhập đủ ngày học, ca học và phòng học.' });
      }

      // Chuẩn hóa ngày an toàn tránh lệch múi giờ & kiểm tra thuộc khung thời gian học kỳ
      const formattedDate = normalizeYmd(ngay_hoc);
      let effectiveCourseId = lop_hoc_phan_id;
      if (!effectiveCourseId) {
        const [[existingSession]] = await pool.execute('SELECT lop_hoc_phan_id FROM buoi_hoc WHERE id = ?', [id]);
        effectiveCourseId = existingSession?.lop_hoc_phan_id;
      }
      if (effectiveCourseId) {
        const dateCheck = await assertCourseDateInSemester(pool, effectiveCourseId, formattedDate, 'Ngày học');
        if (!dateCheck.ok) {
          return res.status(400).json({ success: false, message: dateCheck.message });
        }
      }

      // Trích xuất giờ bắt đầu và kết thúc từ ca_hoc nếu chưa có
      let startTime = gio_bat_dau || '07:00:00';
      let endTime = gio_ket_thuc || '09:15:00';
      if (ca_hoc) {
        const timeMatch = String(ca_hoc).match(/(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})/);
        if (timeMatch) {
          startTime = `${timeMatch[1].padStart(2, '0')}:${timeMatch[2]}:00`;
          endTime = `${timeMatch[3].padStart(2, '0')}:${timeMatch[4]}:00`;
        }
      }

      await pool.execute(
        `UPDATE buoi_hoc 
         SET lop_hoc_phan_id = COALESCE(?, lop_hoc_phan_id),
             ngay_hoc = ?, 
             ca_hoc = ?, 
             gio_bat_dau = ?,
             gio_ket_thuc = ?,
             phong_hoc = ?, 
             ghi_chu = ?, 
             is_active = ? 
         WHERE id = ?`,
        [
          lop_hoc_phan_id || null,
          formattedDate, 
          String(ca_hoc),
          startTime,
          endTime,
          phong_hoc, 
          ghi_chu || null, 
          typeof is_active !== 'undefined' ? (is_active ? 1 : 0) : 1, 
          id
        ]
      );

      // Tự động bắn thông báo FCM cho sinh viên trong lớp học phần khi có thay đổi lịch / phòng
      try {
        const [[sessionInfo]] = await pool.query(
          `SELECT bh.lop_hoc_phan_id, lhp.ten_lhp, mh.ten_mon 
           FROM buoi_hoc bh 
           JOIN lop_hoc_phan lhp ON bh.lop_hoc_phan_id = lhp.id 
           JOIN mon_hoc mh ON lhp.mon_hoc_id = mh.id 
           WHERE bh.id = ?`,
          [id]
        );
        if (sessionInfo) {
          fcmService.sendToClassCourse(sessionInfo.lop_hoc_phan_id, {
            tieuDe: `🔄 Thay đổi lịch học môn ${sessionInfo.ten_mon || sessionInfo.ten_lhp}`,
            noiDung: `Buổi học ngày ${formattedDate} (${ca_hoc}) đã cập nhật: Phòng học ${phong_hoc}. ${ghi_chu ? 'Ghi chú: ' + ghi_chu : ''}`,
            loaiThongBao: 'SCHEDULE_CHANGE',
            mucDoUuTien: 'URGENT',
            duongDanDieuHuong: '/student/schedule',
            duLieuPhu: { sessionId: id, courseId: sessionInfo.lop_hoc_phan_id }
          });
        }
      } catch (errNoti) {
        console.warn('FCM notify schedule change error:', errNoti.message);
      }

      return res.status(200).json({ success: true, message: 'Cập nhật buổi học thành công!' });
    } catch (error) {
      return res.status(500).json({ success: false, message: 'Lỗi cập nhật buổi học: ' + error.message });
    }
  },

  async deleteSession(req, res) {
    try {
      const { id } = req.params;

      // Lấy thông tin buổi học trước khi xóa để bắn thông báo
      let sessionInfo = null;
      try {
        const [[info]] = await pool.query(
          `SELECT bh.lop_hoc_phan_id, bh.ngay_hoc, lhp.ten_lhp, mh.ten_mon 
           FROM buoi_hoc bh 
           JOIN lop_hoc_phan lhp ON bh.lop_hoc_phan_id = lhp.id 
           JOIN mon_hoc mh ON lhp.mon_hoc_id = mh.id 
           WHERE bh.id = ?`,
          [id]
        );
        sessionInfo = info;
      } catch (e) {}

      await pool.execute('UPDATE buoi_hoc SET is_deleted = TRUE, is_active = FALSE WHERE id = ?', [id]);

      // Tự động thông báo nghỉ học khẩn cấp cho sinh viên
      if (sessionInfo) {
        try {
          fcmService.sendToClassCourse(sessionInfo.lop_hoc_phan_id, {
            tieuDe: `🚨 THÔNG BÁO NGHỈ HỌC môn ${sessionInfo.ten_mon || sessionInfo.ten_lhp}`,
            noiDung: `Buổi học ngày ${sessionInfo.ngay_hoc} được hủy/báo nghỉ. Vui lòng theo dõi lịch học bù cập nhật trên hệ thống.`,
            loaiThongBao: 'SCHEDULE_CHANGE',
            mucDoUuTien: 'URGENT',
            duongDanDieuHuong: '/student/schedule',
            duLieuPhu: { sessionId: id, courseId: sessionInfo.lop_hoc_phan_id }
          });
        } catch (errNoti) {
          console.warn('FCM notify session cancelled error:', errNoti.message);
        }
      }

      return res.status(200).json({ success: true, message: 'Xóa buổi học thành công!' });
    } catch (error) {
      return res.status(500).json({ success: false, message: 'Lỗi xóa buổi học: ' + error.message });
    }
  },

  async toggleSessionActive(req, res) {
    try {
      const { id } = req.params;
      const [rows] = await pool.execute('SELECT is_active, ngay_hoc, ca_hoc FROM buoi_hoc WHERE id = ?', [id]);
      if (rows.length === 0) return res.status(404).json({ success: false, message: 'Buổi học không tồn tại.' });

      const newStatus = !rows[0].is_active;
      if (newStatus) {
        const w = evaluateClassSessionWindow(rows[0].ngay_hoc, rows[0].ca_hoc, new Date(), 15);
        if (w.is_expired) {
          return res.status(400).json({
            success: false,
            message: 'Buổi học này đã quá thời gian kết thúc thực tế (Đã hết giờ), không thể mở lại cổng điểm danh.'
          });
        }
      }

      await pool.execute('UPDATE buoi_hoc SET is_active = ? WHERE id = ?', [newStatus, id]);

      return res.status(200).json({
        success: true,
        message: `Đã ${newStatus ? 'mở' : 'khóa'} cổng điểm danh buổi học thành công!`,
        is_active: newStatus
      });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  // Cập nhật lớp học phần
  async updateCourse(req, res) {
    try {
      await ensureCourseDateColumns();
      const { id } = req.params;
      const { ten_lhp, mon_hoc_id, hoc_ky_id, giang_vien_id, phong_hoc_mac_dinh, is_active, ngay_bat_dau, ngay_ket_thuc } = req.body;
      if (!ten_lhp || !mon_hoc_id || !hoc_ky_id) {
        return res.status(400).json({ success: false, message: 'Vui lòng điền đủ tên lớp học phần, môn học và học kỳ.' });
      }

      const [hkRows] = await pool.execute(
        'SELECT id, ten_hoc_ky, nam_hoc, ngay_bat_dau, ngay_ket_thuc FROM hoc_ky WHERE id = ? AND is_deleted = FALSE',
        [hoc_ky_id]
      );
      if (hkRows.length === 0) {
        return res.status(400).json({ success: false, message: 'Học kỳ được chọn không tồn tại hoặc đã bị xóa.' });
      }
      const targetSemester = hkRows[0];
      const dateCheck = validateCourseDateRange(ngay_bat_dau, ngay_ket_thuc, targetSemester);
      if (!dateCheck.ok) {
        return res.status(400).json({ success: false, message: dateCheck.message });
      }

      // Kiểm tra các buổi học đã xếp của LHP này có nằm trong khoảng thời gian LHP (và học kỳ đích) không
      const [[outStats]] = await pool.execute(
        `SELECT COUNT(*) AS cnt, MIN(ngay_hoc) AS min_date, MAX(ngay_hoc) AS max_date
         FROM buoi_hoc
         WHERE lop_hoc_phan_id = ? AND is_deleted = FALSE
           AND (DATE(ngay_hoc) < ? OR DATE(ngay_hoc) > ?)`,
        [id, dateCheck.ngay_bat_dau, dateCheck.ngay_ket_thuc]
      );
      if (Number(outStats?.cnt || 0) > 0) {
        return res.status(400).json({
          success: false,
          message: `Không thể đặt thời gian LHP (${formatYmdToVi(dateCheck.ngay_bat_dau)} → ${formatYmdToVi(dateCheck.ngay_ket_thuc)}) vì đang có ${outStats.cnt} buổi học nằm ngoài khoảng này (${formatYmdToVi(outStats.min_date)} → ${formatYmdToVi(outStats.max_date)}).`
        });
      }

      await pool.execute(
        `UPDATE lop_hoc_phan
         SET ten_lhp = ?, mon_hoc_id = ?, hoc_ky_id = ?, hoc_ky = ?, nam_hoc = ?,
             ngay_bat_dau = ?, ngay_ket_thuc = ?, giang_vien_id = ?, phong_hoc_mac_dinh = ?, is_active = ?
         WHERE id = ?`,
        [
          ten_lhp,
          mon_hoc_id,
          hoc_ky_id,
          targetSemester.ten_hoc_ky,
          targetSemester.nam_hoc,
          dateCheck.ngay_bat_dau,
          dateCheck.ngay_ket_thuc,
          giang_vien_id || null,
          phong_hoc_mac_dinh || null,
          typeof is_active !== 'undefined' ? (is_active ? 1 : 0) : 1,
          id
        ]
      );

      return res.status(200).json({ success: true, message: 'Cập nhật lớp học phần thành công!' });
    } catch (error) {
      return res.status(500).json({ success: false, message: 'Lỗi cập nhật lớp học phần: ' + error.message });
    }
  },

  // Xóa mềm lớp học phần
  async deleteCourse(req, res) {
    try {
      const { id } = req.params;
      await pool.execute('UPDATE lop_hoc_phan SET is_deleted = TRUE, is_active = FALSE WHERE id = ?', [id]);
      return res.status(200).json({ success: true, message: 'Xóa lớp học phần thành công!' });
    } catch (error) {
      return res.status(500).json({ success: false, message: 'Lỗi xóa lớp học phần: ' + error.message });
    }
  },

  // --- QUẢN LÝ SINH VIÊN THEO HỌC TRONG LỚP HỌC PHẦN (DANG_KY_HOC_PHAN) ---
  async getCourseStudents(req, res) {
    try {
      const { courseId } = req.params;
      const query = `
        SELECT 
          sv.id, sv.ma_sv, sv.ho_ten, sv.email, sv.avatar_url, sv.is_active,
          (sv.face_embedding IS NOT NULL) AS has_face_registered,
          l.ten_lop, k.ten_khoa,
          dkhp.ngay_dang_ky, dkhp.dieu_kien_du_thi, dkhp.phuong_thuc, dkhp.ghi_chu,
          (SELECT COUNT(*) FROM lich_su_diem_danh dd JOIN buoi_hoc bh ON dd.buoi_hoc_id = bh.id 
           WHERE bh.lop_hoc_phan_id = ? AND dd.sinh_vien_id = sv.id AND dd.trang_thai = 'Present') AS present_count,
          (SELECT COUNT(*) FROM buoi_hoc bh WHERE bh.lop_hoc_phan_id = ? AND bh.is_deleted = FALSE) AS total_sessions
        FROM dang_ky_hoc_phan dkhp
        JOIN sinh_vien sv ON dkhp.sinh_vien_id = sv.id AND sv.is_deleted = FALSE
        LEFT JOIN lop l ON sv.lop_id = l.id
        LEFT JOIN khoa k ON l.khoa_id = k.id
        WHERE dkhp.lop_hoc_phan_id = ?
        ORDER BY sv.ho_ten ASC
      `;
      const [rows] = await pool.execute(query, [courseId, courseId, courseId]);
      return res.status(200).json({ success: true, data: rows });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  async enrollStudent(req, res) {
    try {
      const { courseId } = req.params;
      const { sinh_vien_id, sinh_vien_ids, lop_id, phuong_thuc, ghi_chu } = req.body;

      // 1. Ghi danh toàn bộ sinh viên của một lớp sinh hoạt
      if (lop_id) {
        const [students] = await pool.query(
          'SELECT id FROM sinh_vien WHERE lop_id = ? AND is_deleted = FALSE',
          [lop_id]
        );
        if (students.length === 0) {
          return res.status(400).json({ success: false, message: 'Lớp sinh hoạt này hiện chưa có sinh viên nào.' });
        }

        for (const sv of students) {
          await pool.execute(
            `INSERT INTO dang_ky_hoc_phan (lop_hoc_phan_id, sinh_vien_id, phuong_thuc, ghi_chu) 
             VALUES (?, ?, 'admin', ?) 
             ON DUPLICATE KEY UPDATE ngay_dang_ky = NOW()`,
            [courseId, sv.id, ghi_chu || 'Gán theo lớp sinh hoạt']
          );
        }

        return res.status(200).json({
          success: true,
          message: `Đã ghi danh thành công toàn bộ ${students.length} sinh viên của lớp vào học phần!`
        });
      }

      // 2. Ghi danh danh sách nhiều sinh viên được chọn
      if (Array.isArray(sinh_vien_ids) && sinh_vien_ids.length > 0) {
        for (const sId of sinh_vien_ids) {
          await pool.execute(
            `INSERT INTO dang_ky_hoc_phan (lop_hoc_phan_id, sinh_vien_id, phuong_thuc, ghi_chu) 
             VALUES (?, ?, ?, ?) 
             ON DUPLICATE KEY UPDATE ngay_dang_ky = NOW()`,
            [courseId, sId, phuong_thuc || 'admin', ghi_chu || null]
          );
        }

        return res.status(200).json({
          success: true,
          message: `Đã ghi danh thành công ${sinh_vien_ids.length} sinh viên vào lớp học phần!`
        });
      }

      // 3. Ghi danh 1 sinh viên lẻ
      if (sinh_vien_id) {
        await pool.execute(
          `INSERT INTO dang_ky_hoc_phan (lop_hoc_phan_id, sinh_vien_id, phuong_thuc, ghi_chu) 
           VALUES (?, ?, ?, ?) 
           ON DUPLICATE KEY UPDATE ngay_dang_ky = NOW(), ghi_chu = VALUES(ghi_chu)`,
          [courseId, sinh_vien_id, phuong_thuc || 'admin', ghi_chu || null]
        );

        return res.status(200).json({ success: true, message: 'Đã thêm sinh viên vào lớp học phần thành công!' });
      }

      return res.status(400).json({ success: false, message: 'Vui lòng chọn lớp hoặc sinh viên cần ghi danh.' });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  async removeStudentFromCourse(req, res) {
    try {
      const { courseId, studentId } = req.params;
      await pool.execute('DELETE FROM dang_ky_hoc_phan WHERE lop_hoc_phan_id = ? AND sinh_vien_id = ?', [courseId, studentId]);
      return res.status(200).json({ success: true, message: 'Đã rút sinh viên khỏi lớp học phần!' });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  async toggleEligibility(req, res) {
    try {
      const { courseId, studentId } = req.params;
      const { dieu_kien_du_thi, ghi_chu } = req.body;
      if (!['du_dieu_kien', 'cam_thi'].includes(dieu_kien_du_thi)) {
        return res.status(400).json({ success: false, message: 'Điều kiện dự thi không hợp lệ.' });
      }

      await pool.execute(
        'UPDATE dang_ky_hoc_phan SET dieu_kien_du_thi = ?, ghi_chu = ? WHERE lop_hoc_phan_id = ? AND sinh_vien_id = ?',
        [dieu_kien_du_thi, ghi_chu || null, courseId, studentId]
      );

      return res.status(200).json({ success: true, message: 'Đã cập nhật điều kiện dự thi của sinh viên!' });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  }
};

module.exports = courseController;
