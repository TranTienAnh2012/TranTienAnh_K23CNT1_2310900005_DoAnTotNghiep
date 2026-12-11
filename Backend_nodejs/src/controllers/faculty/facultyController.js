const { pool } = require('../../config/db');
const { computeSemesterMeta, normalizeCohortInput } = require('../../utils/semesterHelper');
const fcmService = require('../../services/fcmService');

/**
 * Controller Quản lý Khoa (Role: faculty_manager & admin)
 * Giới hạn phạm vi dữ liệu theo Khoa của cán bộ quản lý
 */
const facultyController = {
  // Lấy ID Khoa từ Token hoặc Query param (chỉ Admin được phép xem toàn trường / chọn Khoa bất kỳ)
  _getKhoaId(req) {
    if (req.user?.role === 'admin') {
      if (req.query.khoa_id && req.query.khoa_id !== 'all') {
        const parsed = parseInt(req.query.khoa_id, 10);
        return Number.isNaN(parsed) ? null : parsed;
      }
      return null; // Admin xem toàn trường
    }
    const rawKhoaId = req.user?.facultyProfile?.khoa_id;
    const parsed = rawKhoaId !== undefined && rawKhoaId !== null ? parseInt(rawKhoaId, 10) : null;
    return parsed && !Number.isNaN(parsed) ? parsed : null;
  },

  // Kiểm tra bắt buộc phạm vi Khoa đối với tài khoản faculty_manager (chặn fallback sai Khoa)
  _resolveKhoaScope(req, res) {
    const khoaId = facultyController._getKhoaId(req);
    if (req.user?.role !== 'admin' && !khoaId) {
      res.status(403).json({
        success: false,
        message: 'Tài khoản Quản lý Khoa chưa được gán vào Khoa quản lý nào. Vui lòng liên hệ Quản trị viên.'
      });
      return { ok: false, khoaId: null };
    }
    return { ok: true, khoaId };
  },

  /**
   * 1. Thống kê Dashboard Khoa / Toàn trường (nếu Admin)
   * GET /api/faculty/dashboard
   */
  async getDashboardStats(req, res) {
    try {
      const scope = facultyController._resolveKhoaScope(req, res);
      if (!scope.ok) return;
      const { khoaId } = scope;

      const svWhere = khoaId ? 'WHERE l.khoa_id = ? AND sv.is_deleted = FALSE' : 'WHERE sv.is_deleted = FALSE';
      const svParams = khoaId ? [khoaId] : [];
      const [svCount] = await pool.execute(
        `SELECT COUNT(*) AS total FROM sinh_vien sv JOIN lop l ON sv.lop_id = l.id ${svWhere}`,
        svParams
      );

      const gvWhere = khoaId ? 'WHERE khoa_id = ? AND is_deleted = FALSE' : 'WHERE is_deleted = FALSE';
      const gvParams = khoaId ? [khoaId] : [];
      const [gvCount] = await pool.execute(
        `SELECT COUNT(*) AS total FROM \`tk_khoa_&_giang_vien\` ${gvWhere}`,
        gvParams
      );

      const lopWhere = khoaId ? 'WHERE khoa_id = ? AND is_deleted = FALSE' : 'WHERE is_deleted = FALSE';
      const lopParams = khoaId ? [khoaId] : [];
      const [lopCount] = await pool.execute(
        `SELECT COUNT(*) AS total FROM lop ${lopWhere}`,
        lopParams
      );

      const ctdtWhere = khoaId ? 'WHERE khoa_id = ? AND is_deleted = FALSE' : 'WHERE is_deleted = FALSE';
      const ctdtParams = khoaId ? [khoaId] : [];
      const [ctdtCount] = await pool.execute(
        `SELECT COUNT(*) AS total FROM chuong_trinh_dao_tao ${ctdtWhere}`,
        ctdtParams
      );

      const { ensureAcademicWarningsTable } = require('../../utils/academicWarningHelper');
      await ensureAcademicWarningsTable();

      const warnWhere = khoaId ? 'WHERE l.khoa_id = ? AND cb.trang_thai_khac_phuc = "DangTheoDoi"' : 'WHERE cb.trang_thai_khac_phuc = "DangTheoDoi"';
      const warnParams = khoaId ? [khoaId] : [];
      const [warningCount] = await pool.execute(
        `SELECT COUNT(*) AS total FROM canh_bao_hoc_vu cb JOIN sinh_vien sv ON cb.sinh_vien_id = sv.id JOIN lop l ON sv.lop_id = l.id ${warnWhere}`,
        warnParams
      );

      let feedbackCount = [{ total: 0 }];
      try {
        const fbWhere = khoaId ? 'WHERE l.khoa_id = ? AND yk.trang_thai = "TiepNhan"' : 'WHERE yk.trang_thai = "TiepNhan"';
        const fbParams = khoaId ? [khoaId] : [];
        [feedbackCount] = await pool.execute(
          `SELECT COUNT(*) AS total FROM y_kien_sinh_vien yk JOIN sinh_vien sv ON yk.sinh_vien_id = sv.id JOIN lop l ON sv.lop_id = l.id ${fbWhere}`,
          fbParams
        );
      } catch (_) {}

      // Thông tin khoa (nếu chọn cụ thể) hoặc toàn trường
      let khoaInfo = null;
      if (khoaId) {
        const [kRows] = await pool.execute('SELECT * FROM khoa WHERE id = ?', [khoaId]);
        khoaInfo = kRows[0] || null;
      } else {
        khoaInfo = { ten_khoa: 'Toàn bộ các Khoa (Quyền Quản trị viên Trường)' };
      }

      return res.status(200).json({
        success: true,
        data: {
          khoa: khoaInfo,
          stats: {
            totalStudents: svCount[0]?.total || 0,
            totalTeachers: gvCount[0]?.total || 0,
            totalClasses: lopCount[0]?.total || 0,
            totalCurriculums: ctdtCount[0]?.total || 0,
            pendingWarnings: warningCount[0]?.total || 0,
            pendingFeedbacks: feedbackCount[0]?.total || 0
          }
        }
      });
    } catch (error) {
      console.error('[facultyController.getDashboardStats]', error);
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  /**
   * 2. Danh sách Sinh viên thuộc Khoa / Toàn trường
   * GET /api/faculty/students
   */
  async getStudents(req, res) {
    try {
      const scope = facultyController._resolveKhoaScope(req, res);
      if (!scope.ok) return;
      const { khoaId } = scope;
      const { lop_id, cohort, search, limit = 50, page = 1 } = req.query;
      const offset = (parseInt(page, 10) - 1) * parseInt(limit, 10);

      let query = `
        SELECT 
          sv.id, sv.ma_sv, sv.ho_ten, sv.ngay_sinh, sv.gioi_tinh, sv.email, sv.avatar_url,
          (sv.face_embedding IS NOT NULL) AS has_face,
          l.id AS lop_id, l.ma_lop, l.ten_lop, l.khoa_hoc,
          sv.so_dien_thoai AS so_dien_thoai_ca_nhan, sv.so_cmnd_cccd
        FROM sinh_vien sv
        JOIN lop l ON sv.lop_id = l.id
        JOIN khoa k ON l.khoa_id = k.id
        WHERE sv.is_deleted = FALSE
      `;
      const params = [];

      if (khoaId) {
        query += ' AND l.khoa_id = ?';
        params.push(khoaId);
      }

      if (cohort && cohort !== 'all') {
        query += ' AND l.khoa_hoc = ?';
        params.push(normalizeCohortInput(cohort));
      }

      if (lop_id) {
        query += ' AND sv.lop_id = ?';
        params.push(lop_id);
      }

      if (search) {
        query += ' AND (sv.ma_sv LIKE ? OR sv.ho_ten LIKE ? OR sv.email LIKE ?)';
        const term = `%${search}%`;
        params.push(term, term, term);
      }

      query += ` ORDER BY l.ma_lop ASC, sv.ma_sv ASC LIMIT ${parseInt(limit, 10)} OFFSET ${offset}`;

      const [students] = await pool.execute(query, params);

      // Lấy danh sách các lớp để làm bộ lọc
      const classWhere = khoaId ? 'WHERE khoa_id = ? AND is_deleted = FALSE' : 'WHERE is_deleted = FALSE';
      const classParams = khoaId ? [khoaId] : [];
      const [classes] = await pool.execute(
        `SELECT id, ma_lop, ten_lop, khoa_hoc FROM lop ${classWhere}`,
        classParams
      );

      const [faculties] = await pool.execute('SELECT id, ma_khoa, ten_khoa FROM khoa WHERE is_deleted = FALSE');

      return res.status(200).json({
        success: true,
        data: {
          students,
          classes,
          faculties
        }
      });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  /**
   * 3. Xem chi tiết Sơ yếu lý lịch sinh viên trong Khoa / Toàn trường
   * GET /api/faculty/students/:id/resume
   */
  async getStudentResume(req, res) {
    try {
      const scope = facultyController._resolveKhoaScope(req, res);
      if (!scope.ok) return;
      const { khoaId } = scope;
      const { id } = req.params;

      let query = `
        SELECT sv.*, l.ma_lop, l.ten_lop, l.khoa_hoc, k.ten_khoa 
        FROM sinh_vien sv
        JOIN lop l ON sv.lop_id = l.id
        JOIN khoa k ON l.khoa_id = k.id
        WHERE sv.id = ? AND sv.is_deleted = FALSE
      `;
      const params = [id];

      if (khoaId) {
        query += ' AND l.khoa_id = ?';
        params.push(khoaId);
      }

      const [svRows] = await pool.execute(query, params);

      if (svRows.length === 0) {
        return res.status(404).json({ success: false, message: 'Sinh viên không thuộc phạm vi quản lý của bạn.' });
      }

      const sv = svRows[0];
      let family = [];
      let admission = null;
      try {
        if (sv.thong_tin_gia_dinh) {
          family = typeof sv.thong_tin_gia_dinh === 'string' ? JSON.parse(sv.thong_tin_gia_dinh) : sv.thong_tin_gia_dinh;
        }
        if (sv.thong_tin_tuyen_sinh) {
          admission = typeof sv.thong_tin_tuyen_sinh === 'string' ? JSON.parse(sv.thong_tin_tuyen_sinh) : sv.thong_tin_tuyen_sinh;
        }
      } catch (e) {}

      return res.status(200).json({
        success: true,
        data: {
          basicInfo: sv,
          personalDetail: {
            id: sv.id,
            sinh_vien_id: sv.id,
            so_cmnd_cccd: sv.so_cmnd_cccd,
            que_quan: sv.que_quan,
            dan_toc: sv.dan_toc,
            ton_giao: sv.ton_giao,
            dia_chi_thuong_tru: sv.dia_chi_thuong_tru,
            so_dien_thoai_ca_nhan: sv.so_dien_thoai
          },
          family,
          admission
        }
      });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  /**
   * 4. Quản lý Khung Chương trình đào tạo (CTĐT) của Khoa / Toàn trường
   * GET /api/faculty/curriculums
   */
  async getCurriculums(req, res) {
    try {
      const scope = facultyController._resolveKhoaScope(req, res);
      if (!scope.ok) return;
      const { khoaId } = scope;

      let query = `
        SELECT ctdt.*, k.ma_khoa, k.ten_khoa, n.ma_nganh, n.ten_nganh,
               (SELECT COUNT(*) FROM ctdt_hoc_phan WHERE chuong_trinh_dao_tao_id = ctdt.id) AS so_hoc_phan,
               (SELECT COALESCE(SUM(mh.so_tin_chi), 0) FROM ctdt_hoc_phan chp JOIN mon_hoc mh ON chp.mon_hoc_id = mh.id WHERE chp.chuong_trinh_dao_tao_id = ctdt.id) AS tong_tin_chi_thuc_te
        FROM chuong_trinh_dao_tao ctdt
        JOIN khoa k ON ctdt.khoa_id = k.id
        JOIN nganh_hoc n ON ctdt.nganh_hoc_id = n.id
        WHERE ctdt.is_deleted = FALSE
      `;
      const params = [];

      if (khoaId) {
        query += ' AND ctdt.khoa_id = ?';
        params.push(khoaId);
      }

      query += ' ORDER BY k.ma_khoa ASC, ctdt.khoa_tuyen_sinh DESC, ctdt.id DESC';
      const [curriculums] = await pool.execute(query, params);

      const majorWhere = khoaId ? 'WHERE khoa_id = ? AND is_deleted = FALSE' : 'WHERE is_deleted = FALSE';
      const majorParams = khoaId ? [khoaId] : [];
      const [majors] = await pool.execute(
        `SELECT id, khoa_id, ma_nganh, ten_nganh FROM nganh_hoc ${majorWhere}`,
        majorParams
      );

      const [faculties] = await pool.execute('SELECT id, ma_khoa, ten_khoa FROM khoa WHERE is_deleted = FALSE');

      return res.status(200).json({
        success: true,
        data: {
          curriculums,
          majors,
          faculties
        }
      });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  /**
   * Tạo khung CTĐT mới (hỗ trợ kèm danh sách môn học ban đầu)
   * POST /api/faculty/curriculums
   */
  async createCurriculum(req, res) {
    const scope = facultyController._resolveKhoaScope(req, res);
    if (!scope.ok) return;

    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      let khoaId = req.user.role === 'admin' ? (scope.khoaId || req.body.khoa_id || null) : scope.khoaId;
      const {
        nganh_hoc_id,
        ma_ctdt,
        ten_ctdt,
        khoa_tuyen_sinh,
        nam_ban_hanh,
        quyet_dinh_ban_hanh,
        tong_tin_chi_yeu_cau,
        chuyen_nganh,
        he_dao_tao,
        courses = []
      } = req.body;

      if (!nganh_hoc_id || !ma_ctdt || !ten_ctdt || !khoa_tuyen_sinh) {
        await connection.rollback();
        return res.status(400).json({ success: false, message: 'Vui lòng điền đủ mã, tên CTĐT, ngành và khóa tuyển sinh.' });
      }

      const [nganhRows] = await connection.execute('SELECT khoa_id FROM nganh_hoc WHERE id = ?', [nganh_hoc_id]);
      if (nganhRows.length > 0) {
        if (req.user.role !== 'admin' && Number(nganhRows[0].khoa_id) !== Number(khoaId)) {
          await connection.rollback();
          return res.status(403).json({
            success: false,
            message: 'Ngành học đã chọn không thuộc Khoa quản lý của bạn.'
          });
        }
        if (!khoaId) {
          khoaId = nganhRows[0].khoa_id;
        }
      }
      if (!khoaId) {
        await connection.rollback();
        return res.status(400).json({ success: false, message: 'Không xác định được Khoa cho khung chương trình đào tạo.' });
      }

      const [result] = await connection.execute(
        `INSERT INTO chuong_trinh_dao_tao (khoa_id, nganh_hoc_id, ma_ctdt, ten_ctdt, khoa_tuyen_sinh, nam_ban_hanh, quyet_dinh_ban_hanh, tong_tin_chi_yeu_cau, chuyen_nganh, he_dao_tao)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          khoaId,
          nganh_hoc_id,
          ma_ctdt.trim(),
          ten_ctdt.trim(),
          khoa_tuyen_sinh.trim(),
          nam_ban_hanh || new Date().getFullYear(),
          quyet_dinh_ban_hanh || null,
          tong_tin_chi_yeu_cau || 135,
          chuyen_nganh || 'Chuyên Ngành Chính',
          he_dao_tao || 'Đại học chính quy'
        ]
      );
      const ctdtId = result.insertId;

      // Nếu có kèm danh sách môn ban đầu
      if (Array.isArray(courses) && courses.length > 0) {
        for (const item of courses) {
          if (item.mon_hoc_id) {
            await connection.execute(
              `INSERT INTO ctdt_hoc_phan 
                (chuong_trinh_dao_tao_id, mon_hoc_id, hoc_ky_goi_y, khoi_kien_thuc, loai_hoc_phan, so_tiet, dieu_kien_tien_quyet, nhom_tu_chon, ghi_chu, de_cuong_url, mon_tien_quyet_id)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
              [
                ctdtId,
                item.mon_hoc_id,
                item.hoc_ky_goi_y || 1,
                item.khoi_kien_thuc || 'CoSoNganh',
                item.loai_hoc_phan || 'BatBuoc',
                item.so_tiet || null,
                item.dieu_kien_tien_quyet || null,
                item.nhom_tu_chon || null,
                item.ghi_chu || null,
                item.de_cuong_url || null,
                item.mon_tien_quyet_id || null
              ]
            );
          }
        }
      }

      await connection.commit();
      return res.status(201).json({
        success: true,
        message: 'Tạo khung chương trình đào tạo thành công!',
        data: { id: ctdtId }
      });
    } catch (error) {
      await connection.rollback();
      return res.status(500).json({ success: false, message: error.message });
    } finally {
      connection.release();
    }
  },

  /**
   * Chi tiết khung CTĐT + Danh sách môn học chuẩn theo bảng thực tế
   * GET /api/faculty/curriculums/:id
   */
  async getCurriculumDetail(req, res) {
    try {
      const scope = facultyController._resolveKhoaScope(req, res);
      if (!scope.ok) return;
      const { khoaId } = scope;
      const { id } = req.params;

      const [ctdtRows] = await pool.execute(
        `SELECT ctdt.*, n.ma_nganh, n.ten_nganh, k.ten_khoa, k.ma_khoa 
         FROM chuong_trinh_dao_tao ctdt
         JOIN nganh_hoc n ON ctdt.nganh_hoc_id = n.id
         JOIN khoa k ON ctdt.khoa_id = k.id
         WHERE ctdt.id = ? AND ctdt.is_deleted = FALSE`,
        [id]
      );

      if (ctdtRows.length === 0) {
        return res.status(404).json({ success: false, message: 'Không tìm thấy khung CTĐT.' });
      }
      if (khoaId && Number(ctdtRows[0].khoa_id) !== Number(khoaId)) {
        return res.status(403).json({ success: false, message: 'Khung CTĐT này không thuộc phạm vi Khoa của bạn.' });
      }

      const [courses] = await pool.execute(
        `SELECT 
          chp.id, chp.hoc_ky_goi_y, chp.khoi_kien_thuc, chp.loai_hoc_phan,
          COALESCE(chp.so_tiet, mh.so_tin_chi * 15) AS so_tiet,
          chp.dieu_kien_tien_quyet, chp.nhom_tu_chon, chp.ghi_chu, chp.de_cuong_url,
          mh.id AS mon_hoc_id, mh.ma_mon, mh.ten_mon, mh.so_tin_chi, mh.so_buoi_hoc,
          tq.id AS mon_tien_quyet_id, tq.ma_mon AS ma_mon_tien_quyet, tq.ten_mon AS ten_mon_tien_quyet
         FROM ctdt_hoc_phan chp
         JOIN mon_hoc mh ON chp.mon_hoc_id = mh.id
         LEFT JOIN mon_hoc tq ON chp.mon_tien_quyet_id = tq.id
         WHERE chp.chuong_trinh_dao_tao_id = ?
         ORDER BY chp.hoc_ky_goi_y ASC, chp.loai_hoc_phan ASC, mh.ma_mon ASC`,
        [id]
      );

      // Lấy danh sách môn học thuộc Khoa hoặc môn Đại Cương liên khoa để lựa chọn thêm vào khung
      const ctdtKhoaId = ctdtRows[0].khoa_id;
      const [allCourses] = await pool.execute(
        `SELECT id, ma_mon, ten_mon, so_tin_chi, khoa_id 
         FROM mon_hoc 
         WHERE (khoa_id = ? OR loai_mon = 'DaiCuong') AND is_deleted = FALSE 
         ORDER BY ma_mon ASC, ten_mon ASC`,
        [ctdtKhoaId]
      );

      return res.status(200).json({
        success: true,
        data: {
          curriculum: ctdtRows[0],
          courses,
          allCourses
        }
      });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  /**
   * Thêm môn học vào khung CTĐT
   * POST /api/faculty/curriculums/:id/courses
   */
  async addCourseToCurriculum(req, res) {
    try {
      const scope = facultyController._resolveKhoaScope(req, res);
      if (!scope.ok) return;
      const { khoaId } = scope;
      const { id } = req.params;
      const {
        mon_hoc_id,
        hoc_ky_goi_y,
        khoi_kien_thuc,
        loai_hoc_phan,
        so_tiet,
        dieu_kien_tien_quyet,
        nhom_tu_chon,
        ghi_chu,
        de_cuong_url,
        mon_tien_quyet_id
      } = req.body;

      if (!mon_hoc_id) {
        return res.status(400).json({ success: false, message: 'Vui lòng chọn môn học cần thêm.' });
      }

      // Kiểm tra môn có thuộc Khoa quản lý của CTĐT hoặc là môn đại cương không
      const [ctdtRows] = await pool.execute('SELECT khoa_id FROM chuong_trinh_dao_tao WHERE id = ? AND is_deleted = FALSE', [id]);
      if (ctdtRows.length === 0) {
        return res.status(404).json({ success: false, message: 'Không tìm thấy khung CTĐT.' });
      }
      if (khoaId && Number(ctdtRows[0].khoa_id) !== Number(khoaId)) {
        return res.status(403).json({ success: false, message: 'Bạn không có quyền chỉnh sửa khung CTĐT của Khoa khác.' });
      }
      {
        const ctdtKhoa = ctdtRows[0].khoa_id;
        const [mhRows] = await pool.execute('SELECT khoa_id, loai_mon FROM mon_hoc WHERE id = ?', [mon_hoc_id]);
        if (mhRows.length > 0 && mhRows[0].khoa_id !== ctdtKhoa && mhRows[0].loai_mon !== 'DaiCuong') {
          return res.status(400).json({
            success: false,
            message: 'Môn học này thuộc Khoa khác, không thể đưa vào Khung chương trình đào tạo của Khoa này.'
          });
        }
      }

      // Kiểm tra môn đã có trong CTĐT chưa
      const [dup] = await pool.execute(
        'SELECT id FROM ctdt_hoc_phan WHERE chuong_trinh_dao_tao_id = ? AND mon_hoc_id = ?',
        [id, mon_hoc_id]
      );
      if (dup.length > 0) {
        return res.status(400).json({ success: false, message: 'Môn học này đã có trong khung CTĐT rồi.' });
      }

      // Lấy thông tin số tín chỉ của môn nếu chưa nhập số tiết
      let finalSoTiet = so_tiet ? parseInt(so_tiet, 10) : null;
      if (!finalSoTiet) {
        const [mh] = await pool.execute('SELECT so_tin_chi FROM mon_hoc WHERE id = ?', [mon_hoc_id]);
        if (mh.length > 0) {
          finalSoTiet = mh[0].so_tin_chi * 15;
        }
      }

      await pool.execute(
        `INSERT INTO ctdt_hoc_phan 
          (chuong_trinh_dao_tao_id, mon_hoc_id, hoc_ky_goi_y, khoi_kien_thuc, loai_hoc_phan, so_tiet, dieu_kien_tien_quyet, nhom_tu_chon, ghi_chu, de_cuong_url, mon_tien_quyet_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          id,
          mon_hoc_id,
          hoc_ky_goi_y || 1,
          khoi_kien_thuc || 'CoSoNganh',
          loai_hoc_phan || 'BatBuoc',
          finalSoTiet,
          dieu_kien_tien_quyet || null,
          nhom_tu_chon || null,
          ghi_chu || null,
          de_cuong_url || null,
          mon_tien_quyet_id || null
        ]
      );

      return res.status(201).json({
        success: true,
        message: 'Thêm môn học vào khung chương trình thành công!'
      });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  /**
   * Cập nhật thông tin môn học trong khung CTĐT
   * PUT /api/faculty/curriculums/:id/courses/:courseId
   */
  async updateCourseInCurriculum(req, res) {
    try {
      const scope = facultyController._resolveKhoaScope(req, res);
      if (!scope.ok) return;
      const { khoaId } = scope;
      const { id, courseId } = req.params;

      if (khoaId) {
        const [ctdtRows] = await pool.execute('SELECT khoa_id FROM chuong_trinh_dao_tao WHERE id = ? AND is_deleted = FALSE', [id]);
        if (ctdtRows.length === 0) {
          return res.status(404).json({ success: false, message: 'Không tìm thấy khung CTĐT.' });
        }
        if (Number(ctdtRows[0].khoa_id) !== Number(khoaId)) {
          return res.status(403).json({ success: false, message: 'Bạn không có quyền chỉnh sửa khung CTĐT của Khoa khác.' });
        }
      }

      const {
        hoc_ky_goi_y,
        khoi_kien_thuc,
        loai_hoc_phan,
        so_tiet,
        dieu_kien_tien_quyet,
        nhom_tu_chon,
        ghi_chu,
        de_cuong_url,
        mon_tien_quyet_id
      } = req.body;

      await pool.execute(
        `UPDATE ctdt_hoc_phan 
         SET hoc_ky_goi_y = ?, khoi_kien_thuc = ?, loai_hoc_phan = ?, so_tiet = ?, 
             dieu_kien_tien_quyet = ?, nhom_tu_chon = ?, ghi_chu = ?, de_cuong_url = ?, mon_tien_quyet_id = ?
         WHERE id = ? AND chuong_trinh_dao_tao_id = ?`,
        [
          hoc_ky_goi_y || 1,
          khoi_kien_thuc || 'CoSoNganh',
          loai_hoc_phan || 'BatBuoc',
          so_tiet || null,
          dieu_kien_tien_quyet || null,
          nhom_tu_chon || null,
          ghi_chu || null,
          de_cuong_url || null,
          mon_tien_quyet_id || null,
          courseId,
          id
        ]
      );

      return res.status(200).json({ success: true, message: 'Cập nhật môn học thành công!' });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  /**
   * Thêm hàng loạt môn học vào khung CTĐT
   * POST /api/faculty/curriculums/:id/courses/bulk
   */
  async bulkAddCoursesToCurriculum(req, res) {
    const scope = facultyController._resolveKhoaScope(req, res);
    if (!scope.ok) return;
    const { khoaId } = scope;

    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      const { id } = req.params;
      const { courses = [] } = req.body;

      if (khoaId) {
        const [ctdtRows] = await connection.execute('SELECT khoa_id FROM chuong_trinh_dao_tao WHERE id = ? AND is_deleted = FALSE', [id]);
        if (ctdtRows.length === 0) {
          await connection.rollback();
          return res.status(404).json({ success: false, message: 'Không tìm thấy khung CTĐT.' });
        }
        if (Number(ctdtRows[0].khoa_id) !== Number(khoaId)) {
          await connection.rollback();
          return res.status(403).json({ success: false, message: 'Bạn không có quyền chỉnh sửa khung CTĐT của Khoa khác.' });
        }
      }

      if (!Array.isArray(courses) || courses.length === 0) {
        await connection.rollback();
        return res.status(400).json({ success: false, message: 'Danh sách môn học gửi lên rỗng.' });
      }

      let addedCount = 0;
      for (const item of courses) {
        if (!item.mon_hoc_id) continue;
        const [dup] = await connection.execute(
          'SELECT id FROM ctdt_hoc_phan WHERE chuong_trinh_dao_tao_id = ? AND mon_hoc_id = ?',
          [id, item.mon_hoc_id]
        );
        if (dup.length === 0) {
          await connection.execute(
            `INSERT INTO ctdt_hoc_phan 
              (chuong_trinh_dao_tao_id, mon_hoc_id, hoc_ky_goi_y, khoi_kien_thuc, loai_hoc_phan, so_tiet, dieu_kien_tien_quyet, nhom_tu_chon, ghi_chu, de_cuong_url, mon_tien_quyet_id)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              id,
              item.mon_hoc_id,
              item.hoc_ky_goi_y || 1,
              item.khoi_kien_thuc || 'CoSoNganh',
              item.loai_hoc_phan || 'BatBuoc',
              item.so_tiet || null,
              item.dieu_kien_tien_quyet || null,
              item.nhom_tu_chon || null,
              item.ghi_chu || null,
              item.de_cuong_url || null,
              item.mon_tien_quyet_id || null
            ]
          );
          addedCount++;
        }
      }

      await connection.commit();
      return res.status(200).json({
        success: true,
        message: `Đã thêm thành công ${addedCount} môn học vào khung CTĐT!`
      });
    } catch (error) {
      await connection.rollback();
      return res.status(500).json({ success: false, message: error.message });
    } finally {
      connection.release();
    }
  },

  /**
   * 3B. Tải file Excel mẫu chuẩn 12 cột NTU (.xlsx)
   * GET /api/faculty/curriculums/import-template
   */
  async downloadCurriculumTemplate(req, res) {
    try {
      const { generateNtuExcelTemplateBuffer } = require('../../services/curriculumImportService');
      const buffer = generateNtuExcelTemplateBuffer();
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', 'attachment; filename="Mau_CTDT_Khung_NTU.xlsx"');
      return res.status(200).send(buffer);
    } catch (error) {
      console.error('[facultyController.downloadCurriculumTemplate]', error);
      return res.status(500).json({ success: false, message: 'Không thể tạo file mẫu Excel: ' + error.message });
    }
  },

  /**
   * 3C. Phân tích & trích xuất danh sách học phần từ file tải lên (Excel, CSV, PDF, Word, HTML, JSON, Ảnh, TXT...)
   * POST /api/faculty/curriculums/parse-file
   */
  async parseCurriculumImportFile(req, res) {
    try {
      const scope = facultyController._resolveKhoaScope(req, res);
      if (!scope.ok) return;

      if (!req.file || !req.file.buffer) {
        return res.status(400).json({
          success: false,
          message: 'Vui lòng chọn tệp Chương trình Đào tạo (Excel, PDF, Word, HTML, JSON, Ảnh hoặc TXT) để hệ thống phân tích.'
        });
      }

      const { ensureNonGpaColumn } = require('../../repositories/academicRepository');
      await ensureNonGpaColumn();

      const { parseCurriculumFile } = require('../../services/curriculumImportService');
      const parsed = await parseCurriculumFile({
        buffer: req.file.buffer,
        originalname: Buffer.from(req.file.originalname || '', 'latin1').toString('utf8'),
        mimetype: req.file.mimetype || ''
      });

      if (!parsed.courses || parsed.courses.length === 0) {
        return res.status(422).json({
          success: false,
          message: 'Không tìm thấy dòng học phần hợp lệ nào trong tệp tải lên. Vui lòng kiểm tra file có chứa ít nhất cột Mã học phần & Tên học phần, hoặc tải File Excel mẫu chuẩn NTU để nhập nhanh.',
          data: parsed
        });
      }

      return res.status(200).json({
        success: true,
        message: `Đã trích xuất thành công ${parsed.courses.length} học phần từ tệp "${parsed.fileName}".`,
        data: parsed
      });
    } catch (error) {
      console.error('[facultyController.parseCurriculumImportFile]', error);
      return res.status(500).json({
        success: false,
        message: 'Lỗi phân tích tệp Chương trình Đào tạo: ' + error.message
      });
    }
  },

  /**
   * 3D. Xác nhận lưu Khung CTĐT & danh sách học phần đã trích xuất (tự động tạo môn học còn thiếu trong `mon_hoc`)
   * POST /api/faculty/curriculums/import-commit
   */
  async commitCurriculumImport(req, res) {
    const scope = facultyController._resolveKhoaScope(req, res);
    if (!scope.ok) return;

    const { ensureNonGpaColumn } = require('../../repositories/academicRepository');
    const { isNonGpaCourse } = require('../../domain/gradingPolicy');
    await ensureNonGpaColumn();

    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();

      const {
        mode = 'create_new', // 'create_new' | 'append_existing'
        curriculum_id = null,
        overwrite_existing = true,
        auto_create_subjects = true,
        curriculum: curriculumInput = {},
        courses = []
      } = req.body;

      if (!Array.isArray(courses) || courses.length === 0) {
        await connection.rollback();
        return res.status(400).json({ success: false, message: 'Danh sách học phần cần nhập đang rỗng.' });
      }

      let targetCurriculumId = null;
      let resolvedKhoaId = req.user.role === 'admin'
        ? (scope.khoaId || curriculumInput.khoa_id || null)
        : scope.khoaId;

      if (mode === 'append_existing') {
        if (!curriculum_id) {
          await connection.rollback();
          return res.status(400).json({ success: false, message: 'Vui lòng chọn Khung CTĐT đích để nhập học phần.' });
        }
        const [ctdtRows] = await connection.execute(
          'SELECT id, khoa_id FROM chuong_trinh_dao_tao WHERE id = ? AND is_deleted = FALSE',
          [curriculum_id]
        );
        if (ctdtRows.length === 0) {
          await connection.rollback();
          return res.status(404).json({ success: false, message: 'Không tìm thấy khung CTĐT đích.' });
        }
        if (req.user.role !== 'admin' && Number(ctdtRows[0].khoa_id) !== Number(scope.khoaId)) {
          await connection.rollback();
          return res.status(403).json({ success: false, message: 'Bạn không có quyền nhập môn vào khung CTĐT của Khoa khác.' });
        }
        targetCurriculumId = ctdtRows[0].id;
        resolvedKhoaId = ctdtRows[0].khoa_id;
      } else {
        // Tạo mới Khung CTĐT theo khóa
        const {
          nganh_hoc_id,
          ma_ctdt,
          ten_ctdt,
          khoa_tuyen_sinh,
          nam_ban_hanh,
          quyet_dinh_ban_hanh,
          tong_tin_chi_yeu_cau,
          chuyen_nganh,
          he_dao_tao
        } = curriculumInput;

        if (!nganh_hoc_id || !ma_ctdt || !ten_ctdt || !khoa_tuyen_sinh) {
          await connection.rollback();
          return res.status(400).json({
            success: false,
            message: 'Vui lòng điền đầy đủ Ngành đào tạo, Mã CTĐT, Tên CTĐT và Khóa tuyển sinh.'
          });
        }

        const [nganhRows] = await connection.execute('SELECT khoa_id FROM nganh_hoc WHERE id = ?', [nganh_hoc_id]);
        if (nganhRows.length > 0) {
          if (req.user.role !== 'admin' && Number(nganhRows[0].khoa_id) !== Number(scope.khoaId)) {
            await connection.rollback();
            return res.status(403).json({ success: false, message: 'Ngành học đã chọn không thuộc Khoa quản lý của bạn.' });
          }
          if (!resolvedKhoaId) resolvedKhoaId = nganhRows[0].khoa_id;
        }
        if (!resolvedKhoaId) {
          await connection.rollback();
          return res.status(400).json({ success: false, message: 'Không xác định được Khoa cho khung CTĐT.' });
        }

        const [dupCtdt] = await connection.execute(
          'SELECT id FROM chuong_trinh_dao_tao WHERE ma_ctdt = ? AND is_deleted = FALSE LIMIT 1',
          [String(ma_ctdt).trim()]
        );
        if (dupCtdt.length > 0) {
          await connection.rollback();
          return res.status(409).json({
            success: false,
            message: `Mã CTĐT "${String(ma_ctdt).trim()}" đã tồn tại trên hệ thống. Vui lòng đổi mã khác hoặc chọn chế độ nhập bổ sung vào khung có sẵn.`
          });
        }

        const [insCtdt] = await connection.execute(
          `INSERT INTO chuong_trinh_dao_tao
            (khoa_id, nganh_hoc_id, ma_ctdt, ten_ctdt, khoa_tuyen_sinh, nam_ban_hanh, quyet_dinh_ban_hanh, tong_tin_chi_yeu_cau, chuyen_nganh, he_dao_tao)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            resolvedKhoaId,
            nganh_hoc_id,
            String(ma_ctdt).trim(),
            String(ten_ctdt).trim(),
            String(khoa_tuyen_sinh).trim(),
            parseInt(nam_ban_hanh, 10) || new Date().getFullYear(),
            quyet_dinh_ban_hanh || null,
            parseInt(tong_tin_chi_yeu_cau, 10) || 135,
            chuyen_nganh || 'Chuyên Ngành Chính',
            he_dao_tao || 'Đại học chính quy'
          ]
        );
        targetCurriculumId = insCtdt.insertId;
      }

      // Tải map toàn bộ môn học hiện có (kể cả soft-deleted để khôi phục tránh đụng UNIQUE ma_mon)
      const [allMonHoc] = await connection.execute('SELECT id, ma_mon, is_deleted FROM mon_hoc');
      const subjectMap = new Map();
      allMonHoc.forEach((m) => subjectMap.set(String(m.ma_mon || '').trim().toUpperCase(), m));

      let createdSubjectsCount = 0;
      let addedToCtdtCount = 0;
      let updatedInCtdtCount = 0;
      let skippedCount = 0;

      for (const rawItem of courses) {
        const maMon = String(rawItem.ma_mon || '').trim().toUpperCase().slice(0, 20);
        const tenMon = String(rawItem.ten_mon || '').trim().slice(0, 150);
        if (!maMon || !tenMon) {
          skippedCount++;
          continue;
        }

        const soTinChi = Math.max(0, Math.min(20, parseInt(rawItem.so_tin_chi, 10) || 0));
        const soTiet = rawItem.so_tiet !== '' && rawItem.so_tiet !== null && rawItem.so_tiet !== undefined
          ? Math.max(0, parseInt(rawItem.so_tiet, 10) || 0)
          : soTinChi * 15;
        const hocKyGoiY = Math.max(1, Math.min(12, parseInt(rawItem.hoc_ky_goi_y, 10) || 1));
        const khoiKienThuc = ['DaiCuong', 'CoSoNganh', 'ChuyenNganh', 'TotNghiep'].includes(rawItem.khoi_kien_thuc)
          ? rawItem.khoi_kien_thuc
          : 'CoSoNganh';
        const loaiHocPhan = rawItem.loai_hoc_phan === 'TuChon' ? 'TuChon' : 'BatBuoc';
        const nonGpa = Boolean(rawItem.khong_tinh_tbc) || isNonGpaCourse({ ma_mon: maMon, ten_mon: tenMon });

        let monHocId = rawItem.mon_hoc_id || null;
        const existingSub = subjectMap.get(maMon);

        if (existingSub) {
          monHocId = existingSub.id;
          if (existingSub.is_deleted) {
            await connection.execute('UPDATE mon_hoc SET is_deleted = FALSE, is_active = TRUE WHERE id = ?', [monHocId]);
            existingSub.is_deleted = 0;
          }
        } else if (!monHocId) {
          if (!auto_create_subjects) {
            skippedCount++;
            continue;
          }
          const soBuoiHoc = Math.max(5, Math.min(45, soTiet > 0 ? Math.round(soTiet / 3) : Math.max(5, soTinChi * 5)));
          const [insSub] = await connection.execute(
            `INSERT INTO mon_hoc (khoa_id, ma_mon, ten_mon, so_tin_chi, so_buoi_hoc, so_tiet, loai_mon, khong_tinh_tbc, is_active, is_deleted)
             VALUES (?, ?, ?, ?, ?, ?, 'LyThuyet', ?, 1, 0)`,
            [resolvedKhoaId, maMon, tenMon, soTinChi, soBuoiHoc, soTiet, nonGpa ? 1 : 0]
          );
          monHocId = insSub.insertId;
          subjectMap.set(maMon, { id: monHocId, ma_mon: maMon, is_deleted: 0 });
          createdSubjectsCount++;
        }

        const [dupInCtdt] = await connection.execute(
          'SELECT id FROM ctdt_hoc_phan WHERE chuong_trinh_dao_tao_id = ? AND mon_hoc_id = ? LIMIT 1',
          [targetCurriculumId, monHocId]
        );

        if (dupInCtdt.length === 0) {
          await connection.execute(
            `INSERT INTO ctdt_hoc_phan
              (chuong_trinh_dao_tao_id, mon_hoc_id, hoc_ky_goi_y, khoi_kien_thuc, loai_hoc_phan, so_tiet, dieu_kien_tien_quyet, nhom_tu_chon, ghi_chu, de_cuong_url)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              targetCurriculumId,
              monHocId,
              hocKyGoiY,
              khoiKienThuc,
              loaiHocPhan,
              soTiet,
              rawItem.dieu_kien_tien_quyet || null,
              loaiHocPhan === 'TuChon' ? (rawItem.nhom_tu_chon || null) : null,
              rawItem.ghi_chu || null,
              rawItem.de_cuong_url || null
            ]
          );
          addedToCtdtCount++;
        } else if (overwrite_existing) {
          await connection.execute(
            `UPDATE ctdt_hoc_phan
             SET hoc_ky_goi_y = ?, khoi_kien_thuc = ?, loai_hoc_phan = ?, so_tiet = ?,
                 dieu_kien_tien_quyet = ?, nhom_tu_chon = ?, ghi_chu = ?, de_cuong_url = ?
             WHERE id = ?`,
            [
              hocKyGoiY,
              khoiKienThuc,
              loaiHocPhan,
              soTiet,
              rawItem.dieu_kien_tien_quyet || null,
              loaiHocPhan === 'TuChon' ? (rawItem.nhom_tu_chon || null) : null,
              rawItem.ghi_chu || null,
              rawItem.de_cuong_url || null,
              dupInCtdt[0].id
            ]
          );
          updatedInCtdtCount++;
        } else {
          skippedCount++;
        }
      }

      await connection.commit();
      return res.status(200).json({
        success: true,
        message:
          mode === 'create_new'
            ? `Đã ban hành Khung CTĐT mới thành công (${addedToCtdtCount} học phần, tự tạo ${createdSubjectsCount} môn mới trong danh mục)!`
            : `Đã nhập thành công ${addedToCtdtCount} học phần mới, cập nhật ${updatedInCtdtCount} học phần (tự tạo ${createdSubjectsCount} môn mới)!`,
        data: {
          curriculumId: targetCurriculumId,
          addedToCtdtCount,
          updatedInCtdtCount,
          createdSubjectsCount,
          skippedCount
        }
      });
    } catch (error) {
      await connection.rollback();
      console.error('[facultyController.commitCurriculumImport]', error);
      return res.status(500).json({ success: false, message: 'Lỗi lưu dữ liệu Import CTĐT: ' + error.message });
    } finally {
      connection.release();
    }
  },

  /**
   * Xóa môn khỏi khung CTĐT
   * DELETE /api/faculty/curriculums/:id/courses/:courseId
   */
  async removeCourseFromCurriculum(req, res) {
    try {
      const scope = facultyController._resolveKhoaScope(req, res);
      if (!scope.ok) return;
      const { khoaId } = scope;
      const { id, courseId } = req.params;

      if (khoaId) {
        const [ctdtRows] = await pool.execute('SELECT khoa_id FROM chuong_trinh_dao_tao WHERE id = ? AND is_deleted = FALSE', [id]);
        if (ctdtRows.length === 0) {
          return res.status(404).json({ success: false, message: 'Không tìm thấy khung CTĐT.' });
        }
        if (Number(ctdtRows[0].khoa_id) !== Number(khoaId)) {
          return res.status(403).json({ success: false, message: 'Bạn không có quyền xóa môn học trong khung CTĐT của Khoa khác.' });
        }
      }

      await pool.execute('DELETE FROM ctdt_hoc_phan WHERE id = ? AND chuong_trinh_dao_tao_id = ?', [courseId, id]);
      return res.status(200).json({ success: true, message: 'Đã xóa môn khỏi khung đào tạo.' });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  /**
   * 5. Quản lý Cảnh báo học vụ
   * GET /api/faculty/academic-warnings
   */
  async getAcademicWarnings(req, res) {
    try {
      const scope = facultyController._resolveKhoaScope(req, res);
      if (!scope.ok) return;
      const { khoaId } = scope;

      const { ensureAcademicWarningsTable } = require('../../utils/academicWarningHelper');
      await ensureAcademicWarningsTable();

      let query = `
        SELECT 
          cb.*,
          DATE_FORMAT(cb.ngay_ra_quyet_dinh, '%Y-%m-%d') AS ngay_ra_quyet_dinh,
          sv.ma_sv, sv.ho_ten, sv.email,
          l.id AS lop_id, l.ma_lop, l.ten_lop, l.khoa_hoc,
          k.id AS khoa_id, k.ten_khoa,
          hk.ten_hoc_ky, hk.nam_hoc
        FROM canh_bao_hoc_vu cb
        JOIN sinh_vien sv ON cb.sinh_vien_id = sv.id
        JOIN lop l ON sv.lop_id = l.id
        JOIN khoa k ON l.khoa_id = k.id
        JOIN hoc_ky hk ON cb.hoc_ky_id = hk.id
      `;
      const params = [];

      if (khoaId) {
        query += ' WHERE l.khoa_id = ?';
        params.push(khoaId);
      }

      query += ' ORDER BY cb.ngay_ra_quyet_dinh DESC, cb.id DESC';
      const [warnings] = await pool.execute(query, params);

      const [semestersRaw] = await pool.execute(
        'SELECT id, ten_hoc_ky, nam_hoc, ngay_bat_dau, ngay_ket_thuc, is_active FROM hoc_ky WHERE is_deleted = FALSE ORDER BY is_active DESC, ngay_bat_dau DESC, id DESC'
      );
      const semesters = semestersRaw.map((hk) => computeSemesterMeta(hk));
      const [faculties] = await pool.execute('SELECT id, ma_khoa, ten_khoa FROM khoa WHERE is_deleted = FALSE');

      // Danh sách sinh viên trong phạm vi quyền để chọn trực tiếp trên form (không cần gõ tay ID)
      let studentQuery = `
        SELECT sv.id, sv.ma_sv, sv.ho_ten, l.id AS lop_id, l.ma_lop, l.ten_lop, l.khoa_hoc, k.id AS khoa_id, k.ten_khoa
        FROM sinh_vien sv
        JOIN lop l ON sv.lop_id = l.id AND l.is_deleted = FALSE
        JOIN khoa k ON l.khoa_id = k.id
        WHERE sv.is_deleted = FALSE
      `;
      const studentParams = [];
      if (khoaId) {
        studentQuery += ' AND l.khoa_id = ?';
        studentParams.push(khoaId);
      }
      studentQuery += ' ORDER BY l.ten_lop ASC, sv.ma_sv ASC';
      const [students] = await pool.execute(studentQuery, studentParams);

      return res.status(200).json({
        success: true,
        data: {
          warnings,
          semesters,
          faculties,
          students
        }
      });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  /**
   * Ban hành Cảnh báo học vụ
   * POST /api/faculty/academic-warnings
   */
  async createAcademicWarning(req, res) {
    try {
      const scope = facultyController._resolveKhoaScope(req, res);
      if (!scope.ok) return;
      const { khoaId } = scope;

      const { ensureAcademicWarningsTable } = require('../../utils/academicWarningHelper');
      await ensureAcademicWarningsTable();

      const { sinh_vien_id, hoc_ky_id, muc_canh_bao, ly_do, so_quyet_dinh, ngay_ra_quyet_dinh } = req.body;

      if (!sinh_vien_id || !hoc_ky_id || !muc_canh_bao || !ly_do) {
        return res.status(400).json({ success: false, message: 'Vui lòng điền đủ thông tin sinh viên, học kỳ, mức cảnh báo và lý do.' });
      }

      if (khoaId) {
        const [svScope] = await pool.execute(
          `SELECT sv.id FROM sinh_vien sv JOIN lop l ON sv.lop_id = l.id WHERE sv.id = ? AND l.khoa_id = ? AND sv.is_deleted = FALSE`,
          [sinh_vien_id, khoaId]
        );
        if (svScope.length === 0) {
          return res.status(403).json({ success: false, message: 'Sinh viên này không thuộc phạm vi quản lý của Khoa bạn.' });
        }
      }

      const [ins] = await pool.execute(
        `INSERT INTO canh_bao_hoc_vu (sinh_vien_id, hoc_ky_id, muc_canh_bao, ly_do, so_quyet_dinh, ngay_ra_quyet_dinh, nguoi_ky_id)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [sinh_vien_id, hoc_ky_id, muc_canh_bao, ly_do, so_quyet_dinh || null, ngay_ra_quyet_dinh || new Date(), req.user.id]
      );

      // Kích hoạt Thông báo FCM tới Sinh viên
      try {
        const levelLabels = {
          NhacNho: 'Nhắc nhở học tập',
          CanhBao_Muc1: 'Cảnh báo học vụ Mức 1',
          CanhBao_Muc2: 'Cảnh báo học vụ Mức 2',
          BuocThoiHoc: 'Buộc thôi học'
        };
        const [stu] = await pool.execute('SELECT user_id, ho_ten, ma_sv FROM sinh_vien WHERE id = ?', [sinh_vien_id]);
        if (stu.length > 0 && stu[0].user_id) {
          await fcmService.sendNotification({
            userId: stu[0].user_id,
            tieuDe: '⚠️ Quyết định Cảnh báo Học vụ',
            noiDung: `Em ${stu[0].ho_ten} (${stu[0].ma_sv}) có quyết định: "${levelLabels[muc_canh_bao] || muc_canh_bao}". Lý do: ${ly_do}. Vui lòng kiểm tra mục Cảnh báo học vụ!`,
            loaiThongBao: 'academic',
            duongDanDieuHuong: '/student/warnings'
          });
        }
      } catch (fcmErr) {
        console.warn('[FCM Trigger Error - Academic Warning]:', fcmErr.message);
      }

      return res.status(201).json({
        success: true,
        message: 'Ghi nhận quyết định xử lý học vụ thành công!',
        data: { id: ins.insertId }
      });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  /**
   * Cập nhật trạng thái / nội dung Cảnh báo học vụ
   * PUT /api/faculty/academic-warnings/:id
   */
  async updateAcademicWarning(req, res) {
    try {
      const scope = facultyController._resolveKhoaScope(req, res);
      if (!scope.ok) return;
      const { khoaId } = scope;
      const { id } = req.params;
      const { trang_thai_khac_phuc, muc_canh_bao, ly_do, so_quyet_dinh } = req.body;

      const { ensureAcademicWarningsTable } = require('../../utils/academicWarningHelper');
      await ensureAcademicWarningsTable();

      const [existing] = await pool.execute(
        `SELECT cb.*, l.khoa_id
         FROM canh_bao_hoc_vu cb
         JOIN sinh_vien sv ON cb.sinh_vien_id = sv.id
         JOIN lop l ON sv.lop_id = l.id
         WHERE cb.id = ? LIMIT 1`,
        [id]
      );
      if (existing.length === 0) {
        return res.status(404).json({ success: false, message: 'Không tìm thấy quyết định cảnh báo học vụ.' });
      }
      if (khoaId && Number(existing[0].khoa_id) !== Number(khoaId)) {
        return res.status(403).json({ success: false, message: 'Bạn không có quyền chỉnh sửa quyết định thuộc Khoa khác.' });
      }

      const nextStatus = ['DangTheoDoi', 'DaKhacPhuc', 'ThiHanhKyLuat'].includes(trang_thai_khac_phuc)
        ? trang_thai_khac_phuc
        : existing[0].trang_thai_khac_phuc;
      const nextLevel = ['NhacNho', 'CanhBao_Muc1', 'CanhBao_Muc2', 'BuocThoiHoc'].includes(muc_canh_bao)
        ? muc_canh_bao
        : existing[0].muc_canh_bao;

      await pool.execute(
        `UPDATE canh_bao_hoc_vu
         SET trang_thai_khac_phuc = ?, muc_canh_bao = ?, ly_do = ?, so_quyet_dinh = ?
         WHERE id = ?`,
        [
          nextStatus,
          nextLevel,
          ly_do !== undefined ? ly_do : existing[0].ly_do,
          so_quyet_dinh !== undefined ? (so_quyet_dinh || null) : existing[0].so_quyet_dinh,
          id
        ]
      );

      return res.status(200).json({ success: true, message: 'Đã cập nhật quyết định cảnh báo học vụ!' });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  /**
   * Thu hồi / Xóa Cảnh báo học vụ
   * DELETE /api/faculty/academic-warnings/:id
   */
  async deleteAcademicWarning(req, res) {
    try {
      const scope = facultyController._resolveKhoaScope(req, res);
      if (!scope.ok) return;
      const { khoaId } = scope;
      const { id } = req.params;

      const { ensureAcademicWarningsTable } = require('../../utils/academicWarningHelper');
      await ensureAcademicWarningsTable();

      const [existing] = await pool.execute(
        `SELECT cb.id, l.khoa_id
         FROM canh_bao_hoc_vu cb
         JOIN sinh_vien sv ON cb.sinh_vien_id = sv.id
         JOIN lop l ON sv.lop_id = l.id
         WHERE cb.id = ? LIMIT 1`,
        [id]
      );
      if (existing.length === 0) {
        return res.status(404).json({ success: false, message: 'Không tìm thấy quyết định cảnh báo học vụ.' });
      }
      if (khoaId && Number(existing[0].khoa_id) !== Number(khoaId)) {
        return res.status(403).json({ success: false, message: 'Bạn không có quyền thu hồi quyết định thuộc Khoa khác.' });
      }

      await pool.execute('DELETE FROM canh_bao_hoc_vu WHERE id = ?', [id]);
      return res.status(200).json({ success: true, message: 'Đã thu hồi quyết định cảnh báo học vụ!' });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  /**
   * 6. Phê duyệt Điểm rèn luyện
   * GET /api/faculty/conduct-scores
   */
  async getConductScores(req, res) {
    try {
      const scope = facultyController._resolveKhoaScope(req, res);
      if (!scope.ok) return;
      const { khoaId } = scope;
      const { hoc_ky_id } = req.query;

      let query = `
        SELECT 
          drl.*,
          sv.ma_sv, sv.ho_ten,
          l.ma_lop,
          hk.ten_hoc_ky, hk.nam_hoc
        FROM diem_ren_luyen drl
        JOIN sinh_vien sv ON drl.sinh_vien_id = sv.id
        JOIN lop l ON sv.lop_id = l.id
        JOIN hoc_ky hk ON drl.hoc_ky_id = hk.id
        WHERE sv.is_deleted = FALSE
      `;
      const params = [];

      if (khoaId) {
        query += ' AND l.khoa_id = ?';
        params.push(khoaId);
      }

      if (hoc_ky_id) {
        query += ' AND drl.hoc_ky_id = ?';
        params.push(hoc_ky_id);
      }

      query += ' ORDER BY drl.trang_thai_duyet ASC, sv.ma_sv ASC';

      const [scores] = await pool.execute(query, params);
      return res.status(200).json({ success: true, data: scores });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  /**
   * Hội đồng Khoa duyệt điểm rèn luyện
   * PUT /api/faculty/conduct-scores/:id/approve
   */
  async approveConductScore(req, res) {
    try {
      const scope = facultyController._resolveKhoaScope(req, res);
      if (!scope.ok) return;
      const { khoaId } = scope;

      const { id } = req.params;
      const { diem_khoa_duyet, xep_loai } = req.body;

      if (khoaId) {
        const [rows] = await pool.execute(
          `SELECT drl.id FROM diem_ren_luyen drl
           JOIN sinh_vien sv ON drl.sinh_vien_id = sv.id
           JOIN lop l ON sv.lop_id = l.id
           WHERE drl.id = ? AND l.khoa_id = ?`,
          [id, khoaId]
        );
        if (rows.length === 0) {
          return res.status(403).json({ success: false, message: 'Bản ghi điểm rèn luyện không thuộc Khoa bạn quản lý.' });
        }
      }

      await pool.execute(
        `UPDATE diem_ren_luyen SET
          diem_khoa_duyet = ?,
          xep_loai = ?,
          trang_thai_duyet = 'DaKhoaDiem',
          ngay_duyet = NOW()
         WHERE id = ?`,
        [diem_khoa_duyet, xep_loai || 'Kha', id]
      );

      return res.status(200).json({
        success: true,
        message: 'Phê duyệt điểm rèn luyện chính thức thành công!'
      });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  /**
   * 7. Quản lý Ý kiến / Khiếu nại của sinh viên trong Khoa
   * GET /api/faculty/feedback
   */
  async getFeedbacks(req, res) {
    try {
      const scope = facultyController._resolveKhoaScope(req, res);
      if (!scope.ok) return;
      const { khoaId } = scope;

      let query = `
        SELECT 
          yk.*,
          sv.ma_sv, sv.ho_ten, sv.email,
          l.ma_lop,
          u.username AS nguoi_phan_hoi_ten
         FROM y_kien_sinh_vien yk
         JOIN sinh_vien sv ON yk.sinh_vien_id = sv.id
         JOIN lop l ON sv.lop_id = l.id
         LEFT JOIN users u ON yk.nguoi_phan_hoi_id = u.id
      `;
      const params = [];
      if (khoaId) {
        query += ' WHERE l.khoa_id = ?';
        params.push(khoaId);
      }
      query += ' ORDER BY yk.created_at DESC';

      const [feedbacks] = await pool.execute(query, params);

      return res.status(200).json({ success: true, data: feedbacks });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  /**
   * Phản hồi ý kiến sinh viên
   * PUT /api/faculty/feedback/:id/reply
   */
  async replyFeedback(req, res) {
    try {
      const scope = facultyController._resolveKhoaScope(req, res);
      if (!scope.ok) return;
      const { khoaId } = scope;

      const { id } = req.params;
      const { noi_dung_phan_hoi, trang_thai = 'DaPhanHoi' } = req.body;

      if (!noi_dung_phan_hoi) {
        return res.status(400).json({ success: false, message: 'Vui lòng nhập nội dung phản hồi.' });
      }

      if (khoaId) {
        const [rows] = await pool.execute(
          `SELECT yk.id FROM y_kien_sinh_vien yk
           JOIN sinh_vien sv ON yk.sinh_vien_id = sv.id
           JOIN lop l ON sv.lop_id = l.id
           WHERE yk.id = ? AND l.khoa_id = ?`,
          [id, khoaId]
        );
        if (rows.length === 0) {
          return res.status(403).json({ success: false, message: 'Ý kiến sinh viên không thuộc Khoa bạn quản lý.' });
        }
      }

      await pool.execute(
        `UPDATE y_kien_sinh_vien SET
          noi_dung_phan_hoi = ?,
          nguoi_phan_hoi_id = ?,
          ngay_phan_hoi = NOW(),
          trang_thai = ?
         WHERE id = ?`,
        [noi_dung_phan_hoi, req.user.id, trang_thai, id]
      );

      return res.status(200).json({
        success: true,
        message: 'Gửi phản hồi cho sinh viên thành công!'
      });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  /**
   * 7. Quản lý / Theo dõi Học phí sinh viên trong Khoa
   * GET /api/faculty/tuition
   */
  async getFacultyTuition(req, res) {
    try {
      const scope = facultyController._resolveKhoaScope(req, res);
      if (!scope.ok) return;
      const { khoaId } = scope;
      const { lop_id, cohort, hoc_ky_id, trang_thai, search } = req.query;

      let whereConditions = ['sv.is_deleted = FALSE'];
      let params = [];

      if (khoaId) {
        whereConditions.push('l.khoa_id = ?');
        params.push(khoaId);
      }

      if (cohort && cohort !== 'all') {
        whereConditions.push('l.khoa_hoc = ?');
        params.push(normalizeCohortInput(cohort));
      }

      if (lop_id && lop_id !== 'all') {
        whereConditions.push('sv.lop_id = ?');
        params.push(parseInt(lop_id, 10));
      }

      if (hoc_ky_id && hoc_ky_id !== 'all') {
        whereConditions.push('cn.hoc_ky_id = ?');
        params.push(parseInt(hoc_ky_id, 10));
      }

      if (trang_thai && trang_thai !== 'all') {
        whereConditions.push('cn.trang_thai = ?');
        params.push(trang_thai);
      }

      if (search) {
        whereConditions.push('(sv.ma_sv LIKE ? OR sv.ho_ten LIKE ? OR cn.so_bien_lai LIKE ?)');
        const term = `%${search}%`;
        params.push(term, term, term);
      }

      const whereClause = whereConditions.length > 0 ? `WHERE ${whereConditions.join(' AND ')}` : '';

      const query = `
        SELECT 
          cn.*,
          sv.ma_sv, sv.ho_ten, sv.email, sv.so_dien_thoai AS sdt, sv.so_dien_thoai,
          l.id AS lop_id, l.ma_lop, l.ten_lop, l.khoa_hoc, l.ten_nganh, l.ma_nganh,
          k.id AS khoa_id, k.ten_khoa,
          hk.ten_hoc_ky, hk.nam_hoc,
          u.username AS nguoi_xac_nhan_ten
        FROM cong_no_hoc_phi cn
        JOIN sinh_vien sv ON cn.sinh_vien_id = sv.id
        JOIN lop l ON sv.lop_id = l.id
        JOIN khoa k ON l.khoa_id = k.id
        LEFT JOIN hoc_ky hk ON cn.hoc_ky_id = hk.id
        LEFT JOIN users u ON cn.nguoi_xac_nhan_id = u.id
        ${whereClause}
        ORDER BY cn.id DESC
      `;

      const [tuitionList] = await pool.execute(query, params);

      // Thống kê tổng quan cho Khoa
      let tongPhaiThu = 0;
      let tongDaThu = 0;
      let tongConNo = 0;
      let tongMienGiam = 0;
      const uniqueSv = new Set();

      tuitionList.forEach(t => {
        tongPhaiThu += parseFloat(t.tong_hoc_phi_phai_nop || 0);
        tongDaThu += parseFloat(t.so_tien_da_dong || 0);
        tongConNo += parseFloat(t.so_tien_con_no || 0);
        tongMienGiam += parseFloat(t.so_tien_mien_giam || 0);
        uniqueSv.add(t.sinh_vien_id);
      });

      // Lấy danh sách lớp và học kỳ phục vụ bộ lọc
      const classWhere = khoaId ? 'WHERE khoa_id = ? AND is_deleted = FALSE' : 'WHERE is_deleted = FALSE';
      const classParams = khoaId ? [khoaId] : [];
      const [classes] = await pool.execute(`SELECT id, ma_lop, ten_lop, khoa_hoc FROM lop ${classWhere} ORDER BY khoa_hoc DESC, ten_lop ASC`, classParams);
      const [semestersRaw] = await pool.execute(
        'SELECT id, ten_hoc_ky, nam_hoc, ngay_bat_dau, ngay_ket_thuc, is_active FROM hoc_ky WHERE is_deleted = FALSE ORDER BY is_active DESC, ngay_bat_dau DESC, id DESC'
      );
      const semesters = semestersRaw.map((hk) => computeSemesterMeta(hk));

      return res.status(200).json({
        success: true,
        data: {
          summary: {
            tong_sinh_vien: uniqueSv.size,
            tong_ban_ghi: tuitionList.length,
            tong_phai_thu: tongPhaiThu,
            tong_da_thu: tongDaThu,
            tong_con_no: tongConNo,
            tong_mien_giam: tongMienGiam,
            ti_le_hoan_thanh: tongPhaiThu > 0 ? Math.round((tongDaThu / (tongPhaiThu - tongMienGiam || 1)) * 100) : 100
          },
          tuitions: tuitionList,
          classes,
          semesters
        }
      });
    } catch (error) {
      console.error('[facultyController.getFacultyTuition]', error);
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  /**
   * 9. Danh sách yêu cầu Tư vấn tuyển sinh (Leads) thuộc phạm vi Khoa phụ trách
   * GET /api/faculty/leads
   */
  async getFacultyLeads(req, res) {
    try {
      const scope = facultyController._resolveKhoaScope(req, res);
      if (!scope.ok) return;
      const { khoaId } = scope;

      const { ensureMarketingTables } = require('../../services/marketingSetupService');
      await ensureMarketingTables();

      const { search, status } = req.query;
      let query = `
        SELECT ml.*, COALESCE(k.ten_khoa, ml.ten_khoa) AS ten_khoa, k.ma_khoa
        FROM marketing_leads ml
        LEFT JOIN khoa k ON ml.khoa_id = k.id
        WHERE 1 = 1
      `;
      const params = [];

      if (khoaId) {
        query += ' AND ml.khoa_id = ?';
        params.push(khoaId);
      }
      if (status && status !== 'all') {
        query += ' AND ml.status = ?';
        params.push(status);
      }
      if (search && search.trim()) {
        query += ' AND (ml.full_name LIKE ? OR ml.phone LIKE ? OR ml.email LIKE ? OR ml.question LIKE ?)';
        const kw = `%${search.trim()}%`;
        params.push(kw, kw, kw, kw);
      }

      query += ' ORDER BY ml.created_at DESC';
      const [rows] = await pool.query(query, params);
      return res.status(200).json({ success: true, data: rows });
    } catch (error) {
      console.error('[facultyController.getFacultyLeads]', error);
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  /**
   * Cập nhật trạng thái / ghi chú tư vấn của 1 Lead thuộc Khoa
   * PUT /api/faculty/leads/:id
   */
  async updateFacultyLead(req, res) {
    try {
      const scope = facultyController._resolveKhoaScope(req, res);
      if (!scope.ok) return;
      const { khoaId } = scope;

      const { ensureMarketingTables } = require('../../services/marketingSetupService');
      await ensureMarketingTables();

      const { id } = req.params;
      const { status, notes } = req.body;

      const [existing] = await pool.query('SELECT id, khoa_id FROM marketing_leads WHERE id = ?', [id]);
      if (existing.length === 0) {
        return res.status(404).json({ success: false, message: 'Không tìm thấy hồ sơ tư vấn.' });
      }
      if (khoaId && Number(existing[0].khoa_id) !== Number(khoaId)) {
        return res.status(403).json({
          success: false,
          message: 'Hồ sơ tư vấn này không thuộc phạm vi Khoa bạn phụ trách.'
        });
      }

      await pool.query(
        'UPDATE marketing_leads SET status = COALESCE(?, status), notes = COALESCE(?, notes) WHERE id = ?',
        [status || null, notes !== undefined ? notes : null, id]
      );

      const [updated] = await pool.query('SELECT * FROM marketing_leads WHERE id = ?', [id]);
      return res.status(200).json({
        success: true,
        message: 'Cập nhật trạng thái tư vấn tuyển sinh thành công!',
        data: updated[0]
      });
    } catch (error) {
      console.error('[facultyController.updateFacultyLead]', error);
      return res.status(500).json({ success: false, message: error.message });
    }
  }
};

module.exports = facultyController;
