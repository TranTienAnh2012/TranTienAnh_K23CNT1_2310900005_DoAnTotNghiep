/**
 * CONTROLLER: HỌC TRỰC TUYẾN (E-LEARNING) & BÀI TẬP / KIỂM TRA AI PROCTORING
 * Kiến trúc Polyglot Persistence (MySQL ACID + MongoDB High-Write) & Pragmatic SOLID:
 *  - Domain Logic: src/domain/proctoringPolicy.js
 *  - MySQL Repository: src/repositories/onlineAssessmentRepository.js
 *  - MongoDB Models: src/models/onlineAssessmentModels.js
 *  - Face AI Gateway: src/services/faceAiService.js
 */

const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const { pool } = require('../../config/db');
const { connectMongo } = require('../../config/mongo');
const faceAiService = require('../../services/faceAiService');
const fcmService = require('../../services/fcmService');
const {
  MAX_QUESTIONS,
  parseQuestionsInput,
  buildExcelTemplateBuffer
} = require('../../services/questionImportService');
const {
  evaluateProctorEvent,
  autoGradeAttempt,
  stripAnswersForStudent
} = require('../../domain/proctoringPolicy');
const {
  ensureOnlineAssessmentTables,
  verifyTeacherOwnsLhp,
  verifyStudentEnrolledInLhp,
  syncAssignmentScoresToGradebook
} = require('../../repositories/onlineAssessmentRepository');
const {
  OnlineQuizQuestionSet,
  AttemptDraft,
  ProctorEventLog,
  OnlineLesson,
  LessonProgress
} = require('../../models/onlineAssessmentModels');

const proctoringUploadDir = path.resolve(__dirname, '../../uploads/proctoring');

function ensureProctoringUploadDir() {
  if (!fs.existsSync(proctoringUploadDir)) {
    fs.mkdirSync(proctoringUploadDir, { recursive: true });
  }
}

async function ensureReady() {
  await ensureOnlineAssessmentTables();
  if (mongoose.connection.readyState !== 1) {
    try {
      await connectMongo();
    } catch (err) {
      const e = new Error(
        'Cơ sở dữ liệu MongoDB đang ngoại tuyến. Vui lòng khởi động dịch vụ MongoDB để sử dụng tính năng Học & Kiểm tra trực tuyến.'
      );
      e.status = 503;
      throw e;
    }
  }
}

function getTeacherId(req) {
  return req.user?.teacherProfile?.id || null;
}

function getStudentId(req) {
  return req.user?.studentProfile?.id || null;
}

function parseEmbedding(raw) {
  let val = raw;
  while (typeof val === 'string') {
    try {
      val = JSON.parse(val);
    } catch {
      break;
    }
  }
  return Array.isArray(val) && val.length > 0 ? val : null;
}

function saveEvidenceBuffer(file, attemptId, eventType) {
  if (!file || !file.buffer) return null;
  ensureProctoringUploadDir();
  const safeType = String(eventType || 'EVENT').replace(/[^A-Z0-9_]/gi, '').slice(0, 24);
  const filename = `proctor_a${attemptId}_${safeType}_${Date.now()}.jpg`;
  const fullPath = path.join(proctoringUploadDir, filename);
  fs.writeFileSync(fullPath, file.buffer);
  return `/uploads/proctoring/${filename}`;
}

function sanitizeQuestions(rawQuestions = []) {
  if (!Array.isArray(rawQuestions)) return [];
  return rawQuestions
    .filter((q) => q && String(q.content || '').trim() !== '')
    .map((q, idx) => {
      const type = ['SingleChoice', 'MultipleChoice', 'Essay'].includes(q.type)
        ? q.type
        : 'SingleChoice';
      const question_id = String(q.question_id || `q_${idx + 1}_${Date.now().toString(36)}`).trim();
      const options =
        type === 'Essay'
          ? []
          : (Array.isArray(q.options) ? q.options : [])
              .filter((o) => o && String(o.text || '').trim() !== '')
              .map((o, oIdx) => ({
                key: String(o.key || String.fromCharCode(65 + oIdx)).trim().toUpperCase(),
                text: String(o.text || '').trim()
              }));
      const correct_answers =
        type === 'Essay'
          ? []
          : (Array.isArray(q.correct_answers)
              ? q.correct_answers
              : q.correct_answers
              ? [q.correct_answers]
              : []
            )
              .map((x) => String(x).trim().toUpperCase())
              .filter(Boolean);

      return {
        question_id,
        type,
        content: String(q.content).trim(),
        options,
        correct_answers,
        points: Math.max(0.25, Number(q.points) || 1),
        explanation: String(q.explanation || '').trim(),
        order: idx + 1
      };
    });
}

function inferAssignmentType(questions = [], fallback = 'TracNghiem') {
  if (!questions.length) return fallback;
  const hasEssay = questions.some((q) => q.type === 'Essay');
  const hasChoice = questions.some((q) => q.type !== 'Essay');
  if (hasEssay && hasChoice) return 'HonHop';
  if (hasEssay) return 'TuLuan';
  return 'TracNghiem';
}

function toMysqlDatetime(input) {
  if (!input) return null;
  const d = new Date(input);
  if (Number.isNaN(d.getTime())) return null;
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

async function verifyStudentFaceBuffer(studentId, fileBuffer) {
  const [svRows] = await pool.execute(
    'SELECT id, ma_sv, ho_ten, face_embedding FROM sinh_vien WHERE id = ? AND is_deleted = FALSE LIMIT 1',
    [studentId]
  );
  if (svRows.length === 0) {
    return { ok: false, status: 404, code: 'STUDENT_NOT_FOUND', message: 'Không tìm thấy hồ sơ sinh viên.' };
  }
  const embedding = parseEmbedding(svRows[0].face_embedding);
  if (!embedding) {
    return {
      ok: false,
      status: 400,
      code: 'NO_FACE_REGISTERED',
      message:
        'Bạn chưa đăng ký dữ liệu khuôn mặt Face AI. Vui lòng liên hệ Quản trị viên để đăng ký khuôn mặt trước khi tham gia bài học/kiểm tra có giám sát Face AI.'
    };
  }
  if (!fileBuffer) {
    return {
      ok: false,
      status: 400,
      code: 'MISSING_FRAME',
      message: 'Thiếu ảnh khuôn mặt từ Camera để xác thực Face AI.'
    };
  }

  const verifyRes = await faceAiService.verifyFace(fileBuffer, embedding, `sv_${studentId}.jpg`);
  return {
    ok: Boolean(verifyRes.success && verifyRes.isMatch),
    serviceAvailable: Boolean(verifyRes.success),
    similarity: Number(verifyRes.similarity || 0),
    threshold: Number(verifyRes.threshold || 0.45),
    message: verifyRes.message || 'Xác thực khuôn mặt thất bại'
  };
}

/**
 * Hoàn tất & chấm điểm tự động cho 1 lượt làm bài (dùng chung cho nộp bài chủ động và AutoSubmit khi vượt ngưỡng vi phạm)
 */
async function finalizeAttempt({ attempt, assignment, submittedAnswers = null, finalStatusOverride = null }) {
  const draft = await AttemptDraft.findOne({ mysql_attempt_id: attempt.id }).lean();
  const mergedAnswers = {
    ...(draft?.answers || {}),
    ...(submittedAnswers && typeof submittedAnswers === 'object' ? submittedAnswers : {})
  };

  const qSet = await OnlineQuizQuestionSet.findOne({ mysql_assignment_id: assignment.id }).lean();
  const questions = qSet?.questions || [];
  const gradeResult = autoGradeAttempt(questions, mergedAnswers, Number(assignment.tong_diem) || 10);

  let nextStatus = finalStatusOverride;
  if (!nextStatus) {
    nextStatus = gradeResult.hasEssay ? 'DaNop' : 'DaCham';
  }

  await pool.execute(
    `UPDATE bai_lam_sinh_vien
     SET thoi_gian_nop = NOW(),
         cau_tra_loi_json = ?,
         diem_trac_nghiem = ?,
         tong_diem = ?,
         trang_thai = ?
     WHERE id = ?`,
    [
      JSON.stringify(mergedAnswers),
      gradeResult.objectiveScore,
      gradeResult.hasEssay ? null : gradeResult.objectiveScore,
      nextStatus,
      attempt.id
    ]
  );

  await AttemptDraft.deleteOne({ mysql_attempt_id: attempt.id }).catch(() => {});

  return {
    mergedAnswers,
    gradeResult,
    trang_thai: nextStatus,
    questions
  };
}

function handleError(res, err, fallbackMsg) {
  console.error('[OnlineLearningController]', err);
  return res.status(err.status || 500).json({
    success: false,
    message: err.message || fallbackMsg
  });
}

// ============================================================================
// PHẦN 1: GIẢNG VIÊN (TEACHER) — QUẢN LÝ BÀI TẬP / KIỂM TRA AI PROCTORING
// ============================================================================

exports.teacherGetAssignments = async (req, res) => {
  try {
    await ensureReady();
    const teacherId = getTeacherId(req);
    if (!teacherId) return res.status(403).json({ success: false, message: 'Không xác định được hồ sơ giảng viên.' });

    const { lop_hoc_phan_id } = req.query;
    const params = [teacherId];
    let filterSql = '';
    if (lop_hoc_phan_id) {
      filterSql = ' AND bt.lop_hoc_phan_id = ?';
      params.push(Number(lop_hoc_phan_id));
    }

    const [rows] = await pool.execute(
      `SELECT bt.*,
              lhp.ma_lhp, lhp.ten_lhp,
              mh.ma_mon, mh.ten_mon,
              hk.ten_hoc_ky, hk.nam_hoc,
              (SELECT COUNT(*) FROM dang_ky_hoc_phan dk WHERE dk.lop_hoc_phan_id = bt.lop_hoc_phan_id) AS si_so_lop,
              COUNT(bl.id) AS tong_luot_lam,
              SUM(CASE WHEN bl.trang_thai IN ('DaNop', 'DaCham', 'BiDinhChi') THEN 1 ELSE 0 END) AS da_nop,
              SUM(CASE WHEN bl.trang_thai = 'DaNop' THEN 1 ELSE 0 END) AS cho_cham_tu_luan,
              SUM(CASE WHEN bl.so_vi_pham > 0 OR bl.integrity_score < 80 THEN 1 ELSE 0 END) AS co_vi_pham,
              SUM(CASE WHEN bl.trang_thai = 'BiDinhChi' THEN 1 ELSE 0 END) AS bi_dinh_chi,
              ROUND(AVG(CASE WHEN bl.tong_diem IS NOT NULL THEN bl.tong_diem END), 2) AS diem_trung_binh
       FROM bai_tap_kiem_tra bt
       JOIN lop_hoc_phan lhp ON bt.lop_hoc_phan_id = lhp.id
       JOIN mon_hoc mh ON lhp.mon_hoc_id = mh.id
       JOIN hoc_ky hk ON lhp.hoc_ky_id = hk.id
       LEFT JOIN bai_lam_sinh_vien bl ON bl.bai_tap_id = bt.id
       WHERE bt.giang_vien_id = ? AND bt.is_deleted = 0 ${filterSql}
       GROUP BY bt.id
       ORDER BY bt.created_at DESC`,
      params
    );

    const ids = rows.map((r) => r.id);
    const qSets = ids.length
      ? await OnlineQuizQuestionSet.find({ mysql_assignment_id: { $in: ids } }, { mysql_assignment_id: 1, questions: 1 }).lean()
      : [];
    const qCountMap = new Map(qSets.map((s) => [s.mysql_assignment_id, s.questions?.length || 0]));

    const data = rows.map((r) => ({
      ...r,
      so_cau_hoi: qCountMap.get(r.id) || 0
    }));

    return res.json({ success: true, data });
  } catch (err) {
    return handleError(res, err, 'Lỗi tải danh sách bài tập/kiểm tra trực tuyến.');
  }
};

exports.teacherGetAssignmentDetail = async (req, res) => {
  try {
    await ensureReady();
    const teacherId = getTeacherId(req);
    const assignmentId = Number(req.params.id);

    const [rows] = await pool.execute(
      `SELECT bt.*, lhp.ma_lhp, lhp.ten_lhp, mh.ma_mon, mh.ten_mon
       FROM bai_tap_kiem_tra bt
       JOIN lop_hoc_phan lhp ON bt.lop_hoc_phan_id = lhp.id
       JOIN mon_hoc mh ON lhp.mon_hoc_id = mh.id
       WHERE bt.id = ? AND bt.giang_vien_id = ? AND bt.is_deleted = 0
       LIMIT 1`,
      [assignmentId, teacherId]
    );
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy bài tập/kiểm tra.' });
    }

    const qSet = await OnlineQuizQuestionSet.findOne({ mysql_assignment_id: assignmentId }).lean();
    return res.json({
      success: true,
      data: {
        ...rows[0],
        questions: qSet?.questions || []
      }
    });
  } catch (err) {
    return handleError(res, err, 'Lỗi tải chi tiết bài tập.');
  }
};

