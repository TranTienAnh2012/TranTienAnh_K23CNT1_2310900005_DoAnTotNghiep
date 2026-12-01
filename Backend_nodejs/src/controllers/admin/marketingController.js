const { pool } = require('../../config/db');
const { ensureMarketingTables } = require('../../services/marketingSetupService');

const MAJOR_LABEL_MAP = {
  cntt: 'Công nghệ & Máy tính',
  kythuat: 'Kỹ thuật & Công nghệ',
  suckhoe: 'Khối ngành Sức khỏe',
  kinhte: 'Kinh tế & Kinh doanh',
  ngonngu: 'Ngôn ngữ & Xã hội',
  dulich: 'Du lịch & Khách sạn'
};

const PROVINCE_LABEL_MAP = {
  hanoi: 'Hà Nội',
  hcm: 'TP. Hồ Chí Minh',
  danang: 'Đà Nẵng',
  haiphong: 'Hải Phòng',
  other: 'Tỉnh thành khác'
};

function normalizeLabel(value, map) {
  if (!value) return null;
  const trimmed = String(value).trim();
  if (!trimmed) return null;
  return map[trimmed.toLowerCase()] || trimmed;
}

/**
 * Controller Quản lý Truyền thông & Marketing (Góc nhìn NTU, Tư vấn tuyển sinh Leads)
 */

// 1. Thống kê tổng quan Marketing
exports.getMarketingStats = async (req, res) => {
  try {
    await ensureMarketingTables();

    const [leadStats] = await pool.query(`
      SELECT 
        COUNT(*) AS total_leads,
        COALESCE(SUM(CASE WHEN DATE(created_at) = CURDATE() THEN 1 ELSE 0 END), 0) AS leads_today,
        COALESCE(SUM(CASE WHEN status = 'new' THEN 1 ELSE 0 END), 0) AS leads_new,
        COALESCE(SUM(CASE WHEN status = 'contacted' THEN 1 ELSE 0 END), 0) AS leads_contacted,
        COALESCE(SUM(CASE WHEN status = 'consulting' THEN 1 ELSE 0 END), 0) AS leads_consulting,
        COALESCE(SUM(CASE WHEN status = 'enrolled' THEN 1 ELSE 0 END), 0) AS leads_enrolled,
        COALESCE(SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END), 0) AS leads_cancelled
      FROM marketing_leads
    `);

    const [roleStats] = await pool.query(`
      SELECT role_type, COUNT(*) AS count 
      FROM marketing_leads 
      GROUP BY role_type
    `);

    const [testimonialStats] = await pool.query(`
      SELECT 
        COUNT(*) AS total_testimonials,
        COALESCE(SUM(CASE WHEN is_active = 1 THEN 1 ELSE 0 END), 0) AS active_testimonials
      FROM marketing_testimonials
    `);

    const [recentLeads] = await pool.query(`
      SELECT id, full_name, phone, email, role_type, major_interest, province, status, created_at
      FROM marketing_leads
      ORDER BY created_at DESC
      LIMIT 5
    `);

    return res.json({
      success: true,
      data: {
        leads: leadStats[0] || {},
        roleBreakdown: roleStats,
        testimonials: testimonialStats[0] || {},
        recentLeads
      }
    });
  } catch (error) {
    console.error('[Marketing getMarketingStats Error]:', error);
    return res.status(500).json({ success: false, message: 'Lỗi máy chủ khi lấy thống kê marketing: ' + error.message });
  }
};

// ==========================================
// TESTIMONIALS (GÓC NHÌN NTU)
// ==========================================

exports.getTestimonials = async (req, res) => {
  try {
    await ensureMarketingTables();
    const [rows] = await pool.query(`
      SELECT * FROM marketing_testimonials
      ORDER BY display_order ASC, id ASC
    `);
    return res.json({ success: true, data: rows });
  } catch (error) {
    console.error('[Marketing getTestimonials Error]:', error);
    return res.status(500).json({ success: false, message: 'Lỗi khi lấy danh sách đánh giá' });
  }
};

