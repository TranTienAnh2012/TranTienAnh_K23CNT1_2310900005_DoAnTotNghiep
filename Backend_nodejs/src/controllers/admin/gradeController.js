const { pool } = require('../../config/db');
const fcmService = require('../../services/fcmService');

const adminGradeController = {
  /**
   * 1. Lấy danh sách bảng điểm toàn trường (Quản trị viên)
   * GET /api/admin/grades/courses
   */
  async getAllCoursesGrades(req, res) {
    try {
      const { khoa_id, hoc_ky_id, status, search } = req.query;

      let sql = `
        SELECT 
          lhp.id, lhp.ma_lhp, lhp.ten_lhp, lhp.hoc_ky, lhp.nam_hoc,
          lhp.trang_thai_nhap_diem, lhp.ngay_nop_diem, lhp.ngay_duyet_diem, lhp.ghi_chu_duyet, lhp.han_nhap_diem,
          COALESCE(lhp.ty_le_chuyen_can, mh.ty_le_chuyen_can, 0.1) AS ty_le_chuyen_can,
          COALESCE(lhp.ty_le_giua_ky, mh.ty_le_giua_ky, 0.3) AS ty_le_giua_ky,
          COALESCE(lhp.ty_le_cuoi_ky, mh.ty_le_cuoi_ky, 0.6) AS ty_le_cuoi_ky,
          mh.id AS mon_hoc_id, mh.ma_mon, mh.ten_mon, mh.so_tin_chi,
          k.id AS khoa_id, k.ten_khoa,
          gv.ho_ten AS ten_giang_vien, gv.ma_gv,
          COUNT(dkhp.id) AS si_so,
          COUNT(CASE WHEN dkhp.diem_tong_ket_he10 IS NOT NULL THEN 1 END) AS so_sv_da_co_diem,
          COUNT(CASE WHEN dkhp.ket_qua = 'Dat' THEN 1 END) AS so_sv_dat,
          COUNT(CASE WHEN dkhp.ket_qua = 'KhongDat' THEN 1 END) AS so_sv_khong_dat,
          (
            SELECT GROUP_CONCAT(DISTINCT l.khoa_hoc ORDER BY l.khoa_hoc SEPARATOR ',')
            FROM dang_ky_hoc_phan dk_c
            JOIN sinh_vien sv_c ON dk_c.sinh_vien_id = sv_c.id
            JOIN lop l ON sv_c.lop_id = l.id
            WHERE dk_c.lop_hoc_phan_id = lhp.id AND l.khoa_hoc IS NOT NULL
          ) AS enrolled_cohorts
        FROM lop_hoc_phan lhp
        JOIN mon_hoc mh ON lhp.mon_hoc_id = mh.id
        LEFT JOIN khoa k ON mh.khoa_id = k.id
        LEFT JOIN \`tk_khoa_&_giang_vien\` gv ON lhp.giang_vien_id = gv.id
        LEFT JOIN dang_ky_hoc_phan dkhp ON lhp.id = dkhp.lop_hoc_phan_id
        WHERE lhp.is_deleted = FALSE
      `;
      const params = [];

      if (khoa_id && khoa_id !== 'all') {
        sql += ` AND mh.khoa_id = ?`;
        params.push(khoa_id);
      }

      if (hoc_ky_id && hoc_ky_id !== 'all') {
        sql += ` AND lhp.hoc_ky_id = ?`;
        params.push(hoc_ky_id);
      }

      if (status && status !== 'all') {
        sql += ` AND lhp.trang_thai_nhap_diem = ?`;
        params.push(status);
      }

      if (search && search.trim()) {
        sql += ` AND (lhp.ma_lhp LIKE ? OR lhp.ten_lhp LIKE ? OR mh.ten_mon LIKE ? OR gv.ho_ten LIKE ?)`;
        const s = `%${search.trim()}%`;
        params.push(s, s, s, s);
      }

      sql += ` GROUP BY lhp.id ORDER BY lhp.id DESC`;

      const [courses] = await pool.execute(sql, params);

      const stats = {
        total: courses.length,
        chuaNhap: courses.filter(c => c.trang_thai_nhap_diem === 'ChuaNhap').length,
        dangNhap: courses.filter(c => c.trang_thai_nhap_diem === 'DangNhap').length,
        choKhoaDuyet: courses.filter(c => c.trang_thai_nhap_diem === 'ChoKhoaDuyet').length,
        khoaDaDuyet: courses.filter(c => c.trang_thai_nhap_diem === 'KhoaDaDuyet').length,
        daCongBo: courses.filter(c => c.trang_thai_nhap_diem === 'DaCongBo').length,
        daKhoa: courses.filter(c => c.trang_thai_nhap_diem === 'DaKhoa').length
      };

      return res.status(200).json({
        success: true,
        data: {
          courses,
          stats
        }
      });
    } catch (error) {
      console.error('[adminGradeController.getAllCoursesGrades]', error);
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  /**
   * 2. Cấu hình trọng số điểm (% Chuyên cần, % Giữa kỳ, % Cuối kỳ) cho LHP
   * PUT /api/admin/grades/course/:courseId/weights
   */
  async updateCourseWeights(req, res) {
    try {
      const courseId = req.params.courseId || req.params.id;
      const { ty_le_chuyen_can, ty_le_giua_ky, ty_le_cuoi_ky, han_nhap_diem } = req.body;

      const cc = parseFloat(ty_le_chuyen_can);
      const gk = parseFloat(ty_le_giua_ky);
      const ck = parseFloat(ty_le_cuoi_ky);

      if (isNaN(cc) || isNaN(gk) || isNaN(ck) || Math.abs((cc + gk + ck) - 1.0) > 0.01) {
        return res.status(400).json({ success: false, message: 'Tổng 3 trọng số điểm (Chuyên cần + Giữa kỳ + Cuối kỳ) phải đúng bằng 100% (1.0).' });
      }

      await pool.execute(
        `UPDATE lop_hoc_phan SET 
          ty_le_chuyen_can = ?, 
          ty_le_giua_ky = ?, 
          ty_le_cuoi_ky = ?,
          han_nhap_diem = ?
         WHERE id = ?`,
        [cc, gk, ck, han_nhap_diem || null, courseId]
      );

      return res.status(200).json({
        success: true,
        message: 'Cập nhật trọng số điểm cho Lớp học phần thành công!'
      });
    } catch (error) {
      console.error('[adminGradeController.updateCourseWeights]', error);
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  /**
   * 3. Công bố điểm thi chính thức lên Cổng Sinh viên
   * POST /api/admin/grades/course/:courseId/publish
   */
  async publishGrades(req, res) {
    try {
      const courseId = req.params.courseId || req.params.id;

      const [courseRows] = await pool.execute(
        `SELECT lhp.id, lhp.ma_lhp, lhp.ten_lhp, lhp.giang_vien_id,
                mh.ten_mon, mh.ma_mon, mh.khoa_id
         FROM lop_hoc_phan lhp
         JOIN mon_hoc mh ON lhp.mon_hoc_id = mh.id
         WHERE lhp.id = ? AND lhp.is_deleted = FALSE`,
        [courseId]
      );

      if (courseRows.length === 0) {
        return res.status(404).json({ success: false, message: 'Lớp học phần không tồn tại.' });
      }

      const course = courseRows[0];

      await pool.execute(
        `UPDATE lop_hoc_phan SET trang_thai_nhap_diem = 'DaCongBo' WHERE id = ?`,
        [courseId]
      );

      // 1. Gửi thông báo Firebase / FCM & Real-time SSE đến toàn bộ sinh viên đã đăng ký học phần này
      try {
        await fcmService.sendToClassCourse(courseId, {
          tieuDe: `[Công Bố Điểm] Kết quả học phần: ${course.ten_mon}`,
          noiDung: `Điểm tổng kết môn "${course.ten_mon}" (${course.ma_lhp}) đã được Phòng Đào tạo công bố chính thức. Bạn hãy truy cập mục "Xem điểm học tập" để tra cứu kết quả chi tiết.`,
          loaiThongBao: 'GRADE',
          mucDoUuTien: 'HIGH',
          duongDanDieuHuong: '/student/grades',
          duLieuPhu: {
            courseId,
            ma_lhp: course.ma_lhp,
            ma_mon: course.ma_mon,
            ten_mon: course.ten_mon,
            event: 'GRADE_PUBLISHED'
          },
          nguoiGuiId: req.user.id
        });

        // 2. Báo cho Giảng viên phụ trách biết điểm đã được công bố
        if (course.giang_vien_id) {
          await fcmService.sendToTeachers([course.giang_vien_id], {
            tieuDe: `[Công Bố Điểm] Bảng điểm môn ${course.ten_mon} đã được công bố`,
            noiDung: `Phòng Đào tạo đã công bố chính thức bảng điểm môn "${course.ten_mon}" (${course.ma_lhp}) cho toàn bộ sinh viên trong lớp.`,
            loaiThongBao: 'GRADE',
            mucDoUuTien: 'NORMAL',
            duongDanDieuHuong: '/teacher/grades',
            duLieuPhu: { courseId, ma_lhp: course.ma_lhp, event: 'GRADE_PUBLISHED_TEACHER' },
            nguoiGuiId: req.user.id
          });
        }

        // 3. Báo cho Ban Quản lý Khoa biết điểm đã được công bố
        if (course.khoa_id) {
          await fcmService.sendToFacultyManagers(course.khoa_id, {
            tieuDe: `[Công Bố Điểm] Bảng điểm môn ${course.ten_mon} đã được công bố`,
            noiDung: `Phòng Đào tạo đã công bố chính thức bảng điểm môn "${course.ten_mon}" (${course.ma_lhp}) của Khoa.`,
            loaiThongBao: 'GRADE',
            mucDoUuTien: 'NORMAL',
            duongDanDieuHuong: '/faculty/grades',
            duLieuPhu: { courseId, ma_lhp: course.ma_lhp, event: 'GRADE_PUBLISHED_FACULTY' },
            nguoiGuiId: req.user.id
          });
        }
      } catch (notifErr) {
        console.warn('[publishGrades FCM Warning]:', notifErr.message);
      }

      return res.status(200).json({
        success: true,
        message: 'Công bố điểm chính thức thành công! Đã gửi thông báo đến toàn bộ sinh viên trong lớp qua Firebase.'
      });
    } catch (error) {
      console.error('[adminGradeController.publishGrades]', error);
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  /**
   * 4. Khóa sổ điểm (Không cho phép bất kỳ sửa đổi nào nữa)
   * POST /api/admin/grades/course/:courseId/lock
   */
  async lockGrades(req, res) {
    try {
      const courseId = req.params.courseId || req.params.id;

      await pool.execute(
        `UPDATE lop_hoc_phan SET trang_thai_nhap_diem = 'DaKhoa' WHERE id = ?`,
        [courseId]
      );

      return res.status(200).json({
        success: true,
        message: 'Đã khóa sổ bảng điểm thành công.'
      });
    } catch (error) {
      console.error('[adminGradeController.lockGrades]', error);
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  /**
   * 5. Chạy tính toán tự động GPA, CPA tích lũy và Xếp loại học lực toàn trường
   * POST /api/admin/grades/calculate-summary
   */
  async calculateGpaCpaSummary(req, res) {
    try {
      let { hoc_ky_id } = req.body || {};
      let targetSemester = null;

      if (hoc_ky_id) {
        const [[sem]] = await pool.execute(
          'SELECT id, ten_hoc_ky, nam_hoc, ngay_bat_dau FROM hoc_ky WHERE id = ? AND is_deleted = FALSE',
          [hoc_ky_id]
        );
        targetSemester = sem || null;
      } else {
        const [[activeSem]] = await pool.execute(
          `SELECT id, ten_hoc_ky, nam_hoc, ngay_bat_dau
           FROM hoc_ky
           WHERE is_deleted = FALSE
           ORDER BY is_active DESC, id DESC
           LIMIT 1`
        );
        targetSemester = activeSem || null;
        hoc_ky_id = targetSemester?.id || null;
      }

      if (!targetSemester || !hoc_ky_id) {
        return res.status(404).json({ success: false, message: 'Không tìm thấy học kỳ cần tổng kết.' });
      }

      // Lấy danh sách tất cả sinh viên có đăng ký học phần trong kỳ này
      const [students] = await pool.execute(
        `SELECT DISTINCT dkhp.sinh_vien_id 
         FROM dang_ky_hoc_phan dkhp
         JOIN lop_hoc_phan lhp ON dkhp.lop_hoc_phan_id = lhp.id
         WHERE lhp.hoc_ky_id = ?`,
        [hoc_ky_id]
      );

      const academicGradingService = require('../../services/academicGradingService');
      const { ensureNonGpaColumn } = require('../../repositories/academicRepository');
      const { ensureCourseDateColumns } = require('../../utils/courseCompletionHelper');
      await ensureNonGpaColumn();
      await ensureCourseDateColumns();

      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();

        let updatedCount = 0;
        for (const st of students) {
          await academicGradingService.computeAndSaveStudentSemesterSummary(
            st.sinh_vien_id,
            hoc_ky_id,
            targetSemester.ngay_bat_dau,
            connection
          );
          updatedCount++;
        }

        await connection.commit();
        return res.status(200).json({
          success: true,
          message: `Đã tính toán và cập nhật bảng tổng kết GPA / CPA cho ${updatedCount} sinh viên thành công!`
        });
      } catch (err) {
        await connection.rollback();
        throw err;
      } finally {
        connection.release();
      }
    } catch (error) {
      console.error('[adminGradeController.calculateGpaCpaSummary]', error);
      return res.status(500).json({ success: false, message: error.message });
    }
  }
};

module.exports = adminGradeController;
