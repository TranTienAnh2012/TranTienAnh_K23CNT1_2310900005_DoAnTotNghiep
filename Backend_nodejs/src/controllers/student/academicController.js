const { pool } = require('../../config/db');
const { computeSemesterMeta } = require('../../utils/semesterHelper');
const academicGradingService = require('../../services/academicGradingService');

/**
 * Controller Nghiệp vụ Đào tạo Sinh viên (Cổng Sinh viên)
 * Bao gồm: Chương trình đào tạo, Điểm số, Cảnh báo học vụ, Học phí, Điểm rèn luyện, Ý kiến
 * (Tầng HTTP mỏng cho CTĐT & Bảng điểm — ủy quyền toàn bộ nghiệp vụ cho academicGradingService)
 */
const academicController = {
  /**
   * 1. Lấy Khung Chương trình đào tạo (CTĐT) áp dụng cho sinh viên
   * GET /api/student/curriculum
   */
  async getCurriculum(req, res) {
    try {
      const studentId = req.user.studentProfile?.id;
      if (!studentId) {
        return res.status(404).json({ success: false, message: 'Không tìm thấy hồ sơ sinh viên.' });
      }

      const data = await academicGradingService.getStudentCurriculumProgress(studentId);
      if (!data) {
        return res.status(404).json({ success: false, message: 'Không tìm thấy sinh viên.' });
      }

      return res.status(200).json({ success: true, data });
    } catch (error) {
      console.error('[academicController.getCurriculum]', error);
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  /**
   * 2. Lấy Bảng điểm chi tiết & Tổng kết học kỳ
   * GET /api/student/grades
   */
  async getGrades(req, res) {
    try {
      const studentId = req.user.studentProfile?.id;
      if (!studentId) {
        return res.status(404).json({ success: false, message: 'Không tìm thấy hồ sơ sinh viên.' });
      }

      const { hoc_ky_id } = req.query;
      const data = await academicGradingService.getStudentTranscript(studentId, hoc_ky_id);

      return res.status(200).json({ success: true, data });
    } catch (error) {
      console.error('[academicController.getGrades]', error);
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  /**
   * 3. Lấy danh sách Cảnh báo học vụ của sinh viên
   * GET /api/student/academic-warnings
   */
  async getAcademicWarnings(req, res) {
    try {
      const studentId = req.user.studentProfile?.id;
      if (!studentId) {
        return res.status(404).json({ success: false, message: 'Không tìm thấy hồ sơ sinh viên.' });
      }

      const { ensureAcademicWarningsTable } = require('../../utils/academicWarningHelper');
      await ensureAcademicWarningsTable();

      const [rows] = await pool.execute(
        `SELECT
          cb.*,
          DATE_FORMAT(cb.ngay_ra_quyet_dinh, '%Y-%m-%d') AS ngay_ra_quyet_dinh,
          hk.ten_hoc_ky, hk.nam_hoc
         FROM canh_bao_hoc_vu cb
         JOIN hoc_ky hk ON cb.hoc_ky_id = hk.id
         WHERE cb.sinh_vien_id = ?
         ORDER BY cb.ngay_ra_quyet_dinh DESC, cb.id DESC`,
        [studentId]
      );

      return res.status(200).json({
        success: true,
        data: rows
      });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  /**
   * 4. Tra cứu Học phí & Tình trạng nộp
   * GET /api/student/tuition
   */
  async getTuition(req, res) {
    try {
      const studentId = req.user.studentProfile?.id;
      if (!studentId) {
        return res.status(404).json({ success: false, message: 'Không tìm thấy hồ sơ sinh viên.' });
      }

      // Lấy thông tin sinh viên và khoa, lớp
      const [students] = await pool.execute(
        `SELECT 
          sv.id, sv.ma_sv, sv.ho_ten, sv.ngay_sinh, sv.gioi_tinh,
          l.ten_lop, l.ma_lop, l.ten_nganh,
          k.ten_khoa, k.ma_khoa
         FROM sinh_vien sv
         JOIN lop l ON sv.lop_id = l.id
         JOIN khoa k ON l.khoa_id = k.id
         WHERE sv.id = ?`,
        [studentId]
      );
      const studentInfo = students[0] || {};

      // Lấy danh sách công nợ học phí từ CSDL hiện tại (không thay đổi cấu trúc bảng)
      const [tuitionList] = await pool.execute(
        `SELECT 
          cn.*, 
          hk.ten_hoc_ky, hk.nam_hoc,
          u.username AS nguoi_xac_nhan_ten
         FROM cong_no_hoc_phi cn
         LEFT JOIN hoc_ky hk ON cn.hoc_ky_id = hk.id
         LEFT JOIN users u ON cn.nguoi_xac_nhan_id = u.id
         WHERE cn.sinh_vien_id = ?
         ORDER BY cn.id ASC`,
        [studentId]
      );

      // Tính toán các chỉ số Tổng hợp
      let tongPhaiNop = 0;
      let tongDaNop = 0;
      let tongHoanTra = 0;
      let tongMienGiam = 0;

      // Group theo khoản thu cho Section I: TỔNG HỢP CHUNG
      const groupKhoanThu = {};

      tuitionList.forEach(item => {
        const phaiNop = parseFloat(item.tong_hoc_phi_phai_nop || 0);
        const daNop = parseFloat(item.so_tien_da_dong || 0);
        const mienGiam = parseFloat(item.so_tien_mien_giam || 0);
        const isChi = item.loai_giao_dich === 'Chi';
        const hoanTra = isChi ? daNop : 0;

        tongPhaiNop += phaiNop;
        tongDaNop += (isChi ? 0 : daNop);
        tongHoanTra += hoanTra;
        tongMienGiam += mienGiam;

        const kName = item.khoan_thu || 'Học phí học kỳ';
        if (!groupKhoanThu[kName]) {
          groupKhoanThu[kName] = {
            khoan_thu: kName,
            so_tien_phai_nop: 0,
            so_tien_da_nop: 0,
            so_tien_hoan_tra: 0,
            so_tien_mien_giam: 0
          };
        }
        groupKhoanThu[kName].so_tien_phai_nop += phaiNop;
        groupKhoanThu[kName].so_tien_da_nop += (isChi ? 0 : daNop);
        groupKhoanThu[kName].so_tien_hoan_tra += hoanTra;
        groupKhoanThu[kName].so_tien_mien_giam += mienGiam;
      });

      // Tạo mảng I. TỔNG HỢP CHUNG
      const tongHopChung = Object.values(groupKhoanThu).map((g, idx) => {
        const phaiDongThucTe = Math.max(0, g.so_tien_phai_nop - g.so_tien_mien_giam);
        const thieuThua = phaiDongThucTe - g.so_tien_da_nop;
        return {
          stt: idx + 1,
          khoan_thu: g.khoan_thu,
          so_tien_phai_nop: g.so_tien_phai_nop,
          so_tien_da_nop: g.so_tien_da_nop,
          so_tien_hoan_tra: g.so_tien_hoan_tra,
          so_tien_thieu_thua: thieuThua > 0 ? thieuThua : 0
        };
      });

      // Section II: CÁC KHOẢN PHẢI NỘP
      const cacKhoanPhaiNop = tuitionList.map((item, idx) => {
        const phaiNop = parseFloat(item.tong_hoc_phi_phai_nop || 0);
        const mienGiam = parseFloat(item.so_tien_mien_giam || 0);
        const conNop = Math.max(0, phaiNop - mienGiam);
        return {
          stt: idx + 1,
          id: item.id,
          hoc_ky: item.hoc_ky_nien_khoa || (item.ten_hoc_ky ? item.ten_hoc_ky.replace(/\D/g, '') : '1'),
          nam_hoc: item.nam_hoc_nien_khoa || item.nam_hoc || '2025-2026',
          dot: item.dot || 1,
          khoan_thu: item.khoan_thu || 'Học phí học kỳ',
          so_tien_phai_nop: phaiNop,
          so_tien_mien_giam: mienGiam,
          so_tien_con_nop: conNop,
          so_tien_da_dong: parseFloat(item.so_tien_da_dong || 0),
          trang_thai: item.trang_thai
        };
      });

      // Section III: CÁC BIÊN LAI ĐÃ THU/CHI
      const bienLaiDaThuChi = tuitionList
        .filter(item => parseFloat(item.so_tien_da_dong || 0) > 0 || item.so_bien_lai)
        .map((item, idx) => ({
          stt: idx + 1,
          id: item.id,
          hoc_ky: item.hoc_ky_nien_khoa || (item.ten_hoc_ky ? item.ten_hoc_ky.replace(/\D/g, '') : '1'),
          nam_hoc: item.nam_hoc_nien_khoa || item.nam_hoc || '2025-2026',
          so_phieu: item.so_bien_lai || `${item.id}`,
          so_hd_dien_tu: item.so_hd_dien_tu || '',
          ngay_thang: item.ngay_nop_tien ? item.ngay_nop_tien : item.created_at,
          khoan_thu_chi: item.khoan_thu || 'Học phí học kỳ',
          so_tien: parseFloat(item.so_tien_da_dong || 0),
          thu: item.loai_giao_dich !== 'Chi',
          chi: item.loai_giao_dich === 'Chi',
          ghi_chu: item.ghi_chu_ke_toan || ''
        }));

      // Tổng số tiền thừa/thiếu
      const phaiNopSauMienGiam = Math.max(0, tongPhaiNop - tongMienGiam);
      const tongThuaThieu = phaiNopSauMienGiam - tongDaNop;

      const summary = {
        tong_phai_nop: tongPhaiNop,
        tong_da_nop: tongDaNop,
        tong_hoan_tra: tongHoanTra,
        tong_thua_thieu: tongThuaThieu > 0 ? tongThuaThieu : 0,
        tong_mien_giam: tongMienGiam
      };

      return res.status(200).json({
        success: true,
        data: {
          studentInfo,
          summary,
          tong_hop_chung: tongHopChung,
          cac_khoan_phai_nop: cacKhoanPhaiNop,
          bien_lai_thu_chi: bienLaiDaThuChi,
          rawList: tuitionList
        }
      });
    } catch (error) {
      console.error('[academicController.getTuition]', error);
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  /**
   * 5. Điểm rèn luyện của sinh viên
   * GET /api/student/conduct-scores
   */
  async getConductScores(req, res) {
    try {
      const studentId = req.user.studentProfile?.id;
      const [scores] = await pool.execute(
        `SELECT 
          drl.*, hk.ten_hoc_ky, hk.nam_hoc 
         FROM diem_ren_luyen drl
         JOIN hoc_ky hk ON drl.hoc_ky_id = hk.id
         WHERE drl.sinh_vien_id = ?
         ORDER BY hk.id DESC`,
        [studentId]
      );

      return res.status(200).json({ success: true, data: scores });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  /**
   * Sinh viên tự đánh giá điểm rèn luyện
   * POST /api/student/conduct-scores/self-evaluate
   */
  async selfEvaluateConduct(req, res) {
    try {
      const studentId = req.user.studentProfile?.id;
      const { hoc_ky_id, diem_tu_danh_gia } = req.body;

      if (!hoc_ky_id || diem_tu_danh_gia === undefined) {
        return res.status(400).json({ success: false, message: 'Vui lòng cung cấp học kỳ và điểm tự đánh giá (0-100).' });
      }

      const scoreNum = Math.min(100, Math.max(0, parseInt(diem_tu_danh_gia, 10)));

      // Upsert
      await pool.execute(
        `INSERT INTO diem_ren_luyen (sinh_vien_id, hoc_ky_id, diem_tu_danh_gia, trang_thai_duyet)
         VALUES (?, ?, ?, 'ChoLopDuyet')
         ON DUPLICATE KEY UPDATE 
           diem_tu_danh_gia = VALUES(diem_tu_danh_gia),
           trang_thai_duyet = 'ChoLopDuyet'`,
        [studentId, hoc_ky_id, scoreNum]
      );

      return res.status(200).json({
        success: true,
        message: 'Lưu điểm rèn luyện tự đánh giá thành công!'
      });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  /**
   * 6. Xem Khen thưởng & Kỷ luật
   * GET /api/student/rewards-disciplines
   */
  async getRewardsAndDisciplines(req, res) {
    try {
      const studentId = req.user.studentProfile?.id;
      const [list] = await pool.execute(
        `SELECT * FROM khen_thuong_ky_luat WHERE sinh_vien_id = ? ORDER BY ngay_quyet_dinh DESC`,
        [studentId]
      );

      return res.status(200).json({ success: true, data: list });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  /**
   * 7. Quản lý Ý kiến & Khiếu nại của sinh viên
   * GET /api/student/feedback
   */
  async getFeedbackHistory(req, res) {
    try {
      const studentId = req.user.studentProfile?.id;
      const [list] = await pool.execute(
        `SELECT yk.*, u.username AS nguoi_phan_hoi_ten
         FROM y_kien_sinh_vien yk
         LEFT JOIN users u ON yk.nguoi_phan_hoi_id = u.id
         WHERE yk.sinh_vien_id = ?
         ORDER BY yk.created_at DESC`,
        [studentId]
      );

      return res.status(200).json({ success: true, data: list });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  /**
   * Gửi ý kiến phản hồi mới
   * POST /api/student/feedback
   */
  async submitFeedback(req, res) {
    try {
      const studentId = req.user.studentProfile?.id;
      const { tieu_de, noi_dung, danh_muc } = req.body;

      if (!tieu_de || !noi_dung) {
        return res.status(400).json({ success: false, message: 'Vui lòng nhập tiêu đề và nội dung ý kiến.' });
      }

      await pool.execute(
        `INSERT INTO y_kien_sinh_vien (sinh_vien_id, tieu_de, noi_dung, danh_muc, trang_thai)
         VALUES (?, ?, ?, ?, 'TiepNhan')`,
        [studentId, tieu_de, noi_dung, danh_muc || 'HocTap']
      );

      return res.status(201).json({
        success: true,
        message: 'Gửi ý kiến đóng góp thành công! Nhà trường/Khoa sẽ sớm phản hồi cho bạn.'
      });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  }
};

module.exports = academicController;
