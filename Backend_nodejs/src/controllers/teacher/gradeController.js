const { pool } = require('../../config/db');
const { calculateGrades } = require('../../utils/gradeCalculator');
const fcmService = require('../../services/fcmService');

const teacherGradeController = {
  /**
   * 1. Lấy danh sách các Lớp học phần giảng viên phụ trách để nhập điểm
   * GET /api/teacher/grades/courses
   */
  async getMyCourses(req, res) {
    try {
      const teacherId = req.user.teacherProfile?.id;
      if (!teacherId) {
        return res.status(401).json({ success: false, message: 'Không tìm thấy hồ sơ giảng viên.' });
      }

      const [courses] = await pool.execute(
        `SELECT 
          lhp.id, lhp.ma_lhp, lhp.ten_lhp, lhp.hoc_ky, lhp.nam_hoc,
          lhp.phong_hoc_mac_dinh, lhp.so_luong_toi_da,
          lhp.trang_thai_nhap_diem, lhp.ngay_nop_diem, lhp.ngay_duyet_diem, lhp.ghi_chu_duyet, lhp.han_nhap_diem,
          -- Trọng số điểm (ưu tiên theo LHP, nếu null lấy theo môn học)
          COALESCE(lhp.ty_le_chuyen_can, mh.ty_le_chuyen_can, 0.1) AS ty_le_chuyen_can,
          COALESCE(lhp.ty_le_giua_ky, mh.ty_le_giua_ky, 0.3) AS ty_le_giua_ky,
          COALESCE(lhp.ty_le_cuoi_ky, mh.ty_le_cuoi_ky, 0.6) AS ty_le_cuoi_ky,
          mh.id AS mon_hoc_id, mh.ma_mon, mh.ten_mon, mh.so_tin_chi, mh.so_buoi_hoc,
          k.ten_khoa,
          -- Sĩ số sinh viên đăng ký
          COUNT(dkhp.id) AS si_so,
          COUNT(dkhp.id) AS so_luong_sinh_vien,
          -- Số sinh viên đã có điểm tổng kết
          COUNT(CASE WHEN dkhp.diem_tong_ket_he10 IS NOT NULL THEN 1 END) AS so_sv_da_co_diem,
          -- Tỷ lệ buổi học đã tổ chức
          (SELECT COUNT(*) FROM buoi_hoc bh WHERE bh.lop_hoc_phan_id = lhp.id AND bh.is_deleted = FALSE) AS tong_so_buoi_da_tao
        FROM lop_hoc_phan lhp
        JOIN mon_hoc mh ON lhp.mon_hoc_id = mh.id
        LEFT JOIN khoa k ON mh.khoa_id = k.id
        LEFT JOIN dang_ky_hoc_phan dkhp ON lhp.id = dkhp.lop_hoc_phan_id
        WHERE lhp.giang_vien_id = ? AND lhp.is_deleted = FALSE
        GROUP BY lhp.id
        ORDER BY lhp.id DESC`,
        [teacherId]
      );

      return res.status(200).json({
        success: true,
        data: courses
      });
    } catch (error) {
      console.error('[teacherGradeController.getMyCourses]', error);
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  /**
   * 2. Lấy chi tiết bảng điểm và danh sách sinh viên của Lớp học phần
   * GET /api/teacher/grades/course/:courseId
   */
  async getCourseGradeDetails(req, res) {
    try {
      const teacherId = req.user.teacherProfile?.id;
      const courseId = req.params.courseId || req.params.id;

      // 1. Kiểm tra LHP thuộc quyền giảng dạy của GV
      const [courseRows] = await pool.execute(
        `SELECT 
          lhp.id, lhp.ma_lhp, lhp.ten_lhp, lhp.hoc_ky, lhp.nam_hoc,
          lhp.trang_thai_nhap_diem, lhp.ngay_nop_diem, lhp.ngay_duyet_diem, lhp.ghi_chu_duyet, lhp.han_nhap_diem,
          COALESCE(lhp.ty_le_chuyen_can, mh.ty_le_chuyen_can, 0.1) AS ty_le_chuyen_can,
          COALESCE(lhp.ty_le_giua_ky, mh.ty_le_giua_ky, 0.3) AS ty_le_giua_ky,
          COALESCE(lhp.ty_le_cuoi_ky, mh.ty_le_cuoi_ky, 0.6) AS ty_le_cuoi_ky,
          mh.id AS mon_hoc_id, mh.ma_mon, mh.ten_mon, mh.so_tin_chi, mh.so_buoi_hoc,
          k.ten_khoa
        FROM lop_hoc_phan lhp
        JOIN mon_hoc mh ON lhp.mon_hoc_id = mh.id
        LEFT JOIN khoa k ON mh.khoa_id = k.id
        WHERE lhp.id = ? AND lhp.giang_vien_id = ? AND lhp.is_deleted = FALSE`,
        [courseId, teacherId]
      );

      if (courseRows.length === 0) {
        return res.status(404).json({ success: false, message: 'Không tìm thấy lớp học phần hoặc bạn không có quyền nhập điểm lớp này.' });
      }

      const course = courseRows[0];

      // 2. Lấy tổng số buổi học đã diễn ra của LHP này
      const [buoiHocRows] = await pool.execute(
        `SELECT COUNT(*) AS total_sessions FROM buoi_hoc WHERE lop_hoc_phan_id = ? AND is_deleted = FALSE`,
        [courseId]
      );
      const totalSessions = buoiHocRows[0]?.total_sessions || 0;

      // 3. Lấy danh sách sinh viên trong lớp học phần kèm điểm và số buổi có mặt Face AI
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

      return res.status(200).json({
        success: true,
        data: {
          course,
          lop_hoc_phan: course,
          totalSessions,
          students: formattedStudents,
          danh_sach_sinh_vien: formattedStudents
        }
      });
    } catch (error) {
      console.error('[teacherGradeController.getCourseGradeDetails]', error);
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  /**
   * 3. Tự động tính điểm Chuyên Cần từ tỷ lệ điểm danh Face AI cho cả lớp
   * POST /api/teacher/grades/course/:courseId/auto-attendance
   */
  async autoCalculateAttendance(req, res) {
    try {
      const teacherId = req.user.teacherProfile?.id;
      const courseId = req.params.courseId || req.params.id;

      const [courseRows] = await pool.execute(
        `SELECT id, trang_thai_nhap_diem FROM lop_hoc_phan WHERE id = ? AND giang_vien_id = ? AND is_deleted = FALSE`,
        [courseId, teacherId]
      );

      if (courseRows.length === 0) {
        return res.status(404).json({ success: false, message: 'Lớp học phần không tồn tại hoặc không thuộc quyền quản lý.' });
      }

      if (['KhoaDaDuyet', 'DaCongBo', 'DaKhoa'].includes(courseRows[0].trang_thai_nhap_diem)) {
        return res.status(400).json({ success: false, message: 'Bảng điểm của lớp này đã được duyệt/khóa, không thể chỉnh sửa.' });
      }

      // Lấy tổng số buổi học thực tế đã tạo
      const [buoiHocRows] = await pool.execute(
        `SELECT COUNT(*) AS total_sessions FROM buoi_hoc WHERE lop_hoc_phan_id = ? AND is_deleted = FALSE`,
        [courseId]
      );
      const totalSessions = buoiHocRows[0]?.total_sessions || 1;

      // Lấy danh sách đăng ký và số buổi có mặt
      const [students] = await pool.execute(
        `SELECT 
          dkhp.id AS dang_ky_hoc_phan_id,
          sv.id AS sinh_vien_id,
          (SELECT COUNT(*) FROM lich_su_diem_danh dd 
           JOIN buoi_hoc bh ON dd.buoi_hoc_id = bh.id 
           WHERE bh.lop_hoc_phan_id = ? AND dd.sinh_vien_id = sv.id AND (dd.trang_thai = 'Present' OR dd.trang_thai = 'Late')) AS so_buoi_co_mat
        FROM dang_ky_hoc_phan dkhp
        JOIN sinh_vien sv ON dkhp.sinh_vien_id = sv.id
        WHERE dkhp.lop_hoc_phan_id = ?`,
        [courseId, courseId]
      );

      const updates = [];
      for (const st of students) {
        const coMat = st.so_buoi_co_mat || 0;
        let score = (coMat / totalSessions) * 10;
        score = Math.round(score * 10) / 10;
        if (score > 10) score = 10;

        // Vắng quá 20% số buổi học thì cấm thi
        const absentRate = (totalSessions - coMat) / totalSessions;
        const isCamThi = absentRate > 0.2;
        const dieuKienDuThi = isCamThi ? 0 : 1;

        await pool.execute(
          `UPDATE dang_ky_hoc_phan 
           SET diem_chuyen_can = ?, dieu_kien_du_thi = ?
           WHERE id = ?`,
          [score, dieuKienDuThi, st.dang_ky_hoc_phan_id]
        );

        updates.push({
          dang_ky_hoc_phan_id: st.dang_ky_hoc_phan_id,
          sinh_vien_id: st.sinh_vien_id,
          diem_chuyen_can: score,
          dieu_kien_du_thi: isCamThi ? 'CamThi' : 'DuDieuKien',
          so_buoi_co_mat: coMat,
          tong_so_buoi: totalSessions
        });
      }

      return res.status(200).json({
        success: true,
        message: `Đã tự động đồng bộ điểm chuyên cần cho ${updates.length} sinh viên từ lịch sử Face AI!`,
        data: {
          updatedGrades: updates
        }
      });
    } catch (error) {
      console.error('[teacherGradeController.autoCalculateAttendance]', error);
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  /**
   * 4. Lưu nháp điểm số (cho phép lưu từng phần mà chưa cần đủ 3 cột)
   * PUT /api/teacher/grades/course/:courseId/save
   */
  async saveGrades(req, res) {
    try {
      const teacherId = req.user.teacherProfile?.id;
      const courseId = req.params.courseId || req.params.id;
      const { grades } = req.body;

      if (!Array.isArray(grades) || grades.length === 0) {
        return res.status(400).json({ success: false, message: 'Dữ liệu điểm gửi lên không hợp lệ.' });
      }

      const [courseRows] = await pool.execute(
        `SELECT lhp.id, lhp.ma_lhp, lhp.ten_lhp, lhp.trang_thai_nhap_diem,
                COALESCE(lhp.ty_le_chuyen_can, mh.ty_le_chuyen_can, 0.1) AS ty_le_chuyen_can,
                COALESCE(lhp.ty_le_giua_ky, mh.ty_le_giua_ky, 0.3) AS ty_le_giua_ky,
                COALESCE(lhp.ty_le_cuoi_ky, mh.ty_le_cuoi_ky, 0.6) AS ty_le_cuoi_ky,
                mh.id AS mon_hoc_id, mh.ma_mon, mh.ten_mon, mh.khoa_id
         FROM lop_hoc_phan lhp
         JOIN mon_hoc mh ON lhp.mon_hoc_id = mh.id
         WHERE lhp.id = ? AND lhp.giang_vien_id = ? AND lhp.is_deleted = FALSE`,
        [courseId, teacherId]
      );

      if (courseRows.length === 0) {
        return res.status(404).json({ success: false, message: 'Lớp học phần không tồn tại hoặc bạn không có quyền.' });
      }

      const course = courseRows[0];
      if (['KhoaDaDuyet', 'DaCongBo', 'DaKhoa'].includes(course.trang_thai_nhap_diem)) {
        return res.status(400).json({ success: false, message: 'Bảng điểm của lớp này đã được duyệt hoặc khóa, không thể chỉnh sửa.' });
      }

      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();

        for (const item of grades) {
          const isCamThi = item.dieu_kien_du_thi === 'CamThi' || item.dieu_kien_du_thi === 'cam_thi' || item.dieu_kien_du_thi === 0 || item.dieu_kien_du_thi === '0';
          const calc = calculateGrades(
            item.diem_chuyen_can,
            item.diem_giua_ky,
            item.diem_cuoi_ky,
            course.ty_le_chuyen_can,
            course.ty_le_giua_ky,
            course.ty_le_cuoi_ky,
            isCamThi ? 'cam_thi' : 'du_dieu_kien'
          );

          const dkhpId = item.dang_ky_hoc_phan_id || item.id;
          if (dkhpId) {
            await connection.execute(
              `UPDATE dang_ky_hoc_phan SET
                diem_chuyen_can = ?,
                diem_giua_ky = ?,
                diem_cuoi_ky = ?,
                diem_tong_ket_he10 = ?,
                diem_tong_ket_he4 = ?,
                diem_chu = ?,
                ket_qua = ?,
                dieu_kien_du_thi = ?,
                ghi_chu = ?
               WHERE id = ? AND lop_hoc_phan_id = ?`,
              [
                item.diem_chuyen_can !== '' && item.diem_chuyen_can !== null && item.diem_chuyen_can !== undefined ? Number(item.diem_chuyen_can) : null,
                item.diem_giua_ky !== '' && item.diem_giua_ky !== null && item.diem_giua_ky !== undefined ? Number(item.diem_giua_ky) : null,
                item.diem_cuoi_ky !== '' && item.diem_cuoi_ky !== null && item.diem_cuoi_ky !== undefined ? Number(item.diem_cuoi_ky) : null,
                calc.diem_tong_ket_he10,
                calc.diem_tong_ket_he4,
                calc.diem_chu,
                calc.ket_qua,
                isCamThi ? 0 : 1,
                item.ghi_chu_diem || item.ghi_chu || null,
                dkhpId,
                courseId
              ]
            );
          } else if (item.sinh_vien_id) {
            await connection.execute(
              `UPDATE dang_ky_hoc_phan SET
                diem_chuyen_can = ?,
                diem_giua_ky = ?,
                diem_cuoi_ky = ?,
                diem_tong_ket_he10 = ?,
                diem_tong_ket_he4 = ?,
                diem_chu = ?,
                ket_qua = ?,
                dieu_kien_du_thi = ?,
                ghi_chu = ?
               WHERE sinh_vien_id = ? AND lop_hoc_phan_id = ?`,
              [
                item.diem_chuyen_can !== '' && item.diem_chuyen_can !== null && item.diem_chuyen_can !== undefined ? Number(item.diem_chuyen_can) : null,
                item.diem_giua_ky !== '' && item.diem_giua_ky !== null && item.diem_giua_ky !== undefined ? Number(item.diem_giua_ky) : null,
                item.diem_cuoi_ky !== '' && item.diem_cuoi_ky !== null && item.diem_cuoi_ky !== undefined ? Number(item.diem_cuoi_ky) : null,
                calc.diem_tong_ket_he10,
                calc.diem_tong_ket_he4,
                calc.diem_chu,
                calc.ket_qua,
                isCamThi ? 0 : 1,
                item.ghi_chu_diem || item.ghi_chu || null,
                item.sinh_vien_id,
                courseId
              ]
            );
          }
        }

        // Cập nhật trạng thái lớp sang 'DangNhap' nếu đang là 'ChuaNhap'
        if (course.trang_thai_nhap_diem === 'ChuaNhap') {
          await connection.execute(
            `UPDATE lop_hoc_phan SET trang_thai_nhap_diem = 'DangNhap' WHERE id = ?`,
            [courseId]
          );
        }

        await connection.commit();
        return res.status(200).json({
          success: true,
          message: 'Lưu nháp bảng điểm thành công!'
        });
      } catch (err) {
        await connection.rollback();
        throw err;
      } finally {
        connection.release();
      }
    } catch (error) {
      console.error('[teacherGradeController.saveGrades]', error);
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  /**
   * 5. Nộp bảng điểm lên Ban Quản lý Khoa kiểm duyệt
   * POST /api/teacher/grades/course/:courseId/submit
   */
  async submitGrades(req, res) {
    try {
      const teacherId = req.user.teacherProfile?.id;
      const courseId = req.params.courseId || req.params.id;
      const { grades } = req.body;

      const [courseRows] = await pool.execute(
        `SELECT lhp.id, lhp.ma_lhp, lhp.ten_lhp, lhp.trang_thai_nhap_diem,
                COALESCE(lhp.ty_le_chuyen_can, mh.ty_le_chuyen_can, 0.1) AS ty_le_chuyen_can,
                COALESCE(lhp.ty_le_giua_ky, mh.ty_le_giua_ky, 0.3) AS ty_le_giua_ky,
                COALESCE(lhp.ty_le_cuoi_ky, mh.ty_le_cuoi_ky, 0.6) AS ty_le_cuoi_ky,
                mh.id AS mon_hoc_id, mh.ma_mon, mh.ten_mon, mh.khoa_id
         FROM lop_hoc_phan lhp
         JOIN mon_hoc mh ON lhp.mon_hoc_id = mh.id
         WHERE lhp.id = ? AND lhp.giang_vien_id = ? AND lhp.is_deleted = FALSE`,
        [courseId, teacherId]
      );

      if (courseRows.length === 0) {
        return res.status(404).json({ success: false, message: 'Lớp học phần không tồn tại hoặc bạn không có quyền.' });
      }

      const course = courseRows[0];
      if (['KhoaDaDuyet', 'DaCongBo', 'DaKhoa'].includes(course.trang_thai_nhap_diem)) {
        return res.status(400).json({ success: false, message: 'Bảng điểm của lớp này đã được duyệt hoặc khóa.' });
      }

      // Nếu có gửi danh sách điểm kèm theo, tự động lưu vào CSDL trước
      if (Array.isArray(grades) && grades.length > 0) {
        const connection = await pool.getConnection();
        try {
          await connection.beginTransaction();

          for (const item of grades) {
            const isCamThi = item.dieu_kien_du_thi === 'CamThi' || item.dieu_kien_du_thi === 'cam_thi' || item.dieu_kien_du_thi === 0 || item.dieu_kien_du_thi === '0';
            const calc = calculateGrades(
              item.diem_chuyen_can,
              item.diem_giua_ky,
              item.diem_cuoi_ky,
              course.ty_le_chuyen_can,
              course.ty_le_giua_ky,
              course.ty_le_cuoi_ky,
              isCamThi ? 'cam_thi' : 'du_dieu_kien'
            );

            const dkhpId = item.dang_ky_hoc_phan_id || item.id;
            if (dkhpId) {
              await connection.execute(
                `UPDATE dang_ky_hoc_phan SET
                  diem_chuyen_can = ?,
                  diem_giua_ky = ?,
                  diem_cuoi_ky = ?,
                  diem_tong_ket_he10 = ?,
                  diem_tong_ket_he4 = ?,
                  diem_chu = ?,
                  ket_qua = ?,
                  dieu_kien_du_thi = ?,
                  ghi_chu = ?
                 WHERE id = ? AND lop_hoc_phan_id = ?`,
                [
                  item.diem_chuyen_can !== '' && item.diem_chuyen_can !== null && item.diem_chuyen_can !== undefined ? Number(item.diem_chuyen_can) : null,
                  item.diem_giua_ky !== '' && item.diem_giua_ky !== null && item.diem_giua_ky !== undefined ? Number(item.diem_giua_ky) : null,
                  item.diem_cuoi_ky !== '' && item.diem_cuoi_ky !== null && item.diem_cuoi_ky !== undefined ? Number(item.diem_cuoi_ky) : null,
                  calc.diem_tong_ket_he10,
                  calc.diem_tong_ket_he4,
                  calc.diem_chu,
                  calc.ket_qua,
                  isCamThi ? 0 : 1,
                  item.ghi_chu_diem || item.ghi_chu || null,
                  dkhpId,
                  courseId
                ]
              );
            }
          }

          await connection.commit();
        } catch (saveErr) {
          await connection.rollback();
          throw saveErr;
        } finally {
          connection.release();
        }
      }

      // Kiểm tra xem tất cả sinh viên đã có điểm chưa (trừ sinh viên cấm thi)
      const [incomplete] = await pool.execute(
        `SELECT COUNT(*) AS total_incomplete 
         FROM dang_ky_hoc_phan 
         WHERE lop_hoc_phan_id = ? AND diem_tong_ket_he10 IS NULL AND (dieu_kien_du_thi = 1 OR dieu_kien_du_thi IS NULL)`,
        [courseId]
      );

      const countIncomplete = incomplete[0]?.total_incomplete || 0;
      if (countIncomplete > 0) {
        return res.status(400).json({
          success: false,
          message: `Vẫn còn ${countIncomplete} sinh viên chưa có đầy đủ điểm (Chuyên cần, Giữa kỳ, Cuối kỳ). Vui lòng hoàn tất điểm trước khi nộp!`
        });
      }

      // Cập nhật trạng thái LHP sang 'ChoKhoaDuyet'
      await pool.execute(
        `UPDATE lop_hoc_phan SET 
          trang_thai_nhap_diem = 'ChoKhoaDuyet',
          ngay_nop_diem = NOW(),
          ghi_chu_duyet = NULL
         WHERE id = ?`,
        [courseId]
      );

      // Bắn thông báo Firebase / FCM & Real-time SSE sang Ban Quản lý Khoa
      try {
        const teacherName = req.user.teacherProfile?.ho_ten || req.user.username || 'Giảng viên phụ trách';
        await fcmService.sendToFacultyManagers(course.khoa_id, {
          tieuDe: `[Xét Duyệt Điểm] Giảng viên đã nộp bảng điểm lớp ${course.ma_lhp}`,
          noiDung: `Giảng viên ${teacherName} đã hoàn tất và nộp bảng điểm môn "${course.ten_mon}" (${course.ma_lhp}) lên Khoa. Vui lòng kiểm tra và duyệt bảng điểm.`,
          loaiThongBao: 'GRADE',
          mucDoUuTien: 'HIGH',
          duongDanDieuHuong: '/faculty/grades',
          duLieuPhu: {
            courseId,
            ma_lhp: course.ma_lhp,
            ten_mon: course.ten_mon,
            event: 'TEACHER_SUBMITTED'
          },
          nguoiGuiId: req.user.id
        });
      } catch (notifErr) {
        console.warn('[submitGrades FCM Warning]:', notifErr.message);
      }

      return res.status(200).json({
        success: true,
        message: 'Nộp bảng điểm lên Ban Quản lý Khoa thành công! Vui lòng chờ phê duyệt.'
      });
    } catch (error) {
      console.error('[teacherGradeController.submitGrades]', error);
      return res.status(500).json({ success: false, message: error.message });
    }
  }
};

module.exports = teacherGradeController;
