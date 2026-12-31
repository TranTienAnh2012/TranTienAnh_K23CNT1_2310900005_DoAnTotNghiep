import React, { useState, useEffect, useMemo } from 'react';
import { adminService } from '../../../services/adminService';
import Notification from '../../../components/common/Notification';
import toast from '../../../utils/notify';
import { parseCohortMeta } from '../../../utils/semesterUtils';
import * as XLSX from 'xlsx';
import {
  Award,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  AlertTriangle,
  RefreshCw,
  Search,
  Filter,
  Check,
  X,
  Lock,
  Globe,
  Calculator,
  Sliders,
  Building2,
  Layers,
  ChevronRight,
  TrendingUp,
  FileSpreadsheet
} from 'lucide-react';
import { MobileCardList } from '../../../components/common/MobileRecordCard';

export default function AdminGradeManagement() {
  const [courses, setCourses] = useState([]);
  const [serverStats, setServerStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [filterCohort, setFilterCohort] = useState('all');
  const [message, setMessage] = useState(null);

  // Modal điều chỉnh tỷ lệ % điểm
  const [weightModalCourse, setWeightModalCourse] = useState(null);
  const [weights, setWeights] = useState({ cc: 10, gk: 30, ck: 60 });

  // 1. Tải danh sách toàn bộ LHP
  const fetchAllCourses = async () => {
    try {
      setLoading(true);
      const res = await adminService.getAllGradeCourses();
      // Handle unwrapped axios response from api.js
      const payload = res?.data || res;
      const courseList = payload?.courses || (Array.isArray(payload) ? payload : []);
      setCourses(courseList);
      if (payload?.stats) {
        setServerStats(payload.stats);
      }
    } catch (err) {
      console.error('[fetchAllCourses]', err);
      setMessage({ type: 'error', text: 'Không thể tải danh sách bảng điểm toàn trường.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAllCourses();
  }, []);

  // 2. Mở Modal sửa tỷ lệ % điểm
  const openWeightModal = (course) => {
    setWeightModalCourse(course);
    setWeights({
      cc: Math.round(Number(course.ty_le_chuyen_can || 0.1) * 100),
      gk: Math.round(Number(course.ty_le_giua_ky || 0.3) * 100),
      ck: Math.round(Number(course.ty_le_cuoi_ky || 0.6) * 100)
    });
  };

  // 3. Cập nhật tỷ lệ % điểm
  const handleSaveWeights = async () => {
    if (!weightModalCourse) return;
    const total = Number(weights.cc) + Number(weights.gk) + Number(weights.ck);
    if (total !== 100) {
      toast.warning(`Tổng tỷ lệ phải đúng bằng 100% (Hiện tại là ${total}%). Vui lòng điều chỉnh lại.`);
      return;
    }

    try {
      setActionLoading(true);
      const payload = {
        ty_le_chuyen_can: weights.cc / 100,
        ty_le_giua_ky: weights.gk / 100,
        ty_le_cuoi_ky: weights.ck / 100
      };
      const res = await adminService.updateCourseWeights(weightModalCourse.id, payload);
      if (res?.success || res?.data?.success) {
        setMessage({ type: 'success', text: 'Cập nhật trọng số % điểm thành công!' });
        setWeightModalCourse(null);
        fetchAllCourses();
      }
    } catch (err) {
      console.error('[handleSaveWeights]', err);
      setMessage({ type: 'error', text: err.response?.data?.message || err.message || 'Lỗi khi cập nhật tỷ lệ điểm.' });
    } finally {
      setActionLoading(false);
    }
  };

  // 4. Công bố điểm chính thức cho sinh viên
  const handlePublishGrades = async (course) => {
    const confirmPub = window.confirm(
      `Xác nhận CÔNG BỐ ĐIỂM cho học phần:\n"${course.ten_mon} - ${course.ma_lhp}"?\n\nSau khi công bố, tất cả sinh viên trong lớp sẽ có thể xem điểm và xếp loại chính thức trên cổng Sinh viên.`
    );
    if (!confirmPub) return;

    try {
      setActionLoading(true);
      const res = await adminService.publishCourseGrades(course.id);
      if (res?.success || res?.data?.success) {
        setMessage({ type: 'success', text: `Đã công bố điểm lớp ${course.ma_lhp} thành công!` });
        fetchAllCourses();
      }
    } catch (err) {
      console.error('[handlePublishGrades]', err);
      setMessage({ type: 'error', text: err.response?.data?.message || err.message || 'Lỗi khi công bố điểm.' });
    } finally {
      setActionLoading(false);
    }
  };

  // 5. Khóa sổ điểm học phần
  const handleLockGrades = async (course) => {
    const confirmLock = window.confirm(
      `Xác nhận KHÓA SỔ ĐIỂM học phần:\n"${course.ten_mon} - ${course.ma_lhp}"?\n\nSổ điểm sẽ được niêm phong, không ai (kể cả Giảng viên hay Khoa) có thể sửa đổi điểm trừ khi mở khóa cấp quyền đặc biệt.`
    );
    if (!confirmLock) return;

    try {
      setActionLoading(true);
      const res = await adminService.lockCourseGrades(course.id);
      if (res?.success || res?.data?.success) {
        setMessage({ type: 'success', text: `Đã khóa sổ điểm lớp ${course.ma_lhp}!` });
        fetchAllCourses();
      }
    } catch (err) {
      console.error('[handleLockGrades]', err);
      setMessage({ type: 'error', text: err.response?.data?.message || err.message || 'Lỗi khi khóa sổ điểm.' });
    } finally {
      setActionLoading(false);
    }
  };

  // 6. Chạy tính toán GPA / CPA Tổng kết toàn trường
  const handleCalculateGpaCpa = async () => {
    const confirmRun = window.confirm(
      'Hệ thống sẽ chạy thuật toán tự động:\n1. Tính điểm Trung bình chung (GPA Hệ 10 & Hệ 4) của từng sinh viên theo tín chỉ.\n2. Tính điểm Trung bình chung tích lũy (CPA toàn khóa).\n3. Tự động xếp loại học lực (Xuất sắc, Giỏi, Khá, TB, Yếu) và lưu vào bảng tổng kết.\n\nBạn có muốn tiếp tục?'
    );
    if (!confirmRun) return;

    try {
      setActionLoading(true);
      const res = await adminService.calculateGpaCpaSummary({});
      const msg = res?.data?.message || res?.message || 'Đã tính toán GPA/CPA toàn trường thành công!';
      setMessage({ type: 'success', text: msg });
    } catch (err) {
      console.error('[handleCalculateGpaCpa]', err);
      setMessage({ type: 'error', text: err?.message || 'Lỗi khi tính toán GPA/CPA toàn trường.' });
    } finally {
      setActionLoading(false);
    }
  };

  // 7. Xuất danh sách LHP ra file Excel
  const handleExportSummaryExcel = () => {
    if (courses.length === 0) return;
    const rows = courses.map((c, idx) => ({
      'STT': idx + 1,
      'Mã LHP': c.ma_lhp,
      'Tên Môn Học': c.ten_mon,
      'Số Tín Chỉ': c.so_tin_chi,
      'Khoa / Viện': c.ten_khoa || '',
      'Học Kỳ': `${c.hoc_ky || ''} (${c.nam_hoc || ''})`,
      'Giảng Viên': c.ten_giang_vien || 'Chưa phân công',
      'Sĩ Số': c.si_so || c.so_luong_sinh_vien || 0,
      'Trọng Số (CC/GK/CK)': `${Math.round((c.ty_le_chuyen_can || 0.1) * 100)}% / ${Math.round((c.ty_le_giua_ky || 0.3) * 100)}% / ${Math.round((c.ty_le_cuoi_ky || 0.6) * 100)}%`,
      'Trạng Thái': c.trang_thai_nhap_diem,
      'Ngày Nộp': c.ngay_nop_diem ? new Date(c.ngay_nop_diem).toLocaleDateString('vi-VN') : '',
      'Ngày Duyệt': c.ngay_duyet_diem ? new Date(c.ngay_duyet_diem).toLocaleDateString('vi-VN') : ''
    }));

    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'TongKetDiem_ToanTruong');
    XLSX.writeFile(wb, `TongKetDiem_ToanTruong_${Date.now()}.xlsx`);
  };

  // Trạng thái badge
  const renderStatusBadge = (st) => {
    switch (st) {
      case 'ChuaNhap':
        return <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">Chưa nhập</span>;
      case 'DangNhap':
        return <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">Đang nhập</span>;
      case 'ChoKhoaDuyet':
        return <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200">Chờ Khoa duyệt</span>;
      case 'KhoaDaDuyet':
        return <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">Khoa đã duyệt</span>;
      case 'DaCongBo':
        return <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-teal-50 text-teal-700 border border-teal-200">Đã công bố</span>;
      case 'DaKhoa':
        return <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-purple-50 text-purple-700 border border-purple-200">Đã khóa sổ</span>;
      default:
        return null;
    }
  };

  // Thống kê nhanh
  const stats = useMemo(() => {
    const total = courses.length;
    const daCongBo = courses.filter((c) => c.trang_thai_nhap_diem === 'DaCongBo').length;
    const daKhoa = courses.filter((c) => c.trang_thai_nhap_diem === 'DaKhoa').length;
    const khoaDaDuyet = courses.filter((c) => c.trang_thai_nhap_diem === 'KhoaDaDuyet').length;
    const dangXuLy = courses.filter((c) => ['ChuaNhap', 'DangNhap', 'ChoKhoaDuyet'].includes(c.trang_thai_nhap_diem)).length;
    return { total, daCongBo, daKhoa, khoaDaDuyet, dangXuLy };
  }, [courses]);

  const availableCohorts = useMemo(() => {
    const map = new Map();
    courses.forEach((c) => {
      const list = c.enrolled_cohorts ? String(c.enrolled_cohorts).split(',') : [];
      list.forEach((raw) => {
        const trimmed = raw.trim();
        if (!trimmed) return;
        const meta = parseCohortMeta(trimmed);
        if (!map.has(trimmed)) map.set(trimmed, { value: trimmed, label: meta.label });
      });
    });
    return Array.from(map.values()).sort((a, b) => String(b.value).localeCompare(String(a.value)));
  }, [courses]);

  // Bộ lọc danh sách LHP
  const filteredCourses = useMemo(() => {
    return courses.filter((c) => {
      const matchSearch =
        c.ten_mon?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        c.ma_lhp?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        c.ten_giang_vien?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        c.ten_khoa?.toLowerCase().includes(searchQuery.toLowerCase());
      if (!matchSearch) return false;

      if (filterCohort !== 'all') {
        const list = c.enrolled_cohorts ? String(c.enrolled_cohorts).split(',').map((x) => x.trim()) : [];
        if (!list.includes(String(filterCohort))) return false;
      }

      if (filterStatus === 'all') return true;
      return c.trang_thai_nhap_diem === filterStatus;
    });
  }, [courses, searchQuery, filterCohort, filterStatus]);

  // Cấu hình thẻ hiển thị trên điện thoại (< 768px)
  const formatWeights = (c) =>
    `${Math.round((c.ty_le_chuyen_can || 0.1) * 100)}/${Math.round((c.ty_le_giua_ky || 0.3) * 100)}/${Math.round((c.ty_le_cuoi_ky || 0.6) * 100)}`;

  const mobileCourseColumns = [
    { header: 'Môn học', mobile: 'title', render: (c) => c.ten_mon || c.ten_lhp },
    {
      header: 'Mã LHP',
      mobile: 'subtitle',
      render: (c) => (
        <>
          <span className="font-mono font-semibold text-slate-700">{c.ma_lhp}</span>
          {' • '}
          {c.so_tin_chi} TC • {c.si_so || c.so_luong_sinh_vien || 0} SV
        </>
      )
    },
    { header: 'Trạng thái', mobile: 'badge', render: (c) => renderStatusBadge(c.trang_thai_nhap_diem) },
    { header: 'Học kỳ', mobile: 'meta', render: (c) => `${c.hoc_ky || 'Học kỳ'} (${c.nam_hoc || ''})` },
    { header: 'Khoa', mobile: 'meta', render: (c) => c.ten_khoa || 'CNTT' },
    { header: 'Giảng viên', mobile: 'meta', render: (c) => c.ten_giang_vien || 'Chưa phân công' },
    { header: 'Trọng số %', mobile: 'meta', render: (c) => <span className="font-semibold">{formatWeights(c)}</span> },
    {
      header: 'Thao tác',
      mobile: 'actions',
      mobileActions: (c) => {
        const st = c.trang_thai_nhap_diem;
        const items = [];
        if (st === 'KhoaDaDuyet') {
          items.push({ label: 'Công bố điểm', icon: Globe, onClick: () => handlePublishGrades(c), disabled: actionLoading, primary: true });
        }
        if (st === 'DaCongBo') {
          items.push({ label: 'Khóa sổ điểm', icon: Lock, onClick: () => handleLockGrades(c), disabled: actionLoading, primary: true });
        }
        items.push({ label: `Chỉnh trọng số (${formatWeights(c)})`, icon: Sliders, onClick: () => openWeightModal(c) });
        return items;
      }
    }
  ];

  return (
    <div className="space-y-5 pb-12 max-w-7xl mx-auto">
      {/* 1. Header Banner: Đồng bộ Tone Trắng Tinh Tế & Sạch Sẽ */}
      <div className="bg-white rounded-2xl p-4 sm:p-6 shadow-sm border border-slate-200/80 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 text-[#1B4498] text-xs font-bold uppercase tracking-wider mb-2 border border-blue-100">
            <Award size={14} className="text-[#1B4498]" />
            <span>Phòng Đào Tạo • Điều Hành & Khóa Sổ Điểm Số</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
            Quản Lý Điểm Học Phần & Khóa Sổ
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1 max-w-2xl">
            Giám sát quy trình nhập điểm toàn trường, công bố kết quả cho sinh viên, niêm phong sổ điểm và chạy tổng kết GPA/CPA tự động.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            onClick={handleCalculateGpaCpa}
            disabled={actionLoading}
            className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] md:min-h-0 rounded-xl bg-[#1B4498] hover:bg-[#15367A] active:scale-95 text-white text-xs font-bold transition cursor-pointer shadow-sm shadow-blue-600/30"
            title="Chạy tính toán tự động GPA/CPA cho toàn bộ sinh viên đã có điểm chính thức"
          >
            <Calculator size={15} />
            <span>⚡ Chạy tổng kết GPA/CPA</span>
          </button>

          <button
            onClick={fetchAllCourses}
            disabled={loading}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 min-h-[44px] md:min-h-0 rounded-xl bg-slate-50 hover:bg-slate-100 active:scale-95 text-slate-700 text-xs font-semibold transition cursor-pointer border border-slate-200/90 shadow-sm"
          >
            <RefreshCw size={15} className={loading ? 'animate-spin text-[#1B4498]' : ''} />
            <span>Làm mới</span>
          </button>
        </div>
      </div>

      {/* Thông báo White Pill góc trên phải */}
      {message && (
        <Notification
          type={message.type}
          message={message.text}
          onClose={() => setMessage(null)}
        />
      )}

      {/* 2. 4 Thẻ Thống Kê Tiến Độ Điểm Toàn Trường */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="p-4 rounded-xl bg-white border border-slate-200/90 shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Tổng lớp học phần</span>
            <Layers size={16} className="text-slate-400 shrink-0" />
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-1">{stats.total}</div>
          <div className="text-xs text-slate-400 mt-1">Toàn bộ các Khoa</div>
        </div>

        <div className="p-4 rounded-xl bg-white border border-emerald-200 shadow-sm">
          <div className="flex items-center justify-between text-xs text-emerald-700 font-semibold">
            <span>Khoa đã duyệt (Sẵn sàng công bố)</span>
            <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
          </div>
          <div className="text-2xl font-bold text-emerald-700 mt-1">{stats.khoaDaDuyet}</div>
          <div className="text-xs text-emerald-600/80 mt-1">Chờ Đào Tạo bấm công bố</div>
        </div>

        <div className="p-4 rounded-xl bg-white border border-teal-200 shadow-sm">
          <div className="flex items-center justify-between text-xs text-teal-700 font-semibold">
            <span>Đã công bố cho SV</span>
            <Globe size={16} className="text-teal-600 shrink-0" />
          </div>
          <div className="text-2xl font-bold text-teal-700 mt-1">{stats.daCongBo}</div>
          <div className="text-xs text-teal-600/80 mt-1">Sinh viên đã xem được điểm</div>
        </div>

        <div className="p-4 rounded-xl bg-white border border-purple-200 shadow-sm">
          <div className="flex items-center justify-between text-xs text-purple-700 font-semibold">
            <span>Đã khóa sổ (Niêm phong)</span>
            <Lock size={16} className="text-purple-600 shrink-0" />
          </div>
          <div className="text-2xl font-bold text-purple-700 mt-1">{stats.daKhoa}</div>
          <div className="text-xs text-purple-600/80 mt-1">Đã chốt sổ điểm học phần</div>
        </div>
      </div>

      {/* 3. Bộ Lọc & Tìm Kiếm */}
      <div className="bg-white p-4 rounded-xl border border-slate-200/90 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 shadow-sm">
        <div className="relative w-full md:w-80">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Tìm theo môn, mã LHP, khoa, giảng viên..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-3 h-11 md:h-auto md:py-1.5 rounded-lg border border-slate-200 bg-white text-base sm:text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
          <select
            value={filterCohort}
            onChange={(e) => setFilterCohort(e.target.value)}
            className="flex-1 md:flex-initial min-w-0 px-2.5 h-11 md:h-auto md:py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700 focus:outline-none focus:border-[#1B4498] cursor-pointer"
          >
            <option value="all">Tất cả Khóa ({availableCohorts.length})</option>
            {availableCohorts.map((co) => (
              <option key={co.value} value={co.value}>
                Khóa {co.label}
              </option>
            ))}
          </select>

          <div className="order-last md:order-none flex flex-nowrap items-center gap-1.5 overflow-x-auto scrollbar-none pb-1 md:pb-0 w-full md:w-auto md:flex-initial">
            <span className="text-xs text-slate-500 shrink-0">Lọc:</span>
            {[
              { key: 'all', label: `Tất cả (${stats.total})` },
              { key: 'KhoaDaDuyet', label: `Khoa duyệt (${stats.khoaDaDuyet})` },
              { key: 'DaCongBo', label: `Đã công bố (${stats.daCongBo})` },
              { key: 'DaKhoa', label: `Đã khóa (${stats.daKhoa})` },
              { key: 'DangNhap', label: 'Đang nhập' }
            ].map((tab) => (
              <button
                key={tab.key}
                onClick={() => setFilterStatus(tab.key)}
                className={`px-3 md:px-2.5 h-11 md:h-auto md:py-1 rounded-lg text-xs font-semibold shrink-0 whitespace-nowrap transition cursor-pointer ${
                  filterStatus === tab.key
                    ? 'bg-[#1B4498] text-white shadow-sm'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            onClick={handleExportSummaryExcel}
            className="inline-flex items-center justify-center gap-1.5 px-3 h-11 md:h-auto md:py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold shrink-0 cursor-pointer"
          >
            <Download size={13} />
            <span>Xuất Excel</span>
          </button>
        </div>
      </div>

      {/* 4a. Danh sách thẻ trên điện thoại */}
      <div className="md:hidden">
        {filteredCourses.length === 0 ? (
          <div className="bg-white rounded-xl border border-dashed border-slate-200 py-10 px-4 text-center text-sm text-slate-400 font-medium">
            {loading ? 'Đang tải dữ liệu điểm...' : 'Không tìm thấy lớp học phần phù hợp'}
          </div>
        ) : (
          <MobileCardList columns={mobileCourseColumns} data={filteredCourses} keyField="id" />
        )}
      </div>

      {/* 4. Bảng Danh Sách Điểm Toàn Trường */}
      <div className="hidden md:block bg-white rounded-xl border border-slate-200/90 overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50/80 text-slate-700 font-bold border-b border-slate-200 text-[11px] uppercase tracking-wider">
                <th className="py-3 px-3 w-12 text-center">STT</th>
                <th className="py-3 px-3 w-28 whitespace-nowrap">Mã LHP</th>
                <th className="py-3 px-3 min-w-[200px]">Môn học</th>
                <th className="py-3 px-3 min-w-[140px]">Khoa phụ trách</th>
                <th className="py-3 px-3 min-w-[140px]">Giảng viên</th>
                <th className="py-3 px-3 w-20 text-center">Sĩ số</th>
                <th className="py-3 px-3 w-28 text-center whitespace-nowrap">Trọng số %</th>
                <th className="py-3 px-3 w-28 text-center whitespace-nowrap">Trạng thái</th>
                <th className="py-3 px-3 min-w-[180px] text-center whitespace-nowrap">Hành động Đào Tạo</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredCourses.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-slate-400 font-medium">
                    {loading ? 'Đang tải dữ liệu điểm...' : 'Không tìm thấy lớp học phần phù hợp'}
                  </td>
                </tr>
              ) : (
                filteredCourses.map((c, idx) => {
                  const isReadyToPublish = c.trang_thai_nhap_diem === 'KhoaDaDuyet';
                  const isPublished = c.trang_thai_nhap_diem === 'DaCongBo';
                  const isLocked = c.trang_thai_nhap_diem === 'DaKhoa';

                  return (
                    <tr key={c.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-3 text-center text-slate-400 font-medium">{idx + 1}</td>
                      <td className="py-3 px-3 font-semibold text-slate-900 font-mono">{c.ma_lhp}</td>
                      <td className="py-3 px-3">
                        <div className="font-semibold text-slate-900">{c.ten_mon || c.ten_lhp}</div>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          {c.so_tin_chi} TC • {c.hoc_ky || 'Học kỳ'} ({c.nam_hoc || ''})
                        </div>
                      </td>
                      <td className="py-3 px-3 text-slate-700 font-medium">{c.ten_khoa || 'CNTT'}</td>
                      <td className="py-3 px-3 text-slate-800">{c.ten_giang_vien || 'Chưa phân công'}</td>
                      <td className="py-3 px-3 text-center font-bold text-slate-700">{c.si_so || c.so_luong_sinh_vien || 0}</td>
                      <td className="py-3 px-3 text-center">
                        <button
                          onClick={() => openWeightModal(c)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 text-[11px] font-semibold text-slate-700 transition cursor-pointer"
                          title="Bấm để điều chỉnh tỷ lệ % Chuyên cần, Giữa kỳ, Cuối kỳ"
                        >
                          <Sliders size={11} className="text-blue-500" />
                          <span>
                            {Math.round((c.ty_le_chuyen_can || 0.1) * 100)}/{Math.round((c.ty_le_giua_ky || 0.3) * 100)}/{Math.round((c.ty_le_cuoi_ky || 0.6) * 100)}
                          </span>
                        </button>
                      </td>
                      <td className="py-3 px-3 text-center">{renderStatusBadge(c.trang_thai_nhap_diem)}</td>
                      <td className="py-3 px-3 text-center">
                        <div className="flex items-center justify-center gap-1.5 flex-wrap">
                          {/* Nút Công Bố Điểm */}
                          {isReadyToPublish && (
                            <button
                              onClick={() => handlePublishGrades(c)}
                              disabled={actionLoading}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-teal-600 hover:bg-teal-700 text-white font-bold text-[11px] transition active:scale-95 cursor-pointer shadow-sm"
                              title="Công bố điểm cho sinh viên xem"
                            >
                              <Globe size={12} />
                              <span>Công bố điểm</span>
                            </button>
                          )}

                          {/* Nút Khóa Sổ Điểm */}
                          {isPublished && (
                            <button
                              onClick={() => handleLockGrades(c)}
                              disabled={actionLoading}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-purple-600 hover:bg-purple-700 text-white font-bold text-[11px] transition active:scale-95 cursor-pointer shadow-sm"
                              title="Khóa sổ điểm, không cho phép sửa đổi"
                            >
                              <Lock size={12} />
                              <span>Khóa sổ điểm</span>
                            </button>
                          )}

                          {isLocked && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-purple-600">
                              <Lock size={12} />
                              <span>Đã niêm phong</span>
                            </span>
                          )}

                          {!isReadyToPublish && !isPublished && !isLocked && (
                            <span className="text-slate-400 text-[11px]">Đang nhập / Chờ duyệt</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Điều Chỉnh Trọng Số % Điểm */}
      {weightModalCourse && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 animate-fade-in">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="flex items-center justify-between px-4 sm:px-6 py-4 border-b border-slate-100 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <Sliders size={18} className="text-[#1B4498] shrink-0" />
                <h3 className="font-bold text-slate-900 text-sm sm:text-base truncate">Cấu hình Tỷ lệ Trọng số Điểm</h3>
              </div>
              <button onClick={() => setWeightModalCourse(null)} className="p-1 text-slate-400 hover:text-slate-600 shrink-0 cursor-pointer">
                <X size={18} />
              </button>
            </div>

            <div className="p-4 sm:p-6 space-y-4 overflow-y-auto flex-1">
              <div className="text-xs text-slate-500">
                Lớp học phần: <strong className="text-slate-800">{weightModalCourse.ten_mon || weightModalCourse.ten_lhp} ({weightModalCourse.ma_lhp})</strong>
              </div>

              <div className="space-y-3 pt-1">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Điểm Chuyên Cần (%)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={weights.cc}
                    onChange={(e) => setWeights({ ...weights, cc: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-base sm:text-sm font-bold focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Điểm Đánh Giá Giữa Kỳ (%)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={weights.gk}
                    onChange={(e) => setWeights({ ...weights, gk: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-base sm:text-sm font-bold focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Điểm Thi Kết Thúc Học Phần (Cuối Kỳ) (%)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={weights.ck}
                    onChange={(e) => setWeights({ ...weights, ck: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-base sm:text-sm font-bold focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  />
                </div>

                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs flex items-center justify-between">
                  <span className="font-semibold text-slate-600">Tổng tỷ lệ:</span>
                  <span
                    className={`font-black text-sm ${
                      Number(weights.cc) + Number(weights.gk) + Number(weights.ck) === 100
                        ? 'text-emerald-600'
                        : 'text-rose-600'
                    }`}
                  >
                    {Number(weights.cc) + Number(weights.gk) + Number(weights.ck)}%
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  onClick={() => setWeightModalCourse(null)}
                  className="px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  onClick={handleSaveWeights}
                  disabled={actionLoading}
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-[#1B4498] hover:bg-[#15367A] text-white cursor-pointer shadow-sm shadow-blue-600/20"
                >
                  Lưu cấu hình
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

