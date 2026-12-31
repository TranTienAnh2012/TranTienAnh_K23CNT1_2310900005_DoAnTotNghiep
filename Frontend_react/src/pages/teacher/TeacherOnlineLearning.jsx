import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ClipboardList,
  Clock,
  Edit3,
  Eye,
  FileText,
  Film,
  Plus,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  UploadCloud,
  Users,
  Video,
  X,
  AlertTriangle,
  Award,
  Camera,
  ChevronLeft,
  ChevronRight,
  FileUp,
  Search
} from 'lucide-react';
import toast from '../../utils/notify';
import { teacherService } from '../../services/teacherService';
import QuestionBulkImportModal from '../../components/online/QuestionBulkImportModal';

const MAX_QUESTIONS = 500;
const QUESTIONS_PER_PAGE = 20;

const API_HOST = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api').replace(/\/api\/?$/, '');

const resolveAssetUrl = (url) => {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  return `${API_HOST}${url.startsWith('/') ? '' : '/'}${url}`;
};

const FACE_MODE_LABEL = {
  FullProctoring: { text: 'Giám sát AI 3 lớp', cls: 'bg-blue-50 text-[#1B4498] border-blue-200' },
  VerifyStart: { text: 'Xác thực đầu giờ', cls: 'bg-sky-50 text-sky-700 border-sky-200' },
  Off: { text: 'Không dùng Face AI', cls: 'bg-slate-100 text-slate-600 border-slate-200' }
};

const VIOLATION_MODE_LABEL = {
  FlagForReview: { text: 'Gắn cờ hậu kiểm', cls: 'bg-amber-50 text-amber-700 border-amber-200' },
  AutoSubmit: { text: 'Tự động khóa & nộp bài', cls: 'bg-rose-50 text-rose-700 border-rose-200' }
};

const GRADE_CAT_LABEL = {
  GiuaKy: 'Điểm Giữa kỳ',
  ChuyenCan: 'Điểm Chuyên cần',
  Khac: 'Luyện tập (Không đồng bộ)'
};

const ATTEMPT_STATUS_META = {
  DangLam: { text: 'Đang làm', cls: 'bg-sky-100 text-sky-700' },
  DaNop: { text: 'Chờ chấm tự luận', cls: 'bg-amber-100 text-amber-700' },
  DaCham: { text: 'Đã chấm điểm', cls: 'bg-emerald-100 text-emerald-700' },
  BiDinhChi: { text: 'Bị đình chỉ (Auto-Submit)', cls: 'bg-rose-100 text-rose-700' }
};

