const { pool } = require('../../config/db');
const faceAiService = require('../../services/faceAiService');
const sharedQueryService = require('../../services/sharedQueryService');
const {
  syncExpiredSchedulesAndExams,
  enrichSessionLifecycle
} = require('../../services/scheduleLifecycleService');
const { computeSemesterMeta, normalizeCohortInput } = require('../../utils/semesterHelper');

/**
 * Controller Lịch giảng dạy & Hồ sơ của Giảng viên (Teacher)
 */
const scheduleController = {
  // Lấy thông tin cá nhân của giảng viên
  async getMyProfile(req, res) {
    try {
      const teacherId = req.user.teacherProfile?.id;
      if (!teacherId) {
        return res.status(404).json({ success: false, message: 'Không tìm thấy hồ sơ giảng viên.' });
      }

      const profile = await sharedQueryService.getTeacherProfile(teacherId, false);
      return res.status(200).json({ success: true, data: profile });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  // Đăng ký mẫu khuôn mặt giảng viên (Trích xuất vector 512 chiều và lưu vào MySQL)
  async registerFace(req, res) {
    try {
      const teacherId = req.user.teacherProfile?.id;
      if (!teacherId) {
        return res.status(404).json({ success: false, message: 'Không tìm thấy hồ sơ giảng viên.' });
      }

      if (!req.file) {
        return res.status(400).json({
          success: false,
          message: 'Vui lòng cung cấp file ảnh chụp chân dung rõ nét.'
        });
      }

      const avatarRelativePath = `/uploads/avatars/${req.file.filename}`;
      const imagePath = req.file.path;

      // 1. Gọi Face AI service để trích xuất embedding
      const aiResult = await faceAiService.extractEmbedding(imagePath, req.file.filename);
      if (!aiResult.success) {
        return res.status(400).json({
          success: false,
          message: aiResult.message || 'Không thể trích xuất đặc trưng khuôn mặt từ ảnh này. Vui lòng thử lại với ánh sáng tốt hơn.'
        });
      }

      // Đối soát chống trùng lặp khuôn mặt với toàn bộ người dùng khác trong hệ thống
      const dup = await faceAiService.findDuplicateFace(aiResult.embedding, null, Number(teacherId));
      if (dup.isDuplicate) {
        return res.status(409).json({
          success: false,
          code: 'FACE_ALREADY_EXISTS',
          matchedUser: dup.matchedUser,
          similarity: dup.similarity,
          threshold: dup.threshold,
          message: `Dữ liệu vector khuôn mặt đã tồn tại trên hệ thống! Khuôn mặt này trùng khớp với ${dup.matchedUser.roleLabel}: ${dup.matchedUser.ho_ten} (${dup.matchedUser.user_code}) với độ tương đồng ${dup.similarity}%. Mỗi khuôn mặt chỉ được liên kết với một tài khoản duy nhất!`
        });
      }

      // 2. Lưu face_embedding (JSON) vào bảng giang_vien (Không ghi đè avatar_url)
      const embeddingJson = JSON.stringify(aiResult.embedding);
      await pool.execute(
        `UPDATE \`tk_khoa_&_giang_vien\` 
         SET face_embedding = ?, face_updated_at = NOW() 
         WHERE id = ?`,
        [embeddingJson, teacherId]
      );

      return res.status(200).json({
        success: true,
        message: 'Đăng ký khuôn mặt giảng viên thành công!',
        data: {
          quality: aiResult.quality,
          face_updated_at: new Date()
        }
      });
    } catch (error) {
      console.error('[scheduleController.registerFace]', error);
      return res.status(500).json({
        success: false,
        message: 'Lỗi đăng ký khuôn mặt giảng viên: ' + error.message
      });
    }
  },

  // Ước lượng Head Pose & Landmarks từ camera phục vụ 3D HUD
  async detectPose(req, res) {
    try {
      if (!req.file) {
        return res.status(400).json({ success: false, message: 'Thiếu frame ảnh.' });
      }
      const result = await faceAiService.detectPose(req.file.path, req.file.filename);
      return res.status(200).json(result);
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },


  // Lấy danh sách các lớp học phần được phân công dạy
  async getMyCourses(req, res) {
    try {
      const teacherId = req.user.teacherProfile?.id;
      if (!teacherId) {
        return res.status(400).json({ success: false, message: 'Không tìm thấy hồ sơ giảng viên.' });
      }

      const query = `
        SELECT 
          lhp.*,
          mh.ma_mon, mh.ten_mon, mh.so_tin_chi,
          hk.ten_hoc_ky, hk.nam_hoc,
          (SELECT COUNT(*) FROM buoi_hoc bh WHERE bh.lop_hoc_phan_id = lhp.id AND bh.is_deleted = FALSE) AS total_sessions
        FROM lop_hoc_phan lhp
        JOIN mon_hoc mh ON lhp.mon_hoc_id = mh.id AND mh.is_deleted = FALSE
        JOIN hoc_ky hk ON lhp.hoc_ky_id = hk.id AND hk.is_deleted = FALSE
        WHERE lhp.giang_vien_id = ? AND lhp.is_deleted = FALSE
        ORDER BY lhp.id DESC
      `;
      const [rows] = await pool.execute(query, [teacherId]);
      return res.status(200).json({ success: true, data: rows });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  // Lấy lịch dạy theo tuần/ngày của giảng viên (Bảo mật nghiêm ngặt theo Khoa + Hỗ trợ lọc theo Học kỳ)
  async getMySchedule(req, res) {
    try {
      await syncExpiredSchedulesAndExams();
      const teacherId = req.user.teacherProfile?.id;
      const khoaId = req.user.teacherProfile?.khoa_id;
      const { hoc_ky_id } = req.query;
      if (!teacherId) {
        return res.status(400).json({ success: false, message: 'Không tìm thấy hồ sơ giảng viên.' });
      }

      let query = `
        SELECT 
          bh.id, bh.ngay_hoc, bh.ca_hoc, bh.phong_hoc, bh.ghi_chu, bh.is_active, bh.trang_thai_diem_danh,
          lhp.id AS lop_hoc_phan_id, lhp.ma_lhp, lhp.ten_lhp, lhp.so_luong_toi_da,
          mh.id AS mon_hoc_id, mh.ma_mon, mh.ten_mon, mh.so_tin_chi,
          hk.id AS hoc_ky_id, hk.ten_hoc_ky, hk.nam_hoc,
          DATE_FORMAT(hk.ngay_bat_dau, '%Y-%m-%d') AS hoc_ky_ngay_bat_dau,
          DATE_FORMAT(hk.ngay_ket_thuc, '%Y-%m-%d') AS hoc_ky_ngay_ket_thuc,
          hk.is_active AS hoc_ky_is_active,
          k.id AS khoa_id, k.ma_khoa, k.ten_khoa,
          gv.ho_ten AS ten_giang_vien, gv.ma_gv,
          (SELECT COUNT(*) FROM dang_ky_hoc_phan dkm WHERE dkm.lop_hoc_phan_id = lhp.id) AS total_enrolled,
          (SELECT COUNT(*) FROM lich_su_diem_danh dd WHERE dd.buoi_hoc_id = bh.id AND dd.trang_thai = 'Present') AS count_present,
          (SELECT COUNT(*) FROM lich_su_diem_danh dd WHERE dd.buoi_hoc_id = bh.id AND dd.trang_thai = 'Late') AS count_late,
          (SELECT COUNT(*) FROM lich_su_diem_danh dd WHERE dd.buoi_hoc_id = bh.id AND dd.trang_thai = 'Absent') AS count_absent
        FROM buoi_hoc bh
        JOIN lop_hoc_phan lhp ON bh.lop_hoc_phan_id = lhp.id AND lhp.is_deleted = FALSE
        JOIN mon_hoc mh ON lhp.mon_hoc_id = mh.id AND mh.is_deleted = FALSE
        JOIN hoc_ky hk ON lhp.hoc_ky_id = hk.id AND hk.is_deleted = FALSE
        JOIN \`tk_khoa_&_giang_vien\` gv ON lhp.giang_vien_id = gv.id AND gv.is_deleted = FALSE
        JOIN khoa k ON gv.khoa_id = k.id AND k.is_deleted = FALSE
        WHERE lhp.giang_vien_id = ? 
          AND (? IS NULL OR gv.khoa_id = ?)
          AND bh.is_deleted = FALSE
      `;
      const params = [teacherId, khoaId, khoaId];
      if (hoc_ky_id && hoc_ky_id !== 'all') {
        query += ' AND lhp.hoc_ky_id = ?';
        params.push(hoc_ky_id);
      }
      query += ' ORDER BY bh.ngay_hoc DESC, bh.ca_hoc ASC';

      const [rows] = await pool.execute(query, params);

      const [semestersRaw] = await pool.query(
        `SELECT id, ten_hoc_ky, nam_hoc, ngay_bat_dau, ngay_ket_thuc, is_active
         FROM hoc_ky
         WHERE is_deleted = FALSE
         ORDER BY is_active DESC, ngay_bat_dau DESC, id DESC`
      );

      // Lấy thông tin khoa hiện tại của giảng viên
      let facultyInfo = null;
      if (khoaId) {
        const [fRows] = await pool.execute(
          'SELECT id, ma_khoa, ten_khoa, van_phong, truong_khoa FROM khoa WHERE id = ?',
          [khoaId]
        );
        facultyInfo = fRows[0] || null;
      }

      const now = new Date();
      return res.status(200).json({ 
        success: true, 
        data: rows.map((row) => enrichSessionLifecycle(row, now)),
        faculty: facultyInfo,
        semesters: semestersRaw.map((hk) => computeSemesterMeta(hk, now))
      });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  // Lấy danh sách sinh viên thuộc Khoa của giảng viên (Chỉ xem và quản lý sinh viên thuộc Khoa của mình)
  async getFacultyStudents(req, res) {
    try {
      const teacherId = req.user.teacherProfile?.id;
      const khoaId = req.user.teacherProfile?.khoa_id;

      if (!teacherId || !khoaId) {
        return res.status(400).json({ 
          success: false, 
          message: 'Giảng viên chưa được phân bổ Khoa quản lý hợp lệ.' 
        });
      }

      const { lop_id, cohort, search } = req.query;

      let query = `
        SELECT 
          sv.id, sv.ma_sv, sv.ho_ten, sv.email, sv.ngay_sinh, sv.gioi_tinh, sv.avatar_url,
          (sv.face_embedding IS NOT NULL) AS has_face_registered,
          sv.is_active,
          l.id AS lop_id, l.ma_lop, l.ten_lop, l.khoa_hoc,
          k.id AS khoa_id, k.ma_khoa, k.ten_khoa,
          (SELECT COUNT(*) FROM dang_ky_hoc_phan dkm WHERE dkm.sinh_vien_id = sv.id) AS total_courses
        FROM sinh_vien sv
        JOIN lop l ON sv.lop_id = l.id AND l.is_deleted = FALSE
        JOIN khoa k ON l.khoa_id = k.id AND k.is_deleted = FALSE
        WHERE k.id = ? AND sv.is_deleted = FALSE
      `;
      const params = [khoaId];

      if (cohort && cohort !== 'all') {
        query += ' AND l.khoa_hoc = ?';
        params.push(normalizeCohortInput(cohort));
      }

      if (lop_id) {
        query += ' AND l.id = ?';
        params.push(lop_id);
      }

      if (search) {
        query += ' AND (sv.ma_sv LIKE ? OR sv.ho_ten LIKE ? OR sv.email LIKE ?)';
        const searchTerm = `%${search.trim()}%`;
        params.push(searchTerm, searchTerm, searchTerm);
      }

      query += ' ORDER BY l.ten_lop ASC, sv.ho_ten ASC';

      const [students] = await pool.execute(query, params);

      // Lấy danh sách các lớp thuộc Khoa này để filter
      const [classes] = await pool.execute(
        'SELECT id, ma_lop, ten_lop, khoa_hoc FROM lop WHERE khoa_id = ? AND is_deleted = FALSE ORDER BY ten_lop ASC',
        [khoaId]
      );

      // Lấy thông tin khoa
      const [fRows] = await pool.execute(
        'SELECT id, ma_khoa, ten_khoa, van_phong, truong_khoa FROM khoa WHERE id = ?',
        [khoaId]
      );

      return res.status(200).json({
        success: true,
        data: students,
        classes: classes,
        faculty: fRows[0] || null
      });
    } catch (error) {
      console.error('[scheduleController.getFacultyStudents]', error);
      return res.status(500).json({ success: false, message: error.message });
    }
  }
};

module.exports = scheduleController;
