const bcrypt = require('bcryptjs');
const { pool } = require('../../config/db');
const config = require('../../config/env');
const faceAiService = require('../../services/faceAiService');
const gpsService = require('../../services/gpsService');
const fcmService = require('../../services/fcmService');

/**
 * Tính Cosine Similarity giữa 2 vector đặc trưng
 */
function cosineSimilarity(vecA, vecB) {
  if (!Array.isArray(vecA) || !Array.isArray(vecB) || vecA.length !== vecB.length) return 0;
  let dotProduct = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < vecA.length; i++) {
    dotProduct += vecA[i] * vecB[i];
    normA += vecA[i] * vecA[i];
    normB += vecB[i] * vecB[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
}

/**
 * Đối soát vector khuôn mặt đăng ký mới với toàn bộ vector đã tồn tại trong hệ thống (Sinh viên + Giảng viên)
 * Loại trừ chính ID của đối tượng đang cập nhật (nếu là cập nhật lại khuôn mặt của chính họ)
 */
async function findDuplicateFace(cameraVec, excludeStudentId = null, excludeTeacherId = null) {
  const threshold = config.DUPLICATE_FACE_THRESHOLD || 0.48;

  let studentQuery = 'SELECT id, user_id, ma_sv AS user_code, ho_ten, face_embedding, \'student\' AS role FROM sinh_vien WHERE face_embedding IS NOT NULL AND is_deleted = FALSE';
  const studentParams = [];
  if (excludeStudentId) {
    studentQuery += ' AND id != ?';
    studentParams.push(excludeStudentId);
  }
  const [students] = await pool.execute(studentQuery, studentParams);

  let teacherQuery = 'SELECT id, user_id, ma_gv AS user_code, ho_ten, face_embedding, \'teacher\' AS role FROM \`tk_khoa_&_giang_vien\` WHERE face_embedding IS NOT NULL AND is_deleted = FALSE';
  const teacherParams = [];
  if (excludeTeacherId) {
    teacherQuery += ' AND id != ?';
    teacherParams.push(excludeTeacherId);
  }
  const [teachers] = await pool.execute(teacherQuery, teacherParams);

  const candidates = [...students, ...teachers];
  let highestMatch = null;
  let highestSimilarity = 0;

  for (const candidate of candidates) {
    let dbVec = candidate.face_embedding;
    while (typeof dbVec === 'string') {
      try {
        dbVec = JSON.parse(dbVec);
      } catch (e) {
        break;
      }
    }
    if (!Array.isArray(dbVec) || dbVec.length === 0) continue;

    const sim = cosineSimilarity(cameraVec, dbVec);
    if (sim > highestSimilarity) {
      highestSimilarity = sim;
      highestMatch = candidate;
    }
  }

  const matchPercent = Math.round(highestSimilarity * 1000) / 10;
  if (highestMatch && highestSimilarity >= threshold) {
    return {
      isDuplicate: true,
      matchedUser: {
        id: highestMatch.id,
        user_id: highestMatch.user_id,
        user_code: highestMatch.user_code,
        ho_ten: highestMatch.ho_ten,
        role: highestMatch.role,
        roleLabel: highestMatch.role === 'student' ? 'Sinh viên' : 'Giảng viên'
      },
      similarity: matchPercent,
      threshold: Math.round(threshold * 100)
    };
  }

  return {
    isDuplicate: false,
    similarity: matchPercent,
    threshold: Math.round(threshold * 100)
  };
}

/**
 * Controller Quản trị Người dùng (Admin)
 * Quản lý các bảng: users, giang_vien, sinh_vien
 */
const userController = {
  // --- Thống kê tổng quan ---
  async getDashboardStats(req, res) {
    try {
      const [[{ totalUsers }]] = await pool.query('SELECT COUNT(*) AS totalUsers FROM users WHERE is_deleted = FALSE');
      const [[{ totalTeachers }]] = await pool.query('SELECT COUNT(*) AS totalTeachers FROM \`tk_khoa_&_giang_vien\` WHERE is_deleted = FALSE');
      const [[{ totalStudents }]] = await pool.query('SELECT COUNT(*) AS totalStudents FROM sinh_vien WHERE is_deleted = FALSE');
      const [[{ registeredFaces }]] = await pool.query('SELECT COUNT(*) AS registeredFaces FROM sinh_vien WHERE face_embedding IS NOT NULL AND is_deleted = FALSE');
      const [[{ totalClasses }]] = await pool.query('SELECT COUNT(*) AS totalClasses FROM lop_hoc_phan WHERE is_deleted = FALSE');
      const [[{ todayCheckins }]] = await pool.query('SELECT COUNT(*) AS todayCheckins FROM lich_su_diem_danh WHERE DATE(thoi_gian_checkin) = CURDATE()');

      // Thống kê theo Khoa
      let facultyStats = [];
      try {
        const [faculties] = await pool.query(`
          SELECT 
            k.id, 
            k.ten_khoa, 
            k.ma_khoa,
            COUNT(DISTINCT sv.id) AS total_students,
            COUNT(DISTINCT gv.id) AS total_teachers
          FROM khoa k
          LEFT JOIN lop l ON l.khoa_id = k.id AND l.is_deleted = FALSE
          LEFT JOIN sinh_vien sv ON sv.lop_id = l.id AND sv.is_deleted = FALSE
          LEFT JOIN \`tk_khoa_&_giang_vien\` gv ON gv.khoa_id = k.id AND gv.is_deleted = FALSE
          WHERE k.is_deleted = FALSE
          GROUP BY k.id, k.ten_khoa, k.ma_khoa
          ORDER BY total_students DESC
          LIMIT 6
        `);
        facultyStats = faculties;
      } catch (e) {
        console.warn('Faculty stats fallback:', e.message);
      }

      // Hoạt động điểm danh / nhận diện gần đây
      let recentActivities = [];
      try {
        const [activities] = await pool.query(`
          SELECT 
            dd.id,
            dd.thoi_gian_checkin,
            dd.trang_thai,
            dd.phuong_thuc,
            dd.similarity_score,
            sv.ho_ten AS ten_sinh_vien,
            sv.ma_sv,
            lhp.ten_lhp,
            lhp.ma_lhp
          FROM lich_su_diem_danh dd
          JOIN sinh_vien sv ON dd.sinh_vien_id = sv.id
          LEFT JOIN buoi_hoc bh ON dd.buoi_hoc_id = bh.id
          LEFT JOIN lop_hoc_phan lhp ON bh.lop_hoc_phan_id = lhp.id
          ORDER BY dd.thoi_gian_checkin DESC
          LIMIT 6
        `);
        recentActivities = activities;
      } catch (e) {
        console.warn('Recent activities fallback:', e.message);
      }

      // Thông số cấu hình vị trí GPS động từ hệ thống
      let gpsLocation = null;
      try {
        gpsLocation = await gpsService.getCampusLocation();
      } catch (e) {
        console.warn('GPS location fetch fallback in dashboard:', e.message);
      }

      return res.status(200).json({
        success: true,
        data: {
          totalUsers,
          totalTeachers,
          totalStudents,
          registeredFaces,
          totalClasses,
          todayCheckins,
          facultyStats,
          recentActivities,
          gpsLocation
        }
      });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  // --- Quản lý Tài khoản (Users) ---
  async getAllUsers(req, res) {
    try {
      const query = `
        SELECT 
          u.id, 
          u.username, 
          u.role, 
          u.is_active, 
          u.created_at, 
          u.updated_at,
          -- Thông tin giảng viên (nếu role = 'teacher')
          gv.id AS giang_vien_id,
          gv.ma_gv,
          -- Thông tin sinh viên (nếu role = 'student')
          sv.id AS sinh_vien_id,
          sv.ma_sv,
          (sv.face_embedding IS NOT NULL) AS has_face_registered,
          -- Họ tên & Email tổng hợp
          COALESCE(gv.ho_ten, sv.ho_ten, qlk.ho_ten, CASE WHEN u.role = 'admin' THEN 'Quản trị viên Hệ thống' ELSE u.username END) AS ho_ten,
          COALESCE(gv.email, sv.email, qlk.email, '') AS email,
          -- Mã định danh
          COALESCE(gv.ma_gv, sv.ma_sv, qlk.ma_can_bo, u.username) AS ma_dinh_danh,
          -- Thông tin Khoa
          COALESCE(k_gv.ten_khoa, k_sv.ten_khoa, k_qlk.ten_khoa, 'Hệ thống chung') AS ten_khoa,
          COALESCE(k_gv.id, k_sv.id, k_qlk.id, NULL) AS khoa_id,
          COALESCE(k_gv.ma_khoa, k_sv.ma_khoa, k_qlk.ma_khoa, NULL) AS ma_khoa,
          -- Thông tin Cán bộ Khoa
          qlk.chuc_vu AS chuc_vu_khoa,
          qlk.so_dien_thoai AS sdt_can_bo,
          -- Thông tin Lớp (đối với sinh viên)
          l.ten_lop,
          l.ma_lop,
          l.id AS lop_id
        FROM users u
        LEFT JOIN \`tk_khoa_&_giang_vien\` gv ON u.id = gv.user_id AND gv.is_deleted = FALSE
        LEFT JOIN khoa k_gv ON gv.khoa_id = k_gv.id
        LEFT JOIN sinh_vien sv ON u.id = sv.user_id AND sv.is_deleted = FALSE
        LEFT JOIN lop l ON sv.lop_id = l.id
        LEFT JOIN khoa k_sv ON l.khoa_id = k_sv.id
        LEFT JOIN \`tk_khoa_&_giang_vien\` qlk ON u.id = qlk.user_id AND qlk.is_deleted = FALSE
        LEFT JOIN khoa k_qlk ON qlk.khoa_id = k_qlk.id
        WHERE u.is_deleted = FALSE
        ORDER BY u.id DESC
      `;
      const [users] = await pool.query(query);
      return res.status(200).json({ success: true, data: users });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  async resetPassword(req, res) {
    try {
      const { id } = req.params;
      const { newPassword } = req.body;
      const targetPass = (newPassword && newPassword.trim()) ? newPassword.trim() : '123456';

      const [user] = await pool.execute('SELECT username FROM users WHERE id = ? AND is_deleted = FALSE', [id]);
      if (user.length === 0) {
        return res.status(404).json({ success: false, message: 'Tài khoản không tồn tại hoặc đã bị xóa.' });
      }

      const salt = await bcrypt.genSalt(10);
      const hash = await bcrypt.hash(targetPass, salt);

      await pool.execute('UPDATE users SET password_hash = ? WHERE id = ?', [hash, id]);

      return res.status(200).json({
        success: true,
        message: `Đã đặt lại mật khẩu cho tài khoản "${user[0].username}" về "${targetPass}" thành công!`,
        newPassword: targetPass
      });
    } catch (error) {
      return res.status(500).json({ success: false, message: 'Lỗi đặt lại mật khẩu: ' + error.message });
    }
  },

  async provisionAccount(req, res) {
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      const { role, username, password, ho_ten, email, ma_dinh_danh, khoa_id, lop_id, ngay_sinh, gioi_tinh, chuc_vu, so_dien_thoai } = req.body;

      if (!role || !username || !ho_ten) {
        return res.status(400).json({ success: false, message: 'Vui lòng cung cấp đầy đủ thông tin: Vai trò, Username, Họ tên.' });
      }

      // Kiểm tra username đã tồn tại chưa
      const [existUsers] = await connection.execute('SELECT id FROM users WHERE username = ? AND is_deleted = FALSE', [username]);
      if (existUsers.length > 0) {
        return res.status(400).json({ success: false, message: `Tên tài khoản "${username}" đã tồn tại trong hệ thống!` });
      }

      const defaultPass = (password && password.trim()) ? password.trim() : '123456';
      const salt = await bcrypt.genSalt(10);
      const passwordHash = await bcrypt.hash(defaultPass, salt);

      // 1. Tạo user
      const [userRes] = await connection.execute(
        'INSERT INTO users (username, password_hash, role) VALUES (?, ?, ?)',
        [username, passwordHash, role]
      );
      const userId = userRes.insertId;

      // 2. Tạo hoặc liên kết hồ sơ tương ứng
      if (role === 'teacher') {
        const maGv = ma_dinh_danh || username;
        // Kiểm tra xem đã có giảng viên này trong hệ thống chưa
        const [existGv] = await connection.execute(
          'SELECT id, user_id FROM \`tk_khoa_&_giang_vien\` WHERE ma_gv = ? AND is_deleted = FALSE',
          [maGv]
        );

        if (existGv.length > 0) {
          if (existGv[0].user_id) {
            throw new Error(`Giảng viên có mã "${maGv}" đã được cấp tài khoản trước đó.`);
          }
          // Đã có hồ sơ thông tin, nay liên kết tài khoản user_id
          await connection.execute('UPDATE \`tk_khoa_&_giang_vien\` SET user_id = ? WHERE id = ?', [userId, existGv[0].id]);
        } else {
          // Chưa có hồ sơ -> tạo mới
          if (!khoa_id) {
            throw new Error('Vui lòng chọn Khoa công tác cho giảng viên.');
          }
          await connection.execute(
            'INSERT INTO \`tk_khoa_&_giang_vien\` (user_id, ma_gv, ho_ten, email, khoa_id, chuc_vu) VALUES (?, ?, ?, ?, ?, ?)',
            [userId, maGv, ho_ten, email || `${username}@smartedu.edu.vn`, khoa_id, 'GiangVien']
          );
        }
      } else if (role === 'faculty_manager') {
        const maCb = ma_dinh_danh || username;
        if (!khoa_id) {
          throw new Error('Vui lòng chọn Khoa phụ trách cho cán bộ Quản lý Khoa.');
        }

        // Kiểm tra xem cán bộ này đã có trong bảng tk_khoa_&_giang_vien chưa
        const [existCb] = await connection.execute(
          'SELECT id, user_id FROM \`tk_khoa_&_giang_vien\` WHERE ma_gv = ? AND is_deleted = FALSE',
          [maCb]
        );

        if (existCb.length > 0) {
          if (existCb[0].user_id) {
            throw new Error(`Cán bộ Quản lý Khoa có mã "${maCb}" đã được cấp tài khoản trước đó.`);
          }
          await connection.execute(
            'UPDATE \`tk_khoa_&_giang_vien\` SET user_id = ?, khoa_id = ?, chuc_vu = COALESCE(?, chuc_vu) WHERE id = ?',
            [userId, khoa_id, chuc_vu || 'Trợ lý Khoa', existCb[0].id]
          );
        } else {
          await connection.execute(
            `INSERT INTO \`tk_khoa_&_giang_vien\` (user_id, ma_gv, ho_ten, email, so_dien_thoai, khoa_id, chuc_vu)
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [
              userId,
              maCb,
              ho_ten,
              email || `${username}@smartedu.edu.vn`,
              so_dien_thoai || null,
              khoa_id,
              chuc_vu || 'Trợ lý Khoa'
            ]
          );
        }
      } else if (role === 'student') {
        const maSv = ma_dinh_danh || username;
        // Kiểm tra xem đã có sinh viên này trong hệ thống chưa
        const [existSv] = await connection.execute(
          'SELECT id, user_id FROM sinh_vien WHERE ma_sv = ? AND is_deleted = FALSE',
          [maSv]
        );

        if (existSv.length > 0) {
          if (existSv[0].user_id) {
            throw new Error(`Sinh viên có mã "${maSv}" đã được cấp tài khoản trước đó.`);
          }
          // Đã có hồ sơ thông tin, nay liên kết tài khoản user_id
          await connection.execute('UPDATE sinh_vien SET user_id = ? WHERE id = ?', [userId, existSv[0].id]);
        } else {
          // Chưa có hồ sơ -> tạo mới
          if (!lop_id) {
            throw new Error('Vui lòng chọn Lớp học cho sinh viên.');
          }
          await connection.execute(
            'INSERT INTO sinh_vien (user_id, ma_sv, ho_ten, ngay_sinh, gioi_tinh, email, lop_id) VALUES (?, ?, ?, ?, ?, ?, ?)',
            [
              userId,
              maSv,
              ho_ten,
              ngay_sinh || '2005-01-01',
              gioi_tinh || 'Nam',
              email || `${username}@smartedu.edu.vn`,
              lop_id
            ]
          );
        }
      }

      await connection.commit();
      return res.status(201).json({
        success: true,
        message: `Đã cấp tài khoản "${username}" thành công cho ${ho_ten}! Mật khẩu mặc định: ${defaultPass}`,
        data: { userId, username, role, ho_ten }
      });
    } catch (error) {
      await connection.rollback();
      return res.status(500).json({ success: false, message: error.message });
    } finally {
      connection.release();
    }
  },

  async bulkProvisionAccounts(req, res) {
    try {
      const { students = [], default_lop_id } = req.body;

      if (!Array.isArray(students) || students.length === 0) {
        return res.status(400).json({
          success: false,
          message: 'Danh sách sinh viên tải lên rỗng hoặc không đúng định dạng.'
        });
      }

      // Pre-cache classes: key by ma_lop uppercase and id
      const [allClasses] = await pool.query('SELECT id, ma_lop, ten_lop, khoa_id FROM lop WHERE is_deleted = FALSE');
      const classByCode = new Map();
      const classById = new Map();
      allClasses.forEach((c) => {
        if (c.ma_lop) classByCode.set(c.ma_lop.trim().toUpperCase(), c);
        classById.set(c.id, c);
      });

      const successList = [];
      const failedList = [];

      // Salt for bcrypt
      const salt = await bcrypt.genSalt(10);
      const cachedPasswordHashes = new Map();

      for (let i = 0; i < students.length; i++) {
        const item = students[i];
        const rowIdx = i + 1;
        const ma_sv = item.ma_sv ? String(item.ma_sv).trim() : '';
        const ho_ten = item.ho_ten ? String(item.ho_ten).trim() : '';
        const rawMaLop = item.ma_lop ? String(item.ma_lop).trim().toUpperCase() : '';

        if (!ma_sv || !ho_ten) {
          failedList.push({
            row: rowIdx,
            ma_sv: ma_sv || '(Trống)',
            ho_ten: ho_ten || '(Trống)',
            reason: 'Thiếu Mã sinh viên (MSSV) hoặc Họ và tên.'
          });
          continue;
        }

        // Tìm lớp phù hợp (ưu tiên theo mã lớp trong file -> mã lớp id -> lớp mặc định)
        let targetClass = null;
        if (rawMaLop && classByCode.has(rawMaLop)) {
          targetClass = classByCode.get(rawMaLop);
        } else if (item.lop_id && classById.has(Number(item.lop_id))) {
          targetClass = classById.get(Number(item.lop_id));
        } else if (default_lop_id && classById.has(Number(default_lop_id))) {
          targetClass = classById.get(Number(default_lop_id));
        }

        if (!targetClass) {
          failedList.push({
            row: rowIdx,
            ma_sv,
            ho_ten,
            reason: rawMaLop
              ? `Không tìm thấy mã lớp "${rawMaLop}" trên hệ thống.`
              : 'Chưa chọn lớp mặc định hoặc mã lớp không hợp lệ.'
          });
          continue;
        }

        const lopId = targetClass.id;
        const username = item.username ? String(item.username).trim().toLowerCase() : ma_sv.toLowerCase();
        const rawPassword = item.password ? String(item.password).trim() : '123456';
        const email = item.email && String(item.email).trim()
          ? String(item.email).trim()
          : `${username}@smartedu.edu.vn`;

        let gioiTinh = 'Nam';
        if (item.gioi_tinh) {
          const gt = String(item.gioi_tinh).trim().toLowerCase();
          if (gt === 'nu' || gt === 'nữ' || gt === 'female') {
            gioiTinh = 'Nu';
          } else if (gt === 'khac' || gt === 'khác') {
            gioiTinh = 'Khac';
          }
        }

        let ngaySinh = '2005-01-01';
        if (item.ngay_sinh) {
          try {
            const parsed = new Date(item.ngay_sinh);
            if (!isNaN(parsed.getTime())) {
              ngaySinh = parsed.toISOString().split('T')[0];
            }
          } catch {
            ngaySinh = '2005-01-01';
          }
        }

        const connection = await pool.getConnection();
        try {
          await connection.beginTransaction();

          // 1. Kiểm tra username trong users
          const [existUser] = await connection.execute(
            'SELECT id FROM users WHERE username = ? AND is_deleted = FALSE',
            [username]
          );
          if (existUser.length > 0) {
            throw new Error(`Tài khoản "${username}" đã tồn tại trên hệ thống.`);
          }

          // 2. Kiểm tra sinh viên trong bảng sinh_vien
          const [existSv] = await connection.execute(
            'SELECT id, user_id FROM sinh_vien WHERE ma_sv = ? AND is_deleted = FALSE',
            [ma_sv]
          );
          if (existSv.length > 0 && existSv[0].user_id) {
            throw new Error(`Sinh viên mã "${ma_sv}" đã được liên kết tài khoản trước đó.`);
          }

          // 3. Hash mật khẩu (cache để tăng tốc xử lý cho danh sách lớn)
          let passwordHash = cachedPasswordHashes.get(rawPassword);
          if (!passwordHash) {
            passwordHash = await bcrypt.hash(rawPassword, salt);
            cachedPasswordHashes.set(rawPassword, passwordHash);
          }

          // 4. Tạo User
          const [userRes] = await connection.execute(
            'INSERT INTO users (username, password_hash, role) VALUES (?, ?, "student")',
            [username, passwordHash]
          );
          const userId = userRes.insertId;

          // 5. Cập nhật hoặc Thêm mới sinh_vien
          if (existSv.length > 0) {
            await connection.execute(
              'UPDATE sinh_vien SET user_id = ?, lop_id = ?, email = COALESCE(?, email) WHERE id = ?',
              [userId, lopId, email, existSv[0].id]
            );
          } else {
            await connection.execute(
              'INSERT INTO sinh_vien (user_id, ma_sv, ho_ten, ngay_sinh, gioi_tinh, email, lop_id) VALUES (?, ?, ?, ?, ?, ?, ?)',
              [userId, ma_sv, ho_ten, ngaySinh, gioiTinh, email, lopId]
            );
          }

          await connection.commit();
          successList.push({
            row: rowIdx,
            ma_sv,
            ho_ten,
            username,
            password: rawPassword,
            ten_lop: targetClass.ten_lop,
            ma_lop: targetClass.ma_lop
          });
        } catch (err) {
          await connection.rollback();
          failedList.push({
            row: rowIdx,
            ma_sv,
            ho_ten,
            reason: err.message
          });
        } finally {
          connection.release();
        }
      }

      return res.status(200).json({
        success: true,
        message: `Cấp tài khoản hoàn tất: ${successList.length} thành công, ${failedList.length} thất bại.`,
        summary: {
          total: students.length,
          successCount: successList.length,
          failedCount: failedList.length
        },
        successList,
        failedList
      });
    } catch (error) {
      return res.status(500).json({ success: false, message: 'Lỗi cấp tài khoản hàng loạt: ' + error.message });
    }
  },

  async toggleUserActive(req, res) {
    try {
      const { id } = req.params;
      const [rows] = await pool.execute('SELECT is_active FROM users WHERE id = ?', [id]);
      if (rows.length === 0) return res.status(404).json({ success: false, message: 'User không tồn tại.' });

      const newStatus = !rows[0].is_active;
      await pool.execute('UPDATE users SET is_active = ? WHERE id = ?', [newStatus, id]);

      return res.status(200).json({
        success: true,
        message: `Đã ${newStatus ? 'mở khóa' : 'khóa'} tài khoản thành công!`,
        is_active: newStatus
      });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  // --- Quản lý Giảng viên ---
  async getAllTeachers(req, res) {
    try {
      const query = `
        SELECT 
          gv.id, gv.user_id, gv.ma_gv, gv.ho_ten, gv.email, gv.khoa_id, gv.avatar_url, 
          gv.face_embedding, gv.face_updated_at, gv.is_active,
          (gv.face_embedding IS NOT NULL) AS has_face_registered,
          k.ten_khoa, k.ma_khoa, u.username
        FROM \`tk_khoa_&_giang_vien\` gv
        LEFT JOIN users u ON gv.user_id = u.id AND u.is_deleted = FALSE
        LEFT JOIN khoa k ON gv.khoa_id = k.id
        WHERE gv.is_deleted = FALSE
        ORDER BY gv.id DESC
      `;
      const [teachers] = await pool.query(query);
      return res.status(200).json({ success: true, data: teachers });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  async createTeacher(req, res) {
    try {
      const { ma_gv, ho_ten, email, khoa_id } = req.body;

      if (!ma_gv || !ho_ten || !email || !khoa_id) {
        return res.status(400).json({ success: false, message: 'Vui lòng điền đủ các trường: Mã GV, Họ tên, Email, Khoa.' });
      }

      // Kiểm tra trùng ma_gv
      const [existGv] = await pool.execute(
        'SELECT id FROM \`tk_khoa_&_giang_vien\` WHERE ma_gv = ? AND is_deleted = FALSE',
        [ma_gv.trim()]
      );
      if (existGv.length > 0) {
        return res.status(400).json({ success: false, message: `Mã giảng viên "${ma_gv}" đã tồn tại.` });
      }

      // Kiểm tra trùng email
      const [existEmail] = await pool.execute(
        'SELECT id FROM \`tk_khoa_&_giang_vien\` WHERE email = ? AND is_deleted = FALSE',
        [email.trim()]
      );
      if (existEmail.length > 0) {
        return res.status(400).json({ success: false, message: `Email "${email}" đã được sử dụng.` });
      }

      // Tạo hồ sơ giảng viên (chưa gán tài khoản)
      const [gvRes] = await pool.execute(
        'INSERT INTO \`tk_khoa_&_giang_vien\` (user_id, ma_gv, ho_ten, email, khoa_id, chuc_vu) VALUES (NULL, ?, ?, ?, ?, \'GiangVien\')',
        [ma_gv.trim(), ho_ten.trim(), email.trim(), khoa_id]
      );

      return res.status(201).json({
        success: true,
        message: 'Thêm hồ sơ giảng viên thành công! Tài khoản hệ thống có thể được cấp tại mục Quản lý Tài khoản.',
        data: { id: gvRes.insertId, ma_gv, ho_ten, email }
      });
    } catch (error) {
      return res.status(500).json({ success: false, message: 'Lỗi tạo giảng viên: ' + error.message });
    }
  },

  // --- Quản lý Sinh viên ---
  async getAllStudents(req, res) {
    try {
      const query = `
        SELECT 
          sv.id, sv.user_id, sv.ma_sv, sv.ho_ten, sv.ngay_sinh, sv.gioi_tinh, sv.email, 
          sv.lop_id, sv.avatar_url, sv.face_embedding, sv.face_updated_at, sv.is_active,
          (sv.face_embedding IS NOT NULL) AS has_face_registered,
          l.ten_lop, l.ma_lop, l.khoa_hoc, l.khoa_id, k.ten_khoa, k.ma_khoa, u.username
        FROM sinh_vien sv
        LEFT JOIN users u ON sv.user_id = u.id AND u.is_deleted = FALSE
        LEFT JOIN lop l ON sv.lop_id = l.id
        LEFT JOIN khoa k ON l.khoa_id = k.id
        WHERE sv.is_deleted = FALSE
        ORDER BY sv.id DESC
      `;
      const [students] = await pool.query(query);
      return res.status(200).json({ success: true, data: students });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },

  async createStudent(req, res) {
    try {
      const { ma_sv, ho_ten, ngay_sinh, gioi_tinh, email, lop_id } = req.body;

      if (!ma_sv || !ho_ten || !ngay_sinh || !gioi_tinh || !email || !lop_id) {
        return res.status(400).json({ success: false, message: 'Vui lòng điền đủ các thông tin: Mã SV, Họ tên, Ngày sinh, Giới tính, Email, Lớp.' });
      }

      // Kiểm tra trùng ma_sv
      const [existSv] = await pool.execute(
        'SELECT id FROM sinh_vien WHERE ma_sv = ? AND is_deleted = FALSE',
        [ma_sv.trim()]
      );
      if (existSv.length > 0) {
        return res.status(400).json({ success: false, message: `Mã sinh viên "${ma_sv}" đã tồn tại.` });
      }

      // Kiểm tra trùng email
      const [existEmail] = await pool.execute(
        'SELECT id FROM sinh_vien WHERE email = ? AND is_deleted = FALSE',
        [email.trim()]
      );
      if (existEmail.length > 0) {
        return res.status(400).json({ success: false, message: `Email "${email}" đã được sử dụng.` });
      }

      // Tạo sinh_vien (chưa gán tài khoản, user_id = NULL)
      const [svRes] = await pool.execute(
        'INSERT INTO sinh_vien (user_id, ma_sv, ho_ten, ngay_sinh, gioi_tinh, email, lop_id) VALUES (NULL, ?, ?, ?, ?, ?, ?)',
        [ma_sv.trim(), ho_ten.trim(), ngay_sinh, gioi_tinh, email.trim(), lop_id]
      );

      return res.status(201).json({
        success: true,
        message: 'Thêm thông tin sinh viên thành công! Tài khoản hệ thống có thể được cấp tại mục Quản lý Tài khoản.',
        data: { id: svRes.insertId, ma_sv, ho_ten, email }
      });
    } catch (error) {
      return res.status(500).json({ success: false, message: 'Lỗi tạo sinh viên: ' + error.message });
    }
  },

  // --- CẬP NHẬT & XÓA USER (TÀI KHOẢN) ---
  async updateUser(req, res) {
    try {
      const { id } = req.params;
      const { role, is_active, password } = req.body;
      
      const updates = [];
      const values = [];

      if (role) {
        updates.push('role = ?');
        values.push(role);
      }
      if (typeof is_active !== 'undefined') {
        updates.push('is_active = ?');
        values.push(is_active ? 1 : 0);
      }
      if (password && password.trim() !== '') {
        const salt = await bcrypt.genSalt(10);
        const hash = await bcrypt.hash(password.trim(), salt);
        updates.push('password_hash = ?');
        values.push(hash);
      }

      if (updates.length === 0) {
        return res.status(400).json({ success: false, message: 'Không có thông tin nào để cập nhật.' });
      }

      values.push(id);
      await pool.execute(`UPDATE users SET ${updates.join(', ')} WHERE id = ?`, values);

      return res.status(200).json({ success: true, message: 'Cập nhật tài khoản thành công!' });
    } catch (error) {
      return res.status(500).json({ success: false, message: 'Lỗi cập nhật tài khoản: ' + error.message });
    }
  },

  async deleteUser(req, res) {
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      const { id } = req.params;

      // Soft delete user
      await connection.execute('UPDATE users SET is_deleted = TRUE, is_active = FALSE WHERE id = ?', [id]);
      // Soft delete related tk_khoa_&_giang_vien or sinh_vien
      await connection.execute('UPDATE \`tk_khoa_&_giang_vien\` SET is_deleted = TRUE, is_active = FALSE WHERE user_id = ?', [id]);
      await connection.execute('UPDATE sinh_vien SET is_deleted = TRUE, is_active = FALSE WHERE user_id = ?', [id]);

      await connection.commit();
      return res.status(200).json({ success: true, message: 'Xóa tài khoản thành công!' });
    } catch (error) {
      await connection.rollback();
      return res.status(500).json({ success: false, message: 'Lỗi xóa tài khoản: ' + error.message });
    } finally {
      connection.release();
    }
  },

  // --- CẬP NHẬT & XÓA GIẢNG VIÊN ---
  async updateTeacher(req, res) {
    try {
      const { id } = req.params;
      const { ho_ten, email, khoa_id, is_active } = req.body;

      if (!ho_ten || !email || !khoa_id) {
        return res.status(400).json({ success: false, message: 'Vui lòng điền đủ họ tên, email và khoa.' });
      }

      await pool.execute(
        'UPDATE \`tk_khoa_&_giang_vien\` SET ho_ten = ?, email = ?, khoa_id = ?, is_active = ? WHERE id = ?',
        [ho_ten, email, khoa_id, typeof is_active !== 'undefined' ? (is_active ? 1 : 0) : 1, id]
      );

      return res.status(200).json({ success: true, message: 'Cập nhật thông tin giảng viên thành công!' });
    } catch (error) {
      return res.status(500).json({ success: false, message: 'Lỗi cập nhật giảng viên: ' + error.message });
    }
  },

  async deleteTeacher(req, res) {
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      const { id } = req.params;

      // Tìm user_id của giảng viên
      const [rows] = await connection.execute('SELECT user_id FROM \`tk_khoa_&_giang_vien\` WHERE id = ?', [id]);
      if (rows.length === 0) {
        return res.status(404).json({ success: false, message: 'Không tìm thấy giảng viên.' });
      }
      const userId = rows[0].user_id;

      await connection.execute('UPDATE \`tk_khoa_&_giang_vien\` SET is_deleted = TRUE, is_active = FALSE WHERE id = ?', [id]);
      if (userId) {
        await connection.execute('UPDATE users SET is_deleted = TRUE, is_active = FALSE WHERE id = ?', [userId]);
      }

      await connection.commit();
      return res.status(200).json({ success: true, message: 'Xóa hồ sơ giảng viên thành công!' });
    } catch (error) {
      await connection.rollback();
      return res.status(500).json({ success: false, message: 'Lỗi xóa giảng viên: ' + error.message });
    } finally {
      connection.release();
    }
  },

  // --- CẬP NHẬT & XÓA SINH VIÊN ---
  async updateStudent(req, res) {
    try {
      const { id } = req.params;
      const { ho_ten, ngay_sinh, gioi_tinh, email, lop_id, is_active } = req.body;

      if (!ho_ten || !ngay_sinh || !gioi_tinh || !email || !lop_id) {
        return res.status(400).json({ success: false, message: 'Vui lòng điền đủ thông tin sinh viên.' });
      }

      // Convert ngày sinh chuẩn format YYYY-MM-DD
      const formattedDate = new Date(ngay_sinh).toISOString().split('T')[0];

      await pool.execute(
        'UPDATE sinh_vien SET ho_ten = ?, ngay_sinh = ?, gioi_tinh = ?, email = ?, lop_id = ?, is_active = ? WHERE id = ?',
        [ho_ten, formattedDate, gioi_tinh, email, lop_id, typeof is_active !== 'undefined' ? (is_active ? 1 : 0) : 1, id]
      );

      return res.status(200).json({ success: true, message: 'Cập nhật thông tin sinh viên thành công!' });
    } catch (error) {
      return res.status(500).json({ success: false, message: 'Lỗi cập nhật sinh viên: ' + error.message });
    }
  },

  async deleteStudent(req, res) {
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      const { id } = req.params;

      const [rows] = await connection.execute('SELECT user_id FROM sinh_vien WHERE id = ?', [id]);
      if (rows.length === 0) {
        return res.status(404).json({ success: false, message: 'Không tìm thấy sinh viên.' });
      }
      const userId = rows[0].user_id;

      await connection.execute('UPDATE sinh_vien SET is_deleted = TRUE, is_active = FALSE WHERE id = ?', [id]);
      if (userId) {
        await connection.execute('UPDATE users SET is_deleted = TRUE, is_active = FALSE WHERE id = ?', [userId]);
      }

      await connection.commit();
      return res.status(200).json({ success: true, message: 'Xóa hồ sơ sinh viên thành công!' });
    } catch (error) {
      await connection.rollback();
      return res.status(500).json({ success: false, message: 'Lỗi xóa sinh viên: ' + error.message });
    } finally {
      connection.release();
    }
  },

  // --- ĐĂNG KÝ / XÓA KHUÔN MẶT CHO SINH VIÊN (ADMIN) ---
  async registerStudentFace(req, res) {
    try {
      const { id } = req.params;
      const [students] = await pool.execute('SELECT id, ma_sv, ho_ten FROM sinh_vien WHERE id = ? AND is_deleted = FALSE', [id]);
      if (students.length === 0) {
        return res.status(404).json({ success: false, message: 'Không tìm thấy hồ sơ sinh viên.' });
      }

      if (!req.file) {
        return res.status(400).json({ success: false, message: 'Vui lòng cung cấp file ảnh chân dung rõ nét.' });
      }

      const avatarRelativePath = `/uploads/avatars/${req.file.filename}`;
      const imagePath = req.file.path;

      // Trích xuất vector embedding bằng Face AI Service
      const aiResult = await faceAiService.extractEmbedding(imagePath, req.file.filename);
      if (!aiResult.success) {
        return res.status(400).json({
          success: false,
          message: aiResult.message || 'Không thể trích xuất đặc trưng khuôn mặt từ ảnh này. Vui lòng chụp/chọn ảnh góc nhìn rõ hơn.'
        });
      }

      // Đối soát chống trùng lặp khuôn mặt với toàn bộ người dùng khác trong hệ thống
      const dup = await findDuplicateFace(aiResult.embedding, Number(id), null);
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

      const embeddingJson = JSON.stringify(aiResult.embedding);
      await pool.execute(
        `UPDATE sinh_vien 
         SET face_embedding = ?, avatar_url = ?, face_updated_at = NOW() 
         WHERE id = ?`,
        [embeddingJson, avatarRelativePath, id]
      );

      // Tự động bắn thông báo FCM cho sinh viên
      try {
        fcmService.sendToStudents([id], {
          tieuDe: '✅ Mẫu sinh trắc học Face AI đã được duyệt',
          noiDung: 'Khuôn mặt của bạn đã được kiểm duyệt và tích hợp thành công. Bạn đã có thể sử dụng tính năng Điểm danh AI & Check-in phòng thi.',
          loaiThongBao: 'FACE_VERIFICATION',
          mucDoUuTien: 'URGENT',
          duongDanDieuHuong: '/student/checkin',
          duLieuPhu: { status: 'APPROVED', studentId: id }
        });
      } catch (errNoti) {
        console.warn('FCM notify student face error:', errNoti.message);
      }

      return res.status(200).json({
        success: true,
        message: `Đăng ký dữ liệu khuôn mặt cho sinh viên ${students[0].ho_ten} (${students[0].ma_sv}) thành công!`,
        data: {
          face_embedding: aiResult.embedding,
          quality: aiResult.quality,
          face_updated_at: new Date()
        }
      });
    } catch (error) {
      console.error('[userController.registerStudentFace]', error);
      return res.status(500).json({ success: false, message: 'Lỗi đăng ký khuôn mặt: ' + error.message });
    }
  },

  async deleteStudentFace(req, res) {
    try {
      const { id } = req.params;
      const [students] = await pool.execute('SELECT user_id, ho_ten, ma_sv FROM sinh_vien WHERE id = ?', [id]);

      await pool.execute(
        'UPDATE sinh_vien SET face_embedding = NULL, face_updated_at = NULL WHERE id = ?',
        [id]
      );

      // Bắn thông báo FCM yêu cầu cập nhật lại khuôn mặt
      if (students.length > 0 && students[0].user_id) {
        try {
          fcmService.sendToStudents([id], {
            tieuDe: '⚠️ Hồ sơ khuôn mặt Face AI cần được cấp lại',
            noiDung: `Hồ sơ sinh trắc học của sinh viên ${students[0].ho_ten} (${students[0].ma_sv}) đã được đặt lại. Vui lòng liên hệ Quản trị viên / Phòng Đào tạo để chụp và đăng ký lại khuôn mặt mẫu.`,
            loaiThongBao: 'FACE_VERIFICATION',
            mucDoUuTien: 'URGENT',
            duongDanDieuHuong: '/student',
            duLieuPhu: { status: 'RESET', studentId: id }
          });
        } catch (e) {
          console.warn('FCM notify reset face error:', e.message);
        }
      }

      return res.status(200).json({ success: true, message: 'Đã xóa dữ liệu khuôn mặt mẫu của sinh viên thành công!' });
    } catch (error) {
      return res.status(500).json({ success: false, message: 'Lỗi xóa dữ liệu khuôn mặt: ' + error.message });
    }
  },

  // --- ĐĂNG KÝ / XÓA KHUÔN MẶT CHO GIẢNG VIÊN (ADMIN) ---
  async registerTeacherFace(req, res) {
    try {
      const { id } = req.params;
      const [teachers] = await pool.execute('SELECT id, ma_gv, ho_ten FROM \`tk_khoa_&_giang_vien\` WHERE id = ? AND is_deleted = FALSE', [id]);
      if (teachers.length === 0) {
        return res.status(404).json({ success: false, message: 'Không tìm thấy hồ sơ giảng viên.' });
      }

      if (!req.file) {
        return res.status(400).json({ success: false, message: 'Vui lòng cung cấp file ảnh chân dung rõ nét.' });
      }

      const avatarRelativePath = `/uploads/avatars/${req.file.filename}`;
      const imagePath = req.file.path;

      // Trích xuất vector embedding bằng Face AI Service
      const aiResult = await faceAiService.extractEmbedding(imagePath, req.file.filename);
      if (!aiResult.success) {
        return res.status(400).json({
          success: false,
          message: aiResult.message || 'Không thể trích xuất đặc trưng khuôn mặt từ ảnh này. Vui lòng chụp/chọn ảnh góc nhìn rõ hơn.'
        });
      }

      // Đối soát chống trùng lặp khuôn mặt với toàn bộ người dùng khác trong hệ thống
      const dup = await findDuplicateFace(aiResult.embedding, null, Number(id));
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

      const embeddingJson = JSON.stringify(aiResult.embedding);
      await pool.execute(
        `UPDATE \`tk_khoa_&_giang_vien\` 
         SET face_embedding = ?, avatar_url = ?, face_updated_at = NOW() 
         WHERE id = ?`,
        [embeddingJson, avatarRelativePath, id]
      );

      // Tự động bắn thông báo FCM cho giảng viên
      try {
        fcmService.sendToTeachers([id], {
          tieuDe: '✅ Mẫu sinh trắc học Face AI giảng viên đã cập nhật',
          noiDung: 'Khuôn mặt của Thầy/Cô đã được cập nhật thành công vào hệ thống SmartEdu.',
          loaiThongBao: 'FACE_VERIFICATION',
          mucDoUuTien: 'NORMAL',
          duongDanDieuHuong: '/teacher/schedule',
          duLieuPhu: { status: 'APPROVED', teacherId: id }
        });
      } catch (errNoti) {
        console.warn('FCM notify teacher face error:', errNoti.message);
      }

      return res.status(200).json({
        success: true,
        message: `Đăng ký dữ liệu khuôn mặt cho giảng viên ${teachers[0].ho_ten} (${teachers[0].ma_gv}) thành công!`,
        data: {
          face_embedding: aiResult.embedding,
          quality: aiResult.quality,
          face_updated_at: new Date()
        }
      });
    } catch (error) {
      console.error('[userController.registerTeacherFace]', error);
      return res.status(500).json({ success: false, message: 'Lỗi đăng ký khuôn mặt giảng viên: ' + error.message });
    }
  },

  // --- KIỂM TRA ĐỐI SOÁT TRÙNG LẶP KHUÔN MẶT KHI ĐĂNG KÝ (BƯỚC 1 / CHÍNH DIỆN) ---
  async checkDuplicateFace(req, res) {
    try {
      const file = req.file;
      if (!file) {
        return res.status(400).json({ success: false, message: 'Vui lòng cung cấp file ảnh chụp khuôn mặt.' });
      }

      const { target_type, target_id } = req.body;
      const excludeStudentId = target_type === 'student' && target_id ? Number(target_id) : null;
      const excludeTeacherId = target_type === 'teacher' && target_id ? Number(target_id) : null;

      // 1. Trích xuất vector đặc trưng bằng Face AI
      const aiResult = await faceAiService.extractEmbedding(file.path, file.filename);
      if (!aiResult.success || !aiResult.embedding || !Array.isArray(aiResult.embedding)) {
        return res.status(400).json({
          success: false,
          message: aiResult.message || 'Không thể trích xuất đặc trưng khuôn mặt từ ảnh này. Vui lòng căn chỉnh lại góc máy.'
        });
      }

      // 2. Đối soát trùng lặp khuôn mặt
      const dup = await findDuplicateFace(aiResult.embedding, excludeStudentId, excludeTeacherId);
      if (dup.isDuplicate) {
        return res.status(409).json({
          success: false,
          isDuplicate: true,
          code: 'FACE_ALREADY_EXISTS',
          matchedUser: dup.matchedUser,
          similarity: dup.similarity,
          threshold: dup.threshold,
          message: `Dữ liệu vector khuôn mặt đã tồn tại trên hệ thống! Khuôn mặt này trùng khớp với ${dup.matchedUser.roleLabel}: ${dup.matchedUser.ho_ten} (${dup.matchedUser.user_code}) với độ tương đồng ${dup.similarity}%. Mỗi khuôn mặt chỉ được liên kết với một tài khoản duy nhất!`
        });
      }

      return res.status(200).json({
        success: true,
        isDuplicate: false,
        similarity: dup.similarity,
        message: 'Khuôn mặt hợp lệ, chưa từng đăng ký trên hệ thống.'
      });
    } catch (error) {
      console.error('[userController.checkDuplicateFace]', error);
      return res.status(500).json({ success: false, message: 'Lỗi kiểm tra đối soát khuôn mặt: ' + error.message });
    }
  },

  async deleteTeacherFace(req, res) {
    try {
      const { id } = req.params;
      await pool.execute(
        'UPDATE \`tk_khoa_&_giang_vien\` SET face_embedding = NULL, face_updated_at = NULL WHERE id = ?',
        [id]
      );
      return res.status(200).json({ success: true, message: 'Đã xóa dữ liệu khuôn mặt mẫu của giảng viên thành công!' });
    } catch (error) {
      return res.status(500).json({ success: false, message: 'Lỗi xóa dữ liệu khuôn mặt: ' + error.message });
    }
  }
};

module.exports = userController;
