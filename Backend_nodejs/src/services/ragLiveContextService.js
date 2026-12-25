const { pool } = require('../config/db');

function normalizeVi(str = '') {
  return String(str)
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function formatLocalYmd(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatCurrency(num) {
  return `${Math.round(Number(num || 0)).toLocaleString('vi-VN')} VNĐ`;
}

/**
 * Xác định phạm vi tài liệu RAG được phép đọc theo đúng vai trò (RBAC Scope)
 */
function getAllowedScopesForRole(role) {
  switch (role) {
    case 'admin':
      return ['public', 'student', 'teacher', 'faculty', 'admin'];
    case 'faculty_manager':
      return ['public', 'faculty'];
    case 'teacher':
      return ['public', 'teacher'];
    case 'student':
      return ['public', 'student'];
    default:
      return ['public'];
  }
}

/**
 * Xây dựng ngữ cảnh dữ liệu sống (READ-ONLY) từ MySQL theo đúng quyền của người dùng đang hỏi.
 * Đảm bảo tuyệt đối sinh viên/giảng viên/quản lý khoa chỉ thấy dữ liệu của chính mình/khoa mình.
 */
async function buildLiveContextForUser(user, question) {
  const q = normalizeVi(question);
  const role = user?.role || 'guest';
  const today = formatLocalYmd(new Date());
  const parts = [];

  try {
    // 1. Dữ liệu công khai về danh mục Khoa / Ngành / Học phí nếu người dùng hỏi
    const asksCatalog = /(nganh|khoa|tuyen sinh|hoc phi|don gia|tin chi|chuong trinh|ctdt)/.test(q);
    if (role === 'guest' && asksCatalog) {
      const [khoas] = await pool.query(
        'SELECT ma_khoa, ten_khoa FROM khoa WHERE is_deleted = FALSE ORDER BY ten_khoa ASC LIMIT 12'
      );
      if (khoas.length > 0) {
        parts.push(
          `Danh sách các Khoa đang đào tạo tại NTU (${khoas.length} khoa): ` +
            khoas.map((k) => `${k.ten_khoa} (${k.ma_khoa})`).join(', ') + '.'
        );
      }
      try {
        const [nganhs] = await pool.query(
          'SELECT ma_nganh, ten_nganh FROM nganh_hoc WHERE is_deleted = FALSE ORDER BY ten_nganh ASC LIMIT 20'
        );
        if (nganhs.length > 0) {
          parts.push(
            `Các ngành đào tạo hiện có: ` + nganhs.map((n) => `${n.ten_nganh} (${n.ma_nganh})`).join(', ') + '.'
          );
        }
      } catch (_) {}
      return parts.join('\n');
    }

    // 2. Vai trò SINH VIÊN
    if (role === 'student' && user?.studentProfile?.id) {
      const sv = user.studentProfile;
      const svId = sv.id;
      parts.push(`Hồ sơ sinh viên đang hỏi: ${sv.ho_ten} (MSSV: ${sv.ma_sv}, Lớp: ${sv.ten_lop || 'Chưa gán'}, Khoa: ${sv.ten_khoa || 'NTU'}). Ngày hôm nay: ${today}.`);

      const asksSchedule = /(lich hoc|buoi hoc|hom nay|tuan nay|ca hoc|thoi khoa bieu|tkb|phong hoc|diem danh)/.test(q);
      const asksExam = /(lich thi|ca thi|phong thi|so bao danh|sbd|check-in thi|thi)/.test(q);
      const asksGrade = /(diem|gpa|cpa|ket qua|xep loai|tin chi|hoc luc|bang diem)/.test(q);
      const asksTuition = /(hoc phi|cong no|nop tien|no|hoa don|bien lai|dong tien)/.test(q);
      const asksWarning = /(canh bao|hoc vu|vi pham|xu ly)/.test(q);

      if (asksSchedule) {
        const [sessions] = await pool.execute(
          `SELECT bh.ngay_hoc, bh.ca_hoc, bh.phong_hoc, bh.trang_thai_diem_danh, mh.ten_mon, lhp.ma_lhp
           FROM buoi_hoc bh
           JOIN lop_hoc_phan lhp ON bh.lop_hoc_phan_id = lhp.id AND lhp.is_deleted = FALSE
           JOIN dang_ky_hoc_phan dk ON dk.lop_hoc_phan_id = lhp.id
           JOIN mon_hoc mh ON lhp.mon_hoc_id = mh.id
           WHERE dk.sinh_vien_id = ? AND bh.is_deleted = FALSE
             AND DATE(bh.ngay_hoc) >= ?
           ORDER BY bh.ngay_hoc ASC, bh.ca_hoc ASC
           LIMIT 8`,
          [svId, today]
        );
        if (sessions.length > 0) {
          const lines = sessions.map((s) => {
            const dStr = s.ngay_hoc instanceof Date ? formatLocalYmd(s.ngay_hoc) : String(s.ngay_hoc).slice(0, 10);
            return `- ${dStr} | ${s.ca_hoc} | Môn: ${s.ten_mon} (${s.ma_lhp}) | Phòng: ${s.phong_hoc} | Cổng điểm danh: ${s.trang_thai_diem_danh}`;
          });
          parts.push(`Lịch học từ hôm nay (${today}) của sinh viên:\n${lines.join('\n')}`);
        } else {
          parts.push(`Từ hôm nay (${today}) trở đi sinh viên chưa có buổi học nào được xếp lịch trên hệ thống.`);
        }
      }

      if (asksExam) {
        const [exams] = await pool.execute(
          `SELECT ct.ngay_thi, ct.gio_bat_dau, ct.gio_ket_thuc, ct.phong_thi, ct.is_active,
                  mh.ten_mon, dk.so_bao_danh, dk.vi_tri_ngoi, dk.trang_thai_thi
           FROM dang_ky_hoc_phan dk
           JOIN ca_thi ct ON dk.ca_thi_id = ct.id AND ct.is_deleted = FALSE
           JOIN mon_hoc mh ON ct.mon_hoc_id = mh.id
           WHERE dk.sinh_vien_id = ? AND DATE(ct.ngay_thi) >= ?
           ORDER BY ct.ngay_thi ASC, ct.gio_bat_dau ASC
           LIMIT 6`,
          [svId, today]
        );
        if (exams.length > 0) {
          const lines = exams.map((ex) => {
            const dStr = ex.ngay_thi instanceof Date ? formatLocalYmd(ex.ngay_thi) : String(ex.ngay_thi).slice(0, 10);
            return `- ${dStr} (${String(ex.gio_bat_dau).slice(0, 5)}-${String(ex.gio_ket_thuc).slice(0, 5)}) | Môn: ${ex.ten_mon} | Phòng: ${ex.phong_thi} | SBD: ${ex.so_bao_danh || 'Chưa cấp'} | Vị trí: ${ex.vi_tri_ngoi || 'Chưa xếp'} | Cổng: ${ex.is_active ? 'Đang mở' : 'Đang đóng'}`;
          });
          parts.push(`Lịch thi sắp tới của sinh viên:\n${lines.join('\n')}`);
        } else {
          parts.push(`Hiện tại sinh viên chưa có ca thi nào từ ngày ${today} trở đi.`);
        }
      }

      if (asksGrade) {
        try {
          const [summary] = await pool.execute(
            `SELECT ROUND(tk.gpa_he10, 2) AS gpa_he10, ROUND(tk.gpa_he4, 2) AS gpa_he4,
                    ROUND(tk.cpa_tich_luy_he4, 2) AS cpa_tich_luy_he4,
                    tk.so_tin_chi_hoc_ky, tk.so_tin_chi_tich_luy, tk.xep_loai_hoc_luc,
                    hk.ten_hoc_ky, hk.nam_hoc
             FROM tong_ket_hoc_ky tk
             JOIN hoc_ky hk ON tk.hoc_ky_id = hk.id
             WHERE tk.sinh_vien_id = ?
             ORDER BY tk.id DESC LIMIT 3`,
            [svId]
          );
          if (summary.length > 0) {
            const lines = summary.map(
              (s) => `- ${s.ten_hoc_ky} (${s.nam_hoc}): GPA kỳ = ${s.gpa_he4 ?? 'N/A'} (Hệ 10: ${s.gpa_he10 ?? 'N/A'}), CPA tích lũy = ${s.cpa_tich_luy_he4 ?? 'N/A'}, TC tích lũy = ${s.so_tin_chi_tich_luy ?? 0}, Xếp loại: ${s.xep_loai_hoc_luc || 'Chưa xếp'}`
            );
            parts.push(`Tổng kết học tập gần nhất:\n${lines.join('\n')}`);
          }
        } catch (_) {}

        try {
          const [grades] = await pool.execute(
            `SELECT mh.ma_mon, mh.ten_mon,
                    ROUND(dk.diem_tong_ket_he10, 1) AS diem_tong_ket,
                    dk.diem_chu,
                    ROUND(dk.diem_tong_ket_he4, 2) AS diem_he_4,
                    dk.ket_qua
             FROM dang_ky_hoc_phan dk
             JOIN lop_hoc_phan lhp ON dk.lop_hoc_phan_id = lhp.id AND lhp.is_deleted = FALSE
             JOIN mon_hoc mh ON lhp.mon_hoc_id = mh.id
             WHERE dk.sinh_vien_id = ?
               AND (dk.diem_tong_ket_he10 IS NOT NULL OR dk.diem_cuoi_ky IS NOT NULL)
             ORDER BY dk.id DESC LIMIT 8`,
            [svId]
          );
          if (grades.length > 0) {
            const lines = grades.map(
              (g) => `- ${g.ma_mon} (${g.ten_mon}): Tổng kết ${g.diem_tong_ket ?? 'Chưa có'} | Điểm chữ: ${g.diem_chu || '-'} (Hệ 4: ${g.diem_he_4 ?? '-'}) | Kết quả: ${g.ket_qua || 'ChuaXet'}`
            );
            parts.push(`Điểm các học phần gần đây:\n${lines.join('\n')}`);
          }
        } catch (_) {}
      }

      if (asksTuition) {
        try {
          const [tuitions] = await pool.execute(
            `SELECT cn.tong_hoc_phi_phai_nop, cn.so_tien_mien_giam, cn.so_tien_da_dong, cn.so_tien_con_no, cn.trang_thai, hk.ten_hoc_ky, hk.nam_hoc
             FROM cong_no_hoc_phi cn
             LEFT JOIN hoc_ky hk ON cn.hoc_ky_id = hk.id
             WHERE cn.sinh_vien_id = ?
             ORDER BY cn.id DESC LIMIT 4`,
            [svId]
          );
          if (tuitions.length > 0) {
            let totalDebt = 0;
            const lines = tuitions.map((t) => {
              totalDebt += Number(t.so_tien_con_no || 0);
              return `- ${t.ten_hoc_ky || 'Học kỳ'} (${t.nam_hoc || ''}): Phải nộp ${formatCurrency(t.tong_hoc_phi_phai_nop)}, Đã nộp ${formatCurrency(t.so_tien_da_dong)}, Còn nợ ${formatCurrency(t.so_tien_con_no)} (Trạng thái: ${t.trang_thai})`;
            });
            parts.push(`Tình hình học phí & công nợ (Tổng còn nợ: ${formatCurrency(totalDebt)}):\n${lines.join('\n')}`);
          } else {
            parts.push('Sinh viên hiện không có bản ghi công nợ học phí nào trên hệ thống.');
          }
        } catch (_) {}
      }

      if (asksWarning) {
        try {
          const [warns] = await pool.execute(
            `SELECT cb.muc_canh_bao, cb.ly_do, cb.trang_thai_khac_phuc, hk.ten_hoc_ky
             FROM canh_bao_hoc_vu cb
             LEFT JOIN hoc_ky hk ON cb.hoc_ky_id = hk.id
             WHERE cb.sinh_vien_id = ?
             ORDER BY cb.id DESC LIMIT 5`,
            [svId]
          );
          if (warns.length > 0) {
            const lines = warns.map((w) => `- ${w.ten_hoc_ky || ''}: ${w.muc_canh_bao} — Lý do: ${w.ly_do} (${w.trang_thai_khac_phuc})`);
            parts.push(`Cảnh báo học vụ của sinh viên:\n${lines.join('\n')}`);
          } else {
            parts.push('Sinh viên hiện không có cảnh báo học vụ nào.');
          }
        } catch (_) {}
      }

      return parts.join('\n\n');
    }

    // 3. Vai trò GIẢNG VIÊN
    if (role === 'teacher' && user?.teacherProfile?.id) {
      const gv = user.teacherProfile;
      const gvId = gv.id;
      parts.push(`Hồ sơ giảng viên: ${gv.ho_ten} (Mã GV: ${gv.ma_gv}). Ngày hôm nay: ${today}.`);

      if (/(lich day|lich giang|buoi hoc|hom nay|tuan nay|lop|diem danh)/.test(q)) {
        const [sessions] = await pool.execute(
          `SELECT bh.ngay_hoc, bh.ca_hoc, bh.phong_hoc, bh.trang_thai_diem_danh, mh.ten_mon, lhp.ma_lhp
           FROM buoi_hoc bh
           JOIN lop_hoc_phan lhp ON bh.lop_hoc_phan_id = lhp.id AND lhp.is_deleted = FALSE
           JOIN mon_hoc mh ON lhp.mon_hoc_id = mh.id
           WHERE lhp.giang_vien_id = ? AND bh.is_deleted = FALSE AND DATE(bh.ngay_hoc) >= ?
           ORDER BY bh.ngay_hoc ASC, bh.ca_hoc ASC LIMIT 8`,
          [gvId, today]
        );
        if (sessions.length > 0) {
          const lines = sessions.map((s) => {
            const dStr = s.ngay_hoc instanceof Date ? formatLocalYmd(s.ngay_hoc) : String(s.ngay_hoc).slice(0, 10);
            return `- ${dStr} | ${s.ca_hoc} | ${s.ten_mon} (${s.ma_lhp}) | Phòng: ${s.phong_hoc} | Trạng thái: ${s.trang_thai_diem_danh}`;
          });
          parts.push(`Lịch giảng dạy từ hôm nay (${today}):\n${lines.join('\n')}`);
        } else {
          parts.push(`Từ ngày ${today} giảng viên chưa có buổi dạy nào sắp tới.`);
        }
      }

      if (/(coi thi|giam thi|ca thi|phong thi|thi)/.test(q)) {
        const [exams] = await pool.execute(
          `SELECT ct.ngay_thi, ct.gio_bat_dau, ct.gio_ket_thuc, ct.phong_thi, ct.is_active, mh.ten_mon
           FROM ca_thi ct
           JOIN mon_hoc mh ON ct.mon_hoc_id = mh.id
           WHERE ct.giang_vien_id = ? AND ct.is_deleted = FALSE AND DATE(ct.ngay_thi) >= ?
           ORDER BY ct.ngay_thi ASC LIMIT 6`,
          [gvId, today]
        );
        if (exams.length > 0) {
          const lines = exams.map((ex) => {
            const dStr = ex.ngay_thi instanceof Date ? formatLocalYmd(ex.ngay_thi) : String(ex.ngay_thi).slice(0, 10);
            return `- ${dStr} (${String(ex.gio_bat_dau).slice(0, 5)}-${String(ex.gio_ket_thuc).slice(0, 5)}) | ${ex.ten_mon} | Phòng: ${ex.phong_thi} | Cổng: ${ex.is_active ? 'Đang mở' : 'Đang đóng'}`;
          });
          parts.push(`Lịch coi thi được phân công cho giảng viên:\n${lines.join('\n')}`);
        } else {
          parts.push('Giảng viên hiện chưa được phân công ca coi thi nào sắp tới.');
        }
      }

      return parts.join('\n\n');
    }

    // 4. Vai trò QUẢN LÝ KHOA (chỉ đọc đúng khoa_id được gán)
    if (role === 'faculty_manager' && user?.facultyProfile?.khoa_id) {
      const fm = user.facultyProfile;
      const khoaId = fm.khoa_id;
      parts.push(`Cán bộ Quản lý Khoa: ${fm.ho_ten} — Khoa: ${fm.ten_khoa} (${fm.ma_khoa}). Ngày hôm nay: ${today}.`);

      if (/(thong ke|tong quan|bao nhieu|sinh vien|canh bao|hoc phi|cong no|ctdt|lop)/.test(q)) {
        const [[svCnt]] = await pool.execute(
          'SELECT COUNT(*) AS total FROM sinh_vien sv JOIN lop l ON sv.lop_id = l.id WHERE l.khoa_id = ? AND sv.is_deleted = FALSE',
          [khoaId]
        );
        const [[lopCnt]] = await pool.execute(
          'SELECT COUNT(*) AS total FROM lop WHERE khoa_id = ? AND is_deleted = FALSE',
          [khoaId]
        );
        const [[warnCnt]] = await pool.execute(
          'SELECT COUNT(*) AS total FROM canh_bao_hoc_vu cb JOIN sinh_vien sv ON cb.sinh_vien_id = sv.id JOIN lop l ON sv.lop_id = l.id WHERE l.khoa_id = ? AND cb.trang_thai_khac_phuc = "DangTheoDoi"',
          [khoaId]
        );
        parts.push(
          `Số liệu trực tiếp Khoa ${fm.ten_khoa}: ${svCnt.total} sinh viên, ${lopCnt.total} lớp sinh hoạt, ${warnCnt.total} cảnh báo học vụ đang theo dõi.`
        );
      }

      return parts.join('\n\n');
    }

    // 5. Vai trò ADMIN
    if (role === 'admin') {
      if (/(thong ke|tong quan|bao nhieu|he thong|hom nay|leads|tu van|sinh vien|giang vien)/.test(q)) {
        const [[svCnt]] = await pool.query('SELECT COUNT(*) AS total FROM sinh_vien WHERE is_deleted = FALSE');
        const [[gvCnt]] = await pool.query('SELECT COUNT(*) AS total FROM `tk_khoa_&_giang_vien` WHERE is_deleted = FALSE');
        const [[khoaCnt]] = await pool.query('SELECT COUNT(*) AS total FROM khoa WHERE is_deleted = FALSE');
        const [[bhToday]] = await pool.execute('SELECT COUNT(*) AS total FROM buoi_hoc WHERE is_deleted = FALSE AND DATE(ngay_hoc) = ?', [today]);
        const [[ctToday]] = await pool.execute('SELECT COUNT(*) AS total FROM ca_thi WHERE is_deleted = FALSE AND DATE(ngay_thi) = ?', [today]);
        let leadsText = '';
        try {
          const [[leadNew]] = await pool.query("SELECT COUNT(*) AS total FROM marketing_leads WHERE status = 'new'");
          leadsText = `, ${leadNew.total} yêu cầu tư vấn tuyển sinh mới`;
        } catch (_) {}
        parts.push(
          `Thống kê trực tiếp toàn hệ thống SmartEdu (${today}): ${svCnt.total} sinh viên, ${gvCnt.total} giảng viên/cán bộ, ${khoaCnt.total} khoa, ${bhToday.total} buổi học hôm nay, ${ctToday.total} ca thi hôm nay${leadsText}.`
        );
      }
      return parts.join('\n\n');
    }
  } catch (err) {
    console.warn('[ragLiveContextService Warning]:', err.message);
  }

  return parts.join('\n\n');
}

/**
 * Tổng hợp dữ liệu danh mục đào tạo từ MySQL thành các tài liệu chuẩn hóa
 * để Admin bấm 1 nút "Đồng bộ Tri thức từ MySQL" vào cả rag_documents + ChromaDB.
 */
async function buildMySqlCatalogDocuments() {
  const docs = [];

  // 1. Danh mục Khoa & Ngành đào tạo
  const [khoas] = await pool.query('SELECT id, ma_khoa, ten_khoa, mo_ta FROM khoa WHERE is_deleted = FALSE ORDER BY ten_khoa ASC');
  let nganhs = [];
  try {
    const [rows] = await pool.query(
      'SELECT n.ma_nganh, n.ten_nganh, k.ten_khoa FROM nganh_hoc n LEFT JOIN khoa k ON n.khoa_id = k.id WHERE n.is_deleted = FALSE ORDER BY k.ten_khoa, n.ten_nganh'
    );
    nganhs = rows;
  } catch (_) {}

  if (khoas.length > 0 || nganhs.length > 0) {
    const lines = ['# Danh mục Khoa & Ngành Đào tạo Thực tế (Đồng bộ từ MySQL SmartEdu)', ''];
    lines.push('## Các Khoa đào tạo tại Đại học Nguyễn Trãi');
    khoas.forEach((k) => {
      lines.push(`- **${k.ten_khoa}** (Mã khoa: ${k.ma_khoa})${k.mo_ta ? `: ${k.mo_ta}` : ''}`);
    });
    if (nganhs.length > 0) {
      lines.push('', '## Các Ngành đào tạo hiện đang tuyển sinh & giảng dạy');
      nganhs.forEach((n) => {
        lines.push(`- **${n.ten_nganh}** (Mã ngành: ${n.ma_nganh}) — Trực thuộc: ${n.ten_khoa || 'Đại học Nguyễn Trãi'}`);
      });
    }
    docs.push({
      doc_key: 'mysql_sync_khoa_nganh',
      title: 'Danh mục Khoa & Ngành Đào tạo (Đồng bộ MySQL)',
      category: 'catalog',
      access_scope: 'public',
      content: lines.join('\n')
    });
  }

  // 2. Danh mục Môn học & Tín chỉ
  const [subjects] = await pool.query(
    `SELECT mh.ma_mon, mh.ten_mon, mh.so_tin_chi, mh.so_buoi_hoc, k.ten_khoa
     FROM mon_hoc mh
     LEFT JOIN khoa k ON mh.khoa_id = k.id
     WHERE mh.is_deleted = FALSE
     ORDER BY k.ten_khoa, mh.ma_mon ASC LIMIT 120`
  );
  if (subjects.length > 0) {
    const lines = ['# Danh mục Môn học & Khối lượng Tín chỉ (Đồng bộ từ MySQL SmartEdu)', '', '## Danh sách các học phần đang đào tạo'];
    subjects.forEach((m) => {
      lines.push(`- **${m.ma_mon} — ${m.ten_mon}**: ${m.so_tin_chi} tín chỉ (${m.so_buoi_hoc || 15} buổi học), Khoa: ${m.ten_khoa || 'Chung'}.`);
    });
    docs.push({
      doc_key: 'mysql_sync_mon_hoc',
      title: 'Danh mục Học phần & Tín chỉ (Đồng bộ MySQL)',
      category: 'catalog',
      access_scope: 'public',
      content: lines.join('\n')
    });
  }

  // 3. Định mức Học phí theo từng Khoa (từ bảng khoa)
  try {
    const [fees] = await pool.query(
      `SELECT ma_khoa, ten_khoa, hoc_phi_ky_chuan, don_gia_tin_chi, phi_bhyt
       FROM khoa
       WHERE is_deleted = 0 AND is_active = 1
       ORDER BY ten_khoa ASC`
    );
    if (fees.length > 0) {
      const lines = ['# Biểu Định mức Học phí Chính thức (Đồng bộ từ MySQL SmartEdu)', '', '## Đơn giá tín chỉ & Học phí kỳ chuẩn theo Khoa'];
      fees.forEach((f) => {
        lines.push(
          `- **${f.ten_khoa}** (${f.ma_khoa}): Đơn giá tín chỉ ${formatCurrency(f.don_gia_tin_chi)} / TC | Học phí kỳ chuẩn: ${formatCurrency(f.hoc_phi_ky_chuan)} | Phí BHYT: ${formatCurrency(f.phi_bhyt)}.`
        );
      });
      docs.push({
        doc_key: 'mysql_sync_dinh_muc_hoc_phi',
        title: 'Biểu Định mức Học phí Chính thức (Đồng bộ MySQL)',
        category: 'tuition',
        access_scope: 'public',
        content: lines.join('\n')
      });
    }
  } catch (_) {}

  return docs;
}

module.exports = {
  getAllowedScopesForRole,
  buildLiveContextForUser,
  buildMySqlCatalogDocuments
};
