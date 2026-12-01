const jwt = require('jsonwebtoken');
const config = require('../config/env');
const { pool } = require('../config/db');

/**
 * Middleware xác thực JWT tùy chọn (dùng cho Chatbot RAG công khai + nội bộ):
 * - Có token hợp lệ -> gắn đầy đủ req.user & hồ sơ vai trò từ MySQL
 * - Không có token / token hết hạn -> coi là khách truy cập công khai (`role: 'guest'`)
 */
async function optionalAuthMiddleware(req, res, next) {
  try {
    let token = null;
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.split(' ')[1];
    }

    if (!token) {
      req.user = { id: null, username: null, role: 'guest' };
      return next();
    }

    let decoded;
    try {
      decoded = jwt.verify(token, config.JWT_SECRET);
    } catch {
      req.user = { id: null, username: null, role: 'guest' };
      return next();
    }

    const [rows] = await pool.execute(
      'SELECT id, username, role, is_active FROM users WHERE id = ? AND is_deleted = FALSE',
      [decoded.id]
    );
    if (rows.length === 0 || !rows[0].is_active) {
      req.user = { id: null, username: null, role: 'guest' };
      return next();
    }

    const user = rows[0];
    req.user = {
      id: user.id,
      username: user.username,
      role: user.role
    };

    if (user.role === 'teacher') {
      const [gvRows] = await pool.execute(
        'SELECT id, ma_gv, ho_ten, email, khoa_id FROM `tk_khoa_&_giang_vien` WHERE user_id = ? AND is_deleted = FALSE',
        [user.id]
      );
      if (gvRows.length > 0) req.user.teacherProfile = gvRows[0];
    } else if (user.role === 'student') {
      const [svRows] = await pool.execute(
        'SELECT sv.id, sv.ma_sv, sv.ho_ten, sv.email, sv.lop_id, l.ten_lop, k.ten_khoa FROM sinh_vien sv LEFT JOIN lop l ON sv.lop_id = l.id LEFT JOIN khoa k ON l.khoa_id = k.id WHERE sv.user_id = ? AND sv.is_deleted = FALSE',
        [user.id]
      );
      if (svRows.length > 0) req.user.studentProfile = svRows[0];
    } else if (user.role === 'faculty_manager') {
      const [qlkRows] = await pool.execute(
        'SELECT qlk.id, qlk.ma_can_bo, qlk.ho_ten, qlk.email, qlk.khoa_id, qlk.chuc_vu, k.ma_khoa, k.ten_khoa FROM `tk_khoa_&_giang_vien` qlk JOIN khoa k ON qlk.khoa_id = k.id WHERE qlk.user_id = ? AND qlk.is_deleted = FALSE',
        [user.id]
      );
      if (qlkRows.length > 0) req.user.facultyProfile = qlkRows[0];
    }

    return next();
  } catch (error) {
    console.warn('[optionalAuthMiddleware Warning]:', error.message);
    req.user = { id: null, username: null, role: 'guest' };
    return next();
  }
}

module.exports = optionalAuthMiddleware;