exports.teacherCreateAssignment = async (req, res) => {
  try {
    await ensureReady();
    const teacherId = getTeacherId(req);
    if (!teacherId) return res.status(403).json({ success: false, message: 'Không xác định được hồ sơ giảng viên.' });

    const {
      lop_hoc_phan_id,
      tieu_de,
      mo_ta = '',
      loai_bai,
      hang_muc_diem = 'GiuaKy',
      thoi_luong_phut = 30,
      thoi_gian_mo = null,
      thoi_gian_dong = null,
      so_lan_lam_toi_da = 1,
      che_do_face_ai = 'FullProctoring',
      che_do_xu_ly_vi_pham = 'FlagForReview',
      gioi_han_vi_pham = 5,
      xao_tron_cau_hoi = 1,
      cho_xem_dap_an = 1,
      tong_diem = 10,
      trang_thai = 'DaMo',
      questions = [],
      gui_thong_bao = true
    } = req.body || {};

    if (!lop_hoc_phan_id || !String(tieu_de || '').trim()) {
      return res.status(400).json({ success: false, message: 'Vui lòng chọn Lớp học phần và nhập tiêu đề bài tập/kiểm tra.' });
    }

    const lhp = await verifyTeacherOwnsLhp(teacherId, Number(lop_hoc_phan_id));
    if (!lhp) {
      return res.status(403).json({ success: false, message: 'Bạn không phụ trách lớp học phần này.' });
    }

    const cleanQuestions = sanitizeQuestions(questions);
    if (cleanQuestions.length === 0) {
      return res.status(400).json({ success: false, message: 'Vui lòng thêm ít nhất 1 câu hỏi cho bài tập/kiểm tra.' });
    }
    if (cleanQuestions.length > MAX_QUESTIONS) {
      return res.status(400).json({
        success: false,
        message: `Số lượng câu hỏi vượt giới hạn tối đa ${MAX_QUESTIONS} câu (hiện có ${cleanQuestions.length} câu).`
      });
    }

    const resolvedType = inferAssignmentType(cleanQuestions, loai_bai || 'TracNghiem');

    const [insertRes] = await pool.execute(
      `INSERT INTO bai_tap_kiem_tra
       (lop_hoc_phan_id, giang_vien_id, tieu_de, mo_ta, loai_bai, hang_muc_diem,
        thoi_luong_phut, thoi_gian_mo, thoi_gian_dong, so_lan_lam_toi_da,
        che_do_face_ai, che_do_xu_ly_vi_pham, gioi_han_vi_pham,
        xao_tron_cau_hoi, cho_xem_dap_an, tong_diem, trang_thai)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        Number(lop_hoc_phan_id),
        teacherId,
        String(tieu_de).trim(),
        String(mo_ta || '').trim(),
        resolvedType,
        ['ChuyenCan', 'GiuaKy', 'Khac'].includes(hang_muc_diem) ? hang_muc_diem : 'GiuaKy',
        Math.max(1, Number(thoi_luong_phut) || 30),
        toMysqlDatetime(thoi_gian_mo),
        toMysqlDatetime(thoi_gian_dong),
        Math.max(1, Number(so_lan_lam_toi_da) || 1),
        ['Off', 'VerifyStart', 'FullProctoring'].includes(che_do_face_ai) ? che_do_face_ai : 'FullProctoring',
        ['FlagForReview', 'AutoSubmit'].includes(che_do_xu_ly_vi_pham) ? che_do_xu_ly_vi_pham : 'FlagForReview',
        Math.max(1, Number(gioi_han_vi_pham) || 5),
        xao_tron_cau_hoi ? 1 : 0,
        cho_xem_dap_an ? 1 : 0,
        Math.max(1, Number(tong_diem) || 10),
        ['Nhap', 'DaMo', 'DaDong'].includes(trang_thai) ? trang_thai : 'DaMo'
      ]
    );

    const assignmentId = insertRes.insertId;
    await OnlineQuizQuestionSet.findOneAndUpdate(
      { mysql_assignment_id: assignmentId },
      { mysql_assignment_id: assignmentId, questions: cleanQuestions },
      { upsert: true, returnDocument: 'after' }
    );

    if (trang_thai === 'DaMo' && gui_thong_bao !== false) {
      fcmService
        .sendToClassCourse(Number(lop_hoc_phan_id), {
          tieuDe: `Bài kiểm tra trực tuyến mới: ${String(tieu_de).trim()}`,
          noiDung: `Môn ${lhp.ten_mon} (${lhp.ma_lhp}) vừa mở bài tập/kiểm tra (${cleanQuestions.length} câu, ${thoi_luong_phut} phút).`,
          loaiThongBao: 'ONLINE_QUIZ',
          mucDoUuTien: 'HIGH',
          duongDanDieuHuong: '/student/online-learning',
          nguoiGuiId: req.user?.id || null
        })
        .catch(() => {});
    }

    return res.status(201).json({
      success: true,
      message: 'Tạo bài tập / kiểm tra trực tuyến thành công.',
      data: { id: assignmentId, so_cau_hoi: cleanQuestions.length }
    });
  } catch (err) {
    return handleError(res, err, 'Lỗi tạo bài tập/kiểm tra trực tuyến.');
  }
};

exports.teacherUpdateAssignment = async (req, res) => {
  try {
    await ensureReady();
    const teacherId = getTeacherId(req);
    const assignmentId = Number(req.params.id);

    const [existingRows] = await pool.execute(
      'SELECT * FROM bai_tap_kiem_tra WHERE id = ? AND giang_vien_id = ? AND is_deleted = 0 LIMIT 1',
      [assignmentId, teacherId]
    );
    if (existingRows.length === 0) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy bài tập thuộc quyền quản lý của bạn.' });
    }
    const existing = existingRows[0];

    const body = req.body || {};
    let resolvedType = existing.loai_bai;

    if (Array.isArray(body.questions)) {
      const cleanQuestions = sanitizeQuestions(body.questions);
      if (cleanQuestions.length === 0) {
        return res.status(400).json({ success: false, message: 'Đề bài cần có ít nhất 1 câu hỏi hợp lệ.' });
      }
      if (cleanQuestions.length > MAX_QUESTIONS) {
        return res.status(400).json({
          success: false,
          message: `Số lượng câu hỏi vượt giới hạn tối đa ${MAX_QUESTIONS} câu (hiện có ${cleanQuestions.length} câu).`
        });
      }
      resolvedType = inferAssignmentType(cleanQuestions, existing.loai_bai);
      await OnlineQuizQuestionSet.findOneAndUpdate(
        { mysql_assignment_id: assignmentId },
        { mysql_assignment_id: assignmentId, questions: cleanQuestions },
        { upsert: true, returnDocument: 'after' }
      );
    }

    await pool.execute(
      `UPDATE bai_tap_kiem_tra
       SET tieu_de = ?, mo_ta = ?, loai_bai = ?, hang_muc_diem = ?,
           thoi_luong_phut = ?, thoi_gian_mo = ?, thoi_gian_dong = ?,
           so_lan_lam_toi_da = ?, che_do_face_ai = ?, che_do_xu_ly_vi_pham = ?,
           gioi_han_vi_pham = ?, xao_tron_cau_hoi = ?, cho_xem_dap_an = ?,
           tong_diem = ?, trang_thai = ?
       WHERE id = ? AND giang_vien_id = ?`,
      [
        body.tieu_de !== undefined ? String(body.tieu_de).trim() : existing.tieu_de,
        body.mo_ta !== undefined ? String(body.mo_ta).trim() : existing.mo_ta,
        resolvedType,
        ['ChuyenCan', 'GiuaKy', 'Khac'].includes(body.hang_muc_diem) ? body.hang_muc_diem : existing.hang_muc_diem,
        body.thoi_luong_phut !== undefined ? Math.max(1, Number(body.thoi_luong_phut) || 30) : existing.thoi_luong_phut,
        body.thoi_gian_mo !== undefined ? toMysqlDatetime(body.thoi_gian_mo) : existing.thoi_gian_mo,
        body.thoi_gian_dong !== undefined ? toMysqlDatetime(body.thoi_gian_dong) : existing.thoi_gian_dong,
        body.so_lan_lam_toi_da !== undefined ? Math.max(1, Number(body.so_lan_lam_toi_da) || 1) : existing.so_lan_lam_toi_da,
        ['Off', 'VerifyStart', 'FullProctoring'].includes(body.che_do_face_ai) ? body.che_do_face_ai : existing.che_do_face_ai,
        ['FlagForReview', 'AutoSubmit'].includes(body.che_do_xu_ly_vi_pham)
          ? body.che_do_xu_ly_vi_pham
          : existing.che_do_xu_ly_vi_pham,
        body.gioi_han_vi_pham !== undefined ? Math.max(1, Number(body.gioi_han_vi_pham) || 5) : existing.gioi_han_vi_pham,
        body.xao_tron_cau_hoi !== undefined ? (body.xao_tron_cau_hoi ? 1 : 0) : existing.xao_tron_cau_hoi,
        body.cho_xem_dap_an !== undefined ? (body.cho_xem_dap_an ? 1 : 0) : existing.cho_xem_dap_an,
        body.tong_diem !== undefined ? Math.max(1, Number(body.tong_diem) || 10) : existing.tong_diem,
        ['Nhap', 'DaMo', 'DaDong'].includes(body.trang_thai) ? body.trang_thai : existing.trang_thai,
        assignmentId,
        teacherId
      ]
    );

    return res.json({ success: true, message: 'Cập nhật bài tập/kiểm tra thành công.' });
  } catch (err) {
    return handleError(res, err, 'Lỗi cập nhật bài tập/kiểm tra.');
  }
};

exports.teacherDeleteAssignment = async (req, res) => {
  try {
    await ensureReady();
    const teacherId = getTeacherId(req);
    const assignmentId = Number(req.params.id);

    const [r] = await pool.execute(
      'UPDATE bai_tap_kiem_tra SET is_deleted = 1 WHERE id = ? AND giang_vien_id = ?',
      [assignmentId, teacherId]
    );
    if (r.affectedRows === 0) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy bài tập để xóa.' });
    }
    return res.json({ success: true, message: 'Đã xóa bài tập/kiểm tra.' });
  } catch (err) {
    return handleError(res, err, 'Lỗi xóa bài tập.');
  }
};

exports.teacherGetSubmissions = async (req, res) => {
  try {
    await ensureReady();
    const teacherId = getTeacherId(req);
    const assignmentId = Number(req.params.id);

    const [btRows] = await pool.execute(
      `SELECT bt.*, lhp.ma_lhp, lhp.ten_lhp, mh.ma_mon, mh.ten_mon
       FROM bai_tap_kiem_tra bt
       JOIN lop_hoc_phan lhp ON bt.lop_hoc_phan_id = lhp.id
       JOIN mon_hoc mh ON lhp.mon_hoc_id = mh.id
       WHERE bt.id = ? AND bt.giang_vien_id = ? AND bt.is_deleted = 0
       LIMIT 1`,
      [assignmentId, teacherId]
    );
    if (btRows.length === 0) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy bài tập.' });
    }

    const [attempts] = await pool.execute(
      `SELECT bl.*, sv.ma_sv, sv.ho_ten, sv.avatar_url AS anh_dai_dien, lsh.ten_lop
       FROM bai_lam_sinh_vien bl
       JOIN sinh_vien sv ON bl.sinh_vien_id = sv.id
       LEFT JOIN lop lsh ON sv.lop_id = lsh.id
       WHERE bl.bai_tap_id = ?
       ORDER BY bl.so_vi_pham DESC, bl.integrity_score ASC, bl.updated_at DESC`,
      [assignmentId]
    );

    const [enrolledCountRows] = await pool.execute(
      'SELECT COUNT(*) AS total FROM dang_ky_hoc_phan WHERE lop_hoc_phan_id = ?',
      [btRows[0].lop_hoc_phan_id]
    );

    return res.json({
      success: true,
      data: {
        assignment: btRows[0],
        si_so_lop: enrolledCountRows[0]?.total || 0,
        submissions: attempts
      }
    });
  } catch (err) {
    return handleError(res, err, 'Lỗi tải danh sách bài nộp.');
  }
};

exports.teacherReviewAttempt = async (req, res) => {
  try {
    await ensureReady();
    const teacherId = getTeacherId(req);
    const attemptId = Number(req.params.attemptId);

    const [rows] = await pool.execute(
      `SELECT bl.*, bt.tieu_de, bt.tong_diem AS diem_toi_da, bt.che_do_face_ai,
              bt.che_do_xu_ly_vi_pham, bt.gioi_han_vi_pham, bt.hang_muc_diem,
              sv.ma_sv, sv.ho_ten, sv.avatar_url AS anh_dai_dien, lsh.ten_lop
       FROM bai_lam_sinh_vien bl
       JOIN bai_tap_kiem_tra bt ON bl.bai_tap_id = bt.id
       JOIN sinh_vien sv ON bl.sinh_vien_id = sv.id
       LEFT JOIN lop lsh ON sv.lop_id = lsh.id
       WHERE bl.id = ? AND bt.giang_vien_id = ?
       LIMIT 1`,
      [attemptId, teacherId]
    );
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy bài làm thuộc quyền quản lý của bạn.' });
    }
    const attempt = rows[0];

    let answers = {};
    if (attempt.cau_tra_loi_json) {
      try {
        answers = JSON.parse(attempt.cau_tra_loi_json);
      } catch {
        answers = {};
      }
    } else {
      const draft = await AttemptDraft.findOne({ mysql_attempt_id: attemptId }).lean();
      answers = draft?.answers || {};
    }

    const qSet = await OnlineQuizQuestionSet.findOne({ mysql_assignment_id: attempt.bai_tap_id }).lean();
    const questions = qSet?.questions || [];
    const grading = autoGradeAttempt(questions, answers, Number(attempt.diem_toi_da) || 10);

    const proctorLogs = await ProctorEventLog.find({ mysql_attempt_id: attemptId })
      .sort({ created_at: 1 })
      .lean();

    return res.json({
      success: true,
      data: {
        attempt,
        questions,
        answers,
        grading,
        proctor_logs: proctorLogs
      }
    });
  } catch (err) {
    return handleError(res, err, 'Lỗi tải chi tiết bài làm & nhật ký AI Proctoring.');
  }
};

exports.teacherGradeAttempt = async (req, res) => {
  try {
    await ensureReady();
    const teacherId = getTeacherId(req);
    const attemptId = Number(req.params.attemptId);

    const [rows] = await pool.execute(
      `SELECT bl.*, bt.tieu_de, bt.tong_diem AS diem_toi_da, sv.user_id AS student_user_id
       FROM bai_lam_sinh_vien bl
       JOIN bai_tap_kiem_tra bt ON bl.bai_tap_id = bt.id
       JOIN sinh_vien sv ON bl.sinh_vien_id = sv.id
       WHERE bl.id = ? AND bt.giang_vien_id = ?
       LIMIT 1`,
      [attemptId, teacherId]
    );
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy bài làm.' });
    }
    const attempt = rows[0];
    const maxScore = Number(attempt.diem_toi_da) || 10;

    const { diem_tu_luan, tong_diem, nhan_xet_giang_vien = '', trang_thai = 'DaCham' } = req.body || {};

    const essayScore =
      diem_tu_luan !== undefined && diem_tu_luan !== null && diem_tu_luan !== ''
        ? Math.max(0, Math.min(maxScore, Number(diem_tu_luan)))
        : attempt.diem_tu_luan;

    let finalTotal;
    if (tong_diem !== undefined && tong_diem !== null && tong_diem !== '') {
      finalTotal = Math.max(0, Math.min(maxScore, Number(tong_diem)));
    } else {
      const obj = Number(attempt.diem_trac_nghiem || 0);
      finalTotal = Math.max(0, Math.min(maxScore, Number((obj + Number(essayScore || 0)).toFixed(2))));
    }

    const nextStatus = ['DaNop', 'DaCham', 'BiDinhChi'].includes(trang_thai) ? trang_thai : 'DaCham';

    await pool.execute(
      `UPDATE bai_lam_sinh_vien
       SET diem_tu_luan = ?, tong_diem = ?, nhan_xet_giang_vien = ?, trang_thai = ?
       WHERE id = ?`,
      [essayScore, finalTotal, String(nhan_xet_giang_vien || '').trim(), nextStatus, attemptId]
    );

    if (attempt.student_user_id) {
      fcmService
        .sendNotification({
          userId: attempt.student_user_id,
          vaiTroNguoiNhan: 'student',
          tieuDe: `Đã có điểm bài kiểm tra: ${attempt.tieu_de}`,
          noiDung: `Giảng viên đã chấm điểm bài làm của bạn: ${finalTotal}/${maxScore} điểm.`,
          loaiThongBao: 'ONLINE_QUIZ_GRADED',
          duongDanDieuHuong: '/student/online-learning',
          nguoiGuiId: req.user?.id || null
        })
        .catch(() => {});
    }

    return res.json({
      success: true,
      message: 'Đã lưu điểm và nhận xét bài làm.',
      data: { diem_tu_luan: essayScore, tong_diem: finalTotal, trang_thai: nextStatus }
    });
  } catch (err) {
    return handleError(res, err, 'Lỗi chấm điểm bài làm.');
  }
};

exports.teacherParseQuestions = async (req, res) => {
  try {
    const teacherId = getTeacherId(req);
    if (!teacherId) return res.status(403).json({ success: false, message: 'Không xác định được hồ sơ giảng viên.' });

    const rawText = req.body?.raw_text || '';
    const maxQuestions = Math.max(1, Math.min(MAX_QUESTIONS, Number(req.body?.max_questions) || MAX_QUESTIONS));

    if (!req.file && !String(rawText).trim()) {
      return res.status(400).json({
        success: false,
        message: 'Vui lòng dán văn bản câu hỏi hoặc tải lên file Excel / PDF / Word / TXT.'
      });
    }

    const report = await parseQuestionsInput({
      file: req.file || null,
      rawText,
      maxQuestions
    });

    return res.json({
      success: true,
      message:
        report.questions.length > 0
          ? `Đã phân tích thành công ${report.questions.length} câu hỏi.`
          : 'Không tìm thấy câu hỏi hợp lệ nào trong nội dung cung cấp.',
      data: report
    });
  } catch (err) {
    return handleError(res, err, 'Lỗi phân tích tệp/văn bản câu hỏi.');
  }
};

exports.teacherDownloadQuestionTemplate = async (req, res) => {
  try {
    const buffer = buildExcelTemplateBuffer();
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename="Mau_Ngan_Hang_Cau_Hoi_SmartEdu.xlsx"');
    return res.send(buffer);
  } catch (err) {
    return handleError(res, err, 'Lỗi tạo file Excel mẫu.');
  }
};

exports.teacherSyncGrades = async (req, res) => {
  try {
    await ensureReady();
    const teacherId = getTeacherId(req);
    const assignmentId = Number(req.params.id);

    const result = await syncAssignmentScoresToGradebook(assignmentId, teacherId);
    const colLabel = result.targetColumn === 'diem_chuyen_can' ? 'Điểm Chuyên cần' : 'Điểm Giữa kỳ';

    return res.json({
      success: true,
      message: `Đã đồng bộ thành công ${result.syncedCount} sinh viên sang cột ${colLabel} và tự động cập nhật thang điểm 9 bậc NTU.`,
      data: result
    });
  } catch (err) {
    return handleError(res, err, 'Lỗi đồng bộ điểm vào bảng điểm.');
  }
};

// ============================================================================
// PHẦN 2: GIẢNG VIÊN (TEACHER) — QUẢN LÝ BÀI GIẢNG E-LEARNING (MONGODB)
// ============================================================================

exports.teacherGetLessons = async (req, res) => {
  try {
    await ensureReady();
    const teacherId = getTeacherId(req);
    if (!teacherId) return res.status(403).json({ success: false, message: 'Không xác định được hồ sơ giảng viên.' });

    const { lop_hoc_phan_id } = req.query;
    const query = { giang_vien_id: teacherId };
    if (lop_hoc_phan_id) query.lop_hoc_phan_id = Number(lop_hoc_phan_id);

    const lessons = await OnlineLesson.find(query).sort({ thu_tu: 1, createdAt: -1 }).lean();
    if (lessons.length === 0) return res.json({ success: true, data: [] });

    const lhpIds = [...new Set(lessons.map((l) => l.lop_hoc_phan_id))];
    const [lhpRows] = await pool.query(
      `SELECT lhp.id, lhp.ma_lhp, lhp.ten_lhp, mh.ma_mon, mh.ten_mon, hk.ten_hoc_ky, hk.nam_hoc,
              (SELECT COUNT(*) FROM dang_ky_hoc_phan dk WHERE dk.lop_hoc_phan_id = lhp.id) AS si_so_lop
       FROM lop_hoc_phan lhp
       JOIN mon_hoc mh ON lhp.mon_hoc_id = mh.id
       JOIN hoc_ky hk ON lhp.hoc_ky_id = hk.id
       WHERE lhp.id IN (?)`,
      [lhpIds]
    );
    const lhpMap = new Map(lhpRows.map((r) => [r.id, r]));

    const lessonIds = lessons.map((l) => l._id);
    const progressAgg = await LessonProgress.aggregate([
      { $match: { lesson_id: { $in: lessonIds } } },
      {
        $group: {
          _id: '$lesson_id',
          so_da_hoc: { $sum: 1 },
          so_hoan_thanh: { $sum: { $cond: ['$da_hoan_thanh', 1, 0] } },
          tong_xac_thuc_ok: { $sum: '$so_lan_xac_thuc_ok' },
          tong_xac_thuc_fail: { $sum: '$so_lan_xac_thuc_fail' }
        }
      }
    ]);
    const progMap = new Map(progressAgg.map((p) => [String(p._id), p]));

    const data = lessons.map((l) => {
      const lhp = lhpMap.get(l.lop_hoc_phan_id) || {};
      const prog = progMap.get(String(l._id)) || {
        so_da_hoc: 0,
        so_hoan_thanh: 0,
        tong_xac_thuc_ok: 0,
        tong_xac_thuc_fail: 0
      };
      return {
        ...l,
        id: String(l._id),
        ma_lhp: lhp.ma_lhp || '',
        ten_lhp: lhp.ten_lhp || '',
        ma_mon: lhp.ma_mon || '',
        ten_mon: lhp.ten_mon || '',
        ten_hoc_ky: lhp.ten_hoc_ky || '',
        nam_hoc: lhp.nam_hoc || '',
        si_so_lop: lhp.si_so_lop || 0,
        stats: prog
      };
    });

    return res.json({ success: true, data });
  } catch (err) {
    return handleError(res, err, 'Lỗi tải danh sách bài giảng trực tuyến.');
  }
};

exports.teacherCreateLesson = async (req, res) => {
  try {
    await ensureReady();
    const teacherId = getTeacherId(req);
    const {
      lop_hoc_phan_id,
      tieu_de,
      mo_ta = '',
      noi_dung = '',
      video_url = '',
      tai_lieu_url = '',
      thoi_luong_toi_thieu_phut = 10,
      yeu_cau_face_ai = true,
      chu_ky_kiem_tra_phut = 5,
      thu_tu = 1,
      is_published = true,
      gui_thong_bao = true
    } = req.body || {};

    if (!lop_hoc_phan_id || !String(tieu_de || '').trim()) {
      return res.status(400).json({ success: false, message: 'Vui lòng chọn Lớp học phần và nhập tiêu đề bài giảng.' });
    }

    const lhp = await verifyTeacherOwnsLhp(teacherId, Number(lop_hoc_phan_id));
    if (!lhp) return res.status(403).json({ success: false, message: 'Bạn không phụ trách lớp học phần này.' });

    const created = await OnlineLesson.create({
      lop_hoc_phan_id: Number(lop_hoc_phan_id),
      giang_vien_id: teacherId,
      tieu_de: String(tieu_de).trim(),
      mo_ta: String(mo_ta || '').trim(),
      noi_dung: String(noi_dung || ''),
      video_url: String(video_url || '').trim(),
      tai_lieu_url: String(tai_lieu_url || '').trim(),
      thoi_luong_toi_thieu_phut: Math.max(1, Number(thoi_luong_toi_thieu_phut) || 10),
      yeu_cau_face_ai: Boolean(yeu_cau_face_ai),
      chu_ky_kiem_tra_phut: Math.max(1, Number(chu_ky_kiem_tra_phut) || 5),
      thu_tu: Math.max(1, Number(thu_tu) || 1),
      is_published: Boolean(is_published)
    });

    if (is_published && gui_thong_bao !== false) {
      fcmService
        .sendToClassCourse(Number(lop_hoc_phan_id), {
          tieuDe: `Bài giảng E-Learning mới: ${created.tieu_de}`,
          noiDung: `Môn ${lhp.ten_mon} (${lhp.ma_lhp}) vừa cập nhật bài giảng trực tuyến mới.`,
          loaiThongBao: 'ONLINE_LESSON',
          duongDanDieuHuong: '/student/online-learning',
          nguoiGuiId: req.user?.id || null
        })
        .catch(() => {});
    }

    return res.status(201).json({
      success: true,
      message: 'Tạo bài giảng trực tuyến thành công.',
      data: { ...created.toObject(), id: String(created._id) }
    });
  } catch (err) {
    return handleError(res, err, 'Lỗi tạo bài giảng trực tuyến.');
  }
};

exports.teacherUpdateLesson = async (req, res) => {
  try {
    await ensureReady();
    const teacherId = getTeacherId(req);
    const { lessonId } = req.params;

    const lesson = await OnlineLesson.findOne({ _id: lessonId, giang_vien_id: teacherId });
    if (!lesson) return res.status(404).json({ success: false, message: 'Không tìm thấy bài giảng.' });

    const fields = [
      'tieu_de',
      'mo_ta',
      'noi_dung',
      'video_url',
      'tai_lieu_url',
      'thoi_luong_toi_thieu_phut',
      'yeu_cau_face_ai',
      'chu_ky_kiem_tra_phut',
      'thu_tu',
      'is_published'
    ];
    for (const f of fields) {
      if (req.body[f] !== undefined) {
        lesson[f] = req.body[f];
      }
    }
    await lesson.save();
    return res.json({ success: true, message: 'Cập nhật bài giảng thành công.', data: lesson });
  } catch (err) {
    return handleError(res, err, 'Lỗi cập nhật bài giảng.');
  }
};

exports.teacherDeleteLesson = async (req, res) => {
  try {
    await ensureReady();
    const teacherId = getTeacherId(req);
    const { lessonId } = req.params;

    const deleted = await OnlineLesson.findOneAndDelete({ _id: lessonId, giang_vien_id: teacherId });
    if (!deleted) return res.status(404).json({ success: false, message: 'Không tìm thấy bài giảng để xóa.' });

    await LessonProgress.deleteMany({ lesson_id: deleted._id }).catch(() => {});
    return res.json({ success: true, message: 'Đã xóa bài giảng.' });
  } catch (err) {
    return handleError(res, err, 'Lỗi xóa bài giảng.');
  }
};

exports.teacherGetLessonProgress = async (req, res) => {
  try {
    await ensureReady();
    const teacherId = getTeacherId(req);
    const { lessonId } = req.params;

    const lesson = await OnlineLesson.findOne({ _id: lessonId, giang_vien_id: teacherId }).lean();
    if (!lesson) return res.status(404).json({ success: false, message: 'Không tìm thấy bài giảng.' });

    const [students] = await pool.execute(
      `SELECT sv.id AS sinh_vien_id, sv.ma_sv, sv.ho_ten, sv.avatar_url AS anh_dai_dien, lsh.ten_lop
       FROM dang_ky_hoc_phan dk
       JOIN sinh_vien sv ON dk.sinh_vien_id = sv.id AND sv.is_deleted = FALSE
       LEFT JOIN lop lsh ON sv.lop_id = lsh.id
       WHERE dk.lop_hoc_phan_id = ?
       ORDER BY sv.ma_sv ASC`,
      [lesson.lop_hoc_phan_id]
    );

    const progressDocs = await LessonProgress.find({ lesson_id: lesson._id }).lean();
    const progMap = new Map(progressDocs.map((p) => [p.sinh_vien_id, p]));

    const minSeconds = (lesson.thoi_luong_toi_thieu_phut || 10) * 60;
    const rows = students.map((sv) => {
      const p = progMap.get(sv.sinh_vien_id);
      const sec = p?.thoi_gian_da_hoc_giay || 0;
      const pct = Math.min(100, Math.round((sec / Math.max(1, minSeconds)) * 100));
      return {
        ...sv,
        thoi_gian_da_hoc_giay: sec,
        phan_tram_tien_do: p?.da_hoan_thanh ? 100 : pct,
        so_lan_xac_thuc_ok: p?.so_lan_xac_thuc_ok || 0,
        so_lan_xac_thuc_fail: p?.so_lan_xac_thuc_fail || 0,
        da_hoan_thanh: Boolean(p?.da_hoan_thanh),
        completed_at: p?.completed_at || null,
        last_verified_at: p?.last_verified_at || null
      };
    });

    return res.json({
      success: true,
      data: {
        lesson: { ...lesson, id: String(lesson._id) },
        students: rows
      }
    });
  } catch (err) {
    return handleError(res, err, 'Lỗi tải tiến độ học bài giảng.');
  }
};

// ============================================================================
// PHẦN 3: SINH VIÊN (STUDENT) — LÀM BÀI AI PROCTORING & HỌC E-LEARNING
// ============================================================================

exports.studentDetectPose = async (req, res) => {
  try {
    if (!req.file || !req.file.buffer) {
      return res.status(400).json({ success: false, face_detected: false, message: 'Thiếu khung hình camera.' });
    }
    const result = await faceAiService.detectPose(req.file.buffer, 'proctor_frame.jpg');
    return res.json(result);
  } catch (err) {
    return res.status(500).json({ success: false, face_detected: false, message: err.message });
  }
};

exports.studentGetAssignments = async (req, res) => {
  try {
    await ensureReady();
    const studentId = getStudentId(req);
    if (!studentId) return res.status(403).json({ success: false, message: 'Không xác định được hồ sơ sinh viên.' });

    const [svRows] = await pool.execute(
      'SELECT face_embedding IS NOT NULL AS has_face_ai FROM sinh_vien WHERE id = ? LIMIT 1',
      [studentId]
    );
    const hasFaceAi = Boolean(svRows[0]?.has_face_ai);

    const [assignments] = await pool.execute(
      `SELECT bt.*, lhp.ma_lhp, lhp.ten_lhp, mh.ma_mon, mh.ten_mon,
              gv.ho_ten AS ten_giang_vien, hk.ten_hoc_ky, hk.nam_hoc
       FROM bai_tap_kiem_tra bt
       JOIN dang_ky_hoc_phan dk ON dk.lop_hoc_phan_id = bt.lop_hoc_phan_id AND dk.sinh_vien_id = ?
       JOIN lop_hoc_phan lhp ON bt.lop_hoc_phan_id = lhp.id AND lhp.is_deleted = FALSE
       JOIN mon_hoc mh ON lhp.mon_hoc_id = mh.id
       JOIN hoc_ky hk ON lhp.hoc_ky_id = hk.id
       JOIN \`tk_khoa_&_giang_vien\` gv ON bt.giang_vien_id = gv.id
       WHERE bt.is_deleted = 0 AND bt.trang_thai IN ('DaMo', 'DaDong')
       ORDER BY FIELD(bt.trang_thai, 'DaMo', 'DaDong'), bt.created_at DESC`,
      [studentId]
    );

    const ids = assignments.map((a) => a.id);
    let attempts = [];
    if (ids.length > 0) {
      const [attRows] = await pool.query(
        `SELECT * FROM bai_lam_sinh_vien WHERE sinh_vien_id = ? AND bai_tap_id IN (?) ORDER BY lan_thu DESC`,
        [studentId, ids]
      );
      attempts = attRows;
    }

    const qSets = ids.length
      ? await OnlineQuizQuestionSet.find({ mysql_assignment_id: { $in: ids } }, { mysql_assignment_id: 1, questions: 1 }).lean()
      : [];
    const qCountMap = new Map(qSets.map((s) => [s.mysql_assignment_id, s.questions?.length || 0]));

    const now = Date.now();
    const data = assignments.map((a) => {
      const myAttempts = attempts.filter((att) => att.bai_tap_id === a.id);
      const activeAttempt = myAttempts.find((att) => att.trang_thai === 'DangLam') || null;
      const finishedAttempts = myAttempts.filter((att) => att.trang_thai !== 'DangLam');
      const scored = finishedAttempts.filter((att) => att.tong_diem !== null).map((att) => Number(att.tong_diem));
      const bestScore = scored.length > 0 ? Math.max(...scored) : null;

      const openOk = !a.thoi_gian_mo || now >= new Date(a.thoi_gian_mo).getTime();
      const closeOk = !a.thoi_gian_dong || now <= new Date(a.thoi_gian_dong).getTime();
      const canStart =
        a.trang_thai === 'DaMo' &&
        openOk &&
        closeOk &&
        (Boolean(activeAttempt) || myAttempts.length < (a.so_lan_lam_toi_da || 1));

      return {
        ...a,
        so_cau_hoi: qCountMap.get(a.id) || 0,
        my_attempts: myAttempts,
        active_attempt: activeAttempt,
        best_score: bestScore,
        can_start: canStart,
        is_upcoming: a.trang_thai === 'DaMo' && !openOk,
        is_expired: a.trang_thai === 'DaDong' || !closeOk
      };
    });

    return res.json({ success: true, data, meta: { has_face_ai: hasFaceAi } });
  } catch (err) {
    return handleError(res, err, 'Lỗi tải danh sách bài tập/kiểm tra.');
  }
};

