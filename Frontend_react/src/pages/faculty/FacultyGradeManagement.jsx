import React, { useState, useEffect, useMemo } from 'react';
import { facultyService } from '../../services/facultyService';
import * as XLSX from 'xlsx';
import {
  Award,
  BookOpen,
  CheckCircle2,
  XCircle,
  Clock,
  Download,
  AlertTriangle,
  RefreshCw,
  Search,
  Filter,
  Check,
  X,
  UserCheck,
  FileSpreadsheet,
  AlertCircle,
  Eye,
  Send,
  Building2,
  BarChart3,
  Calendar,
  Layers
} from 'lucide-react';

export default function FacultyGradeManagement() {
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState('all'); // all, ChoKhoaDuyet, KhoaDaDuyet, DangNhap, ChuaNhap, DaCongBo
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCourse, setSelectedCourse] = useState(null);
  const [courseDetailLoading, setCourseDetailLoading] = useState(false);
  const [courseGradeData, setCourseGradeData] = useState(null);

  // Modal từ chối / trả lại
  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [actionLoading, setActionLoading] = useState(false);
  const [message, setMessage] = useState(null);

  // 1. Tải danh sách LHP trong Khoa
  const fetchFacultyCourses = async () => {
    try {
      setLoading(true);
      const res = await facultyService.getFacultyGradeCourses();
      const payload = res?.data || res;
      const list = payload?.courses || (Array.isArray(payload) ? payload : (payload?.data || []));
      setCourses(list);
    } catch (err) {
      console.error('[fetchFacultyCourses]', err);
      setMessage({ type: 'error', text: 'Không thể tải danh sách bảng điểm của Khoa.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFacultyCourses();
  }, []);

  // 2. Mở chi tiết bảng điểm để kiểm duyệt
  const handleOpenDetail = async (course) => {
    setSelectedCourse(course);
    try {
      setCourseDetailLoading(true);
      const res = await facultyService.getCourseGradeDetails(course.id);
      const payload = res?.data || res;
      const data = payload?.lop_hoc_phan ? payload : (payload?.data || payload);
      const studentList = data?.danh_sach_sinh_vien || data?.students || [];
      const courseObj = data?.lop_hoc_phan || data?.course || course;
      setCourseGradeData({
        ...data,
        lop_hoc_phan: courseObj,
        course: courseObj,
        danh_sach_sinh_vien: studentList,
        students: studentList
      });
    } catch (err) {
      console.error('[handleOpenDetail]', err);
      setMessage({ type: 'error', text: 'Không thể tải chi tiết bảng điểm.' });
    } finally {
      setCourseDetailLoading(false);
    }
  };

  // 3. Phê duyệt bảng điểm
  const handleApprove = async () => {
    if (!selectedCourse) return;
    const confirmApprove = window.confirm(
      `Xác nhận phê duyệt bảng điểm cho lớp "${selectedCourse.ten_mon} - ${selectedCourse.ma_lhp}"?\n\nSau khi duyệt, bảng điểm sẽ được chuyển đến Phòng Đào tạo (Admin) để công bố chính thức cho sinh viên.`
    );
    if (!confirmApprove) return;

    try {
      setActionLoading(true);
      const res = await facultyService.approveCourseGrades(selectedCourse.id);
      if (res?.success || res?.data?.success) {
        setMessage({ type: 'success', text: 'Đã phê duyệt bảng điểm thành công!' });
        fetchFacultyCourses();
        setSelectedCourse(null);
        setCourseGradeData(null);
      }
    } catch (err) {
      console.error('[handleApprove]', err);
      setMessage({ type: 'error', text: err.response?.data?.message || err.message || 'Lỗi khi phê duyệt bảng điểm.' });
    } finally {
      setActionLoading(false);
    }
  };

  // 4. Trả lại yêu cầu chỉnh sửa
  const handleReject = async () => {
    if (!selectedCourse) return;
    if (!rejectReason.trim()) {
      alert('Vui lòng nhập lý do trả lại để giảng viên nắm được thông tin cần chỉnh sửa.');
      return;
    }

    try {
      setActionLoading(true);
      const res = await facultyService.rejectCourseGrades(selectedCourse.id, {
        reason: rejectReason.trim(),
        ghi_chu_duyet: rejectReason.trim()
      });
      if (res?.success || res?.data?.success) {
        setMessage({ type: 'success', text: 'Đã trả lại bảng điểm cho Giảng viên yêu cầu chỉnh sửa.' });
        setRejectModalOpen(false);
        setRejectReason('');
        fetchFacultyCourses();
        setSelectedCourse(null);
        setCourseGradeData(null);
      }
    } catch (err) {
      console.error('[handleReject]', err);
      setMessage({ type: 'error', text: err.response?.data?.message || err.message || 'Lỗi khi trả lại bảng điểm.' });
    } finally {
      setActionLoading(false);
    }
  };

  // 5. Xuất Excel bảng điểm
  const handleExportExcel = () => {
    if (!courseGradeData) return;
    const lop_hoc_phan = courseGradeData.lop_hoc_phan || courseGradeData.course || selectedCourse;
    const danh_sach_sinh_vien = courseGradeData.danh_sach_sinh_vien || courseGradeData.students || [];
    const rows = danh_sach_sinh_vien.map((s, idx) => ({
      'STT': idx + 1,
      'Mã SV': s.ma_sinh_vien || s.ma_sv,
      'Họ và Tên': s.ho_ten,
      'Lớp': s.ten_lop_chuyen_nganh || s.ten_lop || '',
      'Số buổi có mặt': `${s.so_buoi_co_mat || 0}/${s.tong_so_buoi_da_hoc || 0}`,
      'Điều Kiện Dự Thi': s.dieu_kien_du_thi === 'CamThi' || s.dieu_kien_du_thi === 0 ? 'Cấm thi' : 'Đủ điều kiện',
      'Điểm Chuyên Cần': s.diem_chuyen_can ?? '',
      'Điểm Giữa Kỳ': s.diem_giua_ky ?? '',
      'Điểm Cuối Kỳ': s.diem_cuoi_ky ?? '',
      'Hệ 10': s.diem_tong_ket_he10 ?? '',
      'Hệ 4': s.diem_tong_ket_he4 ?? '',
      'Điểm Chữ': s.diem_chu ?? '',
      'Kết Quả': s.ket_qua === 'Dat' ? 'Đạt' : s.ket_qua === 'KhongDat' ? 'Không đạt' : '',
      'Ghi Chú': s.ghi_chu_diem || s.ghi_chu || ''
    }));

    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'BangDiem_KhoaDuyet');
    XLSX.writeFile(wb, `BangDiem_KhoaDuyet_${lop_hoc_phan?.ma_lhp || 'LHP'}.xlsx`);
  };

  // Trạng thái badge
  const renderStatusBadge = (st) => {
    switch (st) {
      case 'ChuaNhap':
        return <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-200">Chưa nhập</span>;
      case 'DangNhap':
        return <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">Đang nhập (Nháp)</span>;
      case 'ChoKhoaDuyet':
        return <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200 animate-pulse">Chờ Khoa duyệt</span>;
      case 'KhoaDaDuyet':
        return <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">Khoa đã duyệt</span>;
      case 'DaCongBo':
        return <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-teal-50 text-teal-700 border border-teal-200">Đã công bố</span>;
      case 'DaKhoa':
        return <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-purple-50 text-purple-700 border border-purple-200">Đã khóa sổ</span>;
      default:
        return null;
    }
  };

  // Thống kê chung
  const summaryStats = useMemo(() => {
    const total = courses.length;
    const choDuyet = courses.filter((c) => c.trang_thai_nhap_diem === 'ChoKhoaDuyet').length;
    const daDuyet = courses.filter((c) => ['KhoaDaDuyet', 'DaCongBo', 'DaKhoa'].includes(c.trang_thai_nhap_diem)).length;
    const dangNhap = courses.filter((c) => ['ChuaNhap', 'DangNhap'].includes(c.trang_thai_nhap_diem)).length;
    return { total, choDuyet, daDuyet, dangNhap };
  }, [courses]);

  // Lọc danh sách LHP
  const filteredCourses = useMemo(() => {
    return courses.filter((c) => {
      const matchSearch =
        c.ten_mon?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        c.ma_lhp?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        c.ten_giang_vien?.toLowerCase().includes(searchQuery.toLowerCase());
      if (!matchSearch) return false;

      if (filterStatus === 'all') return true;
      return c.trang_thai_nhap_diem === filterStatus;
    });
  }, [courses, searchQuery, filterStatus]);

  // Phổ điểm khi mở chi tiết
  const gradeDistribution = useMemo(() => {
    const list = courseGradeData?.danh_sach_sinh_vien || courseGradeData?.students;
    if (!list || !Array.isArray(list) || list.length === 0) return null;
    const dist = { A: 0, 'B+': 0, B: 0, 'C+': 0, C: 0, 'D+': 0, D: 0, F: 0 };
    let dat = 0;
    let khongDat = 0;
    let camThi = 0;

    list.forEach((s) => {
      if (s.dieu_kien_du_thi === 'CamThi' || s.dieu_kien_du_thi === 0) camThi++;
      if (s.ket_qua === 'Dat') dat++;
      if (s.ket_qua === 'KhongDat') khongDat++;
      if (s.diem_chu && dist[s.diem_chu] !== undefined) {
        dist[s.diem_chu]++;
      }
    });

    return { dist, dat, khongDat, camThi, total: list.length };
  }, [courseGradeData]);

  return (
    <div className="space-y-5 sm:space-y-6 pb-12">
      {/* Header Banner: Đồng bộ Tone Trắng Tinh Tế */}
      <div className="bg-white rounded-2xl p-4 sm:p-6 md:p-7 shadow-sm border border-slate-200/90">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#1B4498]/10 text-[#1B4498] text-xs font-bold uppercase tracking-wider mb-2 border border-[#1B4498]/20">
              <Building2 size={14} className="text-[#1B4498] shrink-0" />
              <span>Phân hệ Quản Lý Khoa • Thẩm Định & Phê Duyệt Điểm</span>
            </div>
            <h1 className="text-xl sm:text-2xl md:text-3xl font-bold tracking-tight text-slate-900">Kiểm Duyệt Bảng Điểm Khoa</h1>
            <p className="text-slate-500 text-sm mt-1 max-w-2xl">
              Theo dõi tiến độ nộp điểm của Giảng viên trong Khoa, thẩm định phổ điểm thi và ký duyệt trước khi chuyển lên Phòng Đào Tạo.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              onClick={fetchFacultyCourses}
              disabled={loading}
              className="w-full sm:w-auto min-h-[42px] inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl bg-slate-50 hover:bg-slate-100 active:scale-95 text-slate-700 text-sm font-semibold transition cursor-pointer border border-slate-200 shadow-sm"
            >
              <RefreshCw size={15} className={loading ? 'animate-spin text-[#1B4498]' : ''} />
              <span>Làm mới</span>
            </button>
          </div>
        </div>
      </div>

      {/* Thông báo Alert */}
      {message && (
        <div
          className={`p-4 rounded-xl text-sm flex items-center justify-between gap-3 transition-all ${
            message.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
              : 'bg-rose-50 text-rose-800 border border-rose-200'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            {message.type === 'success' ? <CheckCircle2 size={18} className="shrink-0" /> : <AlertTriangle size={18} className="shrink-0" />}
            <span>{message.text}</span>
          </div>
          <button onClick={() => setMessage(null)} className="p-1 hover:opacity-70 cursor-pointer shrink-0">
            <X size={16} />
          </button>
        </div>
      )}

      {/* 4 Thẻ Thống Kê Tiến Độ: Nền Trắng Đồng Bộ */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 sm:p-5 rounded-2xl bg-white border border-slate-200/90 shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Tổng lớp học phần</span>
            <Layers size={16} className="text-slate-400 shrink-0" />
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-2">{summaryStats.total}</div>
          <div className="text-xs text-slate-400 mt-1">Trong toàn bộ học kỳ</div>
        </div>

        <div className="p-4 sm:p-5 rounded-2xl bg-white border border-[#1B4498]/25 shadow-sm">
          <div className="flex items-center justify-between text-xs text-[#1B4498] font-semibold">
            <span>Cần duyệt ngay</span>
            <Clock size={16} className="text-[#1B4498] shrink-0" />
          </div>
          <div className="text-2xl font-bold text-[#1B4498] mt-2">{summaryStats.choDuyet}</div>
          <div className="text-xs text-[#1B4498]/70 mt-1">Giảng viên đã nộp lên Khoa</div>
        </div>

        <div className="p-4 sm:p-5 rounded-2xl bg-white border border-emerald-200/90 shadow-sm">
          <div className="flex items-center justify-between text-xs text-emerald-600 font-semibold">
            <span>Khoa đã duyệt / Công bố</span>
            <CheckCircle2 size={16} className="text-emerald-500 shrink-0" />
          </div>
          <div className="text-2xl font-bold text-emerald-600 mt-2">{summaryStats.daDuyet}</div>
          <div className="text-xs text-slate-400 mt-1">Đã hoàn thành thẩm định</div>
        </div>

        <div className="p-4 sm:p-5 rounded-2xl bg-white border border-amber-200/90 shadow-sm">
          <div className="flex items-center justify-between text-xs text-amber-600 font-semibold">
            <span>Chưa nộp / Đang nhập</span>
            <AlertCircle size={16} className="text-amber-500 shrink-0" />
          </div>
          <div className="text-2xl font-bold text-amber-600 mt-2">{summaryStats.dangNhap}</div>
          <div className="text-xs text-slate-400 mt-1">Giảng viên đang thực hiện</div>
        </div>
      </div>

      {/* Bộ Lọc & Tìm Kiếm: Nền Trắng */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/90 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 shadow-sm">
        <div className="relative w-full md:w-80">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Tìm theo môn, mã LHP, giảng viên..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full min-h-[42px] pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-white text-base sm:text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1B4498] placeholder-slate-400"
          />
        </div>

        <div className="flex items-center gap-1.5 w-full md:w-auto overflow-x-auto pb-1 md:pb-0">
          <span className="text-xs text-slate-500 shrink-0 font-medium">Trạng thái:</span>
          {[
            { key: 'all', label: `Tất cả (${summaryStats.total})` },
            { key: 'ChoKhoaDuyet', label: `Chờ duyệt (${summaryStats.choDuyet})` },
            { key: 'KhoaDaDuyet', label: 'Khoa đã duyệt' },
            { key: 'DangNhap', label: 'Đang nhập' },
            { key: 'DaCongBo', label: 'Đã công bố' }
          ].map((tab) => (
            <button
              key={tab.key}
              onClick={() => setFilterStatus(tab.key)}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium shrink-0 transition cursor-pointer ${
                filterStatus === tab.key
                  ? 'bg-[#1B4498] text-white shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Mobile Card List cho danh sách LHP (< md) */}
      <div className="md:hidden space-y-3">
        {loading ? (
          <div className="bg-white rounded-2xl p-10 text-center text-slate-400 border border-slate-200/90 shadow-sm">
            <div className="flex flex-col items-center justify-center gap-2">
              <RefreshCw size={20} className="animate-spin text-[#1B4498]" />
              <span className="text-xs">Đang tải danh sách học phần...</span>
            </div>
          </div>
        ) : filteredCourses.length === 0 ? (
          <div className="bg-white rounded-2xl p-10 text-center text-slate-400 border border-slate-200/90 shadow-sm text-xs">
            Không có lớp học phần nào phù hợp với bộ lọc
          </div>
        ) : (
          filteredCourses.map((c, idx) => (
            <div key={c.id} className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-sm space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <span className="text-[11px] font-mono font-bold text-[#1B4498] bg-[#1B4498]/10 px-2 py-0.5 rounded">
                    {c.ma_lhp}
                  </span>
                  <h3 className="font-bold text-sm text-slate-900 mt-1">{c.ten_mon}</h3>
                  <p className="text-[11px] text-slate-500">
                    {c.so_tin_chi} TC • {c.ten_hoc_ky || `Học kỳ ${c.hoc_ky || ''}`} ({c.nam_hoc})
                  </p>
                </div>
                <div className="shrink-0">{renderStatusBadge(c.trang_thai_nhap_diem)}</div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50 rounded-xl p-3 border border-slate-100">
                <div className="col-span-2">
                  <span className="text-[11px] text-slate-400 block">Giảng viên</span>
                  <span className="font-semibold text-slate-800">{c.ten_giang_vien || 'Chưa phân công'}</span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 block">Đã nhập / Sĩ số</span>
                  <span className="font-bold text-[#1B4498]">
                    {c.so_sv_da_co_diem || 0}/{c.si_so ?? c.so_luong_sinh_vien ?? 0} SV
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 block">Ngày nộp</span>
                  <span className="font-medium text-slate-700">
                    {c.ngay_nop_diem ? new Date(c.ngay_nop_diem).toLocaleDateString('vi-VN') : '-'}
                  </span>
                </div>
              </div>

              <button
                onClick={() => handleOpenDetail(c)}
                className={`w-full min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition active:scale-95 cursor-pointer shadow-sm ${
                  c.trang_thai_nhap_diem === 'ChoKhoaDuyet'
                    ? 'bg-[#1B4498] hover:bg-[#153578] text-white'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                }`}
              >
                <Eye size={14} />
                <span>{c.trang_thai_nhap_diem === 'ChoKhoaDuyet' ? 'Soát xét & Duyệt' : 'Xem điểm'}</span>
              </button>
            </div>
          ))
        )}
      </div>

      {/* Bảng Danh Sách LHP Cần Duyệt (md+) */}
      <div className="hidden md:block bg-white rounded-2xl border border-slate-200/90 overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50/80 text-slate-700 font-bold border-b border-slate-200">
                <th className="py-3.5 px-3 w-12 text-center">STT</th>
                <th className="py-3.5 px-3 w-32">Mã LHP</th>
                <th className="py-3.5 px-3 min-w-[200px]">Môn học</th>
                <th className="py-3.5 px-3 min-w-[150px]">Giảng viên</th>
                <th className="py-3.5 px-3 w-20 text-center">Sĩ số</th>
                <th className="py-3.5 px-3 w-28 text-center">Đã nhập</th>
                <th className="py-3.5 px-3 w-32 text-center">Trạng thái</th>
                <th className="py-3.5 px-3 w-32 text-center">Ngày nộp</th>
                <th className="py-3.5 px-3 w-32 text-center">Hành động</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-400">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <RefreshCw size={20} className="animate-spin text-[#1B4498]" />
                      <span>Đang tải danh sách học phần...</span>
                    </div>
                  </td>
                </tr>
              ) : filteredCourses.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-400">
                    Không có lớp học phần nào phù hợp với bộ lọc
                  </td>
                </tr>
              ) : (
                filteredCourses.map((c, idx) => (
                  <tr key={c.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-3 text-center text-slate-400 font-medium">{idx + 1}</td>
                    <td className="py-3.5 px-3 font-semibold text-slate-900 whitespace-nowrap">{c.ma_lhp}</td>
                    <td className="py-3.5 px-3">
                      <div className="font-semibold text-slate-900">{c.ten_mon}</div>
                      <div className="text-[11px] text-slate-400">
                        {c.so_tin_chi} tín chỉ • {c.ten_hoc_ky || `Học kỳ ${c.hoc_ky || ''}`} ({c.nam_hoc})
                      </div>
                    </td>
                    <td className="py-3.5 px-3">
                      <div className="font-medium text-slate-800">{c.ten_giang_vien || 'Chưa phân công'}</div>
                      <div className="text-[11px] text-slate-400">{c.email_giang_vien || ''}</div>
                    </td>
                    <td className="py-3.5 px-3 text-center font-semibold text-slate-700">
                      {c.si_so ?? c.so_luong_sinh_vien ?? 0}
                    </td>
                    <td className="py-3.5 px-3 text-center">
                      <span className="font-bold text-[#1B4498]">
                        {c.so_sv_da_co_diem || 0}/{c.si_so ?? c.so_luong_sinh_vien ?? 0}
                      </span>
                    </td>
                    <td className="py-3.5 px-3 text-center whitespace-nowrap">{renderStatusBadge(c.trang_thai_nhap_diem)}</td>
                    <td className="py-3.5 px-3 text-center text-slate-500 whitespace-nowrap">
                      {c.ngay_nop_diem ? new Date(c.ngay_nop_diem).toLocaleDateString('vi-VN') : '-'}
                    </td>
                    <td className="py-3.5 px-3 text-center whitespace-nowrap">
                      <button
                        onClick={() => handleOpenDetail(c)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition active:scale-95 cursor-pointer shadow-sm ${
                          c.trang_thai_nhap_diem === 'ChoKhoaDuyet'
                            ? 'bg-[#1B4498] hover:bg-[#153578] text-white'
                            : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                        }`}
                      >
                        <Eye size={13} />
                        <span>{c.trang_thai_nhap_diem === 'ChoKhoaDuyet' ? 'Soát xét & Duyệt' : 'Xem điểm'}</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Soát Xét & Phê Duyệt Chi Tiết: Nền Trắng Sạch Sẽ */}
      {selectedCourse && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-2 sm:p-5 overflow-y-auto">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-5xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden animate-fade-in">
            {/* Modal Header */}
            <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-slate-50/80 shrink-0">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-base sm:text-lg font-bold text-slate-900">
                    Kiểm duyệt bảng điểm: {selectedCourse.ten_mon} ({selectedCourse.ma_lhp})
                  </h3>
                  {renderStatusBadge(selectedCourse.trang_thai_nhap_diem)}
                </div>
                <div className="text-xs text-slate-500 mt-1">
                  Giảng viên: <strong className="text-slate-800">{selectedCourse.ten_giang_vien}</strong> • Sĩ số: <strong className="text-slate-800">{selectedCourse.si_so ?? selectedCourse.so_luong_sinh_vien ?? 0} SV</strong>
                </div>
              </div>

              <button
                onClick={() => {
                  setSelectedCourse(null);
                  setCourseGradeData(null);
                }}
                className="p-2 rounded-xl hover:bg-slate-200 text-slate-500 transition cursor-pointer shrink-0"
              >
                <X size={20} />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-4 sm:p-5 overflow-y-auto flex-1 space-y-5">
              {courseDetailLoading ? (
                <div className="py-16 text-center text-slate-400 flex flex-col items-center justify-center gap-2">
                  <RefreshCw size={24} className="animate-spin text-[#1B4498]" />
                  <span>Đang tải chi tiết bảng điểm...</span>
                </div>
              ) : (
                <>
                  {/* Phổ Điểm & Thống Kê Nhanh */}
                  {gradeDistribution && (
                    <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                        <span className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                          <BarChart3 size={15} className="text-[#1B4498] shrink-0" />
                          <span>Phổ điểm & Thống kê kết quả</span>
                        </span>
                        <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-xs">
                          <span className="text-emerald-700 font-semibold">Đạt: {gradeDistribution.dat} SV ({Math.round((gradeDistribution.dat / (gradeDistribution.total || 1)) * 100 || 0)}%)</span>
                          <span className="text-slate-300">•</span>
                          <span className="text-rose-700 font-semibold">Không đạt: {gradeDistribution.khongDat} SV</span>
                          <span className="text-slate-300">•</span>
                          <span className="text-amber-700 font-semibold">Cấm thi: {gradeDistribution.camThi} SV</span>
                        </div>
                      </div>

                      {/* Thanh phân bố điểm chữ */}
                      <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
                        {Object.entries(gradeDistribution.dist).map(([grade, count]) => (
                          <div key={grade} className="p-2 rounded-xl bg-white border border-slate-200 text-center shadow-sm">
                            <div className="text-xs font-black text-slate-700">{grade}</div>
                            <div className="text-sm font-bold text-[#1B4498] mt-0.5">{count}</div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Mobile Grade Cards trong Modal (< md) */}
                  <div className="md:hidden space-y-2.5">
                    {(() => {
                      const list = courseGradeData?.danh_sach_sinh_vien || courseGradeData?.students || [];
                      if (list.length === 0) {
                        return (
                          <div className="py-10 text-center text-slate-400 font-medium text-xs bg-slate-50 rounded-xl border border-slate-200">
                            Chưa có dữ liệu sinh viên hoặc điểm số cho lớp học phần này.
                          </div>
                        );
                      }
                      return list.map((sv, idx) => (
                        <div key={sv.sinh_vien_id || sv.id || idx} className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm space-y-2.5">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="font-bold text-slate-900 text-sm">{sv.ho_ten}</p>
                              <p className="text-[11px] font-mono text-slate-500">
                                {sv.ma_sinh_vien || sv.ma_sv} · #{idx + 1} · Face AI: {sv.so_buoi_co_mat ?? 0}/{sv.tong_so_buoi_da_hoc ?? 0}
                              </p>
                            </div>
                            <div className="shrink-0">
                              {sv.ket_qua === 'Dat' ? (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">Đạt</span>
                              ) : sv.ket_qua === 'KhongDat' ? (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800 border border-rose-200">Không đạt</span>
                              ) : sv.dieu_kien_du_thi === 'CamThi' || sv.dieu_kien_du_thi === 0 ? (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200">Cấm thi</span>
                              ) : (
                                <span className="text-slate-400 text-[11px]">Chưa xét</span>
                              )}
                            </div>
                          </div>

                          <div className="grid grid-cols-3 gap-2 text-center bg-slate-50 rounded-lg p-2 border border-slate-100 text-xs">
                            <div>
                              <span className="text-[10px] text-slate-400 block">CC</span>
                              <span className="font-bold text-slate-800">{sv.diem_chuyen_can ?? '-'}</span>
                            </div>
                            <div>
                              <span className="text-[10px] text-slate-400 block">GK</span>
                              <span className="font-bold text-slate-800">{sv.diem_giua_ky ?? '-'}</span>
                            </div>
                            <div>
                              <span className="text-[10px] text-slate-400 block">CK</span>
                              <span className="font-bold text-slate-800">{sv.diem_cuoi_ky ?? '-'}</span>
                            </div>
                            <div className="pt-1 border-t border-slate-200/70">
                              <span className="text-[10px] text-slate-400 block">Hệ 10</span>
                              <span className="font-black text-slate-900">{sv.diem_tong_ket_he10 ?? '-'}</span>
                            </div>
                            <div className="pt-1 border-t border-slate-200/70">
                              <span className="text-[10px] text-slate-400 block">Hệ 4</span>
                              <span className="font-bold text-[#1B4498]">{sv.diem_tong_ket_he4 ?? '-'}</span>
                            </div>
                            <div className="pt-1 border-t border-slate-200/70">
                              <span className="text-[10px] text-slate-400 block">Điểm chữ</span>
                              <span className="font-black text-slate-900">{sv.diem_chu || '-'}</span>
                            </div>
                          </div>
                        </div>
                      ));
                    })()}
                  </div>

                  {/* Bảng Chi Tiết Sinh Viên (md+) */}
                  <div className="hidden md:block rounded-xl border border-slate-200 overflow-x-auto shadow-sm">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-slate-50 text-slate-700 font-bold border-b border-slate-200">
                          <th className="py-2.5 px-3 w-10 text-center">STT</th>
                          <th className="py-2.5 px-3 w-28 whitespace-nowrap">Mã SV</th>
                          <th className="py-2.5 px-3 min-w-[150px]">Họ tên</th>
                          <th className="py-2.5 px-3 w-20 text-center whitespace-nowrap">Face AI</th>
                          <th className="py-2.5 px-3 w-20 text-center">CC</th>
                          <th className="py-2.5 px-3 w-20 text-center">GK</th>
                          <th className="py-2.5 px-3 w-20 text-center">CK</th>
                          <th className="py-2.5 px-3 w-16 text-center font-black whitespace-nowrap">Hệ 10</th>
                          <th className="py-2.5 px-3 w-16 text-center font-black whitespace-nowrap">Hệ 4</th>
                          <th className="py-2.5 px-3 w-16 text-center font-black">Chữ</th>
                          <th className="py-2.5 px-3 w-24 text-center whitespace-nowrap">Kết quả</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 bg-white">
                        {(() => {
                          const list = courseGradeData?.danh_sach_sinh_vien || courseGradeData?.students || [];
                          if (list.length === 0) {
                            return (
                              <tr>
                                <td colSpan={11} className="py-12 text-center text-slate-400 font-medium">
                                  Chưa có dữ liệu sinh viên hoặc điểm số cho lớp học phần này.
                                </td>
                              </tr>
                            );
                          }
                          return list.map((sv, idx) => (
                            <tr key={sv.sinh_vien_id || sv.id || idx} className="hover:bg-slate-50/80 transition-colors">
                              <td className="py-2.5 px-3 text-center text-slate-400">{idx + 1}</td>
                              <td className="py-2.5 px-3 font-semibold text-slate-900 whitespace-nowrap">{sv.ma_sinh_vien || sv.ma_sv}</td>
                              <td className="py-2.5 px-3 font-medium text-slate-800">{sv.ho_ten}</td>
                              <td className="py-2.5 px-3 text-center text-slate-500 font-mono text-[11px]">
                                {sv.so_buoi_co_mat ?? 0}/{sv.tong_so_buoi_da_hoc ?? 0}
                              </td>
                              <td className="py-2.5 px-3 text-center font-bold text-slate-700">{sv.diem_chuyen_can ?? '-'}</td>
                              <td className="py-2.5 px-3 text-center font-bold text-slate-700">{sv.diem_giua_ky ?? '-'}</td>
                              <td className="py-2.5 px-3 text-center font-bold text-slate-700">{sv.diem_cuoi_ky ?? '-'}</td>
                              <td className="py-2.5 px-3 text-center font-black text-slate-900">{sv.diem_tong_ket_he10 ?? '-'}</td>
                              <td className="py-2.5 px-3 text-center font-bold text-[#1B4498]">{sv.diem_tong_ket_he4 ?? '-'}</td>
                              <td className="py-2.5 px-3 text-center font-black text-slate-900">{sv.diem_chu || '-'}</td>
                              <td className="py-2.5 px-3 text-center whitespace-nowrap">
                                {sv.ket_qua === 'Dat' ? (
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">Đạt</span>
                                ) : sv.ket_qua === 'KhongDat' ? (
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800 border border-rose-200">Không đạt</span>
                                ) : sv.dieu_kien_du_thi === 'CamThi' || sv.dieu_kien_du_thi === 0 ? (
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200">Cấm thi</span>
                                ) : (
                                  <span className="text-slate-400 text-[11px]">Chưa xét</span>
                                )}
                              </td>
                            </tr>
                          ));
                        })()}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>

            {/* Modal Footer với nút Duyệt / Trả lại */}
            <div className="p-4 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2 shrink-0">
              <button
                onClick={handleExportExcel}
                className="w-full sm:w-auto min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-200 text-slate-700 hover:bg-slate-300 text-xs font-semibold transition cursor-pointer"
              >
                <Download size={14} />
                <span>Xuất file Excel</span>
              </button>

              <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-end">
                {selectedCourse.trang_thai_nhap_diem === 'ChoKhoaDuyet' && (
                  <>
                    <button
                      onClick={() => setRejectModalOpen(true)}
                      disabled={actionLoading}
                      className="w-full sm:w-auto min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200 text-xs font-bold transition cursor-pointer"
                    >
                      <XCircle size={15} />
                      <span>Trả lại yêu cầu sửa</span>
                    </button>

                    <button
                      onClick={handleApprove}
                      disabled={actionLoading}
                      className="w-full sm:w-auto min-h-[42px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white text-xs font-bold transition cursor-pointer shadow-sm shadow-emerald-600/20"
                    >
                      <CheckCircle2 size={15} />
                      <span>Phê duyệt bảng điểm</span>
                    </button>
                  </>
                )}

                <button
                  onClick={() => {
                    setSelectedCourse(null);
                    setCourseGradeData(null);
                  }}
                  className="w-full sm:w-auto min-h-[42px] px-4 py-2 rounded-xl bg-slate-200 text-slate-700 hover:bg-slate-300 text-xs font-semibold cursor-pointer"
                >
                  Đóng
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Nhập Lý Do Trả Lại Cho Giảng Viên */}
      {rejectModalOpen && (
        <div className="fixed inset-0 z-[60] bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full max-h-[90vh] overflow-y-auto p-5 sm:p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3 text-rose-600">
              <AlertTriangle size={24} className="shrink-0" />
              <h3 className="text-base font-bold text-slate-900">Trả lại bảng điểm cho Giảng viên</h3>
            </div>

            <p className="text-xs text-slate-500">
              Vui lòng ghi rõ lý do hoặc các điểm số cần giảng viên rà soát, đính chính trước khi nộp lại.
            </p>

            <textarea
              rows={4}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Ví dụ: Cần kiểm tra lại điều kiện dự thi của sinh viên vắng quá 20%; điểm GK của SV Nguyễn Văn A chưa chính xác..."
              className="w-full p-3 rounded-xl border border-slate-300 bg-white text-base sm:text-sm text-slate-900 focus:ring-2 focus:ring-rose-500 focus:outline-none"
            />

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
              <button
                onClick={() => setRejectModalOpen(false)}
                className="w-full sm:w-auto min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                Hủy bỏ
              </button>
              <button
                onClick={handleReject}
                disabled={actionLoading}
                className="w-full sm:w-auto min-h-[40px] px-4 py-2 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white cursor-pointer shadow-sm shadow-rose-600/20"
              >
                Xác nhận trả lại
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