exports.createTestimonial = async (req, res) => {
  try {
    await ensureMarketingTables();
    const { author_name, author_title, author_department, avatar_url, quote_content, display_order, is_active } = req.body;
    if (!author_name || !author_title || !quote_content) {
      return res.status(400).json({ success: false, message: 'Vui lòng cung cấp họ tên, chức danh và nội dung chia sẻ' });
    }

    const finalAvatarUrl = req.file
      ? `/uploads/avatars/${req.file.filename}`
      : avatar_url && String(avatar_url).trim()
        ? String(avatar_url).trim()
        : '/images/landing/avatar-huong.jpg';

    const activeFlag =
      is_active === undefined ? 1 : String(is_active) === '0' || is_active === false ? 0 : 1;

    const [result] = await pool.query(
      `INSERT INTO marketing_testimonials
        (author_name, author_title, author_department, avatar_url, quote_content, display_order, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        String(author_name).trim(),
        String(author_title).trim(),
        author_department ? String(author_department).trim() : null,
        finalAvatarUrl,
        String(quote_content).trim(),
        display_order !== undefined && display_order !== '' ? parseInt(display_order, 10) || 0 : 0,
        activeFlag
      ]
    );

    const [created] = await pool.query('SELECT * FROM marketing_testimonials WHERE id = ?', [result.insertId]);
    return res.status(201).json({ success: true, message: 'Thêm đánh giá thành công', data: created[0] });
  } catch (error) {
    console.error('[Marketing createTestimonial Error]:', error);
    return res.status(500).json({ success: false, message: 'Lỗi khi thêm đánh giá' });
  }
};

exports.updateTestimonial = async (req, res) => {
  try {
    await ensureMarketingTables();
    const { id } = req.params;
    const { author_name, author_title, author_department, avatar_url, quote_content, display_order, is_active } = req.body;

    const finalAvatarUrl = req.file
      ? `/uploads/avatars/${req.file.filename}`
      : avatar_url !== undefined
        ? String(avatar_url).trim()
        : null;

    const activeFlag =
      is_active === undefined
        ? null
        : String(is_active) === '0' || is_active === false
          ? 0
          : 1;

    await pool.query(
      `UPDATE marketing_testimonials
       SET 
         author_name = COALESCE(?, author_name),
         author_title = COALESCE(?, author_title),
         author_department = COALESCE(?, author_department),
         avatar_url = COALESCE(?, avatar_url),
         quote_content = COALESCE(?, quote_content),
         display_order = COALESCE(?, display_order),
         is_active = COALESCE(?, is_active)
       WHERE id = ?`,
      [
        author_name !== undefined ? String(author_name).trim() : null,
        author_title !== undefined ? String(author_title).trim() : null,
        author_department !== undefined ? String(author_department).trim() : null,
        finalAvatarUrl,
        quote_content !== undefined ? String(quote_content).trim() : null,
        display_order !== undefined && display_order !== '' ? parseInt(display_order, 10) : null,
        activeFlag,
        id
      ]
    );

    const [updated] = await pool.query('SELECT * FROM marketing_testimonials WHERE id = ?', [id]);
    if (!updated[0]) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy bài đánh giá' });
    }
    return res.json({ success: true, message: 'Cập nhật đánh giá thành công', data: updated[0] });
  } catch (error) {
    console.error('[Marketing updateTestimonial Error]:', error);
    return res.status(500).json({ success: false, message: 'Lỗi khi cập nhật đánh giá' });
  }
};

exports.toggleTestimonial = async (req, res) => {
  try {
    await ensureMarketingTables();
    const { id } = req.params;
    await pool.query(
      `UPDATE marketing_testimonials 
       SET is_active = IF(is_active = 1, 0, 1) 
       WHERE id = ?`,
      [id]
    );

    const [row] = await pool.query('SELECT * FROM marketing_testimonials WHERE id = ?', [id]);
    return res.json({ success: true, message: 'Cập nhật trạng thái thành công', data: row[0] });
  } catch (error) {
    console.error('[Marketing toggleTestimonial Error]:', error);
    return res.status(500).json({ success: false, message: 'Lỗi khi đổi trạng thái đánh giá' });
  }
};

exports.deleteTestimonial = async (req, res) => {
  try {
    await ensureMarketingTables();
    const { id } = req.params;
    await pool.query('DELETE FROM marketing_testimonials WHERE id = ?', [id]);
    return res.json({ success: true, message: 'Xóa đánh giá thành công' });
  } catch (error) {
    console.error('[Marketing deleteTestimonial Error]:', error);
    return res.status(500).json({ success: false, message: 'Lỗi khi xóa đánh giá' });
  }
};

// ==========================================
// LEADS TƯ VẤN TUYỂN SINH
// ==========================================

exports.getLeads = async (req, res) => {
  try {
    await ensureMarketingTables();
    const { search, status, role_type } = req.query;
    let query = 'SELECT * FROM marketing_leads WHERE 1=1';
    const params = [];

    if (search && search.trim() !== '') {
      query += ' AND (full_name LIKE ? OR phone LIKE ? OR email LIKE ? OR major_interest LIKE ? OR province LIKE ? OR question LIKE ?)';
      const keyword = `%${search.trim()}%`;
      params.push(keyword, keyword, keyword, keyword, keyword, keyword);
    }

    if (status && status !== 'all') {
      query += ' AND status = ?';
      params.push(status);
    }

    if (role_type && role_type !== 'all') {
      query += ' AND role_type = ?';
      params.push(role_type);
    }

    query += ' ORDER BY created_at DESC';

    const [rows] = await pool.query(query, params);
    return res.json({ success: true, data: rows });
  } catch (error) {
    console.error('[Marketing getLeads Error]:', error);
    return res.status(500).json({ success: false, message: 'Lỗi khi lấy danh sách khách hàng tư vấn' });
  }
};

// Admin tạo mới Lead thủ công (VD: khách gọi hotline / đến trực tiếp)
exports.createLead = async (req, res) => {
  try {
    await ensureMarketingTables();
    const { full_name, phone, email, role_type, major_interest, province, question, status, notes } = req.body;
    if (!full_name || !phone) {
      return res.status(400).json({ success: false, message: 'Vui lòng nhập họ tên và số điện thoại khách hàng.' });
    }

    const [result] = await pool.query(
      `INSERT INTO marketing_leads
        (full_name, phone, email, role_type, major_interest, province, question, status, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        String(full_name).trim(),
        String(phone).trim(),
        email ? String(email).trim() : null,
        role_type || 'student',
        normalizeLabel(major_interest, MAJOR_LABEL_MAP),
        normalizeLabel(province, PROVINCE_LABEL_MAP),
        question ? String(question).trim() : null,
        status || 'new',
        notes ? String(notes).trim() : null
      ]
    );

    const [created] = await pool.query('SELECT * FROM marketing_leads WHERE id = ?', [result.insertId]);
    return res.status(201).json({ success: true, message: 'Thêm khách hàng tư vấn thành công!', data: created[0] });
  } catch (error) {
    console.error('[Marketing createLead Error]:', error);
    return res.status(500).json({ success: false, message: 'Lỗi khi tạo khách hàng tư vấn' });
  }
};