exports.studentStartAttempt = async (req, res) => {
  try {
    await ensureReady();
    const studentId = getStudentId(req);
    const assignmentId = Number(req.params.id);

    const [btRows] = await pool.execute(
      `SELECT bt.*, lhp.ma_lhp, lhp.ten_lhp, mh.ma_mon, mh.ten_mon
       FROM bai_tap_kiem_tra bt
       JOIN lop_hoc_phan lhp ON bt.lop_hoc_phan_id = lhp.id
       JOIN mon_hoc mh ON lhp.mon_hoc_id = mh.id
       WHERE bt.id = ? AND bt.is_deleted = 0
       LIMIT 1`,
      [assignmentId]
    );
    if (btRows.length === 0) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy bài tập/kiểm tra.' });
    }
    const assignment = btRows[0];

    const enrolled = await verifyStudentEnrolledInLhp(studentId, assignment.lop_hoc_phan_id);
    if (!enrolled) {
      return res.status(403).json({ success: false, message: 'Bạn không thuộc danh sách sinh viên của lớp học phần này.' });
    }

    const now = Date.now();
    if (assignment.trang_thai !== 'DaMo') {
      return res.status(400).json({ success: false, message: 'Bài tập/kiểm tra này hiện đang đóng.' });
    }
    if (assignment.thoi_gian_mo && now < new Date(assignment.thoi_gian_mo).getTime()) {
      return res.status(400).json({ success: false, message: 'Chưa đến thời gian mở bài kiểm tra.' });
    }
    if (assignment.thoi_gian_dong && now > new Date(assignment.thoi_gian_dong).getTime()) {
      return res.status(400).json({ success: false, message: 'Đã hết hạn làm bài kiểm tra này.' });
    }

    const [existingAttempts] = await pool.execute(
      'SELECT * FROM bai_lam_sinh_vien WHERE bai_tap_id = ? AND sinh_vien_id = ? ORDER BY lan_thu DESC',
      [assignmentId, studentId]
    );

    let activeAttempt = existingAttempts.find((a) => a.trang_thai === 'DangLam') || null;
    const durationSec = Math.max(60, (Number(assignment.thoi_luong_phut) || 30) * 60);

    // Nếu lượt đang làm đã hết giờ -> tự động nộp luôn trước khi xét tạo lượt mới
    if (activeAttempt) {
      const elapsedSec = Math.floor((now - new Date(activeAttempt.thoi_gian_bat_dau).getTime()) / 1000);
      if (elapsedSec >= durationSec) {
        await finalizeAttempt({ attempt: activeAttempt, assignment });
        activeAttempt = null;
      }
    }

    // Xác thực khuôn mặt Face AI đầu giờ (áp dụng cho cả tạo mới và quay lại làm tiếp khi che_do_face_ai !== 'Off')
    let startSimilarity = activeAttempt?.start_face_similarity || null;
    if (assignment.che_do_face_ai !== 'Off') {
      const faceCheck = await verifyStudentFaceBuffer(studentId, req.file?.buffer);
      if (!faceCheck.ok) {
        return res.status(faceCheck.status || 403).json({
          success: false,
          code: faceCheck.code || 'FACE_VERIFY_FAILED',
          similarity: faceCheck.similarity || 0,
          threshold: faceCheck.threshold || 0.45,
          message:
            faceCheck.code === 'NO_FACE_REGISTERED'
              ? faceCheck.message
              : `Xác thực khuôn mặt Face AI chưa khớp (${Math.round((faceCheck.similarity || 0) * 100)}%). Vui lòng nhìn thẳng vào camera đủ ánh sáng và thử lại.`
        });
      }
      startSimilarity = Number(faceCheck.similarity.toFixed(4));
    }

    if (!activeAttempt) {
      if (existingAttempts.length >= (assignment.so_lan_lam_toi_da || 1)) {
        return res.status(400).json({
          success: false,
          message: `Bạn đã sử dụng hết ${assignment.so_lan_lam_toi_da} lượt làm bài cho phép.`
        });
      }
      const nextTry = (existingAttempts[0]?.lan_thu || 0) + 1;
      const [ins] = await pool.execute(
        `INSERT INTO bai_lam_sinh_vien
         (bai_tap_id, sinh_vien_id, lan_thu, thoi_gian_bat_dau, trang_thai, start_face_similarity, integrity_score, so_vi_pham)
         VALUES (?, ?, ?, NOW(), 'DangLam', ?, 100, 0)`,
        [assignmentId, studentId, nextTry, startSimilarity]
      );
      const [createdRows] = await pool.execute('SELECT * FROM bai_lam_sinh_vien WHERE id = ?', [ins.insertId]);
      activeAttempt = createdRows[0];

      if (assignment.che_do_face_ai !== 'Off') {
        await ProctorEventLog.create({
          mysql_attempt_id: activeAttempt.id,
          mysql_assignment_id: assignmentId,
          mysql_student_id: studentId,
          event_type: 'START_VERIFIED',
          severity: 'Info',
          penalty: 0,
          similarity_score: startSimilarity,
          description: `Xác thực Face AI đầu giờ thành công (độ khớp ${Math.round((startSimilarity || 0) * 100)}%)`
        }).catch(() => {});
      }
    }

    const qSet = await OnlineQuizQuestionSet.findOne({ mysql_assignment_id: assignmentId }).lean();
    let questions = stripAnswersForStudent(qSet?.questions || []);

    // Xáo trộn câu hỏi nếu cấu hình cho phép (chỉ xáo theo seed của attemptId để F5 không bị đảo lại thứ tự)
    if (assignment.xao_tron_cau_hoi && questions.length > 1) {
      let seed = Number(activeAttempt.id) * 9301 + 49297;
      const nextRand = () => {
        seed = (seed * 9301 + 49297) % 233280;
        return seed / 233280;
      };
      questions = [...questions];
      for (let i = questions.length - 1; i > 0; i--) {
        const j = Math.floor(nextRand() * (i + 1));
        [questions[i], questions[j]] = [questions[j], questions[i]];
      }
    }

    const draft = await AttemptDraft.findOne({ mysql_attempt_id: activeAttempt.id }).lean();
    const elapsedSec = Math.max(0, Math.floor((Date.now() - new Date(activeAttempt.thoi_gian_bat_dau).getTime()) / 1000));
    const remainingSeconds = Math.max(0, durationSec - elapsedSec);

    return res.json({
      success: true,
      data: {
        attempt: activeAttempt,
        assignment: {
          id: assignment.id,
          tieu_de: assignment.tieu_de,
          mo_ta: assignment.mo_ta,
          ma_lhp: assignment.ma_lhp,
          ten_lhp: assignment.ten_lhp,
          ten_mon: assignment.ten_mon,
          thoi_luong_phut: assignment.thoi_luong_phut,
          che_do_face_ai: assignment.che_do_face_ai,
          che_do_xu_ly_vi_pham: assignment.che_do_xu_ly_vi_pham,
          gioi_han_vi_pham: assignment.gioi_han_vi_pham,
          cho_xem_dap_an: assignment.cho_xem_dap_an,
          tong_diem: assignment.tong_diem
        },
        questions,
        draft_answers: draft?.answers || {},
        remaining_seconds: remainingSeconds
      }
    });
  } catch (err) {
    return handleError(res, err, 'Lỗi bắt đầu làm bài kiểm tra.');
  }
};

