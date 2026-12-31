import React, { useState, useEffect, useCallback } from 'react';
import Notification from '../../components/common/Notification';
import {
  Bell,
  Send,
  History,
  Search,
  CheckCircle2,
  Clock,
  Trash2,
  Users,
  GraduationCap,
  Building2,
  Radio,
  ShieldCheck,
  AlertCircle,
  RefreshCw,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  User
} from 'lucide-react';
import { notificationService } from '../../services/notificationService';
import { broadcastNewNotification } from '../../hooks/useNotificationCenter';

const TYPE_OPTIONS = [
  { value: 'academic', label: 'Học vụ & Lịch học' },
  { value: 'exam', label: 'Lịch thi & Khảo thí' },
  { value: 'grade', label: 'Điểm số & Đánh giá' },
  { value: 'attendance', label: 'Điểm danh & Chuyên cần' },
  { value: 'system', label: 'Thông báo chung' }
];

const FACULTY_TEMPLATES = [
  {
    title: '📢 Thông báo lịch sinh hoạt & rà soát học vụ Khoa',
    body: 'Ban Chủ nhiệm Khoa đề nghị các lớp sinh hoạt và sinh viên rà soát tiến độ tín chỉ, kiểm tra lịch học và hoàn thiện hồ sơ học vụ trong tuần này.',
    type: 'academic',
    priority: 'HIGH'
  },
  {
    title: '📝 Nhắc nhở hạn hoàn thiện điểm học phần',
    body: 'Khoa kính đề nghị Quý Giảng viên rà soát điểm chuyên cần, giữa kỳ và nộp bảng điểm đúng thời hạn quy định của học kỳ.',
    type: 'grade',
    priority: 'URGENT'
  },
  {
    title: '📅 Thông báo lịch thi kết thúc học phần Khoa',
    body: 'Lịch thi kết thúc học phần đã được cập nhật. Sinh viên vui lòng kiểm tra phòng thi, số báo danh và có mặt trước 15 phút để check-in Face AI + GPS.',
    type: 'exam',
    priority: 'HIGH'
  }
];

const TEACHER_TEMPLATES = [
  {
    title: '📚 Nhắc lịch buổi học & chuẩn bị tài liệu',
    body: 'Các em sinh viên lưu ý chuẩn bị bài đọc và có mặt đúng giờ để thực hiện điểm danh Face AI + GPS khi giảng viên mở ca học.',
    type: 'academic',
    priority: 'NORMAL'
  },
  {
    title: '🧪 Thông báo bài kiểm tra giữa kỳ / nộp bài tập lớn',
    body: 'Giảng viên thông báo kế hoạch kiểm tra giữa kỳ và hạn nộp bài tập lớn của lớp học phần. Sinh viên kiểm tra kỹ yêu cầu và nộp đúng hạn.',
    type: 'grade',
    priority: 'HIGH'
  },
  {
    title: '⚠️ Cảnh báo chuyên cần lớp học phần',
    body: 'Một số sinh viên đang có số buổi vắng sát ngưỡng cấm thi. Đề nghị các em đi học đầy đủ các buổi còn lại để đảm bảo điều kiện dự thi cuối kỳ.',
    type: 'attendance',
    priority: 'URGENT'
  }
];