exports.updateLead = async (req, res) => {
  try {
    await ensureMarketingTables();
    const { id } = req.params;
    const { status, notes } = req.body;

    await pool.query(
      `UPDATE marketing_leads 
       SET 
         status = COALESCE(?, status),
         notes = COALESCE(?, notes)
       WHERE id = ?`,
      [status || null, notes !== undefined ? notes : null, id]
    );

    const [updated] = await pool.query('SELECT * FROM marketing_leads WHERE id = ?', [id]);
    return res.json({ success: true, message: 'Cập nhật thông tin tư vấn thành công', data: updated[0] });
  } catch (error) {
    console.error('[Marketing updateLead Error]:', error);
    return res.status(500).json({ success: false, message: 'Lỗi khi cập nhật lead' });
  }
};

exports.deleteLead = async (req, res) => {
  try {
    await ensureMarketingTables();
    const { id } = req.params;
    await pool.query('DELETE FROM marketing_leads WHERE id = ?', [id]);
    return res.json({ success: true, message: 'Xóa thông tin khách hàng thành công' });
  } catch (error) {
    console.error('[Marketing deleteLead Error]:', error);
    return res.status(500).json({ success: false, message: 'Lỗi khi xóa lead' });
  }
};

// ==========================================
// PUBLIC ENDPOINTS (CHO TRANG CHỦ & FORM ĐĂNG KÝ)
// ==========================================

exports.getPublicTestimonials = async (req, res) => {
  try {
    await ensureMarketingTables();
    const [rows] = await pool.query(`
      SELECT id, author_name, author_title, author_department, avatar_url, quote_content, display_order
      FROM marketing_testimonials
      WHERE is_active = 1
      ORDER BY display_order ASC, id ASC
    `);
    return res.json({ success: true, data: rows });
  } catch (error) {
    console.error('[Marketing getPublicTestimonials Error]:', error);
    return res.status(500).json({ success: false, message: 'Lỗi khi lấy danh sách đánh giá' });
  }
};

exports.submitConsultation = async (req, res) => {
  try {
    await ensureMarketingTables();
    const { fullName, phone, email, role, major, province, question } = req.body;
    if (!fullName || !phone) {
      return res.status(400).json({ success: false, message: 'Vui lòng cung cấp họ tên và số điện thoại liên hệ' });
    }

    const [result] = await pool.query(
      `INSERT INTO marketing_leads
        (full_name, phone, email, role_type, major_interest, province, question, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'new')`,
      [
        String(fullName).trim(),
        String(phone).trim(),
        email ? String(email).trim() : null,
        role === 'parent' ? 'parent' : 'student',
        normalizeLabel(major, MAJOR_LABEL_MAP),
        normalizeLabel(province, PROVINCE_LABEL_MAP),
        question ? String(question).trim() : null
      ]
    );

    return res.status(201).json({
      success: true,
      message: 'Đăng ký tư vấn tuyển sinh thành công! Cán bộ tư vấn NTU sẽ liên hệ sớm nhất.',
      data: { leadId: result.insertId }
    });
  } catch (error) {
    console.error('[Marketing submitConsultation Error]:', error);
    return res.status(500).json({ success: false, message: 'Lỗi khi gửi yêu cầu tư vấn' });
  }
};