exports.studentSaveDraft = async (req, res) => {
  try {
    await ensureReady();
    const studentId = getStudentId(req);
    const attemptId = Number(req.params.attemptId);

    const [rows] = await pool.execute(
      `SELECT id, bai_tap_id, trang_thai FROM bai_lam_sinh_vien WHERE id = ? AND sinh_vien_id = ? LIMIT 1`,
      [attemptId, studentId]
    );
    if (rows.length === 0) return res.status(404).json({ success: false, message: 'Không tìm thấy lượt làm bài.' });
    if (rows[0].trang_thai !== 'DangLam') {
      return res.status(400).json({ success: false, message: 'Bài làm đã nộp hoặc đã bị khóa.' });
    }

    const answers = req.body?.answers && typeof req.body.answers === 'object' ? req.body.answers : {};
    const doc = await AttemptDraft.findOneAndUpdate(
      { mysql_attempt_id: attemptId },
      {
        $set: {
          mysql_assignment_id: rows[0].bai_tap_id,
          mysql_student_id: studentId,
          answers
        },
        $inc: { saved_count: 1 }
      },
      { upsert: true, returnDocument: 'after' }
    );

    return res.json({
      success: true,
      data: { saved_at: doc.updatedAt, saved_count: doc.saved_count }
    });
  } catch (err) {
    return handleError(res, err, 'Lỗi lưu nháp tự động.');
  }
};

