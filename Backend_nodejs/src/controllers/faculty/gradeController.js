const { pool } = require('../../config/db');
const fcmService = require('../../services/fcmService');

const facultyGradeController = {
  // Lấy khoa_id theo role
  getEffectiveKhoaId(req) {
    if (req.user.role === 'admin') {
      if (req.query.khoa_id && req.query.khoa_id !== 'all') {
        return parseInt(req.query.khoa_id, 10);
      }
      return null;
    }
    return req.user.facultyProfile?.khoa_id || null;
  },

  /**
   * 1. Lấy danh sách Lớp học phần thuộc Khoa để theo dõi & kiểm duyệt điểm
   * GET /api/faculty/grades/courses
   */
  async getFacultyCoursesGrades(req, res) {
    try {
      const khoaId = facultyGradeController.getEffectiveKhoaId(req);
      const { status, hoc_ky_id, search } = req.query;

      let sql = `
        SELECT 
          lhp.id, lhp.ma_lhp, lhp.ten_lhp, lhp.hoc_ky, lhp.nam_hoc,
          lhp.trang_thai_nhap_diem, lhp.ngay_nop_diem, lhp.ngay_duyet_diem, lhp.ghi_chu_duyet, lhp.han_nhap_diem,
          COALESCE(lhp.ty_le_chuyen_can, mh.ty_le_chuyen_can, 0.1) AS ty_le_chuyen_can,
          COALESCE(lhp.ty_le_giua_ky, mh.ty_le_giua_ky, 0.3) AS ty_le_giua_ky,
          COALESCE(lhp.ty_le_cuoi_ky, mh.ty_le_cuoi_ky, 0.6) AS ty_le_cuoi_ky,
          mh.id AS mon_hoc_id, mh.ma_mon, mh.ten_mon, mh.so_tin_chi,
          k.id AS khoa_id, k.ten_khoa,
          gv.ho_ten AS ten_giang_vien, gv.ma_gv, gv.email AS email_giang_vien,
          COUNT(dkhp.id) AS si_so,
          COUNT(CASE WHEN dkhp.diem_tong_ket_he10 IS NOT NULL THEN 1 END) AS so_sv_da_co_diem,
          COUNT(CASE WHEN dkhp.ket_qua = 'Dat' THEN 1 END) AS so_sv_dat,
          COUNT(CASE WHEN dkhp.ket_qua = 'KhongDat' THEN 1 END) AS so_sv_khong_dat
        FROM lop_hoc_phan lhp
        JOIN mon_hoc mh ON lhp.mon_hoc_id = mh.id
        LEFT JOIN khoa k ON mh.khoa_id = k.id
        LEFT JOIN \`tk_khoa_&_giang_vien\` gv ON lhp.giang_vien_id = gv.id
        LEFT JOIN dang_ky_hoc_phan dkhp ON lhp.id = dkhp.lop_hoc_phan_id
        WHERE lhp.is_deleted = FALSE
      `;
      const params = [];

      if (khoaId) {
        sql += ` AND mh.khoa_id = ?`;
        params.push(khoaId);
      }

      if (status && status !== 'all') {
        sql += ` AND lhp.trang_thai_nhap_diem = ?`;
        params.push(status);
      }

      if (hoc_ky_id && hoc_ky_id !== 'all') {
        sql += ` AND lhp.hoc_ky_id = ?`;
        params.push(hoc_ky_id);
      }

      if (search && search.trim()) {
        sql += ` AND (lhp.ma_lhp LIKE ? OR lhp.ten_lhp LIKE ? OR mh.ten_mon LIKE ? OR gv.ho_ten LIKE ?)`;
        const s = `%${search.trim()}%`;
        params.push(s, s, s, s);
      }

      sql += ` GROUP BY lhp.id ORDER BY lhp.id DESC`;

      const [courses] = await pool.execute(sql, params);

      // Thống kê nhanh tiến độ
      const stats = {
        total: courses.length,
        chuaNhap: courses.filter(c => c.trang_thai_nhap_diem === 'ChuaNhap').length,
        dangNhap: courses.filter(c => c.trang_thai_nhap_diem === 'DangNhap').length,
        choKhoaDuyet: courses.filter(c => c.trang_thai_nhap_diem === 'ChoKhoaDuyet').length,
        khoaDaDuyet: courses.filter(c => c.trang_thai_nhap_diem === 'KhoaDaDuyet').length,
        daCongBo: courses.filter(c => c.trang_thai_nhap_diem === 'DaCongBo' || c.trang_thai_nhap_diem === 'DaKhoa').length
      };

      return res.status(200).json({
        success: true,
        data: {
          courses,
          stats
        }
      });
    } catch (error) {
      console.error('[facultyGradeController.getFacultyCoursesGrades]', error);
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  /**
   * 2. Xem chi tiết bảng điểm và phổ điểm Lớp học phần
   * GET /api/faculty/grades/course/:courseId
   */
  async getCourseGradeDetails(req, res) {
    try {
      const courseId = req.params.courseId || req.params.id;

      const [courseRows] = await pool.execute(
        `SELECT 
          lhp.id, lhp.ma_lhp, lhp.ten_lhp, lhp.hoc_ky, lhp.nam_hoc,
          lhp.trang_thai_nhap_diem, lhp.ngay_nop_diem, lhp.ngay_duyet_diem, lhp.ghi_chu_duyet, lhp.han_nhap_diem,
          COALESCE(lhp.ty_le_chuyen_can, mh.ty_le_chuyen_can, 0.1) AS ty_le_chuyen_can,
          COALESCE(lhp.ty_le_giua_ky, mh.ty_le_giua_ky, 0.3) AS ty_le_giua_ky,
          COALESCE(lhp.ty_le_cuoi_ky, mh.ty_le_cuoi_ky, 0.6) AS ty_le_cuoi_ky,
          mh.id AS mon_hoc_id, mh.ma_mon, mh.ten_mon, mh.so_tin_chi,
          k.ten_khoa,
          gv.ho_ten AS ten_giang_vien, gv.ma_gv, gv.email AS email_giang_vien
        FROM lop_hoc_phan lhp
        JOIN mon_hoc mh ON lhp.mon_hoc_id = mh.id
        LEFT JOIN khoa k ON mh.khoa_id = k.id
        LEFT JOIN \`tk_khoa_&_giang_vien\` gv ON lhp.giang_vien_id = gv.id
        WHERE lhp.id = ? AND lhp.is_deleted = FALSE`,
        [courseId]
      );

      if (courseRows.length === 0) {
        return res.status(404).json({ success: false, message: 'Lớp học phần không tồn tại.' });
      }

      const course = courseRows[0];

      // 1. Lấy tổng số buổi học đã diễn ra của LHP này
      const [buoiHocRows] = await pool.execute(
        `SELECT COUNT(*) AS total_sessions FROM buoi_hoc WHERE lop_hoc_phan_id = ? AND is_deleted = FALSE`,
        [courseId]
      );
      const totalSessions = buoiHocRows[0]?.total_sessions || 0;

      // 2. Lấy danh sách điểm sinh viên kèm số buổi có mặt Face AI
      const [students] = await pool.execute(
        `SELECT 
          dkhp.id AS dang_ky_hoc_phan_id,
          dkhp.id AS id,
          sv.id AS sinh_vien_id, 
          sv.ma_sv, 
          sv.ma_sv AS ma_sinh_vien,
          sv.ho_ten, 
          sv.email,
          sv.avatar_url,
          sv.avatar_url AS anh_the_url,
          lop.ten_lop,
          lop.ten_lop AS ten_lop_chuyen_nganh,
          CASE WHEN dkhp.dieu_kien_du_thi = 0 THEN 'CamThi' ELSE 'DuDieuKien' END AS dieu_kien_du_thi,
          ROUND(dkhp.diem_chuyen_can, 1) AS diem_chuyen_can,
          ROUND(dkhp.diem_giua_ky, 1) AS diem_giua_ky,
          ROUND(dkhp.diem_cuoi_ky, 1) AS diem_cuoi_ky,
          ROUND(dkhp.diem_tong_ket_he10, 1) AS diem_tong_ket_he10,
          ROUND(dkhp.diem_tong_ket_he4, 1) AS diem_tong_ket_he4,
          dkhp.diem_chu,
          dkhp.ket_qua,
          dkhp.ghi_chu,
          dkhp.ghi_chu AS ghi_chu_diem,
          -- Số buổi có mặt điểm danh qua Face AI
          (SELECT COUNT(*) FROM lich_su_diem_danh dd 
           JOIN buoi_hoc bh ON dd.buoi_hoc_id = bh.id 
           WHERE bh.lop_hoc_phan_id = ? AND dd.sinh_vien_id = sv.id AND (dd.trang_thai = 'Present' OR dd.trang_thai = 'Late')) AS so_buoi_co_mat
        FROM dang_ky_hoc_phan dkhp
        JOIN sinh_vien sv ON dkhp.sinh_vien_id = sv.id
        LEFT JOIN lop ON sv.lop_id = lop.id
        WHERE dkhp.lop_hoc_phan_id = ?
        ORDER BY sv.ma_sv ASC`,
        [courseId, courseId]
      );

      const formattedStudents = students.map(s => ({
        ...s,
        tong_so_buoi_da_hoc: totalSessions
      }));

      // Tính phổ điểm
      const distribution = { A: 0, 'B+': 0, B: 0, 'C+': 0, C: 0, 'D+': 0, D: 0, F: 0, ChuaCoDiem: 0 };
      formattedStudents.forEach(s => {
        if (s.diem_chu && distribution[s.diem_chu] !== undefined) {
          distribution[s.diem_chu] += 1;
        } else {
          distribution.ChuaCoDiem += 1;
        }
      });

      return res.status(200).json({
        success: true,
        data: {
          course,
          lop_hoc_phan: course,
          totalSessions,
          students: formattedStudents,
          danh_sach_sinh_vien: formattedStudents,
          distribution
        }
      });
    } catch (error) {
      console.error('[facultyGradeController.getCourseGradeDetails]', error);
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  /**
   * 3. Phê duyệt bảng điểm Lớp học phần
   * POST /api/faculty/grades/course/:courseId/approve
   */
  async approveGrades(req, res) {
    try {
      const courseId = req.params.courseId || req.params.id;
      const userId = req.user.id;

      const [courseRows] = await pool.execute(
        `SELECT lhp.id, lhp.ma_lhp, lhp.ten_lhp, lhp.trang_thai_nhap_diem, lhp.giang_vien_id,
                mh.ten_mon, mh.ma_mon, k.ten_khoa 
         FROM lop_hoc_phan lhp
         JOIN mon_hoc mh ON lhp.mon_hoc_id = mh.id
         LEFT JOIN khoa k ON mh.khoa_id = k.id
         WHERE lhp.id = ? AND lhp.is_deleted = FALSE`,
        [courseId]
      );

      if (courseRows.length === 0) {
        return res.status(404).json({ success: false, message: 'Lớp học phần không tồn tại.' });
      }

      const course = courseRows[0];

      await pool.execute(
        `UPDATE lop_hoc_phan SET 
          trang_thai_nhap_diem = 'KhoaDaDuyet',
          ngay_duyet_diem = NOW(),
          nguoi_duyet_id = ?,
          ghi_chu_duyet = NULL
         WHERE id = ?`,
        [userId, courseId]
      );

      // 1. Gửi thông báo Firebase / FCM & Real-time SSE sang Phòng Đào tạo (Admin)
      try {
        await fcmService.sendToAdmins({
          tieuDe: `[Duyệt Điểm] Khoa đã duyệt bảng điểm môn ${course.ten_mon}`,
          noiDung: `${course.ten_khoa || 'Ban Quản lý Khoa'} đã phê duyệt bảng điểm môn "${course.ten_mon}" (${course.ma_lhp}). Bảng điểm sẵn sàng để Phòng Đào tạo công bố kết quả cho sinh viên.`,
          loaiThongBao: 'GRADE',
          mucDoUuTien: 'HIGH',
          duongDanDieuHuong: '/admin/grades',
          duLieuPhu: {
            courseId,
            ma_lhp: course.ma_lhp,
            ten_mon: course.ten_mon,
            event: 'FACULTY_APPROVED'
          },
          nguoiGuiId: userId
        });

        // 2. Gửi thông báo Firebase đến Giảng viên phụ trách
        if (course.giang_vien_id) {
          await fcmService.sendToTeachers([course.giang_vien_id], {
            tieuDe: `[Bảng Điểm] Khoa đã duyệt bảng điểm ${course.ma_lhp}`,
            noiDung: `Khoa đã phê duyệt bảng điểm môn "${course.ten_mon}" (${course.ma_lhp}) do bạn giảng dạy. Đang chờ Phòng Đào tạo công bố chính thức.`,
            loaiThongBao: 'GRADE',
            mucDoUuTien: 'NORMAL',
            duongDanDieuHuong: '/teacher/grades',
            duLieuPhu: { courseId, ma_lhp: course.ma_lhp, event: 'FACULTY_APPROVED_TEACHER' },
            nguoiGuiId: userId
          });
        }
      } catch (notifErr) {
        console.warn('[approveGrades FCM Warning]:', notifErr.message);
      }

      return res.status(200).json({
        success: true,
        message: 'Phê duyệt bảng điểm thành công! Đã gửi thông báo đến Phòng Đào tạo (Admin).'
      });
    } catch (error) {
      console.error('[facultyGradeController.approveGrades]', error);
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  /**
   * 4. Trả lại yêu cầu giảng viên chỉnh sửa bảng điểm
   * POST /api/faculty/grades/course/:courseId/reject
   */
  async rejectGrades(req, res) {
    try {
      const courseId = req.params.courseId || req.params.id;
      const { reason, ghi_chu_duyet } = req.body;
      const feedback = reason || ghi_chu_duyet;
      const userId = req.user.id;

      if (!feedback || !feedback.trim()) {
        return res.status(400).json({ success: false, message: 'Vui lòng nhập lý do yêu cầu chỉnh sửa bảng điểm.' });
      }

      const [courseRows] = await pool.execute(
        `SELECT lhp.id, lhp.ma_lhp, lhp.giang_vien_id, mh.ten_mon 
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
        `UPDATE lop_hoc_phan SET 
          trang_thai_nhap_diem = 'DangNhap',
          ngay_duyet_diem = NOW(),
          nguoi_duyet_id = ?,
          ghi_chu_duyet = ?
         WHERE id = ?`,
        [userId, feedback.trim(), courseId]
      );

      // Gửi thông báo Firebase / FCM & Real-time SSE đến Giảng viên phụ trách
      try {
        if (course.giang_vien_id) {
          await fcmService.sendToTeachers([course.giang_vien_id], {
            tieuDe: `[Yêu Cầu Sửa Điểm] Khoa trả lại bảng điểm lớp ${course.ma_lhp}`,
            noiDung: `Khoa đã yêu cầu chỉnh sửa bảng điểm môn "${course.ten_mon}" (${course.ma_lhp}) với nội dung: "${feedback.trim()}". Vui lòng kiểm tra và nộp lại.`,
            loaiThongBao: 'GRADE',
            mucDoUuTien: 'HIGH',
            duongDanDieuHuong: '/teacher/grades',
            duLieuPhu: { courseId, ma_lhp: course.ma_lhp, feedback: feedback.trim(), event: 'FACULTY_REJECTED' },
            nguoiGuiId: userId
          });
        }
      } catch (notifErr) {
        console.warn('[rejectGrades FCM Warning]:', notifErr.message);
      }

      return res.status(200).json({
        success: true,
        message: 'Đã trả lại bảng điểm cho Giảng viên chỉnh sửa kèm ghi chú phản hồi.'
      });
    } catch (error) {
      console.error('[facultyGradeController.rejectGrades]', error);
      return res.status(500).json({ success: false, message: error.message });
    }
  }
};

module.exports = facultyGradeController;
