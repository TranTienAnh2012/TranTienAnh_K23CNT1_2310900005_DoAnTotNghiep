/**
 * MONGODB MODELS (Polyglot Persistence) — Giảm tải Write I/O cho MySQL
 * Lưu trữ toàn bộ dữ liệu phi cấu trúc / ghi tần suất cao của phân hệ Online Learning & AI Proctoring:
 *  1. OnlineQuizQuestionSet: Ngân hàng câu hỏi linh hoạt (SingleChoice, MultipleChoice, Essay)
 *  2. AttemptDraft: Auto-save nháp bài làm mỗi 15 giây (upsert cực nhẹ)
 *  3. ProctorEventLog: Nhật ký giám sát Face AI & Trình duyệt (Time-series + ảnh bằng chứng)
 *  4. OnlineLesson: Bài giảng E-Learning đa phương tiện theo Lớp học phần
 *  5. LessonProgress: Tiến độ học tập & lịch sử xác thực hiện diện Face AI định kỳ
 */

const mongoose = require('mongoose');

const questionOptionSchema = new mongoose.Schema(
  {
    key: { type: String, required: true }, // 'A', 'B', 'C', 'D'
    text: { type: String, required: true }
  },
  { _id: false }
);

const questionItemSchema = new mongoose.Schema(
  {
    question_id: { type: String, required: true },
    type: {
      type: String,
      enum: ['SingleChoice', 'MultipleChoice', 'Essay'],
      default: 'SingleChoice'
    },
    content: { type: String, required: true },
    options: { type: [questionOptionSchema], default: [] },
    correct_answers: { type: [String], default: [] },
    points: { type: Number, default: 1, min: 0 },
    explanation: { type: String, default: '' },
    order: { type: Number, default: 1 }
  },
  { _id: false }
);

const onlineQuizQuestionSetSchema = new mongoose.Schema(
  {
    mysql_assignment_id: { type: Number, required: true, unique: true, index: true },
    questions: { type: [questionItemSchema], default: [] }
  },
  { timestamps: true, collection: 'online_quiz_question_sets' }
);

const attemptDraftSchema = new mongoose.Schema(
  {
    mysql_attempt_id: { type: Number, required: true, unique: true, index: true },
    mysql_assignment_id: { type: Number, required: true, index: true },
    mysql_student_id: { type: Number, required: true, index: true },
    answers: { type: mongoose.Schema.Types.Mixed, default: {} },
    saved_count: { type: Number, default: 1 }
  },
  { timestamps: true, collection: 'online_attempt_drafts' }
);

const proctorEventLogSchema = new mongoose.Schema(
  {
    mysql_attempt_id: { type: Number, required: true, index: true },
    mysql_assignment_id: { type: Number, required: true, index: true },
    mysql_student_id: { type: Number, required: true, index: true },
    event_type: {
      type: String,
      enum: [
        'START_VERIFIED',
        'IDENTITY_OK',
        'NO_FACE',
        'MULTI_FACE',
        'FACE_MISMATCH',
        'LOOK_AWAY',
        'SPOOF_SUSPECTED',
        'TAB_SWITCH',
        'EXIT_FULLSCREEN',
        'COPY_PASTE'
      ],
      required: true
    },
    severity: {
      type: String,
      enum: ['Info', 'Warning', 'Critical'],
      default: 'Warning'
    },
    penalty: { type: Number, default: 0 },
    similarity_score: { type: Number, default: null },
    face_count: { type: Number, default: null },
    pose: { type: mongoose.Schema.Types.Mixed, default: null },
    evidence_url: { type: String, default: null },
    description: { type: String, default: '' }
  },
  { timestamps: { createdAt: 'created_at', updatedAt: false }, collection: 'online_proctor_event_logs' }
);

proctorEventLogSchema.index({ mysql_attempt_id: 1, created_at: -1 });

const onlineLessonSchema = new mongoose.Schema(
  {
    lop_hoc_phan_id: { type: Number, required: true, index: true },
    giang_vien_id: { type: Number, required: true, index: true },
    tieu_de: { type: String, required: true, trim: true },
    mo_ta: { type: String, default: '' },
    noi_dung: { type: String, default: '' },
    video_url: { type: String, default: '' },
    tai_lieu_url: { type: String, default: '' },
    thoi_luong_toi_thieu_phut: { type: Number, default: 10, min: 1 },
    yeu_cau_face_ai: { type: Boolean, default: true },
    chu_ky_kiem_tra_phut: { type: Number, default: 5, min: 1 },
    thu_tu: { type: Number, default: 1 },
    is_published: { type: Boolean, default: true }
  },
  { timestamps: true, collection: 'online_lessons' }
);

const presenceLogItemSchema = new mongoose.Schema(
  {
    at: { type: Date, default: Date.now },
    verified: { type: Boolean, default: true },
    similarity: { type: Number, default: null },
    note: { type: String, default: '' }
  },
  { _id: false }
);

const lessonProgressSchema = new mongoose.Schema(
  {
    lesson_id: { type: mongoose.Schema.Types.ObjectId, ref: 'OnlineLesson', required: true, index: true },
    lop_hoc_phan_id: { type: Number, required: true, index: true },
    sinh_vien_id: { type: Number, required: true, index: true },
    thoi_gian_da_hoc_giay: { type: Number, default: 0 },
    so_lan_xac_thuc_ok: { type: Number, default: 0 },
    so_lan_xac_thuc_fail: { type: Number, default: 0 },
    da_hoan_thanh: { type: Boolean, default: false },
    completed_at: { type: Date, default: null },
    last_verified_at: { type: Date, default: null },
    presence_logs: { type: [presenceLogItemSchema], default: [] }
  },
  { timestamps: true, collection: 'online_lesson_progress' }
);

lessonProgressSchema.index({ lesson_id: 1, sinh_vien_id: 1 }, { unique: true });

const OnlineQuizQuestionSet =
  mongoose.models.OnlineQuizQuestionSet || mongoose.model('OnlineQuizQuestionSet', onlineQuizQuestionSetSchema);
const AttemptDraft =
  mongoose.models.AttemptDraft || mongoose.model('AttemptDraft', attemptDraftSchema);
const ProctorEventLog =
  mongoose.models.ProctorEventLog || mongoose.model('ProctorEventLog', proctorEventLogSchema);
const OnlineLesson =
  mongoose.models.OnlineLesson || mongoose.model('OnlineLesson', onlineLessonSchema);
const LessonProgress =
  mongoose.models.LessonProgress || mongoose.model('LessonProgress', lessonProgressSchema);

module.exports = {
  OnlineQuizQuestionSet,
  AttemptDraft,
  ProctorEventLog,
  OnlineLesson,
  LessonProgress
};