exports.studentLogProctorEvent = async (req, res) => {
  try {
    await ensureReady();
    const studentId = getStudentId(req);
    const attemptId = Number(req.params.attemptId);

    const [rows] = await pool.execute(
      `SELECT bl.*, bt.che_do_xu_ly_vi_pham, bt.gioi_han_vi_pham, bt.tong_diem AS bt_tong_diem
       FROM bai_lam_sinh_vien bl
       JOIN bai_tap_kiem_tra bt ON bl.bai_tap_id = bt.id
       WHERE bl.id = ? AND bl.sinh_vien_id = ?
       LIMIT 1`,
      [attemptId, studentId]
    );
    if (rows.length === 0) return res.status(404).json({ success: false, message: 'Không tìm thấy lượt làm bài.' });
    const attempt = rows[0];
    if (attempt.trang_thai !== 'DangLam') {
      return res.json({
        success: true,
        data: { autoSubmitted: attempt.trang_thai === 'BiDinhChi', alreadyFinished: true }
      });
    }

    const eventType = String(req.body?.event_type || 'NO_FACE').trim().toUpperCase();
    const faceCount = req.body?.face_count !== undefined ? Number(req.body.face_count) : null;
    let pose = null;
    if (req.body?.pose) {
      try {
        pose = typeof req.body.pose === 'string' ? JSON.parse(req.body.pose) : req.body.pose;
      } catch {
        pose = null;
      }
    }

    const evaluation = evaluateProctorEvent({
      currentIntegrity: attempt.integrity_score,
      currentViolationCount: attempt.so_vi_pham,
      eventType,
      violationMode: attempt.che_do_xu_ly_vi_pham,
      maxViolations: attempt.gioi_han_vi_pham
    });

    const evidenceUrl = saveEvidenceBuffer(req.file, attemptId, eventType);
    const description = String(req.body?.description || evaluation.defaultLabel).trim();

    await ProctorEventLog.create({
      mysql_attempt_id: attemptId,
      mysql_assignment_id: attempt.bai_tap_id,
      mysql_student_id: studentId,
      event_type: eventType,
      severity: evaluation.severity,
      penalty: evaluation.penalty,
      face_count: Number.isFinite(faceCount) ? faceCount : null,
      pose,
      evidence_url: evidenceUrl,
      description
    });

    await pool.execute(
      'UPDATE bai_lam_sinh_vien SET integrity_score = ?, so_vi_pham = ? WHERE id = ?',
      [evaluation.nextIntegrity, evaluation.nextViolationCount, attemptId]
    );

    let autoSubmitResult = null;
    if (evaluation.shouldAutoSubmit) {
      let submittedAnswers = null;
      if (req.body?.answers) {
        try {
          submittedAnswers = typeof req.body.answers === 'string' ? JSON.parse(req.body.answers) : req.body.answers;
        } catch {
          submittedAnswers = null;
        }
      }
      autoSubmitResult = await finalizeAttempt({
        attempt,
        assignment: { id: attempt.bai_tap_id, tong_diem: attempt.bt_tong_diem },
        submittedAnswers,
        finalStatusOverride: 'BiDinhChi'
      });
    }

    return res.json({
      success: true,
      data: {
        evaluation,
        evidence_url: evidenceUrl,
        integrity_score: evaluation.nextIntegrity,
        so_vi_pham: evaluation.nextViolationCount,
        autoSubmitted: Boolean(evaluation.shouldAutoSubmit),
        grade_summary: autoSubmitResult
          ? {
              trang_thai: autoSubmitResult.trang_thai,
              diem_trac_nghiem: autoSubmitResult.gradeResult.objectiveScore,
              tong_diem: autoSubmitResult.gradeResult.totalAutoScore,
              has_essay: autoSubmitResult.gradeResult.hasEssay
            }
          : null
      }
    });
  } catch (err) {
    return handleError(res, err, 'Lỗi ghi nhận sự kiện giám sát AI Proctoring.');
  }
};

