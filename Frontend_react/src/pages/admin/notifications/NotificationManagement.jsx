import React, { useState, useEffect, useCallback, useMemo } from 'react';
import Notification from '../../../components/common/Notification';
import toast from '../../../utils/notify';
import { 
  Bell, 
  Send, 
  History, 
  Zap, 
  Search, 
  Filter, 
  CheckCircle2, 
  Clock, 
  Trash2, 
  Users, 
  GraduationCap, 
  Building2, 
  Radio, 
  Calendar, 
  ShieldCheck, 
  AlertTriangle,
  RefreshCw,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  Info
} from 'lucide-react';
import { notificationService } from '../../../services/notificationService';
import { adminService } from '../../../services/adminService';
import { broadcastNewNotification } from '../../../hooks/useNotificationCenter';
import { MobileCardList } from '../../../components/common/MobileRecordCard';

export default function NotificationManagement() {
  const [activeTab, setActiveTab] = useState('history'); // 'history' | 'manual' | 'automation'
  const [loading, setLoading] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  
  // Data states
  const [notifications, setNotifications] = useState([]);
  const [stats, setStats] = useState({
    totalNotifications: 0,
    totalRead: 0,
    totalUnread: 0,
    totalFcmTokens: 0,
    readRate: 0,
    byType: [],
    byRole: []
  });
  const [faculties, setFaculties] = useState([]);
  const [classes, setClasses] = useState([]);

  // Filter & Pagination states for History Tab
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalRecords, setTotalRecords] = useState(0);
  const [filterRole, setFilterRole] = useState('all');
  const [filterType, setFilterType] = useState('all');
  const [searchKeyword, setSearchKeyword] = useState('');

  // Manual Push Form State
  const [formData, setFormData] = useState({
    targetRole: 'all', // 'all', 'student', 'teacher', 'faculty_manager'
    khoaId: 'all',
    lopId: 'all',
    tieuDe: '',
    noiDung: '',
    loaiThongBao: 'system',
    mucDoUuTien: 'NORMAL',
    duongDanDieuHuong: '/'
  });
  const [sendingManual, setSendingManual] = useState(false);
  const [alertMsg, setAlertMsg] = useState({ type: '', text: '' });

  // 1. Tải Thống kê
  const fetchStats = useCallback(async () => {
    try {
      const res = await notificationService.getAdminStats();
      if (res?.success && res.data) {
        setStats(res.data);
      }
    } catch (err) {
      console.warn('Lỗi tải thống kê thông báo:', err.message);
    }
  }, []);

  // 2. Tải Lịch sử Thông báo
  const fetchHistory = useCallback(async () => {
    setHistoryLoading(true);
    try {
      const res = await notificationService.getAdminNotifications({
        page,
        limit: 12,
        role: filterRole,
        type: filterType,
        search: searchKeyword.trim()
      });
      if (res?.success) {
        setNotifications(res.data || []);
        setTotalPages(res.pagination?.totalPages || 1);
        setTotalRecords(res.pagination?.total || 0);
      }
    } catch (err) {
      console.warn('Lỗi tải lịch sử thông báo:', err.message);
    } finally {
      setHistoryLoading(false);
    }
  }, [page, filterRole, filterType, searchKeyword]);

  // 3. Tải danh mục Khoa & Lớp để lọc
  useEffect(() => {
    async function loadMetadata() {
      try {
        const [facRes, classRes] = await Promise.all([
          adminService.getFaculties(),
          adminService.getClasses ? adminService.getClasses() : Promise.resolve({ data: [] })
        ]);
        if (facRes?.success && Array.isArray(facRes.data)) setFaculties(facRes.data);
        if (classRes?.success && Array.isArray(classRes.data)) setClasses(classRes.data);
      } catch (e) {
        console.warn('Lỗi tải metadata:', e.message);
      }
    }
    loadMetadata();
    fetchStats();
  }, [fetchStats]);

  useEffect(() => {
    if (activeTab === 'history') {
      fetchHistory();
    }
  }, [activeTab, fetchHistory]);

  // Xóa thông báo
  const handleDeleteNotification = async (id) => {
    if (!window.confirm('Bạn có chắc chắn muốn xóa bản ghi thông báo này khỏi lịch sử hệ thống?')) return;
    try {
      await notificationService.deleteAdminNotification(id);
      fetchHistory();
      fetchStats();
    } catch (err) {
      toast.error('Lỗi xóa thông báo: ' + err.message);
    }
  };

  // Gửi thông báo thủ công
  const handleSendManual = async (e) => {
    e.preventDefault();
    if (!formData.tieuDe.trim() || !formData.noiDung.trim()) {
      setAlertMsg({ type: 'error', text: 'Vui lòng nhập đầy đủ Tiêu đề và Nội dung thông báo.' });
      return;
    }

    setSendingManual(true);
    setAlertMsg({ type: '', text: '' });
    try {
      const res = await notificationService.sendAdminManual(formData);
      if (res?.success) {
        setAlertMsg({ type: 'success', text: res.message || 'Đã phát thông báo thành công!' });
        broadcastNewNotification();
        setFormData((prev) => ({
          ...prev,
          tieuDe: '',
          noiDung: '',
          duongDanDieuHuong: '/'
        }));
        fetchStats();
      } else {
        setAlertMsg({ type: 'error', text: res?.message || 'Có lỗi khi gửi thông báo.' });
      }
    } catch (err) {
      setAlertMsg({ type: 'error', text: err.message || 'Lỗi kết nối máy chủ.' });
    } finally {
      setSendingManual(false);
    }
  };

  // Bắn thử nghiệm kịch bản mẫu
  const handleTestTrigger = async (scenarioKey) => {
    let payload = {};
    if (scenarioKey === 'exam') {
      payload = {
        targetRole: 'student',
        tieuDe: '📅 [TEST] Thông báo Ca thi mới đã được mở',
        noiDung: 'Lịch thi môn Lập trình Web nâng cao đã được xếp vào ngày 28/11/2026 tại P.402. Vui lòng kiểm tra lịch thi của bạn.',
        loaiThongBao: 'exam',
        mucDoUuTien: 'URGENT',
        duongDanDieuHuong: '/student/exams'
      };
    } else if (scenarioKey === 'face') {
      payload = {
        targetRole: 'student',
        tieuDe: '✅ [TEST] Xác minh sinh trắc học Face AI hoàn tất',
        noiDung: 'Mẫu nhận diện khuôn mặt của bạn đã được kiểm duyệt hợp lệ. Bạn có thể sử dụng Face AI để check-in phòng học và ca thi.',
        loaiThongBao: 'security',
        mucDoUuTien: 'NORMAL',
        duongDanDieuHuong: '/student/checkin'
      };
    } else if (scenarioKey === 'academic') {
      payload = {
        targetRole: 'student',
        tieuDe: '⚠️ [TEST] Yêu cầu rà soát & Bổ sung hồ sơ học vụ',
        noiDung: 'Phòng Đào tạo & Quản lý Khoa yêu cầu sinh viên kiểm tra và bổ sung thông tin CCCD gắn chip trước ngày 30/11/2026.',
        loaiThongBao: 'academic',
        mucDoUuTien: 'URGENT',
        duongDanDieuHuong: '/student/profile'
      };
    } else if (scenarioKey === 'schedule') {
      payload = {
        targetRole: 'student',
        tieuDe: '🔔 [TEST] Thông báo Đổi phòng học / Thay đổi lịch học',
        noiDung: 'Lớp Lập trình Web chuyển sang học tại Phòng Lab 302 vào Ca 2 ngày mai do bảo trì kỹ thuật.',
        loaiThongBao: 'schedule',
        mucDoUuTien: 'URGENT',
        duongDanDieuHuong: '/student/schedules'
      };
    }

    try {
      const res = await notificationService.sendAdminManual(payload);
      if (res?.success) {
        broadcastNewNotification();
        toast.success(`Bắn thử nghiệm kịch bản thành công! Đã gửi đến ${res.data?.totalRecipients || 0} người dùng.`);
        fetchStats();
        if (activeTab === 'history') fetchHistory();
      }
    } catch (e) {
      toast.error('Lỗi thử nghiệm: ' + e.message);
    }
  };

  // Phân loại style loại thông báo
  const getTypeBadge = (type) => {
    switch (type) {
      case 'exam':
        return <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-purple-50 text-purple-700 border border-purple-200">Lịch thi</span>;
      case 'schedule':
        return <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-sky-50 text-sky-700 border border-sky-200">Lịch học</span>;
      case 'academic':
        return <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200">Học vụ</span>;
      case 'security':
      case 'face_ai':
        return <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">Face AI</span>;
      default:
        return <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">Hệ thống</span>;
    }
  };

  const getRoleBadge = (role) => {
    switch (role) {
      case 'student':
        return <span className="text-blue-600 font-semibold text-xs flex items-center gap-1"><GraduationCap size={12} /> Sinh viên</span>;
      case 'teacher':
        return <span className="text-emerald-600 font-semibold text-xs flex items-center gap-1"><Users size={12} /> Giảng viên</span>;
      case 'faculty_manager':
        return <span className="text-purple-600 font-semibold text-xs flex items-center gap-1"><Building2 size={12} /> Thư ký/QL Khoa</span>;
      case 'admin':
        return <span className="text-rose-600 font-semibold text-xs flex items-center gap-1"><ShieldCheck size={12} /> Quản trị viên</span>;
      default:
        return <span className="text-slate-600 font-semibold text-xs">Toàn trường</span>;
    }
  };

  // Cấu hình thẻ lịch sử thông báo trên điện thoại (< md) — chỉ trình bày
  const historyMobileColumns = [
    {
      header: 'Tiêu đề',
      mobile: 'title',
      mobileRender: (item) => item.tieu_de
    },
    {
      header: 'Người nhận',
      mobile: 'subtitle',
      mobileRender: (item) => (
        <span>
          <span className="font-semibold text-slate-700">{item.nguoi_nhan_hoten}</span>
          {item.nguoi_nhan_ma ? <span className="font-mono"> • {item.nguoi_nhan_ma}</span> : null}
        </span>
      )
    },
    {
      header: 'Loại',
      mobile: 'badge',
      mobileRender: (item) => (
        <div className="flex flex-col items-end gap-1">
          {getTypeBadge(item.loai_thong_bao)}
          {item.muc_do_uu_tien === 'URGENT' && (
            <span className="px-1.5 py-0.5 rounded text-[10px] font-black bg-rose-100 text-rose-700">Khẩn</span>
          )}
        </div>
      )
    },
    {
      header: 'Đối tượng',
      mobile: 'meta',
      mobileRender: (item) => getRoleBadge(item.nguoi_nhan_role || item.vai_tro_nguoi_nhan)
    },
    {
      header: 'Nội dung',
      mobile: 'meta',
      mobileRender: (item) => (
        <div>
          <p className="line-clamp-3 leading-relaxed">{item.noi_dung}</p>
          {item.duong_dan_dieu_huong && (
            <span className="text-[12px] text-blue-600 font-mono mt-0.5 inline-block break-all">
              Link: {item.duong_dan_dieu_huong}
            </span>
          )}
        </div>
      )
    },
    {
      header: 'Thời gian',
      mobile: 'meta',
      mobileRender: (item) =>
        new Date(item.created_at).toLocaleString('vi-VN', {
          hour: '2-digit',
          minute: '2-digit',
          day: '2-digit',
          month: '2-digit',
          year: 'numeric'
        })
    },
    {
      header: 'Trạng thái',
      mobile: 'meta',
      mobileRender: (item) =>
        item.da_doc ? (
          <span className="inline-flex items-center gap-1 text-emerald-600 font-semibold">
            <CheckCircle2 size={14} /> Đã xem
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 text-slate-500 font-medium">
            <Clock size={14} /> Chưa xem
          </span>
        )
    },
    {
      header: 'Thao tác',
      mobile: 'actions',
      mobileActions: (item) => [
        { label: 'Xóa thông báo', icon: Trash2, onClick: () => handleDeleteNotification(item.id), tone: 'danger', primary: true }
      ]
    }
  ];

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-6">
      {/* 1. Header & Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#144893] flex items-center justify-center border border-blue-100 shadow-sm">
              <Bell size={22} />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900 tracking-tight">
                Trung tâm Điều hành & Gửi Thông báo Hệ thống (FCM)
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Cấu hình, theo dõi nội dung và chủ động phát thông báo tới Sinh viên, Giảng viên & Cán bộ Khoa
              </p>
            </div>
          </div>
        </div>

        <button
          onClick={() => setActiveTab('manual')}
          className="inline-flex items-center justify-center max-md:min-h-[44px] gap-2 px-4 py-2 bg-[#144893] hover:bg-[#0f3770] text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-blue-900/10 active:scale-95 cursor-pointer"
        >
          <Send size={15} />
          Soạn & Phát thông báo ngay
        </button>
      </div>

      {/* 2. Thẻ Thống Kê Tổng Quan (KPI Cards) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <Radio size={20} />
          </div>
          <div>
            <div className="text-xs font-medium text-slate-500">Tổng thông báo đã phát</div>
            <div className="text-xl font-black text-slate-900 mt-0.5">{stats.totalNotifications || 0}</div>
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <CheckCircle2 size={20} />
          </div>
          <div>
            <div className="text-xs font-medium text-slate-500">Tỉ lệ đã đọc</div>
            <div className="text-xl font-black text-slate-900 mt-0.5">{stats.readRate || 0}%</div>
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
            <Zap size={20} />
          </div>
          <div>
            <div className="text-xs font-medium text-slate-500">Thiết bị nhận Web Push</div>
            <div className="text-xl font-black text-slate-900 mt-0.5">{stats.totalFcmTokens || 0}</div>
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
            <Clock size={20} />
          </div>
          <div>
            <div className="text-xs font-medium text-slate-500">Kịch bản tự động</div>
            <div className="text-xl font-black text-slate-900 mt-0.5">4/4 Sẵn sàng</div>
          </div>
        </div>
      </div>

      {/* 3. Navigation Tabs */}
      <div className="flex flex-nowrap overflow-x-auto scrollbar-none items-center gap-2 border-b border-slate-200 pb-2">
        <button
          onClick={() => setActiveTab('history')}
          className={`inline-flex items-center gap-2 px-4 py-2 max-md:min-h-[44px] rounded-xl text-xs font-bold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
            activeTab === 'history'
              ? 'bg-[#1B4498] text-white shadow-sm'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <History size={15} />
          Lịch sử & Theo dõi thông báo
        </button>

        <button
          onClick={() => setActiveTab('manual')}
          className={`inline-flex items-center gap-2 px-4 py-2 max-md:min-h-[44px] rounded-xl text-xs font-bold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
            activeTab === 'manual'
              ? 'bg-[#1B4498] text-white shadow-sm'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <Send size={15} />
          Phát thông báo thủ công
        </button>

        <button
          onClick={() => setActiveTab('automation')}
          className={`inline-flex items-center gap-2 px-4 py-2 max-md:min-h-[44px] rounded-xl text-xs font-bold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
            activeTab === 'automation'
              ? 'bg-[#1B4498] text-white shadow-sm'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <Zap size={15} />
          Kịch bản tự động trong Codebase
        </button>
      </div>

      {/* ========================================================= */}
      {/* TAB 1: LỊCH SỬ & THEO DÕI THÔNG BÁO TOÀN TRƯỜNG */}
      {/* ========================================================= */}
      {activeTab === 'history' && (
        <div className="space-y-4">
          {/* Bộ lọc & Tìm kiếm */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
              <div className="relative w-full sm:w-60">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Tìm tiêu đề, nội dung, người nhận..."
                  value={searchKeyword}
                  onChange={(e) => {
                    setSearchKeyword(e.target.value);
                    setPage(1);
                  }}
                  className="pl-8 pr-3 py-1.5 max-md:min-h-[44px] text-base sm:text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 w-full"
                />
              </div>

              {/* Lọc theo đối tượng nhận */}
              <select
                value={filterRole}
                onChange={(e) => {
                  setFilterRole(e.target.value);
                  setPage(1);
                }}
                className="w-full sm:w-auto px-3 py-1.5 max-md:min-h-[44px] text-base sm:text-xs rounded-xl border border-slate-200 bg-white font-medium focus:outline-none"
              >
                <option value="all">-- Tất cả đối tượng --</option>
                <option value="student">Sinh viên</option>
                <option value="teacher">Giảng viên</option>
                <option value="faculty_manager">Cán bộ / Thư ký Khoa</option>
                <option value="admin">Quản trị viên</option>
              </select>

              {/* Lọc theo loại thông báo */}
              <select
                value={filterType}
                onChange={(e) => {
                  setFilterType(e.target.value);
                  setPage(1);
                }}
                className="w-full sm:w-auto px-3 py-1.5 max-md:min-h-[44px] text-base sm:text-xs rounded-xl border border-slate-200 bg-white font-medium focus:outline-none"
              >
                <option value="all">-- Tất cả loại thông báo --</option>
                <option value="exam">Lịch thi</option>
                <option value="schedule">Lịch học</option>
                <option value="academic">Học vụ</option>
                <option value="security">Face AI</option>
                <option value="system">Hệ thống</option>
              </select>
            </div>

            <button
              onClick={() => {
                fetchHistory();
                fetchStats();
              }}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 max-md:min-h-[44px] text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition-all shrink-0 cursor-pointer"
            >
              <RefreshCw size={13} className={historyLoading ? 'animate-spin' : ''} />
              Làm mới
            </button>
          </div>

          {/* Bảng Dữ Liệu Thông Báo */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
            {/* Mobile Cards (< md) */}
            <div className="md:hidden p-3 bg-slate-50/70">
              {historyLoading ? (
                <div className="py-12 text-center text-xs text-slate-400">
                  <div className="w-5 h-5 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                  Đang tải lịch sử thông báo...
                </div>
              ) : notifications.length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-400">
                  <Bell size={28} className="mx-auto mb-2 opacity-30" />
                  Chưa có bản ghi thông báo nào phù hợp với bộ lọc.
                </div>
              ) : (
                <MobileCardList columns={historyMobileColumns} data={notifications} keyField="id" />
              )}
            </div>

            {/* Desktop Table (md+) */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50/80 border-b border-slate-200 text-slate-600 uppercase font-bold text-[11px] tracking-wider">
                  <tr>
                    <th className="py-3 px-4">Người nhận</th>
                    <th className="py-3 px-4">Loại & Tiêu đề</th>
                    <th className="py-3 px-4">Nội dung tóm tắt</th>
                    <th className="py-3 px-4">Thời gian</th>
                    <th className="py-3 px-4">Trạng thái</th>
                    <th className="py-3 px-4 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {historyLoading ? (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-slate-400">
                        <div className="w-5 h-5 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                        Đang tải lịch sử thông báo...
                      </td>
                    </tr>
                  ) : notifications.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-slate-400">
                        <Bell size={28} className="mx-auto mb-2 opacity-30" />
                        Chưa có bản ghi thông báo nào phù hợp với bộ lọc.
                      </td>
                    </tr>
                  ) : (
                    notifications.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3 px-4">
                          <div className="font-bold text-slate-900">{item.nguoi_nhan_hoten}</div>
                          <div className="text-[11px] text-slate-400 font-mono">
                            {item.nguoi_nhan_ma} • {getRoleBadge(item.nguoi_nhan_role || item.vai_tro_nguoi_nhan)}
                          </div>
                        </td>

                        <td className="py-3 px-4 max-w-xs">
                          <div className="flex items-center gap-1.5 mb-1">
                            {getTypeBadge(item.loai_thong_bao)}
                            {item.muc_do_uu_tien === 'URGENT' && (
                              <span className="px-1.5 py-0.5 rounded text-[10px] font-black bg-rose-100 text-rose-700 animate-pulse">
                                Khẩn
                              </span>
                            )}
                          </div>
                          <div className="font-bold text-slate-800 line-clamp-1">{item.tieu_de}</div>
                        </td>

                        <td className="py-3 px-4 max-w-sm text-slate-600">
                          <p className="line-clamp-2 leading-relaxed text-[11px]">{item.noi_dung}</p>
                          {item.duong_dan_dieu_huong && (
                            <span className="text-[10px] text-blue-600 font-mono mt-0.5 inline-block">
                              Link: {item.duong_dan_dieu_huong}
                            </span>
                          )}
                        </td>

                        <td className="py-3 px-4 whitespace-nowrap text-slate-500 text-[11px]">
                          {new Date(item.created_at).toLocaleString('vi-VN', {
                            hour: '2-digit',
                            minute: '2-digit',
                            day: '2-digit',
                            month: '2-digit',
                            year: 'numeric'
                          })}
                        </td>

                        <td className="py-3 px-4 whitespace-nowrap">
                          {item.da_doc ? (
                            <span className="inline-flex items-center gap-1 text-emerald-600 font-semibold text-[11px]">
                              <CheckCircle2 size={13} /> Đã xem
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-slate-400 font-medium text-[11px]">
                              <Clock size={13} /> Chưa xem
                            </span>
                          )}
                        </td>

                        <td className="py-3 px-4 text-right">
                          <button
                            onClick={() => handleDeleteNotification(item.id)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                            title="Xóa thông báo này"
                          >
                            <Trash2 size={14} />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Phân trang */}
            {totalPages > 1 && (
              <div className="p-3 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-slate-500">
                  Hiển thị trang {page} / {totalPages} (Tổng {totalRecords} bản ghi)
                </span>
                <div className="flex items-center gap-1">
                  <button
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="p-1.5 max-md:w-11 max-md:h-11 max-md:inline-flex max-md:items-center max-md:justify-center rounded-lg border border-slate-200 bg-white text-slate-600 disabled:opacity-40"
                  >
                    <ChevronLeft size={15} />
                  </button>
                  <button
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="p-1.5 max-md:w-11 max-md:h-11 max-md:inline-flex max-md:items-center max-md:justify-center rounded-lg border border-slate-200 bg-white text-slate-600 disabled:opacity-40"
                  >
                    <ChevronRight size={15} />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* TAB 2: SOẠN & PHÁT THÔNG BÁO THỦ CÔNG (MANUAL PUSH) */}
      {/* ========================================================= */}
      {activeTab === 'manual' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Cột Trái: Form soạn thảo */}
          <div className="lg:col-span-2 bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/80 shadow-sm space-y-4">
            <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
              <Send size={16} className="text-[#1B4498]" />
              Thiết lập & Bắn thông báo trực tiếp
            </h3>

            {alertMsg.text && (
              <Notification
                type={alertMsg.type}
                message={alertMsg.text}
                onClose={() => setAlertMsg({ type: '', text: '' })}
              />
            )}

            <form onSubmit={handleSendManual} className="space-y-4">
              {/* Chọn đối tượng nhận */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Đối tượng nhận *</label>
                  <select
                    value={formData.targetRole}
                    onChange={(e) => setFormData({ ...formData, targetRole: e.target.value })}
                    className="w-full px-3 py-2 text-base sm:text-sm rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1B4498]/20 font-semibold text-slate-800"
                  >
                    <option value="all">Toàn thể Nhà trường (Broadcast)</option>
                    <option value="student">Toàn bộ Sinh viên</option>
                    <option value="teacher">Toàn bộ Giảng viên</option>
                    <option value="faculty_manager">Thư ký & Cán bộ Quản lý Khoa</option>
                  </select>
                </div>

                {/* Chọn Khoa (Nếu không phải all) */}
                {formData.targetRole !== 'all' && (
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Thuộc Khoa / Viện</label>
                    <select
                      value={formData.khoaId}
                      onChange={(e) => setFormData({ ...formData, khoaId: e.target.value })}
                      className="w-full px-3 py-2 text-base sm:text-sm rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1B4498]/20"
                    >
                      <option value="all">-- Tất cả các Khoa --</option>
                      {faculties.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.ten_khoa} ({f.ma_khoa})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {/* Chọn Lớp sinh hoạt (Nếu gửi cho Sinh viên) */}
                {formData.targetRole === 'student' && (
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Theo Lớp sinh hoạt</label>
                    <select
                      value={formData.lopId}
                      onChange={(e) => setFormData({ ...formData, lopId: e.target.value })}
                      className="w-full px-3 py-2 text-base sm:text-sm rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1B4498]/20"
                    >
                      <option value="all">-- Tất cả các Lớp --</option>
                      {classes.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.ten_lop} ({c.ma_lop})
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {/* Loại thông báo & Mức độ ưu tiên */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Phân loại thông báo</label>
                  <select
                    value={formData.loaiThongBao}
                    onChange={(e) => setFormData({ ...formData, loaiThongBao: e.target.value })}
                    className="w-full px-3 py-2 text-base sm:text-sm rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none"
                  >
                    <option value="system">Hệ thống & Thông báo chung</option>
                    <option value="exam">Lịch thi cử</option>
                    <option value="schedule">Lịch học & Điều phối phòng</option>
                    <option value="academic">Học vụ & Cảnh báo học tập</option>
                    <option value="security">Xác thực Face AI & Bảo mật</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Mức độ ưu tiên</label>
                  <select
                    value={formData.mucDoUuTien}
                    onChange={(e) => setFormData({ ...formData, mucDoUuTien: e.target.value })}
                    className="w-full px-3 py-2 text-base sm:text-sm rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none font-semibold"
                  >
                    <option value="NORMAL">Bình thường (NORMAL)</option>
                    <option value="URGENT">Khẩn cấp (URGENT - Bật rung & Ghim đầu)</option>
                  </select>
                </div>
              </div>

              {/* Tiêu đề */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Tiêu đề thông báo *
                </label>
                <input
                  type="text"
                  placeholder="Ví dụ: 📢 Thông báo nghỉ học dịp nghỉ lễ, 📅 Đã có lịch thi Học kỳ 1..."
                  value={formData.tieuDe}
                  onChange={(e) => setFormData({ ...formData, tieuDe: e.target.value })}
                  className="w-full px-3 py-2 text-base sm:text-sm rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1B4498]/20 font-bold"
                  required
                />
              </div>

              {/* Nội dung */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Nội dung chi tiết *
                </label>
                <textarea
                  rows={4}
                  placeholder="Nhập nội dung đầy đủ thông điệp muốn truyền tải..."
                  value={formData.noiDung}
                  onChange={(e) => setFormData({ ...formData, noiDung: e.target.value })}
                  className="w-full px-3 py-2 text-base sm:text-sm rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1B4498]/20 leading-relaxed"
                  required
                />
              </div>

              {/* Đường dẫn điều hướng */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Đường dẫn điều hướng khi nhấp chuột (URL)
                </label>
                <input
                  type="text"
                  placeholder="Ví dụ: /student/exams, /student/schedules, /faculty/warnings..."
                  value={formData.duongDanDieuHuong}
                  onChange={(e) => setFormData({ ...formData, duongDanDieuHuong: e.target.value })}
                  className="w-full px-3 py-2 text-base sm:text-sm rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none font-mono"
                />
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={sendingManual}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 bg-[#1B4498] hover:bg-[#15367A] text-white rounded-xl text-xs sm:text-sm font-bold transition-all shadow-md shadow-blue-900/10 active:scale-95 disabled:opacity-50 cursor-pointer"
                >
                  <Send size={15} />
                  {sendingManual ? 'Đang phát thông báo...' : 'Bắn Thông Báo Ngay 🚀'}
                </button>
              </div>
            </form>
          </div>

          {/* Cột Phải: Xem trước thông báo (Live Preview) */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm space-y-4">
            <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
              <Radio size={16} className="text-blue-600" />
              Xem trước hiển thị (Live Preview)
            </h3>
            <p className="text-xs text-slate-500">
              Đây là hình ảnh thông báo mà Sinh viên, Giảng viên sẽ nhìn thấy trên Chuông Navbar và Pop-up Web Push trên màn hình.
            </p>

            <div className="p-4 rounded-2xl bg-gradient-to-br from-slate-50 to-blue-50/40 border border-blue-100 shadow-sm space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  {getTypeBadge(formData.loaiThongBao)}
                  {formData.mucDoUuTien === 'URGENT' && (
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-black bg-rose-100 text-rose-700 animate-pulse">
                      Khẩn
                    </span>
                  )}
                </div>
                <span className="text-[10px] text-slate-400 font-medium">Vừa xong</span>
              </div>

              <h4 className="text-xs font-bold text-slate-900 leading-snug">
                {formData.tieuDe || 'Tiêu đề thông báo mẫu'}
              </h4>

              <p className="text-[11px] text-slate-600 leading-relaxed whitespace-pre-wrap">
                {formData.noiDung || 'Nội dung chi tiết của thông báo sẽ hiển thị tại đây khi bạn nhập vào form bên cạnh...'}
              </p>

              {formData.duongDanDieuHuong && (
                <div className="pt-2 flex items-center gap-1 text-[11px] font-bold text-[#144893]">
                  Xem chi tiết <ExternalLink size={12} />
                </div>
              )}
            </div>

            <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-amber-800 text-[11px] leading-relaxed flex items-start gap-2">
              <Info size={16} className="shrink-0 mt-0.5 text-amber-600" />
              <div>
                <strong>Lưu ý:</strong> Khi gửi thông báo thủ công, hệ thống sẽ tự động gửi đồng thời cả 2 phương thức: lưu vào trung tâm thông báo của tài khoản (In-App) và đẩy Web Push qua Firebase Cloud Messaging đến thiết bị của người dùng.
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* TAB 3: KỊCH BẢN TỰ ĐỘNG HÓA TRONG CODEBASE */}
      {/* ========================================================= */}
      {activeTab === 'automation' && (
        <div className="space-y-4">
          <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm space-y-2">
            <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
              <Zap size={17} className="text-amber-500" />
              4 Kịch bản Tự động hóa Thông báo trong Codebase (Tránh phình to Database)
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Các kịch bản tự động dưới đây được cấu hình đồng bộ trực tiếp trong các controller backend. Khi có sự kiện phát sinh (tạo ca thi, duyệt Face AI, xử lý học vụ, thay đổi lịch học), hệ thống sẽ tự động kích hoạt hàm gửi thông báo đến đúng người nhận mà không cần thao tác thủ công.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Kịch bản 1: Lịch thi mới */}
            <div className="bg-white p-5 rounded-2xl border border-purple-100 shadow-sm hover:border-purple-300 transition-all space-y-3">
              <div className="flex items-center justify-between">
                <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-purple-50 text-purple-700 border border-purple-200 flex items-center gap-1.5">
                  <Calendar size={13} /> Kịch bản 1: Lịch thi mới
                </span>
                <span className="text-[11px] font-bold text-emerald-600 flex items-center gap-1">
                  <CheckCircle2 size={13} /> Đang chạy (Active)
                </span>
              </div>
              <h4 className="text-xs font-bold text-slate-900">
                Tự động thông báo tới Sinh viên khi có Ca thi mới
              </h4>
              <p className="text-[11px] text-slate-600 leading-relaxed">
                Khi Ban Đào tạo tạo ca thi mới cho môn học, hệ thống tự động quét danh sách sinh viên đăng ký môn/lớp và bắn thông báo thời gian, phòng thi, ca thi.
              </p>
              <div className="pt-2 flex items-center justify-between border-t border-slate-100">
                <span className="text-[10px] font-mono text-slate-400">File: examController.js</span>
                <button
                  onClick={() => handleTestTrigger('exam')}
                  className="px-3 py-1 max-md:min-h-[44px] bg-purple-50 hover:bg-purple-100 text-purple-700 rounded-lg text-xs font-bold transition-all"
                >
                  Bắn thử nghiệm
                </button>
              </div>
            </div>

            {/* Kịch bản 2: Duyệt Face AI */}
            <div className="bg-white p-5 rounded-2xl border border-emerald-100 shadow-sm hover:border-emerald-300 transition-all space-y-3">
              <div className="flex items-center justify-between">
                <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1.5">
                  <ShieldCheck size={13} /> Kịch bản 2: Duyệt Face AI
                </span>
                <span className="text-[11px] font-bold text-emerald-600 flex items-center gap-1">
                  <CheckCircle2 size={13} /> Đang chạy (Active)
                </span>
              </div>
              <h4 className="text-xs font-bold text-slate-900">
                Thông báo kết quả xác minh danh tính & Khuôn mặt sinh trắc học
              </h4>
              <p className="text-[11px] text-slate-600 leading-relaxed">
                Khi Quản trị viên duyệt hồ sơ khuôn mặt hoặc yêu cầu chụp lại ảnh mẫu không đạt chuẩn, thông báo kết quả sẽ lập tức được gửi tới thiết bị của sinh viên.
              </p>
              <div className="pt-2 flex items-center justify-between border-t border-slate-100">
                <span className="text-[10px] font-mono text-slate-400">File: userController.js</span>
                <button
                  onClick={() => handleTestTrigger('face')}
                  className="px-3 py-1 max-md:min-h-[44px] bg-emerald-50 hover:bg-emerald-100 text-emerald-700 rounded-lg text-xs font-bold transition-all"
                >
                  Bắn thử nghiệm
                </button>
              </div>
            </div>

            {/* Kịch bản 3: Bổ sung hồ sơ học vụ */}
            <div className="bg-white p-5 rounded-2xl border border-amber-100 shadow-sm hover:border-amber-300 transition-all space-y-3">
              <div className="flex items-center justify-between">
                <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200 flex items-center gap-1.5">
                  <AlertTriangle size={13} /> Kịch bản 3: Cảnh báo học vụ
                </span>
                <span className="text-[11px] font-bold text-emerald-600 flex items-center gap-1">
                  <CheckCircle2 size={13} /> Đang chạy (Active)
                </span>
              </div>
              <h4 className="text-xs font-bold text-slate-900">
                Yêu cầu cập nhật hồ sơ & Thông báo xử lý học vụ
              </h4>
              <p className="text-[11px] text-slate-600 leading-relaxed">
                Khi Cán bộ Khoa ban hành quyết định cảnh báo học tập hoặc nhắc nhở giấy tờ cần bổ sung, sinh viên nhận được thông báo để đối soát tại Văn phòng Khoa.
              </p>
              <div className="pt-2 flex items-center justify-between border-t border-slate-100">
                <span className="text-[10px] font-mono text-slate-400">File: facultyController.js</span>
                <button
                  onClick={() => handleTestTrigger('academic')}
                  className="px-3 py-1 max-md:min-h-[44px] bg-amber-50 hover:bg-amber-100 text-amber-700 rounded-lg text-xs font-bold transition-all"
                >
                  Bắn thử nghiệm
                </button>
              </div>
            </div>

            {/* Kịch bản 4: Nghỉ học / Đổi lịch học */}
            <div className="bg-white p-5 rounded-2xl border border-sky-100 shadow-sm hover:border-sky-300 transition-all space-y-3">
              <div className="flex items-center justify-between">
                <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-sky-50 text-sky-700 border border-sky-200 flex items-center gap-1.5">
                  <Clock size={13} /> Kịch bản 4: Nghỉ / Đổi lịch học
                </span>
                <span className="text-[11px] font-bold text-emerald-600 flex items-center gap-1">
                  <CheckCircle2 size={13} /> Đang chạy (Active)
                </span>
              </div>
              <h4 className="text-xs font-bold text-slate-900">
                Bắn thông báo khẩn cấp khi đổi phòng hoặc báo nghỉ buổi học
              </h4>
              <p className="text-[11px] text-slate-600 leading-relaxed">
                Khi Giảng viên hoặc Khoa dời buổi học hoặc chuyển đổi phòng học, thông báo ưu tiên URGENT được gửi tức thì đến toàn bộ sinh viên trong Lớp học phần.
              </p>
              <div className="pt-2 flex items-center justify-between border-t border-slate-100">
                <span className="text-[10px] font-mono text-slate-400">File: courseController.js</span>
                <button
                  onClick={() => handleTestTrigger('schedule')}
                  className="px-3 py-1 max-md:min-h-[44px] bg-sky-50 hover:bg-sky-100 text-sky-700 rounded-lg text-xs font-bold transition-all"
                >
                  Bắn thử nghiệm
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
