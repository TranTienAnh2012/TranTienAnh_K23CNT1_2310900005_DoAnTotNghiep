const { pool } = require('../../config/db');
const {
  computeSemesterMeta,
  validateSemesterDates,
  checkSemesterChildrenOutOfRange,
  setSingleActiveSemester,
  parseCohortMeta,
  normalizeCohortInput
} = require('../../utils/semesterHelper');

/**
 * Controller Quản lý Học thuật (Admin)
 * Quản lý các bảng: khoa, lop, mon_hoc, hoc_ky
 */
const academicController = {
  // --- KHOA ---
  async getFaculties(req, res) {
    try {
      const query = `
        SELECT 
          k.*,
          (SELECT COUNT(*) FROM lop l WHERE l.khoa_id = k.id AND l.is_deleted = FALSE) AS total_classes,
          (SELECT COUNT(*) FROM \`tk_khoa_&_giang_vien\` gv WHERE gv.khoa_id = k.id AND gv.is_deleted = FALSE) AS total_teachers,
          (SELECT COUNT(*) FROM sinh_vien sv JOIN lop l ON sv.lop_id = l.id WHERE l.khoa_id = k.id AND sv.is_deleted = FALSE) AS total_students
        FROM khoa k
        WHERE k.is_deleted = FALSE
        ORDER BY k.id ASC
      `;
      const [rows] = await pool.query(query);
      return res.status(200).json({ success: true, data: rows });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  async createFaculty(req, res) {
    try {
      const { ma_khoa, ten_khoa, so_dien_thoai, email, van_phong, truong_khoa } = req.body;
      if (!ma_khoa || !ten_khoa) {
        return res.status(400).json({ success: false, message: 'Mã khoa và Tên khoa không được để trống.' });
      }
      const [result] = await pool.execute(
        'INSERT INTO khoa (ma_khoa, ten_khoa, so_dien_thoai, email, van_phong, truong_khoa) VALUES (?, ?, ?, ?, ?, ?)',
        [ma_khoa, ten_khoa, so_dien_thoai || null, email || null, van_phong || null, truong_khoa || null]
      );
      return res.status(201).json({ success: true, message: 'Thêm khoa thành công!', data: { id: result.insertId } });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  // --- LỚP & KHÓA HỌC ---
  async getClasses(req, res) {
    try {
      const { khoa_id, cohort, khoa_hoc_id } = req.query;
      let query = `
        SELECT l.*, k.ten_khoa, k.ma_khoa,
               kh.ma_khoa_hoc AS kh_ma, kh.ten_khoa_hoc AS kh_ten, kh.nien_khoa AS kh_nien_khoa, kh.trang_thai AS kh_trang_thai,
               (SELECT COUNT(*) FROM sinh_vien sv WHERE sv.lop_id = l.id AND sv.is_deleted = FALSE) AS total_students
        FROM lop l
        LEFT JOIN khoa k ON l.khoa_id = k.id
        LEFT JOIN khoa_hoc kh ON l.khoa_hoc_id = kh.id
        WHERE l.is_deleted = FALSE
      `;
      const params = [];
      if (khoa_id && khoa_id !== 'all') {
        query += ' AND l.khoa_id = ?';
        params.push(khoa_id);
      }
      if (khoa_hoc_id && khoa_hoc_id !== 'all') {
        query += ' AND l.khoa_hoc_id = ?';
        params.push(khoa_hoc_id);
      }
      if (cohort && cohort !== 'all') {
        query += ' AND (l.khoa_hoc = ? OR kh.nien_khoa = ? OR kh.ma_khoa_hoc = ?)';
        const norm = normalizeCohortInput(cohort);
        params.push(norm, norm, String(cohort).trim().toUpperCase());
      }
      query += ' ORDER BY COALESCE(kh.nam_nhap_hoc, 0) DESC, l.khoa_hoc DESC, k.id ASC, l.ten_lop ASC';
      const [rows] = await pool.query(query, params);
      const enriched = rows.map((r) => {
        const meta = parseCohortMeta(r.kh_nien_khoa || r.khoa_hoc);
        const code = r.kh_ma || meta.code;
        const nienKhoa = r.kh_nien_khoa || meta.raw || r.khoa_hoc;
        return {
          ...r,
          khoa_hoc: nienKhoa,
          ma_khoa_hoc: code,
          ten_khoa_hoc: r.kh_ten || (code ? `Khóa ${code.replace(/^K/i, '')}` : ''),
          khoa_hoc_label: code && nienKhoa ? `${code} (${nienKhoa})` : meta.label
        };
      });
      const { enrichClassesWithCurriculum } = require('../../services/curriculumPlanningService');
      const withCurriculum = await enrichClassesWithCurriculum(enriched);
      return res.status(200).json({ success: true, data: withCurriculum });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  async getClassCurriculumPlan(req, res) {
    try {
      const { classId } = req.params;
      const { ctdt_id } = req.query;
      const { getClassCurriculumPlan } = require('../../services/curriculumPlanningService');
      const plan = await getClassCurriculumPlan(classId, ctdt_id);
      if (!plan) {
        return res.status(404).json({ success: false, message: 'Không tìm thấy Lớp sinh hoạt.' });
      }
      return res.status(200).json({ success: true, data: plan });
    } catch (error) {
      console.error('[academicController.getClassCurriculumPlan]', error);
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  async getCohorts(req, res) {
    try {
      const [rows] = await pool.query(`
        SELECT
          kh.*,
          (SELECT COUNT(DISTINCT l.id) FROM lop l WHERE l.khoa_hoc_id = kh.id AND l.is_deleted = FALSE) AS total_classes,
          (SELECT COUNT(DISTINCT l.khoa_id) FROM lop l WHERE l.khoa_hoc_id = kh.id AND l.is_deleted = FALSE) AS total_faculties,
          (SELECT COUNT(*) FROM sinh_vien sv
            JOIN lop l2 ON sv.lop_id = l2.id
            WHERE l2.khoa_hoc_id = kh.id AND l2.is_deleted = FALSE AND sv.is_deleted = FALSE) AS total_students
        FROM khoa_hoc kh
        WHERE kh.is_deleted = FALSE
        ORDER BY kh.nam_nhap_hoc DESC, kh.id DESC
      `);
      const cohorts = rows.map((r) => ({
        id: r.id,
        ma_khoa_hoc: r.ma_khoa_hoc,
        ten_khoa_hoc: r.ten_khoa_hoc,
        nam_nhap_hoc: r.nam_nhap_hoc,
        nam_tot_nghiep: r.nam_tot_nghiep,
        nien_khoa: r.nien_khoa,
        khoa_hoc: r.nien_khoa,
        label: `${r.ma_khoa_hoc} (${r.nien_khoa})`,
        trang_thai: r.trang_thai,
        ghi_chu: r.ghi_chu,
        is_active: Boolean(r.is_active),
        total_classes: Number(r.total_classes || 0),
        total_faculties: Number(r.total_faculties || 0),
        total_students: Number(r.total_students || 0),
        created_at: r.created_at
      }));
      return res.status(200).json({ success: true, data: cohorts });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  async createCohort(req, res) {
    try {
      const { ma_khoa_hoc, ten_khoa_hoc, nam_nhap_hoc, nam_tot_nghiep, trang_thai = 'DangDaoTao', ghi_chu } = req.body;
      const startYear = parseInt(nam_nhap_hoc, 10);
      const endYear = parseInt(nam_tot_nghiep, 10);

      if (!ma_khoa_hoc || !ten_khoa_hoc || Number.isNaN(startYear) || Number.isNaN(endYear)) {
        return res.status(400).json({
          success: false,
          message: 'Vui lòng nhập đầy đủ Mã khóa (vd: K27), Tên khóa, Năm nhập học và Năm tốt nghiệp dự kiến.'
        });
      }
      if (startYear < 2000 || endYear > 2060 || startYear >= endYear) {
        return res.status(400).json({
          success: false,
          message: 'Năm nhập học phải nhỏ hơn Năm tốt nghiệp dự kiến (từ 2000 đến 2060).'
        });
      }

      const cleanCode = String(ma_khoa_hoc).trim().toUpperCase();
      const nienKhoa = `${startYear}-${endYear}`;
      const allowedStatuses = ['DangTuyenSinh', 'DangDaoTao', 'DaTotNghiep'];
      const validStatus = allowedStatuses.includes(trang_thai) ? trang_thai : 'DangDaoTao';

      const [dup] = await pool.execute(
        'SELECT id, ma_khoa_hoc, nien_khoa FROM khoa_hoc WHERE (ma_khoa_hoc = ? OR nien_khoa = ?) AND is_deleted = FALSE',
        [cleanCode, nienKhoa]
      );
      if (dup.length > 0) {
        return res.status(400).json({
          success: false,
          message: `Khóa học "${cleanCode}" hoặc niên khóa "${nienKhoa}" đã tồn tại trên hệ thống.`
        });
      }

      const [result] = await pool.execute(
        `INSERT INTO khoa_hoc (ma_khoa_hoc, ten_khoa_hoc, nam_nhap_hoc, nam_tot_nghiep, nien_khoa, trang_thai, ghi_chu)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [cleanCode, String(ten_khoa_hoc).trim(), startYear, endYear, nienKhoa, validStatus, ghi_chu || null]
      );

      return res.status(201).json({
        success: true,
        message: `Đã tạo Khóa đào tạo ${cleanCode} (${nienKhoa}) thành công!`,
        data: { id: result.insertId, ma_khoa_hoc: cleanCode, nien_khoa: nienKhoa }
      });
    } catch (error) {
      return res.status(500).json({ success: false, message: 'Lỗi tạo khóa học: ' + error.message });
    }
  },

  async updateCohort(req, res) {
    const connection = await pool.getConnection();
    try {
      const { id } = req.params;
      const { ma_khoa_hoc, ten_khoa_hoc, nam_nhap_hoc, nam_tot_nghiep, trang_thai, ghi_chu, is_active } = req.body;
      const startYear = parseInt(nam_nhap_hoc, 10);
      const endYear = parseInt(nam_tot_nghiep, 10);

      if (!ma_khoa_hoc || !ten_khoa_hoc || Number.isNaN(startYear) || Number.isNaN(endYear)) {
        return res.status(400).json({ success: false, message: 'Vui lòng điền đủ thông tin Khóa học.' });
      }
      if (startYear >= endYear) {
        return res.status(400).json({ success: false, message: 'Năm nhập học phải nhỏ hơn Năm tốt nghiệp dự kiến.' });
      }

      const cleanCode = String(ma_khoa_hoc).trim().toUpperCase();
      const nienKhoa = `${startYear}-${endYear}`;
      const allowedStatuses = ['DangTuyenSinh', 'DangDaoTao', 'DaTotNghiep'];
      const validStatus = allowedStatuses.includes(trang_thai) ? trang_thai : 'DangDaoTao';

      const [dup] = await connection.execute(
        'SELECT id FROM khoa_hoc WHERE (ma_khoa_hoc = ? OR nien_khoa = ?) AND id != ? AND is_deleted = FALSE',
        [cleanCode, nienKhoa, id]
      );
      if (dup.length > 0) {
        return res.status(400).json({
          success: false,
          message: `Mã khóa "${cleanCode}" hoặc niên khóa "${nienKhoa}" đã trùng với một khóa khác.`
        });
      }

      await connection.beginTransaction();
      await connection.execute(
        `UPDATE khoa_hoc
         SET ma_khoa_hoc = ?, ten_khoa_hoc = ?, nam_nhap_hoc = ?, nam_tot_nghiep = ?,
             nien_khoa = ?, trang_thai = ?, ghi_chu = ?, is_active = ?
         WHERE id = ?`,
        [
          cleanCode,
          String(ten_khoa_hoc).trim(),
          startYear,
          endYear,
          nienKhoa,
          validStatus,
          ghi_chu || null,
          typeof is_active !== 'undefined' ? (is_active ? 1 : 0) : 1,
          id
        ]
      );

      // Đồng bộ niên khóa xuống toàn bộ lớp thuộc khóa này
      await connection.execute(
        'UPDATE lop SET khoa_hoc = ? WHERE khoa_hoc_id = ?',
        [nienKhoa, id]
      );

      await connection.commit();
      return res.status(200).json({ success: true, message: 'Cập nhật Khóa đào tạo thành công!' });
    } catch (error) {
      await connection.rollback();
      return res.status(500).json({ success: false, message: 'Lỗi cập nhật khóa học: ' + error.message });
    } finally {
      connection.release();
    }
  },

  async deleteCohort(req, res) {
    try {
      const { id } = req.params;
      const [[classStats]] = await pool.execute(
        'SELECT COUNT(*) AS cnt FROM lop WHERE khoa_hoc_id = ? AND is_deleted = FALSE',
        [id]
      );
      if (Number(classStats?.cnt || 0) > 0) {
        return res.status(400).json({
          success: false,
          message: `Không thể xóa khóa học này vì đang có ${classStats.cnt} lớp sinh hoạt trực thuộc. Vui lòng chuyển hoặc xóa các lớp trước.`
        });
      }
      await pool.execute('UPDATE khoa_hoc SET is_deleted = TRUE, is_active = FALSE WHERE id = ?', [id]);
      return res.status(200).json({ success: true, message: 'Đã xóa Khóa đào tạo thành công!' });
    } catch (error) {
      return res.status(500).json({ success: false, message: 'Lỗi xóa khóa học: ' + error.message });
    }
  },

  async getCohortClasses(req, res) {
    try {
      const { id } = req.params;
      const [rows] = await pool.execute(
        `SELECT l.id, l.ma_lop, l.ten_lop, l.khoa_hoc, l.khoa_hoc_id, k.ten_khoa, k.ma_khoa,
                (SELECT COUNT(*) FROM sinh_vien sv WHERE sv.lop_id = l.id AND sv.is_deleted = FALSE) AS total_students
         FROM lop l
         LEFT JOIN khoa k ON l.khoa_id = k.id
         WHERE l.khoa_hoc_id = ? AND l.is_deleted = FALSE
         ORDER BY k.id ASC, l.ten_lop ASC`,
        [id]
      );
      return res.status(200).json({ success: true, data: rows });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  async createClass(req, res) {
    try {
      const { ma_lop, ten_lop, khoa_hoc, khoa_hoc_id, khoa_id } = req.body;
      if (!ma_lop || !ten_lop || (!khoa_hoc_id && !khoa_hoc) || !khoa_id) {
        return res.status(400).json({ success: false, message: 'Vui lòng nhập đủ thông tin lớp học, khóa đào tạo và khoa.' });
      }

      let resolvedCohortId = khoa_hoc_id ? parseInt(khoa_hoc_id, 10) : null;
      let canonicalCohort = khoa_hoc ? normalizeCohortInput(khoa_hoc) : '';

      if (resolvedCohortId) {
        const [[kh]] = await pool.execute('SELECT id, nien_khoa FROM khoa_hoc WHERE id = ? AND is_deleted = FALSE', [resolvedCohortId]);
        if (!kh) {
          return res.status(400).json({ success: false, message: 'Khóa đào tạo được chọn không tồn tại.' });
        }
        canonicalCohort = kh.nien_khoa;
      } else if (canonicalCohort) {
        const [[kh]] = await pool.execute(
          'SELECT id, nien_khoa FROM khoa_hoc WHERE (nien_khoa = ? OR ma_khoa_hoc = ?) AND is_deleted = FALSE LIMIT 1',
          [canonicalCohort, String(khoa_hoc).trim().toUpperCase()]
        );
        if (kh) {
          resolvedCohortId = kh.id;
          canonicalCohort = kh.nien_khoa;
        }
      }

      const [result] = await pool.execute(
        'INSERT INTO lop (ma_lop, ten_lop, khoa_hoc, khoa_hoc_id, khoa_id) VALUES (?, ?, ?, ?, ?)',
        [ma_lop.trim(), ten_lop.trim(), canonicalCohort, resolvedCohortId, khoa_id]
      );
      return res.status(201).json({
        success: true,
        message: 'Thêm lớp học thành công!',
        data: { id: result.insertId, khoa_hoc: canonicalCohort, khoa_hoc_id: resolvedCohortId }
      });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  // --- MÔN HỌC (Đồng bộ theo Khung CTĐT, Khoa & Kỳ kế hoạch) ---
  async getSubjects(req, res) {
    try {
      const { getEnrichedSubjects } = require('../../services/curriculumPlanningService');
      const rows = await getEnrichedSubjects(req.query);
      return res.status(200).json({ success: true, data: rows });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  async createSubject(req, res) {
    try {
      const { ma_mon, ten_mon, so_tin_chi, so_buoi_hoc, khoa_id } = req.body;
      if (!ma_mon || !ten_mon || !so_tin_chi || !khoa_id) {
        return res.status(400).json({ success: false, message: 'Vui lòng nhập đủ thông tin môn học.' });
      }
      const sessionsCount = so_buoi_hoc ? parseInt(so_buoi_hoc) : (parseInt(so_tin_chi) * 5 || 15);
      const [result] = await pool.execute(
        'INSERT INTO mon_hoc (ma_mon, ten_mon, so_tin_chi, so_buoi_hoc, khoa_id) VALUES (?, ?, ?, ?, ?)',
        [ma_mon, ten_mon, so_tin_chi, sessionsCount, khoa_id]
      );
      return res.status(201).json({ success: true, message: 'Thêm môn học thành công!', data: { id: result.insertId } });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  // --- HỌC KỲ ---
  async getSemesters(req, res) {
    try {
      const [rows] = await pool.query(`
        SELECT
          hk.*,
          (SELECT COUNT(*) FROM lop_hoc_phan lhp WHERE lhp.hoc_ky_id = hk.id AND lhp.is_deleted = FALSE) AS total_courses,
          (SELECT COUNT(*) FROM buoi_hoc bh
            JOIN lop_hoc_phan lhp ON bh.lop_hoc_phan_id = lhp.id AND lhp.is_deleted = FALSE
            WHERE lhp.hoc_ky_id = hk.id AND bh.is_deleted = FALSE) AS total_sessions,
          (SELECT COUNT(*) FROM buoi_hoc bh
            JOIN lop_hoc_phan lhp ON bh.lop_hoc_phan_id = lhp.id AND lhp.is_deleted = FALSE
            WHERE lhp.hoc_ky_id = hk.id AND bh.is_deleted = FALSE
              AND (DATE(bh.ngay_hoc) < DATE(hk.ngay_bat_dau) OR DATE(bh.ngay_hoc) > DATE(hk.ngay_ket_thuc))) AS out_of_range_sessions,
          (SELECT COUNT(*) FROM ca_thi ct WHERE ct.hoc_ky_id = hk.id AND ct.is_deleted = FALSE) AS total_exams
        FROM hoc_ky hk
        WHERE hk.is_deleted = FALSE
        ORDER BY hk.is_active DESC, hk.ngay_bat_dau DESC, hk.id DESC
      `);
      const now = new Date();
      return res.status(200).json({
        success: true,
        data: rows.map((row) => computeSemesterMeta(row, now))
      });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  async createSemester(req, res) {
    const connection = await pool.getConnection();
    try {
      const { ten_hoc_ky, nam_hoc, ngay_bat_dau, ngay_ket_thuc, is_active } = req.body;
      if (!ten_hoc_ky || !nam_hoc || !ngay_bat_dau || !ngay_ket_thuc) {
        return res.status(400).json({ success: false, message: 'Vui lòng nhập đủ thông tin học kỳ.' });
      }

      const validation = await validateSemesterDates(connection, ngay_bat_dau, ngay_ket_thuc);
      if (!validation.ok) {
        return res.status(400).json({ success: false, message: validation.message });
      }

      await connection.beginTransaction();
      const shouldActivate = Boolean(is_active);
      const [result] = await connection.execute(
        'INSERT INTO hoc_ky (ten_hoc_ky, nam_hoc, ngay_bat_dau, ngay_ket_thuc, is_active) VALUES (?, ?, ?, ?, ?)',
        [ten_hoc_ky.trim(), nam_hoc.trim(), validation.start, validation.end, shouldActivate ? 1 : 0]
      );

      if (shouldActivate) {
        await setSingleActiveSemester(connection, result.insertId);
      }

      await connection.commit();
      return res.status(201).json({
        success: true,
        message: shouldActivate
          ? 'Thêm học kỳ mới và đặt làm học kỳ hiện hành thành công!'
          : 'Thêm học kỳ thành công!',
        data: { id: result.insertId }
      });
    } catch (error) {
      await connection.rollback();
      return res.status(500).json({ success: false, message: error.message });
    } finally {
      connection.release();
    }
  },

  // --- CẬP NHẬT & XÓA KHOA ---
  async updateFaculty(req, res) {
    try {
      const { id } = req.params;
      const { ten_khoa, so_dien_thoai, email, van_phong, truong_khoa, is_active } = req.body;
      if (!ten_khoa) {
        return res.status(400).json({ success: false, message: 'Tên khoa không được để trống.' });
      }
      await pool.execute(
        'UPDATE khoa SET ten_khoa = ?, so_dien_thoai = ?, email = ?, van_phong = ?, truong_khoa = ?, is_active = ? WHERE id = ?',
        [ten_khoa, so_dien_thoai || null, email || null, van_phong || null, truong_khoa || null, typeof is_active !== 'undefined' ? (is_active ? 1 : 0) : 1, id]
      );
      return res.status(200).json({ success: true, message: 'Cập nhật khoa thành công!' });
    } catch (error) {
      return res.status(500).json({ success: false, message: 'Lỗi cập nhật khoa: ' + error.message });
    }
  },

  // Lấy danh sách sinh viên thuộc lớp
  async getClassStudents(req, res) {
    try {
      const { classId } = req.params;
      const query = `
        SELECT 
          sv.id, sv.ma_sv, sv.ho_ten, sv.email, sv.ngay_sinh, sv.gioi_tinh, sv.avatar_url, sv.is_active,
          (sv.face_embedding IS NOT NULL) AS has_face_registered,
          l.ten_lop, l.ma_lop, k.ten_khoa
        FROM sinh_vien sv
        JOIN lop l ON sv.lop_id = l.id
        LEFT JOIN khoa k ON l.khoa_id = k.id
        WHERE sv.lop_id = ? AND sv.is_deleted = FALSE
        ORDER BY sv.ho_ten ASC
      `;
      const [rows] = await pool.execute(query, [classId]);
      return res.status(200).json({ success: true, data: rows });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  async deleteFaculty(req, res) {
    try {
      const { id } = req.params;
      await pool.execute('UPDATE khoa SET is_deleted = TRUE, is_active = FALSE WHERE id = ?', [id]);
      return res.status(200).json({ success: true, message: 'Xóa khoa thành công!' });
    } catch (error) {
      return res.status(500).json({ success: false, message: 'Lỗi xóa khoa: ' + error.message });
    }
  },

  // --- CẬP NHẬT & XÓA LỚP ---
  async updateClass(req, res) {
    try {
      const { id } = req.params;
      const { ten_lop, khoa_hoc, khoa_hoc_id, khoa_id, is_active } = req.body;
      if (!ten_lop || (!khoa_hoc_id && !khoa_hoc) || !khoa_id) {
        return res.status(400).json({ success: false, message: 'Vui lòng điền đủ tên lớp, khóa đào tạo và khoa.' });
      }

      let resolvedCohortId = khoa_hoc_id ? parseInt(khoa_hoc_id, 10) : null;
      let canonicalCohort = khoa_hoc ? normalizeCohortInput(khoa_hoc) : '';

      if (resolvedCohortId) {
        const [[kh]] = await pool.execute('SELECT id, nien_khoa FROM khoa_hoc WHERE id = ? AND is_deleted = FALSE', [resolvedCohortId]);
        if (!kh) {
          return res.status(400).json({ success: false, message: 'Khóa đào tạo được chọn không tồn tại.' });
        }
        canonicalCohort = kh.nien_khoa;
      } else if (canonicalCohort) {
        const [[kh]] = await pool.execute(
          'SELECT id, nien_khoa FROM khoa_hoc WHERE (nien_khoa = ? OR ma_khoa_hoc = ?) AND is_deleted = FALSE LIMIT 1',
          [canonicalCohort, String(khoa_hoc).trim().toUpperCase()]
        );
        if (kh) {
          resolvedCohortId = kh.id;
          canonicalCohort = kh.nien_khoa;
        }
      }

      await pool.execute(
        'UPDATE lop SET ten_lop = ?, khoa_hoc = ?, khoa_hoc_id = ?, khoa_id = ?, is_active = ? WHERE id = ?',
        [ten_lop.trim(), canonicalCohort, resolvedCohortId, khoa_id, typeof is_active !== 'undefined' ? (is_active ? 1 : 0) : 1, id]
      );
      return res.status(200).json({ success: true, message: 'Cập nhật lớp thành công!' });
    } catch (error) {
      return res.status(500).json({ success: false, message: 'Lỗi cập nhật lớp: ' + error.message });
    }
  },

  async deleteClass(req, res) {
    try {
      const { id } = req.params;
      await pool.execute('UPDATE lop SET is_deleted = TRUE, is_active = FALSE WHERE id = ?', [id]);
      return res.status(200).json({ success: true, message: 'Xóa lớp thành công!' });
    } catch (error) {
      return res.status(500).json({ success: false, message: 'Lỗi xóa lớp: ' + error.message });
    }
  },

  // --- CẬP NHẬT & XÓA MÔN HỌC ---
  async updateSubject(req, res) {
    try {
      const { id } = req.params;
      const { ten_mon, so_tin_chi, so_buoi_hoc, khoa_id, is_active } = req.body;
      if (!ten_mon || !so_tin_chi || !khoa_id) {
        return res.status(400).json({ success: false, message: 'Vui lòng nhập đủ thông tin môn học.' });
      }
      const sessionsCount = so_buoi_hoc ? parseInt(so_buoi_hoc) : (parseInt(so_tin_chi) * 5 || 15);
      await pool.execute(
        'UPDATE mon_hoc SET ten_mon = ?, so_tin_chi = ?, so_buoi_hoc = ?, khoa_id = ?, is_active = ? WHERE id = ?',
        [ten_mon, so_tin_chi, sessionsCount, khoa_id, typeof is_active !== 'undefined' ? (is_active ? 1 : 0) : 1, id]
      );
      return res.status(200).json({ success: true, message: 'Cập nhật môn học thành công!' });
    } catch (error) {
      return res.status(500).json({ success: false, message: 'Lỗi cập nhật môn học: ' + error.message });
    }
  },

  async deleteSubject(req, res) {
    try {
      const { id } = req.params;
      await pool.execute('UPDATE mon_hoc SET is_deleted = TRUE, is_active = FALSE WHERE id = ?', [id]);
      return res.status(200).json({ success: true, message: 'Xóa môn học thành công!' });
    } catch (error) {
      return res.status(500).json({ success: false, message: 'Lỗi xóa môn học: ' + error.message });
    }
  },

  // --- CẬP NHẬT & XÓA HỌC KỲ ---
  async updateSemester(req, res) {
    const connection = await pool.getConnection();
    try {
      const { id } = req.params;
      const { ten_hoc_ky, nam_hoc, ngay_bat_dau, ngay_ket_thuc, is_active } = req.body;
      if (!ten_hoc_ky || !nam_hoc || !ngay_bat_dau || !ngay_ket_thuc) {
        return res.status(400).json({ success: false, message: 'Vui lòng nhập đủ thông tin học kỳ.' });
      }

      const validation = await validateSemesterDates(connection, ngay_bat_dau, ngay_ket_thuc, id);
      if (!validation.ok) {
        return res.status(400).json({ success: false, message: validation.message });
      }

      const childCheck = await checkSemesterChildrenOutOfRange(connection, id, validation.start, validation.end);
      if (!childCheck.ok) {
        return res.status(400).json({ success: false, message: childCheck.message });
      }

      await connection.beginTransaction();
      const shouldActivate = Boolean(is_active);
      await connection.execute(
        'UPDATE hoc_ky SET ten_hoc_ky = ?, nam_hoc = ?, ngay_bat_dau = ?, ngay_ket_thuc = ?, is_active = ? WHERE id = ?',
        [ten_hoc_ky.trim(), nam_hoc.trim(), validation.start, validation.end, shouldActivate ? 1 : 0, id]
      );

      // Đồng bộ tên học kỳ & năm học trên bảng lop_hoc_phan tránh lệch dữ liệu
      await connection.execute(
        'UPDATE lop_hoc_phan SET hoc_ky = ?, nam_hoc = ? WHERE hoc_ky_id = ?',
        [ten_hoc_ky.trim(), nam_hoc.trim(), id]
      );

      if (shouldActivate) {
        await setSingleActiveSemester(connection, id);
      }

      await connection.commit();
      return res.status(200).json({
        success: true,
        message: shouldActivate
          ? 'Cập nhật học kỳ và đặt làm học kỳ hiện hành thành công!'
          : 'Cập nhật học kỳ thành công!'
      });
    } catch (error) {
      await connection.rollback();
      return res.status(500).json({ success: false, message: 'Lỗi cập nhật học kỳ: ' + error.message });
    } finally {
      connection.release();
    }
  },

  async generateAcademicYearSemesters(req, res) {
    const connection = await pool.getConnection();
    try {
      const { start_year, include_summer = false } = req.body;
      const startYear = parseInt(start_year, 10);
      if (Number.isNaN(startYear) || startYear < 2020 || startYear > 2050) {
        return res.status(400).json({
          success: false,
          message: 'Năm bắt đầu năm học không hợp lệ (chấp nhận từ 2020 đến 2050).'
        });
      }

      const endYear = startYear + 1;
      const namHoc = `${startYear}-${endYear}`;
      const plan = [
        {
          ten_hoc_ky: 'Học kỳ 1',
          nam_hoc: namHoc,
          ngay_bat_dau: `${startYear}-09-01`,
          ngay_ket_thuc: `${endYear}-01-15`
        },
        {
          ten_hoc_ky: 'Học kỳ 2',
          nam_hoc: namHoc,
          ngay_bat_dau: `${endYear}-02-01`,
          ngay_ket_thuc: `${endYear}-06-30`
        }
      ];
      if (include_summer) {
        plan.push({
          ten_hoc_ky: 'Học kỳ Hè',
          nam_hoc: namHoc,
          ngay_bat_dau: `${endYear}-07-05`,
          ngay_ket_thuc: `${endYear}-08-20`
        });
      }

      await connection.beginTransaction();
      const created = [];
      const skipped = [];

      for (const item of plan) {
        const validation = await validateSemesterDates(connection, item.ngay_bat_dau, item.ngay_ket_thuc);
        if (!validation.ok) {
          skipped.push(`${item.ten_hoc_ky} (${namHoc}): ${validation.message}`);
          continue;
        }
        const [result] = await connection.execute(
          'INSERT INTO hoc_ky (ten_hoc_ky, nam_hoc, ngay_bat_dau, ngay_ket_thuc, is_active) VALUES (?, ?, ?, ?, 0)',
          [item.ten_hoc_ky, item.nam_hoc, validation.start, validation.end]
        );
        created.push({ id: result.insertId, ...item });
      }

      if (created.length === 0) {
        await connection.rollback();
        return res.status(400).json({
          success: false,
          message: `Không thể tạo học kỳ nào cho năm học ${namHoc} do bị chồng lấn thời gian: ${skipped.join(' | ')}`
        });
      }

      await connection.commit();
      return res.status(201).json({
        success: true,
        message: `Đã khởi tạo thành công ${created.length} học kỳ cho năm học ${namHoc}!${skipped.length > 0 ? ` (Bỏ qua ${skipped.length} kỳ trùng lịch)` : ''}`,
        data: { created, skipped }
      });
    } catch (error) {
      await connection.rollback();
      return res.status(500).json({ success: false, message: 'Lỗi khởi tạo năm học mới: ' + error.message });
    } finally {
      connection.release();
    }
  },

  async setActiveSemester(req, res) {
    const connection = await pool.getConnection();
    try {
      const { id } = req.params;
      const [rows] = await connection.execute(
        'SELECT id, ten_hoc_ky, nam_hoc FROM hoc_ky WHERE id = ? AND is_deleted = FALSE',
        [id]
      );
      if (rows.length === 0) {
        return res.status(404).json({ success: false, message: 'Không tìm thấy học kỳ.' });
      }

      await connection.beginTransaction();
      await setSingleActiveSemester(connection, id);
      await connection.commit();

      return res.status(200).json({
        success: true,
        message: `Đã đặt "${rows[0].ten_hoc_ky} (${rows[0].nam_hoc})" làm học kỳ hiện hành duy nhất của hệ thống!`
      });
    } catch (error) {
      await connection.rollback();
      return res.status(500).json({ success: false, message: 'Lỗi chuyển học kỳ hiện hành: ' + error.message });
    } finally {
      connection.release();
    }
  },

  async deleteSemester(req, res) {
    try {
      const { id } = req.params;
      const [[courseCount]] = await pool.execute(
        'SELECT COUNT(*) AS cnt FROM lop_hoc_phan WHERE hoc_ky_id = ? AND is_deleted = FALSE',
        [id]
      );
      if (Number(courseCount?.cnt || 0) > 0) {
        return res.status(400).json({
          success: false,
          message: `Không thể xóa học kỳ này vì đang có ${courseCount.cnt} lớp học phần liên kết. Vui lòng chuyển hoặc xóa các lớp học phần trước.`
        });
      }
      await pool.execute('UPDATE hoc_ky SET is_deleted = TRUE, is_active = FALSE WHERE id = ?', [id]);
      return res.status(200).json({ success: true, message: 'Xóa học kỳ thành công!' });
    } catch (error) {
      return res.status(500).json({ success: false, message: 'Lỗi xóa học kỳ: ' + error.message });
    }
  },

  // --- NGÀNH ĐÀO TẠO (nganh_hoc) ---
  async getMajors(req, res) {
    try {
      const { khoa_id } = req.query;
      let query = `
        SELECT 
          n.*,
          k.ten_khoa, k.ma_khoa,
          (SELECT COUNT(*) FROM chuong_trinh_dao_tao ctdt WHERE ctdt.nganh_hoc_id = n.id AND ctdt.is_deleted = FALSE) AS total_curriculums,
          (SELECT COUNT(*) FROM lop l WHERE l.ma_nganh = n.ma_nganh AND l.is_deleted = FALSE) AS total_classes
        FROM nganh_hoc n
        JOIN khoa k ON n.khoa_id = k.id
        WHERE n.is_deleted = FALSE
      `;
      const params = [];
      if (khoa_id && khoa_id !== 'all') {
        query += ' AND n.khoa_id = ?';
        params.push(khoa_id);
      }
      query += ' ORDER BY k.id ASC, n.ma_nganh ASC';
      const [rows] = await pool.execute(query, params);
      return res.status(200).json({ success: true, data: rows });
    } catch (error) {
      return res.status(500).json({ success: false, message: 'Lỗi tải danh sách ngành học: ' + error.message });
    }
  },

  async createMajor(req, res) {
    try {
      const { khoa_id, ma_nganh, ten_nganh, thoi_gian_dao_tao_nam, tong_tin_chi_yeu_cau } = req.body;
      if (!khoa_id || !ma_nganh || !ten_nganh) {
        return res.status(400).json({ success: false, message: 'Vui lòng chọn Khoa, nhập Mã ngành và Tên ngành đào tạo.' });
      }

      const [dup] = await pool.execute('SELECT id FROM nganh_hoc WHERE ma_nganh = ? AND is_deleted = FALSE', [ma_nganh.trim()]);
      if (dup.length > 0) {
        return res.status(400).json({ success: false, message: 'Mã ngành đào tạo này đã tồn tại trong hệ thống.' });
      }

      const [result] = await pool.execute(
        `INSERT INTO nganh_hoc (khoa_id, ma_nganh, ten_nganh, thoi_gian_dao_tao_nam, tong_tin_chi_yeu_cau, is_active, is_deleted)
         VALUES (?, ?, ?, ?, ?, 1, 0)`,
        [
          khoa_id,
          ma_nganh.trim(),
          ten_nganh.trim(),
          parseFloat(thoi_gian_dao_tao_nam) || 4,
          parseInt(tong_tin_chi_yeu_cau, 10) || 135
        ]
      );

      return res.status(201).json({
        success: true,
        message: 'Thêm ngành đào tạo mới thành công!',
        data: { id: result.insertId }
      });
    } catch (error) {
      return res.status(500).json({ success: false, message: 'Lỗi thêm ngành học: ' + error.message });
    }
  },

  async updateMajor(req, res) {
    try {
      const { id } = req.params;
      const { khoa_id, ma_nganh, ten_nganh, thoi_gian_dao_tao_nam, tong_tin_chi_yeu_cau, is_active } = req.body;
      if (!khoa_id || !ma_nganh || !ten_nganh) {
        return res.status(400).json({ success: false, message: 'Vui lòng điền đủ thông tin ngành đào tạo.' });
      }

      const [dup] = await pool.execute('SELECT id FROM nganh_hoc WHERE ma_nganh = ? AND id != ? AND is_deleted = FALSE', [ma_nganh.trim(), id]);
      if (dup.length > 0) {
        return res.status(400).json({ success: false, message: 'Mã ngành đào tạo này đã trùng với ngành khác.' });
      }

      await pool.execute(
        `UPDATE nganh_hoc 
         SET khoa_id = ?, ma_nganh = ?, ten_nganh = ?, thoi_gian_dao_tao_nam = ?, tong_tin_chi_yeu_cau = ?, is_active = ?
         WHERE id = ?`,
        [
          khoa_id,
          ma_nganh.trim(),
          ten_nganh.trim(),
          parseFloat(thoi_gian_dao_tao_nam) || 4,
          parseInt(tong_tin_chi_yeu_cau, 10) || 135,
          is_active !== undefined ? (is_active ? 1 : 0) : 1,
          id
        ]
      );

      return res.status(200).json({ success: true, message: 'Cập nhật ngành đào tạo thành công!' });
    } catch (error) {
      return res.status(500).json({ success: false, message: 'Lỗi cập nhật ngành học: ' + error.message });
    }
  },

  async deleteMajor(req, res) {
    try {
      const { id } = req.params;
      const [ctdtCheck] = await pool.execute('SELECT id FROM chuong_trinh_dao_tao WHERE nganh_hoc_id = ? AND is_deleted = FALSE', [id]);
      if (ctdtCheck.length > 0) {
        return res.status(400).json({
          success: false,
          message: 'Không thể xóa ngành học này vì đã có Khung CTĐT đang áp dụng.'
        });
      }

      await pool.execute('UPDATE nganh_hoc SET is_deleted = TRUE, is_active = 0 WHERE id = ?', [id]);
      return res.status(200).json({ success: true, message: 'Xóa ngành đào tạo thành công!' });
    } catch (error) {
      return res.status(500).json({ success: false, message: 'Lỗi xóa ngành học: ' + error.message });
    }
  }
};

module.exports = academicController;