exports.studentVerifyIdentityMidExam = async (req, res) => {
  try {
    await ensureReady();
    const studentId = getStudentId(req);
    const attemptId = Number(req.params.attemptId);

    const [rows] = await pool.execute(
      `SELECT bl.*, bt.che_do_xu_ly_vi_pham, bt.gioi_han_vi_pham, bt.tong_diem AS bt_tong_diem
       FROM bai_lam_sinh_vien bl
       JOIN bai_tap_kiem_tra bt ON bl.bai_tap_id = bt.id
       WHERE bl.id = ? AND bl.sinh_vien_id = ?
       LIMIT 1`,
      [attemptId, studentId]
    );
    if (rows.length === 0) return res.status(404).json({ success: false, message: 'Không tìm thấy lượt làm bài.' });
    const attempt = rows[0];
    if (attempt.trang_thai !== 'DangLam') {
      return res.json({ success: true, data: { alreadyFinished: true } });
    }

    const faceCheck = await verifyStudentFaceBuffer(studentId, req.file?.buffer);
    if (!faceCheck.serviceAvailable) {
      // Nếu Face_ai tạm thời bận/timeout trong lúc thi, không trừ oan sinh viên
      return res.json({
        success: true,
        data: { skipped: true, reason: faceCheck.message, integrity_score: attempt.integrity_score }
      });
    }

    if (faceCheck.ok) {
      await ProctorEventLog.create({
        mysql_attempt_id: attemptId,
        mysql_assignment_id: attempt.bai_tap_id,
        mysql_student_id: studentId,
        event_type: 'IDENTITY_OK',
        severity: 'Info',
        penalty: 0,
        similarity_score: Number(faceCheck.similarity.toFixed(4)),
        description: `Kiểm tra định kỳ khớp chính chủ (${Math.round(faceCheck.similarity * 100)}%)`
      });
      return res.json({
        success: true,
        data: {
          matched: true,
          similarity: faceCheck.similarity,
          integrity_score: attempt.integrity_score,
          so_vi_pham: attempt.so_vi_pham,
          autoSubmitted: false
        }
      });
    }

    // Khuôn mặt không khớp -> ghi vi phạm FACE_MISMATCH + lưu ảnh bằng chứng
    const evaluation = evaluateProctorEvent({
      currentIntegrity: attempt.integrity_score,
      currentViolationCount: attempt.so_vi_pham,
      eventType: 'FACE_MISMATCH',
      violationMode: attempt.che_do_xu_ly_vi_pham,
      maxViolations: attempt.gioi_han_vi_pham
    });

    const evidenceUrl = saveEvidenceBuffer(req.file, attemptId, 'FACE_MISMATCH');
    await ProctorEventLog.create({
      mysql_attempt_id: attemptId,
      mysql_assignment_id: attempt.bai_tap_id,
      mysql_student_id: studentId,
      event_type: 'FACE_MISMATCH',
      severity: evaluation.severity,
      penalty: evaluation.penalty,
      similarity_score: Number(faceCheck.similarity.toFixed(4)),
      evidence_url: evidenceUrl,
      description: `Cảnh báo: Khuôn mặt không khớp chủ tài khoản (độ khớp chỉ ${Math.round(faceCheck.similarity * 100)}%)`
    });

    await pool.execute(
      'UPDATE bai_lam_sinh_vien SET integrity_score = ?, so_vi_pham = ? WHERE id = ?',
      [evaluation.nextIntegrity, evaluation.nextViolationCount, attemptId]
    );

    let autoSubmitResult = null;
    if (evaluation.shouldAutoSubmit) {
      autoSubmitResult = await finalizeAttempt({
        attempt,
        assignment: { id: attempt.bai_tap_id, tong_diem: attempt.bt_tong_diem },
        finalStatusOverride: 'BiDinhChi'
      });
    }

    return res.json({
      success: true,
      data: {
        matched: false,
        similarity: faceCheck.similarity,
        evaluation,
        evidence_url: evidenceUrl,
        integrity_score: evaluation.nextIntegrity,
        so_vi_pham: evaluation.nextViolationCount,
        autoSubmitted: Boolean(evaluation.shouldAutoSubmit),
        grade_summary: autoSubmitResult
          ? {
              trang_thai: autoSubmitResult.trang_thai,
              diem_trac_nghiem: autoSubmitResult.gradeResult.objectiveScore,
              tong_diem: autoSubmitResult.gradeResult.totalAutoScore
            }
          : null
      }
    });
  } catch (err) {
    return handleError(res, err, 'Lỗi xác thực danh tính định kỳ.');
  }
};