export default function ScopedNotificationCenter() {
  const [activeTab, setActiveTab] = useState('compose'); // 'compose' | 'history'
  const [metaLoading, setMetaLoading] = useState(true);
  const [meta, setMeta] = useState(null);
  const [metaError, setMetaError] = useState('');

  // History state
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyRows, setHistoryRows] = useState([]);
  const [stats, setStats] = useState({ totalSent: 0, totalRead: 0, totalUnread: 0, readRate: 0 });
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalRecords, setTotalRecords] = useState(0);
  const [filterType, setFilterType] = useState('all');
  const [searchKeyword, setSearchKeyword] = useState('');

  // Compose state
  const [form, setForm] = useState({
    targetType: '',
    lopId: '',
    lopHocPhanId: '',
    sinhVienId: '',
    tieuDe: '',
    noiDung: '',
    loaiThongBao: 'academic',
    mucDoUuTien: 'NORMAL',
    duongDanDieuHuong: '/student/notifications'
  });
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  const isFaculty = meta?.scope === 'faculty';
  const isTeacher = meta?.scope === 'teacher';

  const loadMeta = useCallback(async () => {
    setMetaLoading(true);
    setMetaError('');
    try {
      const res = await notificationService.getScopedMeta();
      const payload = res?.success !== undefined ? res : res?.data;
      if (payload?.success && payload?.data) {
        const d = payload.data;
        setMeta(d);
        setForm((prev) => ({
          ...prev,
          targetType: prev.targetType || (d.scope === 'faculty' ? 'faculty_students' : 'course'),
          lopId: prev.lopId || d.classes?.[0]?.id || '',
          lopHocPhanId: prev.lopHocPhanId || d.courses?.[0]?.id || '',
          sinhVienId: prev.sinhVienId || d.students?.[0]?.id || ''
        }));
      } else {
        setMetaError(payload?.message || 'Không tải được dữ liệu phạm vi gửi thông báo.');
      }
    } catch (err) {
      setMetaError(err.response?.data?.message || err.message || 'Lỗi kết nối máy chủ.');
    } finally {
      setMetaLoading(false);
    }
  }, []);

  const loadHistory = useCallback(async () => {
    setHistoryLoading(true);
    try {
      const res = await notificationService.getScopedHistory({
        page,
        limit: 12,
        type: filterType,
        search: searchKeyword.trim()
      });
      const payload = res?.success !== undefined ? res : res?.data;
      if (payload?.success) {
        setHistoryRows(payload.data || []);
        if (payload.stats) setStats(payload.stats);
        setTotalPages(payload.pagination?.totalPages || 1);
        setTotalRecords(payload.pagination?.total || 0);
      }
    } catch (err) {
      console.warn('Lỗi tải lịch sử FCM phạm vi:', err.message);
    } finally {
      setHistoryLoading(false);
    }
  }, [page, filterType, searchKeyword]);

  useEffect(() => {
    loadMeta();
    loadHistory();
  }, [loadMeta, loadHistory]);

  const handleSend = async (e) => {
    e.preventDefault();
    if (!form.tieuDe.trim() || !form.noiDung.trim()) {
      setFeedback({ type: 'error', text: 'Vui lòng nhập đầy đủ Tiêu đề và Nội dung thông báo.' });
      return;
    }

    setSending(true);
    setFeedback({ type: '', text: '' });
    try {
      const res = await notificationService.sendScopedNotification({
        targetType: form.targetType,
        lopId: form.targetType === 'class' ? form.lopId : undefined,
        lopHocPhanId: form.targetType === 'course' ? form.lopHocPhanId : undefined,
        sinhVienId: form.targetType === 'student' ? form.sinhVienId : undefined,
        tieuDe: form.tieuDe.trim(),
        noiDung: form.noiDung.trim(),
        loaiThongBao: form.loaiThongBao,
        mucDoUuTien: form.mucDoUuTien,
        duongDanDieuHuong:
          form.targetType === 'faculty_teachers' ? '/teacher/notifications' : form.duongDanDieuHuong
      });
      const payload = res?.success !== undefined ? res : res?.data;
      if (payload?.success) {
        setFeedback({ type: 'success', text: payload.message || 'Đã phát thông báo FCM thành công!' });
        broadcastNewNotification();
        setForm((prev) => ({ ...prev, tieuDe: '', noiDung: '' }));
        loadHistory();
      } else {
        setFeedback({ type: 'error', text: payload?.message || 'Không thể gửi thông báo.' });
      }
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.response?.data?.message || err.message || 'Lỗi máy chủ khi gửi thông báo.'
      });
    } finally {
      setSending(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Xóa bản ghi thông báo này khỏi lịch sử đã phát?')) return;
    try {
      await notificationService.deleteScopedNotification(id);
      loadHistory();
    } catch (err) {
      setFeedback({ type: 'error', text: err.response?.data?.message || err.message });
    }
  };

  const applyTemplate = (tpl) => {
    setForm((prev) => ({
      ...prev,
      tieuDe: tpl.title,
      noiDung: tpl.body,
      loaiThongBao: tpl.type,
      mucDoUuTien: tpl.priority
    }));
  };

  if (metaLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[360px] text-slate-500 gap-3">
        <RefreshCw className="w-7 h-7 animate-spin text-[#1B4498]" />
        <span className="text-sm font-medium">Đang tải Trung tâm Điều hành Thông báo FCM...</span>
      </div>
    );
  }

  if (metaError) {
    return (
      <div className="max-w-3xl mx-auto bg-rose-50 border border-rose-200 rounded-2xl p-6 text-rose-800 flex items-start gap-3">
        <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
        <div>
          <p className="font-bold text-sm">Không thể khởi tạo Trung tâm Thông báo FCM</p>
          <p className="text-xs mt-1">{metaError}</p>
        </div>
      </div>
    );
  }

  const templates = isFaculty ? FACULTY_TEMPLATES : TEACHER_TEMPLATES;

  return (
    <div className="space-y-6 pb-10 max-w-7xl mx-auto">
      {/* Header + Badge phạm vi nghiêm ngặt */}
      <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-blue-50 border border-blue-200 text-[#1B4498] flex items-center justify-center shrink-0">
            <Bell className="w-6 h-6" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-base sm:text-lg font-extrabold text-slate-900">
                Trung tâm Điều hành &amp; Gửi Thông báo Hệ thống (FCM)
              </h1>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 text-[#1B4498] border border-blue-200">
                {isFaculty ? `PHẠM VI KHOA • ${meta?.khoa?.ma_khoa || ''}` : 'PHẠM VI LỚP GIẢNG DẠY'}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-1 flex flex-wrap items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span>
                {isFaculty
                  ? `Giới hạn quyền trong ${meta?.khoa?.ten_khoa}: chỉ gửi tới Sinh viên, Giảng viên, Lớp sinh hoạt hoặc Lớp học phần thuộc Khoa.`
                  : `Giới hạn quyền Giảng viên (${meta?.profileName}): chỉ gửi tới Sinh viên thuộc ${meta?.counts?.courses || 0} lớp học phần bạn trực tiếp phụ trách.`}
              </span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              loadMeta();
              loadHistory();
            }}
            className="px-3.5 py-2 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Làm mới</span>
          </button>
        </div>
      </div>

      {/* KPI Cards trong phạm vi */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
            <span>Thông báo đã phát</span>
            <Send className="w-4 h-4 text-[#1B4498]" />
          </div>
          <p className="text-2xl font-black text-slate-900 mt-1.5">{stats.totalSent}</p>
          <p className="text-[11px] text-slate-400 mt-0.5">Trong phạm vi tài khoản của bạn</p>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
            <span>Tỷ lệ đã đọc</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-black text-emerald-700 mt-1.5">{stats.readRate}%</p>
          <p className="text-[11px] text-slate-400 mt-0.5">
            {stats.totalRead} đã đọc • {stats.totalUnread} chưa đọc
          </p>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
            <span>{isFaculty ? 'Sinh viên / GV trong Khoa' : 'SV thuộc lớp phụ trách'}</span>
            <Users className="w-4 h-4 text-sky-600" />
          </div>
          <p className="text-2xl font-black text-slate-900 mt-1.5">
            {isFaculty
              ? `${meta?.counts?.students || 0} / ${meta?.counts?.teachers || 0}`
              : meta?.counts?.students || 0}
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5">
            {isFaculty
              ? `${meta?.classes?.length || 0} lớp SH • ${meta?.courses?.length || 0} LHP`
              : `${meta?.courses?.length || 0} lớp học phần đang dạy`}
          </p>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
            <span>Thiết bị FCM sẵn sàng</span>
            <Radio className="w-4 h-4 text-amber-500" />
          </div>
          <p className="text-2xl font-black text-slate-900 mt-1.5">{meta?.counts?.fcmDevices || 0}</p>
          <p className="text-[11px] text-slate-400 mt-0.5">Realtime SSE + Web Push</p>
        </div>
      </div>

      {/* Tabs chuyển đổi Soạn gửi / Lịch sử */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-2 overflow-x-auto flex-nowrap">
        <button
          type="button"
          onClick={() => setActiveTab('compose')}
          className={`flex-1 md:flex-none justify-center shrink-0 whitespace-nowrap min-h-[44px] md:min-h-0 px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 cursor-pointer transition-all ${
            activeTab === 'compose'
              ? 'bg-[#1B4498] text-white shadow-sm'
              : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <Send className="w-3.5 h-3.5" />
          <span className="sm:hidden">Soạn gửi</span>
          <span className="hidden sm:inline">Soạn &amp; Gửi Thông Báo FCM</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('history')}
          className={`flex-1 md:flex-none justify-center shrink-0 whitespace-nowrap min-h-[44px] md:min-h-0 px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 cursor-pointer transition-all ${
            activeTab === 'history'
              ? 'bg-[#1B4498] text-white shadow-sm'
              : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <History className="w-3.5 h-3.5" />
          <span className="sm:hidden">Lịch sử ({stats.totalSent})</span>
          <span className="hidden sm:inline">Lịch sử đã phát ({stats.totalSent})</span>
        </button>
      </div>

      {feedback.text && (
        <Notification
          type={feedback.type}
          message={feedback.text}
          onClose={() => setFeedback({ type: '', text: '' })}
        />
      )}

      {/* TAB 1: SOẠN & GỬI THÔNG BÁO */}
      {activeTab === 'compose' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleSend}
            className="lg:col-span-8 bg-white rounded-2xl p-5 sm:p-6 border border-slate-200 shadow-sm space-y-4"
          >
            <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2 pb-3 border-b border-slate-100">
              <Send className="w-4 h-4 text-[#1B4498]" />
              <span>Chọn đối tượng nhận trong phạm vi được cấp quyền</span>
            </h2>

            {/* Bộ chọn đối tượng theo vai trò */}
            {isFaculty ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Phạm vi gửi trong {meta?.khoa?.ten_khoa} *
                  </label>
                  <select
                    value={form.targetType}
                    onChange={(e) => setForm({ ...form, targetType: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-sm font-semibold text-slate-800 focus:outline-none focus:border-[#1B4498]"
                  >
                    <option value="faculty_students">Tất cả Sinh viên thuộc Khoa ({meta?.counts?.students || 0})</option>
                    <option value="faculty_teachers">Tất cả Giảng viên thuộc Khoa ({meta?.counts?.teachers || 0})</option>
                    <option value="faculty_all">Toàn thể SV &amp; GV trong Khoa</option>
                    <option value="class">Theo Lớp sinh hoạt thuộc Khoa</option>
                    <option value="course">Theo Lớp học phần thuộc Khoa</option>
                  </select>
                </div>

                {form.targetType === 'class' && (
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Chọn Lớp sinh hoạt thuộc Khoa *
                    </label>
                    <select
                      value={form.lopId}
                      onChange={(e) => setForm({ ...form, lopId: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-sm text-slate-800 focus:outline-none focus:border-[#1B4498]"
                    >
                      {(meta?.classes || []).map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.ten_lop} {c.khoa_hoc ? `(${c.khoa_hoc})` : ''} — {c.so_sv} SV
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {form.targetType === 'course' && (
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Chọn Lớp học phần thuộc Khoa *
                    </label>
                    <select
                      value={form.lopHocPhanId}
                      onChange={(e) => setForm({ ...form, lopHocPhanId: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-sm text-slate-800 focus:outline-none focus:border-[#1B4498]"
                    >
                      {(meta?.courses || []).map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.ma_lhp} - {c.ten_mon} ({c.so_sv} SV)
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Đối tượng sinh viên phụ trách *
                  </label>
                  <select
                    value={form.targetType}
                    onChange={(e) => setForm({ ...form, targetType: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-sm font-semibold text-slate-800 focus:outline-none focus:border-[#1B4498]"
                  >
                    <option value="course">Theo Lớp học phần đang giảng dạy</option>
                    <option value="my_courses_all">
                      Tất cả Sinh viên các lớp mình dạy ({meta?.counts?.students || 0} SV)
                    </option>
                    <option value="student">Gửi riêng 1 Sinh viên trong lớp</option>
                  </select>
                </div>

                {form.targetType === 'course' && (
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Chọn Lớp học phần phụ trách *
                    </label>
                    <select
                      value={form.lopHocPhanId}
                      onChange={(e) => setForm({ ...form, lopHocPhanId: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-sm text-slate-800 focus:outline-none focus:border-[#1B4498]"
                    >
                      {(meta?.courses || []).length === 0 && (
                        <option value="">Chưa có lớp học phần được phân công</option>
                      )}
                      {(meta?.courses || []).map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.ma_lhp} — {c.ten_mon} ({c.so_sv} SV)
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {form.targetType === 'student' && (
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Chọn Sinh viên thuộc lớp mình dạy *
                    </label>
                    <select
                      value={form.sinhVienId}
                      onChange={(e) => setForm({ ...form, sinhVienId: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-sm text-slate-800 focus:outline-none focus:border-[#1B4498]"
                    >
                      {(meta?.students || []).map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.ho_ten} ({s.ma_sv} • {s.ten_lop || 'SV'})
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            )}

            {/* Loại & Mức độ ưu tiên */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Phân loại thông báo</label>
                <select
                  value={form.loaiThongBao}
                  onChange={(e) => setForm({ ...form, loaiThongBao: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm text-slate-800"
                >
                  {TYPE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Mức độ ưu tiên</label>
                <select
                  value={form.mucDoUuTien}
                  onChange={(e) => setForm({ ...form, mucDoUuTien: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm text-slate-800"
                >
                  <option value="NORMAL">Bình thường</option>
                  <option value="HIGH">Quan trọng (Nổi bật)</option>
                  <option value="URGENT">Khẩn cấp (Ưu tiên cao nhất)</option>
                </select>
              </div>
            </div>

            {/* Tiêu đề & Nội dung */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Tiêu đề thông báo *</label>
              <input
                type="text"
                required
                value={form.tieuDe}
                onChange={(e) => setForm({ ...form, tieuDe: e.target.value })}
                placeholder="Nhập tiêu đề rõ ràng, ngắn gọn..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-800 focus:outline-none focus:border-[#1B4498]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Nội dung chi tiết *</label>
              <textarea
                rows="5"
                required
                value={form.noiDung}
                onChange={(e) => setForm({ ...form, noiDung: e.target.value })}
                placeholder="Nhập nội dung thông báo sẽ gửi tới trình duyệt (FCM) và hộp thư SmartEdu..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm text-slate-800 leading-relaxed focus:outline-none focus:border-[#1B4498]"
              />
            </div>

            <div className="pt-2 border-t border-slate-100 flex justify-end">
              <button
                type="submit"
                disabled={sending}
                className="px-6 py-2.5 rounded-xl bg-[#1B4498] hover:bg-[#153578] text-white text-xs font-bold shadow-md flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {sending ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                <span>{sending ? 'Đang phát thông báo...' : 'Phát Thông Báo FCM Ngay'}</span>
              </button>
            </div>
          </form>

          {/* Cột phải: Mẫu gửi nhanh & Ghi chú phạm vi */}
          <div className="lg:col-span-4 space-y-4">
            <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm space-y-3">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-amber-500" />
                <span>Mẫu soạn nhanh ({isFaculty ? 'Quản lý Khoa' : 'Giảng viên'})</span>
              </h3>
              <div className="space-y-2.5">
                {templates.map((tpl, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => applyTemplate(tpl)}
                    className="w-full text-left p-3 rounded-xl border border-slate-200 hover:border-[#1B4498] bg-slate-50/70 hover:bg-blue-50/40 transition-all cursor-pointer"
                  >
                    <p className="text-xs font-bold text-slate-800">{tpl.title}</p>
                    <p className="text-[11px] text-slate-500 line-clamp-2 mt-1 leading-relaxed">{tpl.body}</p>
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-blue-50/60 rounded-2xl p-4 border border-blue-100 text-xs text-slate-700 space-y-2">
              <div className="font-bold text-[#1B4498] flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4" />
                <span>Nguyên tắc phân quyền phạm vi</span>
              </div>
              {isFaculty ? (
                <ul className="space-y-1 text-[11.5px] leading-relaxed list-disc pl-4">
                  <li>Chỉ gửi được cho Sinh viên, Giảng viên, Lớp sinh hoạt &amp; Lớp học phần thuộc <strong>{meta?.khoa?.ten_khoa}</strong>.</li>
                  <li>Không được gửi toàn trường hoặc sang Khoa khác (Backend tự động kiểm duyệt).</li>
                </ul>
              ) : (
                <ul className="space-y-1 text-[11.5px] leading-relaxed list-disc pl-4">
                  <li>Chỉ gửi được tới các Sinh viên đang ghi danh trong các Lớp học phần do bạn giảng dạy.</li>
                  <li>Không thể gửi thông báo tới lớp học phần của giảng viên khác hoặc toàn trường.</li>
                </ul>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: LỊCH SỬ ĐÃ PHÁT */}
      {activeTab === 'history' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-full sm:min-w-[220px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchKeyword}
                onChange={(e) => {
                  setSearchKeyword(e.target.value);
                  setPage(1);
                }}
                placeholder="Tìm theo tiêu đề, nội dung, tên người nhận..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-[#1B4498]"
              />
            </div>

            <select
              value={filterType}
              onChange={(e) => {
                setFilterType(e.target.value);
                setPage(1);
              }}
              className="w-full sm:w-auto min-h-[44px] md:min-h-0 px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700"
            >
              <option value="all">Tất cả phân loại</option>
              {TYPE_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>

          {/* Mobile: danh sách thẻ */}
          <div className="md:hidden p-3 flex flex-col gap-3">
            {historyLoading ? (
              <div className="py-8 text-center text-[13px] text-slate-400">Đang tải lịch sử...</div>
            ) : historyRows.length === 0 ? (
              <div className="py-10 px-4 text-center text-[13px] text-slate-400 rounded-xl border border-dashed border-slate-200">
                Chưa có thông báo nào được phát từ tài khoản của bạn.
              </div>
            ) : (
              historyRows.map((row) => (
                <article key={row.id} className="m-card bg-white rounded-xl border border-slate-200 p-4">
                  <header className="flex items-start gap-3">
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="text-[15px] font-bold text-slate-900 leading-snug break-words">{row.tieu_de}</div>
                      <div className="text-[13px] text-slate-500 break-words">
                        {row.nguoi_nhan_hoten}
                        {row.nguoi_nhan_ma && <span className="font-mono"> · {row.nguoi_nhan_ma}</span>}
                      </div>
                    </div>
                    {row.da_doc ? (
                      <span className="shrink-0 px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                        Đã đọc
                      </span>
                    ) : (
                      <span className="shrink-0 px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                        Chưa đọc
                      </span>
                    )}
                  </header>
                  <dl className="mt-3 pt-3 border-t border-slate-100 grid grid-cols-[minmax(84px,34%)_1fr] gap-x-3 gap-y-2.5 text-[13px]">
                    <dt className="text-slate-500 leading-5">Nội dung</dt>
                    <dd className="text-slate-800 min-w-0 break-words leading-5 line-clamp-3">{row.noi_dung || '—'}</dd>
                    <dt className="text-slate-500 leading-5">Gửi lúc</dt>
                    <dd className="text-slate-800 min-w-0 leading-5">
                      {row.created_at ? new Date(row.created_at).toLocaleString('vi-VN') : '—'}
                    </dd>
                  </dl>
                  <footer className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => handleDelete(row.id)}
                      className="h-11 px-4 rounded-xl bg-rose-50 text-rose-700 active:bg-rose-100 text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                      <span>Xóa bản ghi</span>
                    </button>
                  </footer>
                </article>
              ))
            )}
          </div>

          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase text-slate-500">
                  <th className="py-3 px-4">Người nhận</th>
                  <th className="py-3 px-4">Tiêu đề &amp; Nội dung</th>
                  <th className="py-3 px-4">Trạng thái</th>
                  <th className="py-3 px-4">Thời gian gửi</th>
                  <th className="py-3 px-4 text-right">Xóa</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {historyLoading ? (
                  <tr>
                    <td colSpan="5" className="py-8 text-center text-slate-400">
                      Đang tải lịch sử...
                    </td>
                  </tr>
                ) : historyRows.length === 0 ? (
                  <tr>
                    <td colSpan="5" className="py-10 text-center text-slate-400">
                      Chưa có thông báo nào được phát từ tài khoản của bạn.
                    </td>
                  </tr>
                ) : (
                  historyRows.map((row) => (
                    <tr key={row.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="font-bold text-slate-800">{row.nguoi_nhan_hoten}</div>
                        <div className="text-[11px] text-slate-400 font-mono">{row.nguoi_nhan_ma}</div>
                      </td>
                      <td className="py-3 px-4 max-w-md">
                        <div className="font-bold text-slate-900">{row.tieu_de}</div>
                        <div className="text-slate-500 line-clamp-2 mt-0.5">{row.noi_dung}</div>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        {row.da_doc ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            Đã đọc
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                            Chưa đọc
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap text-slate-500 font-mono text-[11px]">
                        {row.created_at ? new Date(row.created_at).toLocaleString('vi-VN') : '—'}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => handleDelete(row.id)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                          title="Xóa bản ghi"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="p-3.5 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
              <span>
                Trang {page}/{totalPages} ({totalRecords} bản ghi)
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="w-11 h-11 md:w-auto md:h-auto flex items-center justify-center p-1.5 rounded-lg border border-slate-200 disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="w-11 h-11 md:w-auto md:h-auto flex items-center justify-center p-1.5 rounded-lg border border-slate-200 disabled:opacity-40 cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