const createEmptyQuestion = (type = 'SingleChoice', index = 1) => ({
  question_id: `q_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
  type,
  content: '',
  options:
    type === 'Essay'
      ? []
      : [
          { key: 'A', text: '' },
          { key: 'B', text: '' },
          { key: 'C', text: '' },
          { key: 'D', text: '' }
        ],
  correct_answers: type === 'Essay' ? [] : ['A'],
  points: type === 'Essay' ? 2 : 1,
  explanation: '',
  order: index
});

const DEMO_QUESTIONS = [
  {
    question_id: 'demo_q1',
    type: 'SingleChoice',
    content: 'Trong kiến trúc Polyglot Persistence của SmartEdu, dữ liệu nào nên lưu ở MySQL để đảm bảo tính toàn vẹn ACID?',
    options: [
      { key: 'A', text: 'Điểm số bài kiểm tra và bảng điểm học phần' },
      { key: 'B', text: 'Nháp bài làm auto-save mỗi 15 giây' },
      { key: 'C', text: 'Log sự kiện giám sát camera theo thời gian thực' },
      { key: 'D', text: 'Lịch sử trò chuyện Chatbot AI' }
    ],
    correct_answers: ['A'],
    points: 3,
    explanation: 'MySQL chịu trách nhiệm lưu dữ liệu tài chính, điểm số và quan hệ khóa ngoại ACID.'
  },
  {
    question_id: 'demo_q2',
    type: 'MultipleChoice',
    content: 'Những dấu hiệu nào sau đây được hệ thống Face AI Proctoring cảnh báo vi phạm trong quá trình làm bài? (Chọn nhiều đáp án)',
    options: [
      { key: 'A', text: 'Xuất hiện nhiều hơn 1 khuôn mặt trong khung hình' },
      { key: 'B', text: 'Sinh viên rời khỏi khung hình hoặc chuyển tab trình duyệt' },
      { key: 'C', text: 'Khuôn mặt không khớp với vector đặc trưng đã đăng ký' },
      { key: 'D', text: 'Sinh viên nhìn thẳng vào màn hình làm bài' }
    ],
    correct_answers: ['A', 'B', 'C'],
    points: 4,
    explanation: 'Hệ thống phát hiện MULTI_FACE, NO_FACE, TAB_SWITCH và FACE_MISMATCH.'
  },
  {
    question_id: 'demo_q3',
    type: 'Essay',
    content: 'Trình bày ngắn gọn lợi ích của việc tách nguyên lý Single Responsibility (SRP) trong xây dựng hệ thống quản lý đào tạo.',
    options: [],
    correct_answers: [],
    points: 3,
    explanation: 'Giảng viên chấm tự luận dựa trên tính rõ ràng và đúng trọng tâm.'
  }
];

function formatDurationSec(sec = 0) {
  const s = Math.max(0, Number(sec) || 0);
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}p ${String(r).padStart(2, '0')}s`;
}

export default function TeacherOnlineLearning() {
  const [activeTab, setActiveTab] = useState('assignments');
  const [courses, setCourses] = useState([]);
  const [selectedCourseId, setSelectedCourseId] = useState('');
  const [assignments, setAssignments] = useState([]);
  const [lessons, setLessons] = useState([]);
  const [loading, setLoading] = useState(true);

  // Assignment Editor Modal
  const [showAssignmentModal, setShowAssignmentModal] = useState(false);
  const [editingAssignmentId, setEditingAssignmentId] = useState(null);
  const [savingAssignment, setSavingAssignment] = useState(false);
  const [assignmentForm, setAssignmentForm] = useState({
    lop_hoc_phan_id: '',
    tieu_de: '',
    mo_ta: '',
    hang_muc_diem: 'GiuaKy',
    thoi_luong_phut: 30,
    so_lan_lam_toi_da: 1,
    che_do_face_ai: 'FullProctoring',
    che_do_xu_ly_vi_pham: 'FlagForReview',
    gioi_han_vi_pham: 5,
    xao_tron_cau_hoi: true,
    cho_xem_dap_an: true,
    tong_diem: 10,
    trang_thai: 'DaMo',
    gui_thong_bao: true,
    questions: [createEmptyQuestion('SingleChoice', 1)]
  });
  const [showBulkImportModal, setShowBulkImportModal] = useState(false);
  const [questionPage, setQuestionPage] = useState(1);
  const [questionSearch, setQuestionSearch] = useState('');
  const [questionFilter, setQuestionFilter] = useState('all'); // 'all' | 'missing_answer' | 'essay'

  // Submissions & Proctoring Review Modal
  const [reviewModalOpen, setReviewModalOpen] = useState(false);
  const [submissionsData, setSubmissionsData] = useState(null);
  const [loadingSubmissions, setLoadingSubmissions] = useState(false);
  const [selectedAttemptReview, setSelectedAttemptReview] = useState(null);
  const [loadingAttemptDetail, setLoadingAttemptDetail] = useState(false);
  const [gradeForm, setGradeForm] = useState({ diem_tu_luan: '', tong_diem: '', nhan_xet_giang_vien: '', trang_thai: 'DaCham' });
  const [savingGrade, setSavingGrade] = useState(false);
  const [syncingGrades, setSyncingGrades] = useState(false);
  const [lightboxImage, setLightboxImage] = useState(null);

  // Lesson Editor & Progress Modal
  const [showLessonModal, setShowLessonModal] = useState(false);
  const [editingLessonId, setEditingLessonId] = useState(null);
  const [savingLesson, setSavingLesson] = useState(false);
  const [lessonForm, setLessonForm] = useState({
    lop_hoc_phan_id: '',
    tieu_de: '',
    mo_ta: '',
    noi_dung: '',
    video_url: '',
    tai_lieu_url: '',
    thoi_luong_toi_thieu_phut: 10,
    yeu_cau_face_ai: true,
    chu_ky_kiem_tra_phut: 5,
    thu_tu: 1,
    is_published: true,
    gui_thong_bao: true
  });

  const [progressModalOpen, setProgressModalOpen] = useState(false);
  const [lessonProgressData, setLessonProgressData] = useState(null);
  const [loadingProgress, setLoadingProgress] = useState(false);

  const loadData = async (courseId = selectedCourseId) => {
    setLoading(true);
    try {
      const params = courseId ? { lop_hoc_phan_id: courseId } : {};
      const [coursesRes, assignRes, lessonRes] = await Promise.all([
        teacherService.getMyCourses(),
        teacherService.getOnlineAssignments(params),
        teacherService.getOnlineLessons(params)
      ]);
      const courseList = coursesRes?.data || [];
      setCourses(courseList);
      setAssignments(assignRes?.data || []);
      setLessons(lessonRes?.data || []);
    } catch (err) {
      toast.error(err.message || 'Không thể tải dữ liệu Học trực tuyến.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleCourseFilterChange = (val) => {
    setSelectedCourseId(val);
    loadData(val);
  };

  const summary = useMemo(() => {
    const totalAssignments = assignments.length;
    const totalSubmissions = assignments.reduce((s, a) => s + Number(a.da_nop || 0), 0);
    const totalFlagged = assignments.reduce((s, a) => s + Number(a.co_vi_pham || 0), 0);
    const totalLessons = lessons.length;
    return { totalAssignments, totalSubmissions, totalFlagged, totalLessons };
  }, [assignments, lessons]);

  // --- ASSIGNMENT EDITOR HANDLERS ---
  const openCreateAssignment = () => {
    setEditingAssignmentId(null);
    setAssignmentForm({
      lop_hoc_phan_id: selectedCourseId || (courses[0]?.id ? String(courses[0].id) : ''),
      tieu_de: '',
      mo_ta: '',
      hang_muc_diem: 'GiuaKy',
      thoi_luong_phut: 30,
      so_lan_lam_toi_da: 1,
      che_do_face_ai: 'FullProctoring',
      che_do_xu_ly_vi_pham: 'FlagForReview',
      gioi_han_vi_pham: 5,
      xao_tron_cau_hoi: true,
      cho_xem_dap_an: true,
      tong_diem: 10,
      trang_thai: 'DaMo',
      gui_thong_bao: true,
      questions: [createEmptyQuestion('SingleChoice', 1)]
    });
    setShowAssignmentModal(true);
    setQuestionPage(1);
    setQuestionSearch('');
    setQuestionFilter('all');
  };

  const openEditAssignment = async (id) => {
    try {
      const res = await teacherService.getOnlineAssignmentDetail(id);
      const d = res?.data;
      if (!d) return;
      setEditingAssignmentId(id);
      setAssignmentForm({
        lop_hoc_phan_id: String(d.lop_hoc_phan_id),
        tieu_de: d.tieu_de || '',
        mo_ta: d.mo_ta || '',
        hang_muc_diem: d.hang_muc_diem || 'GiuaKy',
        thoi_luong_phut: d.thoi_luong_phut || 30,
        so_lan_lam_toi_da: d.so_lan_lam_toi_da || 1,
        che_do_face_ai: d.che_do_face_ai || 'FullProctoring',
        che_do_xu_ly_vi_pham: d.che_do_xu_ly_vi_pham || 'FlagForReview',
        gioi_han_vi_pham: d.gioi_han_vi_pham || 5,
        xao_tron_cau_hoi: Boolean(d.xao_tron_cau_hoi),
        cho_xem_dap_an: Boolean(d.cho_xem_dap_an),
        tong_diem: Number(d.tong_diem || 10),
        trang_thai: d.trang_thai || 'DaMo',
        gui_thong_bao: false,
        questions: d.questions?.length ? d.questions : [createEmptyQuestion('SingleChoice', 1)]
      });
      setQuestionPage(1);
      setQuestionSearch('');
      setQuestionFilter('all');
      setShowAssignmentModal(true);
    } catch (err) {
      toast.error(err.message || 'Không thể mở chi tiết bài tập.');
    }
  };

  const addQuestion = (type) => {
    if (assignmentForm.questions.length >= MAX_QUESTIONS) {
      toast.error(`Mỗi bài kiểm tra chỉ hỗ trợ tối đa ${MAX_QUESTIONS} câu hỏi.`);
      return;
    }
    setAssignmentForm((prev) => {
      const next = [...prev.questions, createEmptyQuestion(type, prev.questions.length + 1)];
      setQuestionPage(Math.ceil(next.length / QUESTIONS_PER_PAGE));
      return { ...prev, questions: next };
    });
  };

  const handleApplyBulkImport = (importedQuestions, mode = 'append') => {
    setAssignmentForm((prev) => {
      // Nếu đề hiện tại chỉ có đúng 1 câu trống mặc định, tự động thay thế luôn cho gọn
      const hasOnlySingleEmpty =
        prev.questions.length === 1 && !String(prev.questions[0]?.content || '').trim();
      const base = mode === 'replace' || hasOnlySingleEmpty ? [] : prev.questions;
      const merged = [...base, ...importedQuestions]
        .slice(0, MAX_QUESTIONS)
        .map((q, idx) => ({ ...q, order: idx + 1 }));
      return { ...prev, questions: merged };
    });
    setQuestionPage(1);
    setQuestionSearch('');
    setQuestionFilter('all');
    toast.success(`Đã nạp ${importedQuestions.length} câu hỏi vào ngân hàng đề!`);
  };

  const missingAnswerCount = useMemo(
    () =>
      assignmentForm.questions.filter(
        (q) => q.type !== 'Essay' && (!Array.isArray(q.correct_answers) || q.correct_answers.length === 0)
      ).length,
    [assignmentForm.questions]
  );

  const filteredQuestionEntries = useMemo(() => {
    const kw = questionSearch.trim().toLowerCase();
    return assignmentForm.questions
      .map((q, realIdx) => ({ q, realIdx }))
      .filter(({ q, realIdx }) => {
        if (questionFilter === 'missing_answer') {
          if (q.type === 'Essay' || (q.correct_answers && q.correct_answers.length > 0)) return false;
        } else if (questionFilter === 'essay') {
          if (q.type !== 'Essay') return false;
        }
        if (!kw) return true;
        const numMatch = String(realIdx + 1) === kw || `câu ${realIdx + 1}`.includes(kw);
        return numMatch || String(q.content || '').toLowerCase().includes(kw);
      });
  }, [assignmentForm.questions, questionSearch, questionFilter]);

  const totalQuestionPages = Math.max(1, Math.ceil(filteredQuestionEntries.length / QUESTIONS_PER_PAGE));
  const safeQuestionPage = Math.min(questionPage, totalQuestionPages);
  const pagedQuestionEntries = useMemo(() => {
    const start = (safeQuestionPage - 1) * QUESTIONS_PER_PAGE;
    return filteredQuestionEntries.slice(start, start + QUESTIONS_PER_PAGE);
  }, [filteredQuestionEntries, safeQuestionPage]);

  const updateQuestionField = (idx, field, value) => {
    setAssignmentForm((prev) => {
      const next = [...prev.questions];
      const q = { ...next[idx], [field]: value };
      if (field === 'type') {
        if (value === 'Essay') {
          q.options = [];
          q.correct_answers = [];
        } else if (!q.options || q.options.length === 0) {
          q.options = [
            { key: 'A', text: '' },
            { key: 'B', text: '' },
            { key: 'C', text: '' },
            { key: 'D', text: '' }
          ];
          q.correct_answers = ['A'];
        } else if (value === 'SingleChoice' && q.correct_answers.length > 1) {
          q.correct_answers = [q.correct_answers[0]];
        }
      }
      next[idx] = q;
      return { ...prev, questions: next };
    });
  };

  const updateQuestionOption = (qIdx, optIdx, text) => {
    setAssignmentForm((prev) => {
      const next = [...prev.questions];
      const opts = [...(next[qIdx].options || [])];
      opts[optIdx] = { ...opts[optIdx], text };
      next[qIdx] = { ...next[qIdx], options: opts };
      return { ...prev, questions: next };
    });
  };

  const toggleCorrectAnswer = (qIdx, key) => {
    setAssignmentForm((prev) => {
      const next = [...prev.questions];
      const q = { ...next[qIdx] };
      if (q.type === 'SingleChoice') {
        q.correct_answers = [key];
      } else {
        const set = new Set(q.correct_answers || []);
        if (set.has(key)) set.delete(key);
        else set.add(key);
        q.correct_answers = [...set];
      }
      next[qIdx] = q;
      return { ...prev, questions: next };
    });
  };

  const removeQuestion = (idx) => {
    setAssignmentForm((prev) => ({
      ...prev,
      questions: prev.questions.filter((_, i) => i !== idx)
    }));
  };

  const handleSaveAssignment = async (e) => {
    e.preventDefault();
    if (!assignmentForm.lop_hoc_phan_id) return toast.error('Vui lòng chọn lớp học phần.');
    if (!assignmentForm.tieu_de.trim()) return toast.error('Vui lòng nhập tiêu đề bài kiểm tra.');
    const validQs = assignmentForm.questions.filter((q) => q.content.trim() !== '');
    if (validQs.length === 0) return toast.error('Cần có ít nhất 1 câu hỏi có nội dung.');
    if (validQs.length > MAX_QUESTIONS) {
      return toast.error(`Mỗi bài kiểm tra hỗ trợ tối đa ${MAX_QUESTIONS} câu hỏi (hiện có ${validQs.length} câu).`);
    }

    setSavingAssignment(true);
    try {
      const payload = {
        ...assignmentForm,
        lop_hoc_phan_id: Number(assignmentForm.lop_hoc_phan_id),
        questions: validQs
      };
      if (editingAssignmentId) {
        await teacherService.updateOnlineAssignment(editingAssignmentId, payload);
        toast.success('Đã cập nhật bài tập / kiểm tra.');
      } else {
        await teacherService.createOnlineAssignment(payload);
        toast.success('Đã tạo mới bài tập / kiểm tra & gửi thông báo sinh viên!');
      }
      setShowAssignmentModal(false);
      loadData();
    } catch (err) {
      toast.error(err.message || 'Lỗi lưu bài tập/kiểm tra.');
    } finally {
      setSavingAssignment(false);
    }
  };

  const handleDeleteAssignment = async (id, title) => {
    if (!window.confirm(`Xóa bài kiểm tra "${title}"?`)) return;
    try {
      await teacherService.deleteOnlineAssignment(id);
      toast.success('Đã xóa bài kiểm tra.');
      loadData();
    } catch (err) {
      toast.error(err.message || 'Không thể xóa bài kiểm tra.');
    }
  };

  // --- SUBMISSIONS & PROCTORING REVIEW ---
  const openSubmissionsModal = async (assignmentId) => {
    setReviewModalOpen(true);
    setSelectedAttemptReview(null);
    setLoadingSubmissions(true);
    try {
      const res = await teacherService.getAssignmentSubmissions(assignmentId);
      setSubmissionsData(res?.data || null);
    } catch (err) {
      toast.error(err.message || 'Không thể tải danh sách bài nộp.');
      setReviewModalOpen(false);
    } finally {
      setLoadingSubmissions(false);
    }
  };

  const openAttemptReview = async (attemptId) => {
    setLoadingAttemptDetail(true);
    try {
      const res = await teacherService.reviewStudentAttempt(attemptId);
      const d = res?.data;
      setSelectedAttemptReview(d);
      setGradeForm({
        diem_tu_luan: d?.attempt?.diem_tu_luan ?? '',
        tong_diem: d?.attempt?.tong_diem ?? '',
        nhan_xet_giang_vien: d?.attempt?.nhan_xet_giang_vien || '',
        trang_thai: d?.attempt?.trang_thai === 'BiDinhChi' ? 'BiDinhChi' : 'DaCham'
      });
    } catch (err) {
      toast.error(err.message || 'Không thể tải chi tiết bài làm.');
    } finally {
      setLoadingAttemptDetail(false);
    }
  };

  const handleSaveGrade = async () => {
    if (!selectedAttemptReview?.attempt?.id) return;
    setSavingGrade(true);
    try {
      await teacherService.gradeStudentAttempt(selectedAttemptReview.attempt.id, gradeForm);
      toast.success('Đã lưu điểm & nhận xét cho sinh viên!');
      if (submissionsData?.assignment?.id) {
        const res = await teacherService.getAssignmentSubmissions(submissionsData.assignment.id);
        setSubmissionsData(res?.data || null);
      }
      await openAttemptReview(selectedAttemptReview.attempt.id);
      loadData();
    } catch (err) {
      toast.error(err.message || 'Lỗi lưu điểm bài làm.');
    } finally {
      setSavingGrade(false);
    }
  };

  const handleSyncGrades = async (assignmentId) => {
    if (
      !window.confirm(
        'Đồng bộ điểm cao nhất của các sinh viên đã chấm sang Bảng điểm học phần và tự động tính lại thang 9 bậc NTU?'
      )
    ) {
      return;
    }
    setSyncingGrades(true);
    try {
      const res = await teacherService.syncAssignmentGrades(assignmentId);
      toast.success(res?.message || 'Đồng bộ điểm thành công!');
      if (reviewModalOpen && submissionsData?.assignment?.id === assignmentId) {
        const subRes = await teacherService.getAssignmentSubmissions(assignmentId);
        setSubmissionsData(subRes?.data || null);
      }
      loadData();
    } catch (err) {
      toast.error(err.message || 'Lỗi đồng bộ bảng điểm.');
    } finally {
      setSyncingGrades(false);
    }
  };

  // --- LESSON HANDLERS ---
  const openCreateLesson = () => {
    setEditingLessonId(null);
    setLessonForm({
      lop_hoc_phan_id: selectedCourseId || (courses[0]?.id ? String(courses[0].id) : ''),
      tieu_de: '',
      mo_ta: '',
      noi_dung: '',
      video_url: '',
      tai_lieu_url: '',
      thoi_luong_toi_thieu_phut: 10,
      yeu_cau_face_ai: true,
      chu_ky_kiem_tra_phut: 5,
      thu_tu: lessons.length + 1,
      is_published: true,
      gui_thong_bao: true
    });
    setShowLessonModal(true);
  };

  const openEditLesson = (l) => {
    setEditingLessonId(l.id);
    setLessonForm({
      lop_hoc_phan_id: String(l.lop_hoc_phan_id),
      tieu_de: l.tieu_de || '',
      mo_ta: l.mo_ta || '',
      noi_dung: l.noi_dung || '',
      video_url: l.video_url || '',
      tai_lieu_url: l.tai_lieu_url || '',
      thoi_luong_toi_thieu_phut: l.thoi_luong_toi_thieu_phut || 10,
      yeu_cau_face_ai: Boolean(l.yeu_cau_face_ai),
      chu_ky_kiem_tra_phut: l.chu_ky_kiem_tra_phut || 5,
      thu_tu: l.thu_tu || 1,
      is_published: Boolean(l.is_published),
      gui_thong_bao: false
    });
    setShowLessonModal(true);
  };

  const handleSaveLesson = async (e) => {
    e.preventDefault();
    if (!lessonForm.lop_hoc_phan_id) return toast.error('Vui lòng chọn lớp học phần.');
    if (!lessonForm.tieu_de.trim()) return toast.error('Vui lòng nhập tiêu đề bài giảng.');

    setSavingLesson(true);
    try {
      const payload = { ...lessonForm, lop_hoc_phan_id: Number(lessonForm.lop_hoc_phan_id) };
      if (editingLessonId) {
        await teacherService.updateOnlineLesson(editingLessonId, payload);
        toast.success('Đã cập nhật bài giảng E-Learning.');
      } else {
        await teacherService.createOnlineLesson(payload);
        toast.success('Đã tạo bài giảng E-Learning mới!');
      }
      setShowLessonModal(false);
      loadData();
    } catch (err) {
      toast.error(err.message || 'Lỗi lưu bài giảng.');
    } finally {
      setSavingLesson(false);
    }
  };

  const handleDeleteLesson = async (id, title) => {
    if (!window.confirm(`Xóa bài giảng "${title}"?`)) return;
    try {
      await teacherService.deleteOnlineLesson(id);
      toast.success('Đã xóa bài giảng.');
      loadData();
    } catch (err) {
      toast.error(err.message || 'Lỗi xóa bài giảng.');
    }
  };

  const openLessonProgress = async (lessonId) => {
    setProgressModalOpen(true);
    setLoadingProgress(true);
    try {
      const res = await teacherService.getOnlineLessonProgress(lessonId);
      setLessonProgressData(res?.data || null);
    } catch (err) {
      toast.error(err.message || 'Không thể tải tiến độ học sinh viên.');
      setProgressModalOpen(false);
    } finally {
      setLoadingProgress(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 text-[#1B4498] text-xs font-semibold mb-2">
              <ShieldCheck className="w-3.5 h-3.5" />
              E-LEARNING & AI PROCTORING (FACE AI + POLYGLOT DB)
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
              Học trực tuyến & Bài tập Kiểm tra Giám sát AI
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Giao bài kiểm tra trắc nghiệm/tự luận tích hợp nhận diện khuôn mặt Face AI 3 lớp, hậu kiểm vi phạm và đồng bộ trực tiếp vào bảng điểm NTU.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={() => loadData()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 text-sm font-medium hover:bg-slate-50"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              Làm mới
            </button>
            {activeTab === 'assignments' ? (
              <button
                onClick={openCreateAssignment}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1B4498] text-white text-sm font-semibold hover:bg-[#15367a] shadow-sm"
              >
                <Plus className="w-4 h-4" />
                Tạo Bài tập / Kiểm tra AI
              </button>
            ) : (
              <button
                onClick={openCreateLesson}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1B4498] text-white text-sm font-semibold hover:bg-[#15367a] shadow-sm"
              >
                <Plus className="w-4 h-4" />
                Tạo Bài giảng E-Learning
              </button>
            )}
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-5">
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
            <div className="text-xs font-medium text-slate-500">Tổng bài kiểm tra</div>
            <div className="text-2xl font-bold text-[#1B4498] mt-1">{summary.totalAssignments}</div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
            <div className="text-xs font-medium text-slate-500">Lượt sinh viên đã nộp</div>
            <div className="text-2xl font-bold text-emerald-700 mt-1">{summary.totalSubmissions}</div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
            <div className="text-xs font-medium text-slate-500">Bài làm bị AI gắn cờ</div>
            <div className="text-2xl font-bold text-amber-600 mt-1">{summary.totalFlagged}</div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
            <div className="text-xs font-medium text-slate-500">Bài giảng E-Learning</div>
            <div className="text-2xl font-bold text-slate-800 mt-1">{summary.totalLessons}</div>
          </div>
        </div>
      </div>

      {/* Tabs + Course Filter */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="inline-flex bg-slate-100 p-1 rounded-xl w-full md:w-auto">
          <button
            onClick={() => setActiveTab('assignments')}
            className={`flex-1 md:flex-none inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition ${
              activeTab === 'assignments' ? 'bg-white text-[#1B4498] shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ClipboardList className="w-4 h-4" />
            Bài tập & Kiểm tra ({assignments.length})
          </button>
          <button
            onClick={() => setActiveTab('lessons')}
            className={`flex-1 md:flex-none inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition ${
              activeTab === 'lessons' ? 'bg-white text-[#1B4498] shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            Bài giảng E-Learning ({lessons.length})
          </button>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-2 w-full md:w-auto min-w-0">
          <span className="text-xs font-semibold text-slate-500 whitespace-nowrap shrink-0">Lọc theo Lớp HP:</span>
          <select
            value={selectedCourseId}
            onChange={(e) => handleCourseFilterChange(e.target.value)}
            className="w-full md:w-72 min-h-[44px] md:min-h-0 rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#1B4498]/20 focus:border-[#1B4498]"
          >
            <option value="">-- Tất cả lớp học phần phụ trách ({courses.length}) --</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.ma_lhp} — {c.ten_mon} ({c.ten_lhp})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* TAB 1: ASSIGNMENTS LIST */}
      {activeTab === 'assignments' && (
        <div className="space-y-4">
          {loading ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-slate-500">
              Đang tải danh sách bài tập & kiểm tra...
            </div>
          ) : assignments.length === 0 ? (
            <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-12 text-center">
              <ClipboardList className="w-12 h-12 text-slate-300 mx-auto mb-3" />
              <h3 className="text-base font-semibold text-slate-800">Chưa có bài tập / kiểm tra trực tuyến nào</h3>
              <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
                Tạo ngay đề trắc nghiệm hoặc tự luận có giám sát Face AI 3 lớp, tự động chấm điểm và đồng bộ vào bảng điểm lớp học phần.
              </p>
              <button
                onClick={openCreateAssignment}
                className="mt-4 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1B4498] text-white text-sm font-semibold hover:bg-[#15367a]"
              >
                <Plus className="w-4 h-4" />
                Tạo bài kiểm tra đầu tiên
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
              {assignments.map((a) => {
                const faceMeta = FACE_MODE_LABEL[a.che_do_face_ai] || FACE_MODE_LABEL.FullProctoring;
                const violMeta = VIOLATION_MODE_LABEL[a.che_do_xu_ly_vi_pham] || VIOLATION_MODE_LABEL.FlagForReview;
                return (
                  <div
                    key={a.id}
                    className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm hover:border-blue-300 transition flex flex-col justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5 mb-2">
                            <span className="px-2.5 py-0.5 rounded-md bg-slate-100 text-slate-700 text-xs font-semibold">
                              {a.ma_lhp}
                            </span>
                            <span className={`px-2.5 py-0.5 rounded-md border text-xs font-semibold ${faceMeta.cls}`}>
                              {faceMeta.text}
                            </span>
                            <span className={`px-2.5 py-0.5 rounded-md border text-xs font-semibold ${violMeta.cls}`}>
                              {violMeta.text} (≤ {a.gioi_han_vi_pham})
                            </span>
                          </div>
                          <h3 className="text-base font-bold text-slate-900">{a.tieu_de}</h3>
                          <p className="text-xs text-slate-500 mt-0.5">
                            {a.ten_mon} • {a.ten_lhp} • {GRADE_CAT_LABEL[a.hang_muc_diem] || a.hang_muc_diem}
                          </p>
                        </div>
                        <span
                          className={`px-2.5 py-1 rounded-full text-xs font-semibold shrink-0 ${
                            a.trang_thai === 'DaMo'
                              ? 'bg-emerald-50 text-emerald-700'
                              : a.trang_thai === 'DaDong'
                              ? 'bg-slate-100 text-slate-600'
                              : 'bg-amber-50 text-amber-700'
                          }`}
                        >
                          {a.trang_thai === 'DaMo' ? 'Đang mở' : a.trang_thai === 'DaDong' ? 'Đã đóng' : 'Bản nháp'}
                        </span>
                      </div>

                      {a.mo_ta && <p className="text-sm text-slate-600 mt-2 line-clamp-2">{a.mo_ta}</p>}

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-4">
                        <div className="rounded-xl bg-slate-50 p-2.5 text-center">
                          <div className="text-[11px] text-slate-500">Câu hỏi</div>
                          <div className="text-sm font-bold text-slate-800">{a.so_cau_hoi} câu</div>
                        </div>
                        <div className="rounded-xl bg-slate-50 p-2.5 text-center">
                          <div className="text-[11px] text-slate-500">Thời lượng</div>
                          <div className="text-sm font-bold text-slate-800">{a.thoi_luong_phut} phút</div>
                        </div>
                        <div className="rounded-xl bg-slate-50 p-2.5 text-center">
                          <div className="text-[11px] text-slate-500">Đã nộp</div>
                          <div className="text-sm font-bold text-[#1B4498]">
                            {a.da_nop || 0}/{a.si_so_lop || 0}
                          </div>
                        </div>
                        <div className="rounded-xl bg-slate-50 p-2.5 text-center">
                          <div className="text-[11px] text-slate-500">Cảnh báo AI</div>
                          <div className={`text-sm font-bold ${Number(a.co_vi_pham) > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                            {a.co_vi_pham || 0} lượt
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          onClick={() => openSubmissionsModal(a.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#1B4498] text-white text-xs font-semibold hover:bg-[#15367a]"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Bài nộp & Hậu kiểm AI
                        </button>
                        {['GiuaKy', 'ChuyenCan'].includes(a.hang_muc_diem) && (
                          <button
                            onClick={() => handleSyncGrades(a.id)}
                            disabled={syncingGrades}
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700 text-xs font-semibold hover:bg-emerald-100"
                          >
                            <UploadCloud className="w-3.5 h-3.5" />
                            Đồng bộ Bảng điểm
                          </button>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => openEditAssignment(a.id)}
                          className="p-2 rounded-lg text-slate-500 hover:text-[#1B4498] hover:bg-blue-50"
                          title="Chỉnh sửa đề"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDeleteAssignment(a.id, a.tieu_de)}
                          className="p-2 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50"
                          title="Xóa bài kiểm tra"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: E-LEARNING LESSONS */}
      {activeTab === 'lessons' && (
        <div className="space-y-4">
          {loading ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-slate-500">
              Đang tải danh sách bài giảng...
            </div>
          ) : lessons.length === 0 ? (
            <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-12 text-center">
              <BookOpen className="w-12 h-12 text-slate-300 mx-auto mb-3" />
              <h3 className="text-base font-semibold text-slate-800">Chưa có bài giảng E-Learning nào</h3>
              <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
                Đăng bài giảng video, tài liệu PDF và nội dung tự học kèm xác thực hiện diện Face AI định kỳ cho sinh viên.
              </p>
              <button
                onClick={openCreateLesson}
                className="mt-4 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1B4498] text-white text-sm font-semibold hover:bg-[#15367a]"
              >
                <Plus className="w-4 h-4" />
                Tạo bài giảng đầu tiên
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
              {lessons.map((l) => {
                const done = l.stats?.so_hoan_thanh || 0;
                const total = l.si_so_lop || 0;
                const pct = total > 0 ? Math.round((done / total) * 100) : 0;
                return (
                  <div
                    key={l.id}
                    className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm hover:border-blue-300 transition flex flex-col justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5 mb-2">
                            <span className="px-2.5 py-0.5 rounded-md bg-slate-100 text-slate-700 text-xs font-semibold">
                              {l.ma_lhp} • Bài {l.thu_tu}
                            </span>
                            {l.yeu_cau_face_ai ? (
                              <span className="px-2.5 py-0.5 rounded-md bg-blue-50 text-[#1B4498] border border-blue-200 text-xs font-semibold">
                                Xác thực Face AI (mỗi {l.chu_ky_kiem_tra_phut}p)
                              </span>
                            ) : (
                              <span className="px-2.5 py-0.5 rounded-md bg-slate-100 text-slate-600 text-xs font-semibold">
                                Học tự do
                              </span>
                            )}
                          </div>
                          <h3 className="text-base font-bold text-slate-900">{l.tieu_de}</h3>
                          <p className="text-xs text-slate-500 mt-0.5">
                            {l.ten_mon} ({l.ten_lhp}) • Tối thiểu {l.thoi_luong_toi_thieu_phut} phút
                          </p>
                        </div>
                        <span
                          className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                            l.is_published ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {l.is_published ? 'Đã xuất bản' : 'Ẩn'}
                        </span>
                      </div>

                      {l.mo_ta && <p className="text-sm text-slate-600 mt-2 line-clamp-2">{l.mo_ta}</p>}

                      <div className="flex flex-wrap items-center gap-2 mt-3 text-xs text-slate-600">
                        {l.video_url && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 font-medium">
                            <Film className="w-3.5 h-3.5" /> Có Video bài giảng
                          </span>
                        )}
                        {l.tai_lieu_url && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-teal-50 text-teal-700 font-medium">
                            <FileText className="w-3.5 h-3.5" /> Có Tài liệu đính kèm
                          </span>
                        )}
                      </div>

                      <div className="mt-4">
                        <div className="flex justify-between text-xs mb-1">
                          <span className="font-medium text-slate-600">Tiến độ hoàn thành lớp</span>
                          <span className="font-bold text-[#1B4498]">
                            {done}/{total} SV ({pct}%)
                          </span>
                        </div>
                        <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                          <div className="h-full bg-[#1B4498] rounded-full transition-all" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                      <button
                        onClick={() => openLessonProgress(l.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#1B4498] text-white text-xs font-semibold hover:bg-[#15367a]"
                      >
                        <Users className="w-3.5 h-3.5" />
                        Tiến độ & Xác thực Face AI
                      </button>
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => openEditLesson(l)}
                          className="p-2 rounded-lg text-slate-500 hover:text-[#1B4498] hover:bg-blue-50"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDeleteLesson(l.id, l.tieu_de)}
                          className="p-2 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL 1: TẠO / SỬA BÀI TẬP & SOẠN CÂU HỎI                              */}
      {/* ===================================================================== */}
      {showAssignmentModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
          <div className="bg-white rounded-2xl w-full max-w-4xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  {editingAssignmentId ? 'Chỉnh sửa Bài tập / Đề kiểm tra' : 'Tạo Bài tập / Kiểm tra AI Proctoring'}
                </h2>
                <p className="text-xs text-slate-500">
                  Metadata lưu MySQL ACID • Ngân hàng câu hỏi & Log giám sát lưu MongoDB
                </p>
              </div>
              <button onClick={() => setShowAssignmentModal(false)} className="p-2 rounded-lg hover:bg-slate-200">
                <X className="w-5 h-5 text-slate-600" />
              </button>
            </div>

            <form onSubmit={handleSaveAssignment} className="flex-1 overflow-y-auto p-6 space-y-6">
              {/* General Info */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Lớp học phần *</label>
                  <select
                    required
                    disabled={Boolean(editingAssignmentId)}
                    value={assignmentForm.lop_hoc_phan_id}
                    onChange={(e) => setAssignmentForm({ ...assignmentForm, lop_hoc_phan_id: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-[#1B4498] focus:outline-none disabled:bg-slate-100"
                  >
                    <option value="">-- Chọn lớp học phần --</option>
                    {courses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.ma_lhp} — {c.ten_mon} ({c.ten_lhp})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Hạng mục đồng bộ điểm</label>
                  <select
                    value={assignmentForm.hang_muc_diem}
                    onChange={(e) => setAssignmentForm({ ...assignmentForm, hang_muc_diem: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-[#1B4498] focus:outline-none"
                  >
                    <option value="GiuaKy">Điểm Giữa kỳ (Đồng bộ được vào Bảng điểm)</option>
                    <option value="ChuyenCan">Điểm Chuyên cần (Đồng bộ được vào Bảng điểm)</option>
                    <option value="Khac">Bài luyện tập / Khác (Không đồng bộ)</option>
                  </select>
                </div>
                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Tiêu đề bài tập / kiểm tra *</label>
                  <input
                    required
                    type="text"
                    placeholder="VD: Kiểm tra Giữa kỳ — Kiến trúc phần mềm & AI"
                    value={assignmentForm.tieu_de}
                    onChange={(e) => setAssignmentForm({ ...assignmentForm, tieu_de: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-[#1B4498] focus:outline-none"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Hướng dẫn / Mô tả</label>
                  <textarea
                    rows={2}
                    placeholder="Ghi chú nội quy làm bài, phạm vi kiến thức..."
                    value={assignmentForm.mo_ta}
                    onChange={(e) => setAssignmentForm({ ...assignmentForm, mo_ta: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-[#1B4498] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Thời lượng làm bài (phút)</label>
                  <input
                    type="number"
                    min={1}
                    max={300}
                    value={assignmentForm.thoi_luong_phut}
                    onChange={(e) => setAssignmentForm({ ...assignmentForm, thoi_luong_phut: Number(e.target.value) })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Số lần làm tối đa</label>
                    <input
                      type="number"
                      min={1}
                      max={10}
                      value={assignmentForm.so_lan_lam_toi_da}
                      onChange={(e) => setAssignmentForm({ ...assignmentForm, so_lan_lam_toi_da: Number(e.target.value) })}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Trạng thái</label>
                    <select
                      value={assignmentForm.trang_thai}
                      onChange={(e) => setAssignmentForm({ ...assignmentForm, trang_thai: e.target.value })}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    >
                      <option value="DaMo">Mở ngay cho SV</option>
                      <option value="Nhap">Lưu nháp</option>
                      <option value="DaDong">Đóng bài</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* AI PROCTORING CONFIG PANEL */}
              <div className="rounded-2xl border border-blue-200 bg-blue-50/50 p-4 space-y-4">
                <div className="flex items-center gap-2 text-[#1B4498] font-bold text-sm">
                  <Camera className="w-4 h-4" />
                  Cấu hình Giám sát Khuôn mặt Face AI Proctoring (Làm bài từ xa — Không yêu cầu GPS)
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Chế độ Face AI</label>
                    <select
                      value={assignmentForm.che_do_face_ai}
                      onChange={(e) => setAssignmentForm({ ...assignmentForm, che_do_face_ai: e.target.value })}
                      className="w-full rounded-xl border border-blue-200 bg-white px-3 py-2 text-sm"
                    >
                      <option value="FullProctoring">Full Proctoring (Xác thực + Giám sát 3 lớp)</option>
                      <option value="VerifyStart">Chỉ xác thực 1:1 đầu giờ</option>
                      <option value="Off">Tắt Face AI (Làm bài thường)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Chế độ xử lý vi phạm</label>
                    <select
                      value={assignmentForm.che_do_xu_ly_vi_pham}
                      onChange={(e) => setAssignmentForm({ ...assignmentForm, che_do_xu_ly_vi_pham: e.target.value })}
                      className="w-full rounded-xl border border-blue-200 bg-white px-3 py-2 text-sm"
                    >
                      <option value="FlagForReview">Cảnh báo & Gắn cờ hậu kiểm (Giảng viên duyệt)</option>
                      <option value="AutoSubmit">Tự động khóa & nộp bài khi vượt ngưỡng</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Ngưỡng số lần vi phạm tối đa</label>
                    <input
                      type="number"
                      min={1}
                      max={20}
                      value={assignmentForm.gioi_han_vi_pham}
                      onChange={(e) => setAssignmentForm({ ...assignmentForm, gioi_han_vi_pham: Number(e.target.value) })}
                      className="w-full rounded-xl border border-blue-200 bg-white px-3 py-2 text-sm"
                    />
                  </div>
                </div>
                <div className="flex flex-wrap gap-5 text-xs text-slate-700">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={assignmentForm.xao_tron_cau_hoi}
                      onChange={(e) => setAssignmentForm({ ...assignmentForm, xao_tron_cau_hoi: e.target.checked })}
                      className="rounded text-[#1B4498]"
                    />
                    Xáo trộn thứ tự câu hỏi cho mỗi sinh viên
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={assignmentForm.cho_xem_dap_an}
                      onChange={(e) => setAssignmentForm({ ...assignmentForm, cho_xem_dap_an: e.target.checked })}
                      className="rounded text-[#1B4498]"
                    />
                    Cho phép xem đáp án sau khi nộp bài
                  </label>
                </div>
              </div>

              {/* QUESTION BUILDER */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      Ngân hàng Câu hỏi ({assignmentForm.questions.length} / {MAX_QUESTIONS} câu)
                    </h3>
                    <p className="text-xs text-slate-500">
                      Hệ thống tự động quy đổi điểm trắc nghiệm về thang {assignmentForm.tong_diem} điểm • Hỗ trợ nạp nhanh 50, 100 đến tối đa {MAX_QUESTIONS} câu.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setShowBulkImportModal(true)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#1B4498] text-white text-xs font-bold hover:bg-[#15367a] shadow-xs"
                    >
                      <FileUp className="w-3.5 h-3.5" />
                      Nhập nhanh (Text / Excel / PDF)
                    </button>
                    {!editingAssignmentId && (
                      <button
                        type="button"
                        onClick={() => {
                          setAssignmentForm((prev) => ({
                            ...prev,
                            questions: DEMO_QUESTIONS.map((q, i) => ({ ...q, order: i + 1 }))
                          }));
                          setQuestionPage(1);
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-50 text-amber-700 border border-amber-200 text-xs font-semibold hover:bg-amber-100"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        Nạp 3 câu Demo
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => addQuestion('SingleChoice')}
                      className="px-3 py-1.5 rounded-lg bg-blue-50 text-[#1B4498] text-xs font-semibold hover:bg-blue-100"
                    >
                      + Trắc nghiệm 1 đáp án
                    </button>
                    <button
                      type="button"
                      onClick={() => addQuestion('MultipleChoice')}
                      className="px-3 py-1.5 rounded-lg bg-indigo-50 text-indigo-700 text-xs font-semibold hover:bg-indigo-100"
                    >
                      + Nhiều đáp án
                    </button>
                    <button
                      type="button"
                      onClick={() => addQuestion('Essay')}
                      className="px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 text-xs font-semibold hover:bg-emerald-100"
                    >
                      + Tự luận
                    </button>
                  </div>
                </div>

                {/* Search / Filter / Clear bar (hiện khi có từ 6 câu trở lên hoặc đang lọc) */}
                {(assignmentForm.questions.length > 5 || questionSearch || questionFilter !== 'all') && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <div className="relative flex-1 min-w-[200px]">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={questionSearch}
                        onChange={(e) => {
                          setQuestionSearch(e.target.value);
                          setQuestionPage(1);
                        }}
                        placeholder="Tìm nhanh theo nội dung hoặc số câu (VD: 25)..."
                        className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-1.5 text-xs focus:border-[#1B4498] focus:outline-none"
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 text-xs">
                      <button
                        type="button"
                        onClick={() => {
                          setQuestionFilter('all');
                          setQuestionPage(1);
                        }}
                        className={`px-2.5 py-1 rounded-lg font-semibold ${
                          questionFilter === 'all' ? 'bg-[#1B4498] text-white' : 'bg-white border border-slate-200 text-slate-600'
                        }`}
                      >
                        Tất cả ({assignmentForm.questions.length})
                      </button>
                      {missingAnswerCount > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setQuestionFilter('missing_answer');
                            setQuestionPage(1);
                          }}
                          className={`px-2.5 py-1 rounded-lg font-semibold ${
                            questionFilter === 'missing_answer'
                              ? 'bg-amber-600 text-white'
                              : 'bg-amber-50 border border-amber-200 text-amber-700'
                          }`}
                        >
                          Thiếu đáp án ({missingAnswerCount})
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          if (!window.confirm(`Xóa toàn bộ ${assignmentForm.questions.length} câu hỏi hiện tại?`)) return;
                          setAssignmentForm((prev) => ({
                            ...prev,
                            questions: [createEmptyQuestion('SingleChoice', 1)]
                          }));
                          setQuestionPage(1);
                          setQuestionSearch('');
                          setQuestionFilter('all');
                        }}
                        className="px-2.5 py-1 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 font-semibold hover:bg-rose-100"
                      >
                        Xóa tất cả
                      </button>
                    </div>
                  </div>
                )}

                {pagedQuestionEntries.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500">
                    Không có câu hỏi nào khớp với bộ lọc hiện tại.
                  </div>
                ) : (
                  pagedQuestionEntries.map(({ q, realIdx }) => {
                    const missingAns =
                      q.type !== 'Essay' && (!Array.isArray(q.correct_answers) || q.correct_answers.length === 0);
                    return (
                      <div
                        key={q.question_id || realIdx}
                        className={`rounded-xl border p-4 space-y-3 bg-slate-50/40 ${
                          missingAns ? 'border-amber-300 bg-amber-50/20' : 'border-slate-200'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="px-2.5 py-0.5 rounded-md bg-[#1B4498] text-white text-xs font-bold">
                              Câu {realIdx + 1}
                            </span>
                            <select
                              value={q.type}
                              onChange={(e) => updateQuestionField(realIdx, 'type', e.target.value)}
                              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium"
                            >
                              <option value="SingleChoice">Trắc nghiệm (1 đáp án)</option>
                              <option value="MultipleChoice">Trắc nghiệm (Nhiều đáp án)</option>
                              <option value="Essay">Tự luận</option>
                            </select>
                            <div className="flex items-center gap-1 text-xs">
                              <span className="text-slate-500">Trọng số điểm:</span>
                              <input
                                type="number"
                                step="0.5"
                                min="0.5"
                                value={q.points}
                                onChange={(e) => updateQuestionField(realIdx, 'points', Number(e.target.value))}
                                className="w-16 rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs"
                              />
                            </div>
                            {missingAns && (
                              <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 text-[11px] font-bold">
                                Chưa chọn đáp án đúng
                              </span>
                            )}
                          </div>
                          {assignmentForm.questions.length > 1 && (
                            <button
                              type="button"
                              onClick={() => removeQuestion(realIdx)}
                              className="text-xs text-rose-600 hover:underline font-medium"
                            >
                              Xóa câu
                            </button>
                          )}
                        </div>

                        <textarea
                          rows={2}
                          required
                          placeholder={`Nhập nội dung câu hỏi ${realIdx + 1}...`}
                          value={q.content}
                          onChange={(e) => updateQuestionField(realIdx, 'content', e.target.value)}
                          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                        />

                        {q.type !== 'Essay' ? (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            {(q.options || []).map((opt, optIdx) => {
                              const isChecked = (q.correct_answers || []).includes(opt.key);
                              return (
                                <div
                                  key={opt.key}
                                  className={`flex items-center gap-2 rounded-xl border px-3 py-2 bg-white ${
                                    isChecked ? 'border-emerald-400 ring-1 ring-emerald-200' : 'border-slate-200'
                                  }`}
                                >
                                  <input
                                    type={q.type === 'SingleChoice' ? 'radio' : 'checkbox'}
                                    name={`correct_${q.question_id}`}
                                    checked={isChecked}
                                    onChange={() => toggleCorrectAnswer(realIdx, opt.key)}
                                    className="text-emerald-600 cursor-pointer"
                                    title="Đánh dấu đáp án đúng"
                                  />
                                  <span className="text-xs font-bold text-slate-600 w-4">{opt.key}.</span>
                                  <input
                                    type="text"
                                    placeholder={`Phương án ${opt.key}`}
                                    value={opt.text}
                                    onChange={(e) => updateQuestionOption(realIdx, optIdx, e.target.value)}
                                    className="flex-1 text-sm focus:outline-none"
                                  />
                                </div>
                              );
                            })}
                          </div>
                        ) : (
                          <div className="text-xs text-slate-500 italic bg-white rounded-lg border border-dashed border-slate-300 px-3 py-2">
                            Câu hỏi Tự luận — Sinh viên sẽ nhập câu trả lời văn bản; Giảng viên chấm điểm trong mục "Bài nộp & Hậu kiểm AI".
                          </div>
                        )}
                      </div>
                    );
                  })
                )}

                {totalQuestionPages > 1 && (
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 text-xs text-slate-600">
                    <span>
                      Hiển thị trang <strong>{safeQuestionPage} / {totalQuestionPages}</strong> ({filteredQuestionEntries.length} câu — mỗi trang {QUESTIONS_PER_PAGE} câu)
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={safeQuestionPage <= 1}
                        onClick={() => setQuestionPage((p) => Math.max(1, p - 1))}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 font-semibold"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" /> Trang trước
                      </button>
                      <button
                        type="button"
                        disabled={safeQuestionPage >= totalQuestionPages}
                        onClick={() => setQuestionPage((p) => Math.min(totalQuestionPages, p + 1))}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 font-semibold"
                      >
                        Trang sau <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowAssignmentModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 text-sm font-medium hover:bg-slate-50"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={savingAssignment}
                  className="px-5 py-2 rounded-xl bg-[#1B4498] text-white text-sm font-semibold hover:bg-[#15367a] disabled:opacity-60"
                >
                  {savingAssignment ? 'Đang lưu...' : editingAssignmentId ? 'Cập nhật đề thi' : 'Phát hành bài kiểm tra'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL 2: BÀI NỘP & HẬU KIỂM AI PROCTORING + CHẤM ĐIỂM                  */}
      {/* ===================================================================== */}
      {reviewModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5">
          <div className="bg-white rounded-2xl w-full max-w-6xl h-[92vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-slate-50">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Hậu kiểm AI Proctoring & Chấm bài — {submissionsData?.assignment?.tieu_de || '...'}
                </h2>
                <p className="text-xs text-slate-500">
                  {submissionsData?.assignment?.ma_lhp} • {submissionsData?.assignment?.ten_mon} • Sĩ số lớp:{' '}
                  {submissionsData?.si_so_lop || 0} SV
                </p>
              </div>
              <div className="flex items-center gap-2">
                {['GiuaKy', 'ChuyenCan'].includes(submissionsData?.assignment?.hang_muc_diem) && (
                  <button
                    onClick={() => handleSyncGrades(submissionsData.assignment.id)}
                    disabled={syncingGrades}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-60"
                  >
                    <UploadCloud className="w-4 h-4" />
                    {syncingGrades ? 'Đang đồng bộ...' : 'Đồng bộ điểm vào Bảng điểm'}
                  </button>
                )}
                <button onClick={() => setReviewModalOpen(false)} className="p-2 rounded-lg hover:bg-slate-200">
                  <X className="w-5 h-5 text-slate-600" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-hidden grid grid-cols-1 lg:grid-cols-12">
              {/* Left: Student submissions list */}
              <div className="lg:col-span-5 border-r border-slate-200 overflow-y-auto p-4 space-y-2.5 bg-slate-50/40">
                <div className="text-xs font-bold text-slate-500 uppercase tracking-wider px-1">
                  Danh sách bài làm ({submissionsData?.submissions?.length || 0})
                </div>
                {loadingSubmissions ? (
                  <div className="py-10 text-center text-sm text-slate-500">Đang tải danh sách...</div>
                ) : !submissionsData?.submissions?.length ? (
                  <div className="py-10 text-center text-sm text-slate-500">Chưa có sinh viên nào làm bài này.</div>
                ) : (
                  submissionsData.submissions.map((sub) => {
                    const st = ATTEMPT_STATUS_META[sub.trang_thai] || ATTEMPT_STATUS_META.DaNop;
                    const active = selectedAttemptReview?.attempt?.id === sub.id;
                    const scoreColor =
                      sub.integrity_score >= 80
                        ? 'text-emerald-700 bg-emerald-50'
                        : sub.integrity_score >= 50
                        ? 'text-amber-700 bg-amber-50'
                        : 'text-rose-700 bg-rose-50';
                    return (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() => openAttemptReview(sub.id)}
                        className={`w-full text-left p-3.5 rounded-xl border transition ${
                          active
                            ? 'bg-blue-50/80 border-[#1B4498] shadow-sm'
                            : 'bg-white border-slate-200 hover:border-blue-300'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="font-bold text-sm text-slate-900">{sub.ho_ten}</div>
                            <div className="text-xs text-slate-500">
                              {sub.ma_sv} • {sub.ten_lop || 'N/A'} • Lần {sub.lan_thu}
                            </div>
                          </div>
                          <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${st.cls}`}>{st.text}</span>
                        </div>
                        <div className="flex items-center justify-between mt-2.5 text-xs">
                          <span className="font-semibold text-slate-700">
                            Điểm:{' '}
                            <span className="text-[#1B4498] font-bold">
                              {sub.tong_diem !== null ? sub.tong_diem : sub.diem_trac_nghiem !== null ? `${sub.diem_trac_nghiem} (TN)` : '--'}
                            </span>
                          </span>
                          <div className="flex items-center gap-1.5">
                            <span className={`px-2 py-0.5 rounded-md font-semibold ${scoreColor}`}>
                              Integrity: {sub.integrity_score}/100
                            </span>
                            {sub.so_vi_pham > 0 && (
                              <span className="px-2 py-0.5 rounded-md bg-rose-100 text-rose-700 font-bold">
                                {sub.so_vi_pham} vi phạm
                              </span>
                            )}
                          </div>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>

              {/* Right: Detail review + Proctoring evidence + Grading */}
              <div className="lg:col-span-7 overflow-y-auto p-5 space-y-5">
                {loadingAttemptDetail ? (
                  <div className="py-16 text-center text-sm text-slate-500">Đang tải chi tiết bài làm & bằng chứng AI...</div>
                ) : !selectedAttemptReview ? (
                  <div className="py-20 text-center text-slate-400">
                    <ShieldAlert className="w-12 h-12 mx-auto mb-3 opacity-50" />
                    <p className="text-sm font-medium text-slate-600">
                      Chọn một sinh viên ở cột bên trái để xem bài làm, ảnh bằng chứng AI Proctoring và chấm điểm.
                    </p>
                  </div>
                ) : (
                  <>
                    {/* Grading Box */}
                    <div className="rounded-2xl border border-blue-200 bg-blue-50/40 p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h3 className="font-bold text-slate-900">
                            {selectedAttemptReview.attempt.ho_ten} ({selectedAttemptReview.attempt.ma_sv})
                          </h3>
                          <p className="text-xs text-slate-600">
                            Trắc nghiệm tự động: <strong>{selectedAttemptReview.attempt.diem_trac_nghiem ?? '--'}</strong> •
                            Integrity Score: <strong>{selectedAttemptReview.attempt.integrity_score}/100</strong> (
                            {selectedAttemptReview.attempt.so_vi_pham} vi phạm)
                          </p>
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">Điểm Tự luận</label>
                          <input
                            type="number"
                            step="0.25"
                            min="0"
                            max={selectedAttemptReview.attempt.diem_toi_da || 10}
                            value={gradeForm.diem_tu_luan}
                            onChange={(e) => setGradeForm({ ...gradeForm, diem_tu_luan: e.target.value })}
                            placeholder="VD: 2.5"
                            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            Tổng điểm chốt (/{selectedAttemptReview.attempt.diem_toi_da || 10})
                          </label>
                          <input
                            type="number"
                            step="0.25"
                            min="0"
                            max={selectedAttemptReview.attempt.diem_toi_da || 10}
                            value={gradeForm.tong_diem}
                            onChange={(e) => setGradeForm({ ...gradeForm, tong_diem: e.target.value })}
                            placeholder="Tự cộng TN + TL"
                            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm font-bold text-[#1B4498]"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">Trạng thái duyệt</label>
                          <select
                            value={gradeForm.trang_thai}
                            onChange={(e) => setGradeForm({ ...gradeForm, trang_thai: e.target.value })}
                            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm"
                          >
                            <option value="DaCham">Đã chấm hợp lệ</option>
                            <option value="BiDinhChi">Đình chỉ / Hủy kết quả</option>
                          </select>
                        </div>
                      </div>
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="text"
                          placeholder="Nhận xét của giảng viên (sẽ hiển thị cho sinh viên)..."
                          value={gradeForm.nhan_xet_giang_vien}
                          onChange={(e) => setGradeForm({ ...gradeForm, nhan_xet_giang_vien: e.target.value })}
                          className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                        />
                        <button
                          onClick={handleSaveGrade}
                          disabled={savingGrade}
                          className="px-4 py-2 rounded-xl bg-[#1B4498] text-white text-sm font-semibold hover:bg-[#15367a] disabled:opacity-60"
                        >
                          {savingGrade ? 'Đang lưu...' : 'Lưu điểm'}
                        </button>
                      </div>
                    </div>

                    {/* AI PROCTORING EVIDENCE TIMELINE */}
                    <div className="space-y-2.5">
                      <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                        <ShieldAlert className="w-4 h-4 text-[#1B4498]" />
                        Nhật ký Giám sát Face AI & Ảnh bằng chứng ({selectedAttemptReview.proctor_logs?.length || 0} sự kiện)
                      </h4>
                      {!selectedAttemptReview.proctor_logs?.length ? (
                        <div className="text-xs text-slate-500 bg-slate-50 rounded-xl p-3 border border-slate-200">
                          Không ghi nhận sự kiện giám sát nào (hoặc bài kiểm tra tắt chế độ Face AI).
                        </div>
                      ) : (
                        <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                          {selectedAttemptReview.proctor_logs.map((log, i) => {
                            const sevCls =
                              log.severity === 'Critical'
                                ? 'border-rose-200 bg-rose-50/70'
                                : log.severity === 'Warning'
                                ? 'border-amber-200 bg-amber-50/70'
                                : 'border-emerald-200 bg-emerald-50/50';
                            return (
                              <div key={log._id || i} className={`rounded-xl border p-3 flex items-start justify-between gap-3 ${sevCls}`}>
                                <div className="space-y-0.5">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="text-xs font-bold text-slate-900">{log.event_type}</span>
                                    {log.penalty > 0 && (
                                      <span className="px-1.5 py-0.5 rounded bg-rose-600 text-white text-[10px] font-bold">
                                        -{log.penalty} điểm tin cậy
                                      </span>
                                    )}
                                    {log.similarity_score !== null && log.similarity_score !== undefined && (
                                      <span className="text-[11px] font-semibold text-slate-600">
                                        Độ khớp: {Math.round(log.similarity_score * 100)}%
                                      </span>
                                    )}
                                  </div>
                                  <p className="text-xs text-slate-700">{log.description}</p>
                                  <div className="text-[11px] text-slate-500">
                                    {log.created_at ? new Date(log.created_at).toLocaleString('vi-VN') : ''}
                                  </div>
                                </div>
                                {log.evidence_url && (
                                  <img
                                    src={resolveAssetUrl(log.evidence_url)}
                                    alt={log.event_type}
                                    onClick={() => setLightboxImage(resolveAssetUrl(log.evidence_url))}
                                    className="w-20 h-14 object-cover rounded-lg border border-slate-300 cursor-pointer hover:opacity-90 shrink-0"
                                    title="Nhấn để phóng to ảnh bằng chứng"
                                  />
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* STUDENT ANSWERS */}
                    <div className="space-y-2.5">
                      <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                        <Award className="w-4 h-4 text-[#1B4498]" />
                        Chi tiết Bài làm của Sinh viên
                      </h4>
                      {(selectedAttemptReview.questions || []).map((q, idx) => {
                        const detail = selectedAttemptReview.grading?.details?.find((d) => d.question_id === q.question_id);
                        const stuAns = selectedAttemptReview.answers?.[q.question_id];
                        return (
                          <div key={q.question_id || idx} className="rounded-xl border border-slate-200 p-3.5 bg-white space-y-1.5">
                            <div className="flex items-start justify-between gap-2">
                              <div className="text-sm font-semibold text-slate-900">
                                Câu {idx + 1}. {q.content}
                              </div>
                              {q.type !== 'Essay' ? (
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[11px] font-bold shrink-0 ${
                                    detail?.is_correct ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'
                                  }`}
                                >
                                  {detail?.is_correct ? `Đúng (+${q.points})` : 'Sai (0)'}
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-blue-100 text-[#1B4498] shrink-0">
                                  Tự luận ({q.points}đ)
                                </span>
                              )}
                            </div>
                            {q.type === 'Essay' ? (
                              <div className="rounded-lg bg-slate-50 border border-slate-200 p-2.5 text-sm text-slate-800 whitespace-pre-wrap">
                                {stuAns ? String(stuAns) : <span className="italic text-slate-400">(Sinh viên bỏ trống)</span>}
                              </div>
                            ) : (
                              <div className="text-xs text-slate-600 flex flex-wrap gap-4">
                                <span>
                                  SV chọn:{' '}
                                  <strong className="text-slate-900">
                                    {Array.isArray(stuAns) ? stuAns.join(', ') || '(Trống)' : stuAns || '(Trống)'}
                                  </strong>
                                </span>
                                <span>
                                  Đáp án đúng:{' '}
                                  <strong className="text-emerald-700">{(q.correct_answers || []).join(', ')}</strong>
                                </span>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL 3: TẠO / SỬA BÀI GIẢNG E-LEARNING                                */}
      {/* ===================================================================== */}
      {showLessonModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
          <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <h2 className="text-lg font-bold text-slate-900">
                {editingLessonId ? 'Chỉnh sửa Bài giảng E-Learning' : 'Tạo Bài giảng E-Learning mới'}
              </h2>
              <button onClick={() => setShowLessonModal(false)} className="p-2 rounded-lg hover:bg-slate-200">
                <X className="w-5 h-5 text-slate-600" />
              </button>
            </div>

            <form onSubmit={handleSaveLesson} className="flex-1 overflow-y-auto p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Lớp học phần *</label>
                  <select
                    required
                    disabled={Boolean(editingLessonId)}
                    value={lessonForm.lop_hoc_phan_id}
                    onChange={(e) => setLessonForm({ ...lessonForm, lop_hoc_phan_id: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
                  >
                    <option value="">-- Chọn lớp học phần --</option>
                    {courses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.ma_lhp} — {c.ten_mon}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Thứ tự bài</label>
                  <input
                    type="number"
                    min={1}
                    value={lessonForm.thu_tu}
                    onChange={(e) => setLessonForm({ ...lessonForm, thu_tu: Number(e.target.value) })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Tiêu đề bài giảng *</label>
                <input
                  required
                  type="text"
                  placeholder="VD: Chương 3 — Cơ sở dữ liệu đa mô hình (MySQL & MongoDB)"
                  value={lessonForm.tieu_de}
                  onChange={(e) => setLessonForm({ ...lessonForm, tieu_de: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Mô tả ngắn</label>
                <input
                  type="text"
                  placeholder="Mục tiêu cần đạt sau khi hoàn thành bài giảng..."
                  value={lessonForm.mo_ta}
                  onChange={(e) => setLessonForm({ ...lessonForm, mo_ta: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Link Video bài giảng (YouTube / MP4)</label>
                  <input
                    type="url"
                    placeholder="https://www.youtube.com/watch?v=..."
                    value={lessonForm.video_url}
                    onChange={(e) => setLessonForm({ ...lessonForm, video_url: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Link Tài liệu / Slide PDF</label>
                  <input
                    type="url"
                    placeholder="https://drive.google.com/..."
                    value={lessonForm.tai_lieu_url}
                    onChange={(e) => setLessonForm({ ...lessonForm, tai_lieu_url: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Nội dung bài đọc chi tiết</label>
                <textarea
                  rows={5}
                  placeholder="Nhập nội dung bài giảng, ví dụ minh họa, bài tập tự luyện..."
                  value={lessonForm.noi_dung}
                  onChange={(e) => setLessonForm({ ...lessonForm, noi_dung: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-3.5 grid grid-cols-1 sm:grid-cols-3 gap-3 items-center">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Thời lượng tối thiểu (phút)</label>
                  <input
                    type="number"
                    min={1}
                    max={180}
                    value={lessonForm.thoi_luong_toi_thieu_phut}
                    onChange={(e) => setLessonForm({ ...lessonForm, thoi_luong_toi_thieu_phut: Number(e.target.value) })}
                    className="w-full rounded-lg border border-blue-200 bg-white px-2.5 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Chu kỳ hỏi Face AI (phút)</label>
                  <input
                    type="number"
                    min={1}
                    max={60}
                    disabled={!lessonForm.yeu_cau_face_ai}
                    value={lessonForm.chu_ky_kiem_tra_phut}
                    onChange={(e) => setLessonForm({ ...lessonForm, chu_ky_kiem_tra_phut: Number(e.target.value) })}
                    className="w-full rounded-lg border border-blue-200 bg-white px-2.5 py-1.5 text-sm disabled:opacity-50"
                  />
                </div>
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#1B4498] cursor-pointer pt-4">
                  <input
                    type="checkbox"
                    checked={lessonForm.yeu_cau_face_ai}
                    onChange={(e) => setLessonForm({ ...lessonForm, yeu_cau_face_ai: e.target.checked })}
                  />
                  Bật xác thực hiện diện Face AI
                </label>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowLessonModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 text-sm font-medium"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={savingLesson}
                  className="px-5 py-2 rounded-xl bg-[#1B4498] text-white text-sm font-semibold hover:bg-[#15367a] disabled:opacity-60"
                >
                  {savingLesson ? 'Đang lưu...' : editingLessonId ? 'Cập nhật bài giảng' : 'Đăng bài giảng'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL 4: TIẾN ĐỘ HỌC & XÁC THỰC FACE AI CỦA SINH VIÊN                  */}
      {/* ===================================================================== */}
      {progressModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5">
          <div className="bg-white rounded-2xl w-full max-w-4xl max-h-[88vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="px-4 md:px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-3 md:gap-0 bg-slate-50">
              <div className="min-w-0">
                <h2 className="text-lg font-bold text-slate-900">
                  Tiến độ học & Hiện diện Face AI — {lessonProgressData?.lesson?.tieu_de || '...'}
                </h2>
                <p className="text-xs text-slate-500">
                  Yêu cầu tối thiểu: {lessonProgressData?.lesson?.thoi_luong_toi_thieu_phut || 10} phút •{' '}
                  {lessonProgressData?.lesson?.yeu_cau_face_ai ? 'Có xác thực Face AI' : 'Không yêu cầu Face AI'}
                </p>
              </div>
              <button
                onClick={() => setProgressModalOpen(false)}
                aria-label="Đóng"
                className="p-2 rounded-lg hover:bg-slate-200 shrink-0 max-md:w-11 max-md:h-11 max-md:flex max-md:items-center max-md:justify-center"
              >
                <X className="w-5 h-5 text-slate-600" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 md:p-5">
              {loadingProgress ? (
                <div className="py-12 text-center text-sm text-slate-500">Đang tải bảng tiến độ...</div>
              ) : (
                <>
                {/* Mobile: mỗi sinh viên là 1 thẻ */}
                <div className="md:hidden flex flex-col gap-3">
                  {(lessonProgressData?.students || []).length === 0 ? (
                    <div className="bg-white rounded-xl border border-dashed border-slate-200 py-10 px-4 text-center text-sm text-slate-500">
                      Chưa có dữ liệu tiến độ.
                    </div>
                  ) : (
                    (lessonProgressData?.students || []).map((sv) => (
                      <article key={sv.sinh_vien_id} className="m-card bg-white rounded-xl border border-slate-200 p-4">
                        <header className="flex items-start gap-3">
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="text-[15px] font-bold text-slate-900 leading-snug break-words">{sv.ho_ten}</div>
                            <div className="text-[13px] text-slate-500 break-words">
                              {sv.ma_sv} • {sv.ten_lop || 'N/A'}
                            </div>
                          </div>
                          <div className="shrink-0">
                            {sv.da_hoan_thanh ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-xs font-semibold">
                                <CheckCircle2 className="w-3.5 h-3.5" /> Hoàn thành
                              </span>
                            ) : sv.thoi_gian_da_hoc_giay > 0 ? (
                              <span className="px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 text-xs font-semibold">
                                Đang học
                              </span>
                            ) : (
                              <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-500 text-xs font-semibold">
                                Chưa học
                              </span>
                            )}
                          </div>
                        </header>
                        <dl className="mt-3 pt-3 border-t border-slate-100 grid grid-cols-[minmax(84px,34%)_1fr] gap-x-3 gap-y-2.5 text-[13px]">
                          <dt className="text-slate-500 leading-5">Thời gian học</dt>
                          <dd className="text-slate-800 leading-5 font-medium">{formatDurationSec(sv.thoi_gian_da_hoc_giay)}</dd>
                          <dt className="text-slate-500 leading-5">Tiến độ</dt>
                          <dd className="text-slate-800 leading-5">
                            <div className="flex items-center gap-2">
                              <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                                <div
                                  className={`h-full rounded-full ${sv.da_hoan_thanh ? 'bg-emerald-500' : 'bg-[#1B4498]'}`}
                                  style={{ width: `${sv.phan_tram_tien_do}%` }}
                                />
                              </div>
                              <span className="text-xs font-bold text-slate-700">{sv.phan_tram_tien_do}%</span>
                            </div>
                          </dd>
                          <dt className="text-slate-500 leading-5">Face AI (OK/Fail)</dt>
                          <dd className="text-slate-800 leading-5">
                            <span className="text-emerald-700 font-bold">{sv.so_lan_xac_thuc_ok}</span>
                            <span className="text-slate-400 mx-1">/</span>
                            <span className={sv.so_lan_xac_thuc_fail > 0 ? 'text-rose-600 font-bold' : 'text-slate-500'}>
                              {sv.so_lan_xac_thuc_fail}
                            </span>
                          </dd>
                        </dl>
                      </article>
                    ))
                  )}
                </div>
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 text-left text-xs text-slate-500 uppercase">
                        <th className="py-2.5 px-3">Sinh viên</th>
                        <th className="py-2.5 px-3">Thời gian học</th>
                        <th className="py-2.5 px-3">Tiến độ</th>
                        <th className="py-2.5 px-3">Face AI (OK / Fail)</th>
                        <th className="py-2.5 px-3">Trạng thái</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {(lessonProgressData?.students || []).map((sv) => (
                        <tr key={sv.sinh_vien_id} className="hover:bg-slate-50">
                          <td className="py-3 px-3">
                            <div className="font-semibold text-slate-900">{sv.ho_ten}</div>
                            <div className="text-xs text-slate-500">
                              {sv.ma_sv} • {sv.ten_lop || 'N/A'}
                            </div>
                          </td>
                          <td className="py-3 px-3 font-medium text-slate-700">
                            {formatDurationSec(sv.thoi_gian_da_hoc_giay)}
                          </td>
                          <td className="py-3 px-3 w-40">
                            <div className="flex items-center gap-2">
                              <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                                <div
                                  className={`h-full rounded-full ${sv.da_hoan_thanh ? 'bg-emerald-500' : 'bg-[#1B4498]'}`}
                                  style={{ width: `${sv.phan_tram_tien_do}%` }}
                                />
                              </div>
                              <span className="text-xs font-bold text-slate-700">{sv.phan_tram_tien_do}%</span>
                            </div>
                          </td>
                          <td className="py-3 px-3">
                            <span className="text-emerald-700 font-bold">{sv.so_lan_xac_thuc_ok}</span>
                            <span className="text-slate-400 mx-1">/</span>
                            <span className={sv.so_lan_xac_thuc_fail > 0 ? 'text-rose-600 font-bold' : 'text-slate-500'}>
                              {sv.so_lan_xac_thuc_fail}
                            </span>
                          </td>
                          <td className="py-3 px-3">
                            {sv.da_hoan_thanh ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-xs font-semibold">
                                <CheckCircle2 className="w-3.5 h-3.5" /> Hoàn thành
                              </span>
                            ) : sv.thoi_gian_da_hoc_giay > 0 ? (
                              <span className="px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 text-xs font-semibold">
                                Đang học
                              </span>
                            ) : (
                              <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-500 text-xs font-semibold">
                                Chưa học
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal Nhập nhanh Ngân hàng Câu hỏi (Text / Excel / PDF / Word — tối đa 500 câu) */}
      {showBulkImportModal && (
        <QuestionBulkImportModal
          existingCount={
            assignmentForm.questions.length === 1 && !String(assignmentForm.questions[0]?.content || '').trim()
              ? 0
              : assignmentForm.questions.length
          }
          onClose={() => setShowBulkImportModal(false)}
          onApply={handleApplyBulkImport}
        />
      )}

      {/* Lightbox phóng to ảnh bằng chứng vi phạm */}
      {lightboxImage && (
        <div
          onClick={() => setLightboxImage(null)}
          className="fixed inset-0 z-[60] bg-black/80 flex items-center justify-center p-4 cursor-zoom-out"
        >
          <img src={lightboxImage} alt="Bằng chứng AI Proctoring" className="max-w-full max-h-[85vh] rounded-2xl shadow-2xl" />
        </div>
      )}
    </div>
  );
}