exports.studentSubmitAttempt = async (req, res) => {
  try {
    await ensureReady();
    const studentId = getStudentId(req);
    const attemptId = Number(req.params.attemptId);

    const [rows] = await pool.execute(
      `SELECT bl.*, bt.tong_diem AS bt_tong_diem, bt.cho_xem_dap_an, bt.tieu_de
       FROM bai_lam_sinh_vien bl
       JOIN bai_tap_kiem_tra bt ON bl.bai_tap_id = bt.id
       WHERE bl.id = ? AND bl.sinh_vien_id = ?
       LIMIT 1`,
      [attemptId, studentId]
    );
    if (rows.length === 0) return res.status(404).json({ success: false, message: 'Không tìm thấy bài làm.' });
    const attempt = rows[0];
    if (attempt.trang_thai !== 'DangLam') {
      return res.status(400).json({ success: false, message: 'Bài làm này đã được nộp trước đó.' });
    }

    const result = await finalizeAttempt({
      attempt,
      assignment: { id: attempt.bai_tap_id, tong_diem: attempt.bt_tong_diem },
      submittedAnswers: req.body?.answers || null
    });

    return res.json({
      success: true,
      message: result.gradeResult.hasEssay
        ? 'Nộp bài thành công! Phần trắc nghiệm đã được chấm tự động, phần tự luận đang chờ Giảng viên chấm.'
        : 'Nộp bài và chấm điểm tự động thành công!',
      data: {
        attempt_id: attemptId,
        trang_thai: result.trang_thai,
        diem_trac_nghiem: result.gradeResult.objectiveScore,
        tong_diem: result.gradeResult.totalAutoScore,
        has_essay: result.gradeResult.hasEssay,
        integrity_score: attempt.integrity_score,
        so_vi_pham: attempt.so_vi_pham,
        cho_xem_dap_an: Boolean(attempt.cho_xem_dap_an),
        details: attempt.cho_xem_dap_an ? result.gradeResult.details : [],
        questions: attempt.cho_xem_dap_an ? result.questions : []
      }
    });
  } catch (err) {
    return handleError(res, err, 'Lỗi nộp bài kiểm tra.');
  }
};

exports.studentGetAttemptResult = async (req, res) => {
  try {
    await ensureReady();
    const studentId = getStudentId(req);
    const attemptId = Number(req.params.attemptId);

    const [rows] = await pool.execute(
      `SELECT bl.*, bt.tieu_de, bt.tong_diem AS diem_toi_da, bt.cho_xem_dap_an
       FROM bai_lam_sinh_vien bl
       JOIN bai_tap_kiem_tra bt ON bl.bai_tap_id = bt.id
       WHERE bl.id = ? AND bl.sinh_vien_id = ?
       LIMIT 1`,
      [attemptId, studentId]
    );
    if (rows.length === 0) return res.status(404).json({ success: false, message: 'Không tìm thấy bài làm.' });
    const attempt = rows[0];

    let answers = {};
    try {
      answers = attempt.cau_tra_loi_json ? JSON.parse(attempt.cau_tra_loi_json) : {};
    } catch {
      answers = {};
    }

    let questions = [];
    let grading = null;
    if (attempt.cho_xem_dap_an && attempt.trang_thai !== 'DangLam') {
      const qSet = await OnlineQuizQuestionSet.findOne({ mysql_assignment_id: attempt.bai_tap_id }).lean();
      questions = qSet?.questions || [];
      grading = autoGradeAttempt(questions, answers, Number(attempt.diem_toi_da) || 10);
    }

    return res.json({
      success: true,
      data: {
        attempt,
        cho_xem_dap_an: Boolean(attempt.cho_xem_dap_an),
        questions,
        grading
      }
    });
  } catch (err) {
    return handleError(res, err, 'Lỗi tải kết quả bài làm.');
  }
};

// ============================================================================
// PHẦN 4: SINH VIÊN (STUDENT) — HỌC BÀI GIẢNG E-LEARNING XÁC THỰC FACE AI
// ============================================================================

exports.studentGetLessons = async (req, res) => {
  try {
    await ensureReady();
    const studentId = getStudentId(req);
    if (!studentId) return res.status(403).json({ success: false, message: 'Không xác định được hồ sơ sinh viên.' });

    const [svRows] = await pool.execute(
      'SELECT face_embedding IS NOT NULL AS has_face_ai FROM sinh_vien WHERE id = ? LIMIT 1',
      [studentId]
    );

    const [enrolledRows] = await pool.execute(
      `SELECT lhp.id, lhp.ma_lhp, lhp.ten_lhp, mh.ma_mon, mh.ten_mon, gv.ho_ten AS ten_giang_vien, hk.ten_hoc_ky, hk.nam_hoc
       FROM dang_ky_hoc_phan dk
       JOIN lop_hoc_phan lhp ON dk.lop_hoc_phan_id = lhp.id AND lhp.is_deleted = FALSE
       JOIN mon_hoc mh ON lhp.mon_hoc_id = mh.id
       JOIN hoc_ky hk ON lhp.hoc_ky_id = hk.id
       JOIN \`tk_khoa_&_giang_vien\` gv ON lhp.giang_vien_id = gv.id
       WHERE dk.sinh_vien_id = ?`,
      [studentId]
    );

    if (enrolledRows.length === 0) {
      return res.json({ success: true, data: [], meta: { has_face_ai: Boolean(svRows[0]?.has_face_ai) } });
    }

    const lhpMap = new Map(enrolledRows.map((r) => [r.id, r]));
    const lhpIds = enrolledRows.map((r) => r.id);

    const lessons = await OnlineLesson.find({
      lop_hoc_phan_id: { $in: lhpIds },
      is_published: true
    })
      .sort({ thu_tu: 1, createdAt: -1 })
      .lean();

    const lessonIds = lessons.map((l) => l._id);
    const progressDocs = await LessonProgress.find({
      lesson_id: { $in: lessonIds },
      sinh_vien_id: studentId
    }).lean();
    const progMap = new Map(progressDocs.map((p) => [String(p.lesson_id), p]));

    const data = lessons.map((l) => {
      const lhp = lhpMap.get(l.lop_hoc_phan_id) || {};
      const p = progMap.get(String(l._id));
      const minSec = (l.thoi_luong_toi_thieu_phut || 10) * 60;
      const studiedSec = p?.thoi_gian_da_hoc_giay || 0;
      return {
        ...l,
        id: String(l._id),
        ma_lhp: lhp.ma_lhp || '',
        ten_lhp: lhp.ten_lhp || '',
        ma_mon: lhp.ma_mon || '',
        ten_mon: lhp.ten_mon || '',
        ten_giang_vien: lhp.ten_giang_vien || '',
        progress: {
          thoi_gian_da_hoc_giay: studiedSec,
          phan_tram: p?.da_hoan_thanh ? 100 : Math.min(100, Math.round((studiedSec / Math.max(1, minSec)) * 100)),
          so_lan_xac_thuc_ok: p?.so_lan_xac_thuc_ok || 0,
          so_lan_xac_thuc_fail: p?.so_lan_xac_thuc_fail || 0,
          da_hoan_thanh: Boolean(p?.da_hoan_thanh),
          completed_at: p?.completed_at || null,
          last_verified_at: p?.last_verified_at || null
        }
      };
    });

    return res.json({
      success: true,
      data,
      meta: { has_face_ai: Boolean(svRows[0]?.has_face_ai) }
    });
  } catch (err) {
    return handleError(res, err, 'Lỗi tải danh sách bài giảng trực tuyến.');
  }
};

exports.studentVerifyLessonPresence = async (req, res) => {
  try {
    await ensureReady();
    const studentId = getStudentId(req);
    const { lessonId } = req.params;

    const lesson = await OnlineLesson.findById(lessonId).lean();
    if (!lesson || !lesson.is_published) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy bài giảng.' });
    }

    const enrolled = await verifyStudentEnrolledInLhp(studentId, lesson.lop_hoc_phan_id);
    if (!enrolled) {
      return res.status(403).json({ success: false, message: 'Bạn không thuộc lớp học phần của bài giảng này.' });
    }

    const faceCheck = await verifyStudentFaceBuffer(studentId, req.file?.buffer);
    if (faceCheck.code === 'NO_FACE_REGISTERED' || faceCheck.code === 'MISSING_FRAME') {
      return res.status(faceCheck.status || 400).json({ success: false, code: faceCheck.code, message: faceCheck.message });
    }

    let progress = await LessonProgress.findOne({ lesson_id: lesson._id, sinh_vien_id: studentId });
    if (!progress) {
      progress = new LessonProgress({
        lesson_id: lesson._id,
        lop_hoc_phan_id: lesson.lop_hoc_phan_id,
        sinh_vien_id: studentId
      });
    }

    if (faceCheck.ok) {
      progress.so_lan_xac_thuc_ok += 1;
      progress.last_verified_at = new Date();
    } else {
      progress.so_lan_xac_thuc_fail += 1;
    }

    progress.presence_logs.push({
      at: new Date(),
      verified: faceCheck.ok,
      similarity: Number(faceCheck.similarity.toFixed(4)),
      note: faceCheck.ok
        ? `Xác thực hiện diện khớp (${Math.round(faceCheck.similarity * 100)}%)`
        : `Không khớp khuôn mặt (${Math.round(faceCheck.similarity * 100)}%)`
    });
    if (progress.presence_logs.length > 30) {
      progress.presence_logs = progress.presence_logs.slice(-30);
    }

    const minSec = (lesson.thoi_luong_toi_thieu_phut || 10) * 60;
    if (!progress.da_hoan_thanh && progress.thoi_gian_da_hoc_giay >= minSec && progress.so_lan_xac_thuc_ok >= 1) {
      progress.da_hoan_thanh = true;
      progress.completed_at = new Date();
    }
    await progress.save();

    if (!faceCheck.ok) {
      return res.status(403).json({
        success: false,
        code: 'FACE_VERIFY_FAILED',
        similarity: faceCheck.similarity,
        message: `Xác thực khuôn mặt chưa khớp (${Math.round(faceCheck.similarity * 100)}%). Vui lòng nhìn thẳng camera và thử lại.`
      });
    }

    return res.json({
      success: true,
      message: `Xác thực hiện diện Face AI thành công (${Math.round(faceCheck.similarity * 100)}%).`,
      data: {
        similarity: faceCheck.similarity,
        progress
      }
    });
  } catch (err) {
    return handleError(res, err, 'Lỗi xác thực hiện diện Face AI.');
  }
};

exports.studentLessonHeartbeat = async (req, res) => {
  try {
    await ensureReady();
    const studentId = getStudentId(req);
    const { lessonId } = req.params;

    const lesson = await OnlineLesson.findById(lessonId).lean();
    if (!lesson || !lesson.is_published) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy bài giảng.' });
    }

    const enrolled = await verifyStudentEnrolledInLhp(studentId, lesson.lop_hoc_phan_id);
    if (!enrolled) {
      return res.status(403).json({ success: false, message: 'Bạn không thuộc lớp học phần này.' });
    }

    const delta = Math.max(5, Math.min(90, Number(req.body?.delta_seconds) || 30));

    let progress = await LessonProgress.findOne({ lesson_id: lesson._id, sinh_vien_id: studentId });
    if (!progress) {
      progress = new LessonProgress({
        lesson_id: lesson._id,
        lop_hoc_phan_id: lesson.lop_hoc_phan_id,
        sinh_vien_id: studentId
      });
    }

    progress.thoi_gian_da_hoc_giay += delta;
    const minSec = (lesson.thoi_luong_toi_thieu_phut || 10) * 60;
    const faceRequirementMet = !lesson.yeu_cau_face_ai || progress.so_lan_xac_thuc_ok >= 1;

    if (!progress.da_hoan_thanh && progress.thoi_gian_da_hoc_giay >= minSec && faceRequirementMet) {
      progress.da_hoan_thanh = true;
      progress.completed_at = new Date();
    }
    await progress.save();

    return res.json({
      success: true,
      data: {
        thoi_gian_da_hoc_giay: progress.thoi_gian_da_hoc_giay,
        phan_tram: progress.da_hoan_thanh
          ? 100
          : Math.min(100, Math.round((progress.thoi_gian_da_hoc_giay / Math.max(1, minSec)) * 100)),
        da_hoan_thanh: progress.da_hoan_thanh,
        so_lan_xac_thuc_ok: progress.so_lan_xac_thuc_ok
      }
    });
  } catch (err) {
    return handleError(res, err, 'Lỗi cập nhật thời gian học bài giảng.');
  }
};
