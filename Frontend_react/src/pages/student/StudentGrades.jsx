import React, { useState, useEffect, useMemo } from 'react';
import { studentService } from '../../services/studentService';
import { formatScore } from '../../utils/formatScore';
import {
  Award,
  CheckCircle2,
  AlertCircle,
  Camera,
  BookOpen,
  Eye,
  X,
  Calendar,
  Clock,
  MapPin,
  UserCheck,
  Sparkles,
  Info,
  Check,
  FileText,
  Filter,
  RefreshCw,
  Lock,
  ChevronDown
} from 'lucide-react';

export default function StudentGrades() {
  const [data, setData] = useState({
    grades: [],
    allGrades: [],
    semesters: [],
    summaries: [],
    overallSummary: null,
    curriculumTotalCredits: 135,
    uncompletedCourses: []
  });
  const [loading, setLoading] = useState(true);
  const [selectedSemesterId, setSelectedSemesterId] = useState('all');
  const [selectedCourse, setSelectedCourse] = useState(null);
  const [showFormulaGuide, setShowFormulaGuide] = useState(false);
  const [showUncompleted, setShowUncompleted] = useState(true);

  const fetchGrades = async (semesterId) => {
    try {
      setLoading(true);
      const params = semesterId && semesterId !== 'all' ? { hoc_ky_id: semesterId } : {};
      const res = await studentService.getGrades(params);
      if (res?.success && res.data) {
        setData(res.data);
      } else if (res?.grades) {
        setData(res);
      }
    } catch (err) {
      console.error('Lỗi tải bảng điểm:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchGrades(selectedSemesterId);
  }, [selectedSemesterId]);

  const {
    grades = [],
    semesters = [],
    summaries = [],
    overallSummary = null,
    curriculumTotalCredits = 135,
    uncompletedCourses = []
  } = data;

  // Lấy bản ghi tổng kết tương ứng: nếu chọn "Tất cả các học kỳ" dùng overallSummary toàn khóa
  const currentSummary = useMemo(() => {
    if (selectedSemesterId && selectedSemesterId !== 'all') {
      const match = summaries.find((s) => String(s.hoc_ky_id) === String(selectedSemesterId));
      if (match) return match;
    }
    if (overallSummary) return overallSummary;
    return summaries[0] || {};
  }, [summaries, overallSummary, selectedSemesterId]);

  const khoiLabels = {
    DaiCuong: 'Đại cương',
    CoSoNganh: 'Cơ sở ngành',
    ChuyenNganh: 'Chuyên ngành',
    TotNghiep: 'Tốt nghiệp'
  };

  const progressPercent = curriculumTotalCredits > 0
    ? Math.min(100, Number((((currentSummary.so_tin_chi_tich_luy || 0) / curriculumTotalCredits) * 100).toFixed(1)))
    : 0;

  // Các chỉ số tổng kết chuẩn học kỳ
  const tbcTichLuyHe4 =
    currentSummary.cpa_tich_luy_he4 !== undefined && currentSummary.cpa_tich_luy_he4 !== null
      ? Number(currentSummary.cpa_tich_luy_he4).toFixed(2)
      : '0.00';

  const xepHangHocLuc = currentSummary.xep_hang_hoc_luc || currentSummary.xep_loai_hoc_luc || 'Đang học';

  const tbcHocTapHe4 =
    currentSummary.gpa_he4 !== undefined && currentSummary.gpa_he4 !== null
      ? Number(currentSummary.gpa_he4).toFixed(2)
      : '0.00';

  const xepLoaiHe4 = currentSummary.xep_loai_he4 || currentSummary.xep_loai_hoc_luc || 'Đang học';

  const soTinChiTichLuy =
    currentSummary.so_tin_chi_tich_luy !== undefined
      ? currentSummary.so_tin_chi_tich_luy
      : grades.reduce((acc, c) => acc + (c.ket_qua === 'Dat' ? Number(c.so_tin_chi) || 0 : 0), 0);

  const tbcHocTapHe10 =
    currentSummary.gpa_he10 !== undefined && currentSummary.gpa_he10 !== null
      ? Number(currentSummary.gpa_he10).toFixed(2)
      : '0.00';

  const xepLoaiHe10 = currentSummary.xep_loai_he10 || 'Đang học';

  const soMonThiLai =
    currentSummary.so_mon_thi_lai !== undefined
      ? currentSummary.so_mon_thi_lai
      : grades.filter((g) => g.ket_qua === 'KhongDat').length;

  const soMonHocLai =
    currentSummary.so_mon_hoc_lai !== undefined
      ? currentSummary.so_mon_hoc_lai
      : grades.filter((g) => g.diem_chu === 'F').length;

  const soMonChoDiem =
    currentSummary.so_mon_cho_diem !== undefined
      ? currentSummary.so_mon_cho_diem
      : grades.filter((g) => !g.da_cong_bo || g.diem_tong_ket_he10 === null).length;

  return (
    <div className="space-y-5 pb-12 max-w-7xl mx-auto">
      {/* 1. Header Banner: Đồng bộ Tone Trắng Tinh Tế & Thanh Lịch */}
      <div className="bg-white rounded-2xl p-4 sm:p-6 shadow-sm border border-slate-200/80 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-blue-50 text-[#1B4498] text-xs font-bold uppercase tracking-wider mb-2 border border-blue-100">
            <Award className="w-3.5 h-3.5 text-[#1B4498]" />
            <span>Kết quả học tập &amp; Chuyên cần Face AI</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            Xem Điểm Học Tập &amp; Xếp Loại Học Lực
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Hệ thống tính điểm tự động kết hợp Chuyên cần Face AI, Đánh giá giữa kỳ và Điểm thi kết thúc học phần
          </p>
        </div>

        {/* Dropdown Lựa Chọn Học Kỳ Động */}
        <div className="flex items-center gap-2.5 flex-wrap w-full md:w-auto">
          <div className="relative flex-1 sm:flex-initial">
            <select
              value={selectedSemesterId}
              onChange={(e) => setSelectedSemesterId(e.target.value)}
              className="w-full appearance-none bg-slate-50 hover:bg-slate-100 text-slate-800 text-base sm:text-xs font-semibold pl-9 pr-9 py-2.5 min-h-[44px] rounded-xl border border-slate-200/90 focus:outline-none focus:ring-2 focus:ring-[#1B4498] cursor-pointer shadow-sm transition-all"
            >
              <option value="all">Tất cả các học kỳ</option>
              {semesters.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.ten_hoc_ky} ({s.nam_hoc}){s.is_active ? ' • Hiện tại' : ''}
                </option>
              ))}
            </select>
            <BookOpen className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          <button
            onClick={() => fetchGrades(selectedSemesterId)}
            disabled={loading}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl border border-slate-200/90 bg-slate-50 hover:bg-slate-100 text-slate-600 transition active:scale-95 cursor-pointer shadow-sm shrink-0"
            title="Làm mới dữ liệu"
          >
            <RefreshCw size={15} className={loading ? 'animate-spin text-[#1B4498]' : ''} />
          </button>
        </div>
      </div>

      {/* 2. 10 Ô Thống Kê Tổng Hợp Học Kỳ (Tone Trắng Sạch, Viền Nhẹ, Không Bị Đen) */}
      <div className="bg-white rounded-2xl p-4 sm:p-6 shadow-sm border border-slate-200/80">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-3.5">
          {/* Hàng 1 */}
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5 leading-tight" title="TBC tích luỹ thang điểm 4:">
              TBC tích luỹ hệ 4:
            </label>
            <div className="bg-slate-50/80 border border-slate-200/70 rounded-xl px-3.5 py-2.5 text-base font-bold text-slate-800 shadow-sm">
              {tbcTichLuyHe4}
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5 leading-tight" title="Xếp hạng học lực:">
              Xếp hạng học lực:
            </label>
            <div className="bg-slate-50/80 border border-slate-200/70 rounded-xl px-3.5 py-2.5 text-base font-bold text-emerald-700 shadow-sm truncate">
              {xepHangHocLuc}
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5 leading-tight" title="TBC học tập thang 4:">
              TBC học tập hệ 4:
            </label>
            <div className="bg-slate-50/80 border border-slate-200/70 rounded-xl px-3.5 py-2.5 text-base font-bold text-[#1B4498] shadow-sm">
              {tbcHocTapHe4}
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5 leading-tight" title="Xếp loại học tập thang 4:">
              Xếp loại hệ 4:
            </label>
            <div className="bg-slate-50/80 border border-slate-200/70 rounded-xl px-3.5 py-2.5 text-base font-bold text-emerald-700 shadow-sm truncate">
              {xepLoaiHe4}
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5 leading-tight" title="Số tín chỉ đã tích luỹ:">
              Tín chỉ tích luỹ:
            </label>
            <div className="bg-slate-50/80 border border-slate-200/70 rounded-xl px-3.5 py-2.5 text-base font-bold text-slate-900 shadow-sm flex items-baseline justify-between gap-1">
              <span>{soTinChiTichLuy} <span className="text-xs font-semibold text-slate-400">/ {curriculumTotalCredits}</span></span>
              <span className="text-[11px] font-bold text-[#1B4498]">{progressPercent}%</span>
            </div>
          </div>

          {/* Hàng 2 */}
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5 leading-tight" title="TBC học tập thang 10:">
              TBC học tập hệ 10:
            </label>
            <div className="bg-slate-50/80 border border-slate-200/70 rounded-xl px-3.5 py-2.5 text-base font-bold text-slate-800 shadow-sm">
              {tbcHocTapHe10}
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5 leading-tight" title="Xếp loại học tập thang 10:">
              Xếp loại hệ 10:
            </label>
            <div className="bg-slate-50/80 border border-slate-200/70 rounded-xl px-3.5 py-2.5 text-base font-bold text-emerald-700 shadow-sm truncate">
              {xepLoaiHe10}
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5 leading-tight" title="Số môn thi lại:">
              Số môn thi lại:
            </label>
            <div className="bg-slate-50/80 border border-slate-200/70 rounded-xl px-3.5 py-2.5 text-base font-bold text-rose-600 shadow-sm">
              {soMonThiLai}
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5 leading-tight" title="Số môn học lại:">
              Số môn học lại:
            </label>
            <div className="bg-slate-50/80 border border-slate-200/70 rounded-xl px-3.5 py-2.5 text-base font-bold text-amber-600 shadow-sm">
              {soMonHocLai}
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5 leading-tight" title="Số môn chờ điểm:">
              Số môn chờ điểm:
            </label>
            <div className="bg-slate-50/80 border border-slate-200/70 rounded-xl px-3.5 py-2.5 text-base font-bold text-slate-500 shadow-sm">
              {soMonChoDiem}
            </div>
          </div>
        </div>

        {/* Ghi chú công thức tính GPA/CPA chuẩn Đại học Nguyễn Trãi */}
        <div className="mt-4 pt-3.5 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-500">
          <div className="flex items-center gap-2 flex-wrap">
            <Info className="w-4 h-4 text-[#1B4498] shrink-0" />
            <span>
              TBC được tính trọng số theo <strong className="text-slate-700">{currentSummary.so_mon_tinh_tbc || 0} môn đã công bố điểm</strong> ({currentSummary.so_tin_chi_tinh_tbc || 0} TC tính TBC; không tính GDQP, GDTC, chứng chỉ đầu ra).
            </span>
          </div>
          <button
            type="button"
            onClick={() => setShowFormulaGuide((v) => !v)}
            className="text-xs font-bold text-[#1B4498] hover:underline whitespace-nowrap cursor-pointer self-start sm:self-auto"
          >
            {showFormulaGuide ? 'Ẩn quy chế tính điểm ▲' : 'Xem công thức & thang quy đổi NTU ▼'}
          </button>
        </div>

        {showFormulaGuide && (
          <div className="mt-3 p-4 rounded-xl bg-blue-50/50 border border-blue-100 text-xs text-slate-700 space-y-2.5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="bg-white rounded-xl p-3 border border-blue-100/80">
                <div className="font-bold text-[#1B4498] mb-1">1. Công thức TBC Học tập (GPA) &amp; Tích lũy (CPA)</div>
                <p className="text-slate-600 leading-relaxed">
                  • <strong>GPA Học tập:</strong> Σ(Điểm môn × Số TC) / Σ(Số TC tính TBC) trên tất cả môn đã công bố điểm (kể cả môn F).<br />
                  • <strong>CPA Tích lũy:</strong> Chỉ tính các môn <strong>Đạt (≥ 4.0)</strong>, có tính TBC; nếu học lại/cải thiện cùng 1 mã môn chỉ lấy điểm cao nhất (không cộng trùng tín chỉ).
                </p>
              </div>
              <div className="bg-white rounded-xl p-3 border border-blue-100/80">
                <div className="font-bold text-[#1B4498] mb-1">2. Thang quy đổi Hệ 10 ↔ Hệ 4 ↔ Chữ (Chuẩn NTU)</div>
                <div className="grid grid-cols-3 gap-x-2 gap-y-0.5 text-[11px] font-mono text-slate-700">
                  <span>9.0–10 → <strong>4.0 (A+)</strong></span>
                  <span>8.5–8.9 → <strong>3.7 (A)</strong></span>
                  <span>8.0–8.4 → <strong>3.5 (B+)</strong></span>
                  <span>7.0–7.9 → <strong>3.0 (B)</strong></span>
                  <span>6.5–6.9 → <strong>2.5 (C+)</strong></span>
                  <span>5.5–6.4 → <strong>2.0 (C)</strong></span>
                  <span>5.0–5.4 → <strong>1.5 (D+)</strong></span>
                  <span>4.0–4.9 → <strong>1.0 (D)</strong></span>
                  <span className="text-rose-600">&lt; 4.0 → <strong>0.0 (F)</strong></span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 3. Bảng Điểm Chi Tiết Các Môn Học */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200/80 overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between flex-wrap gap-2 bg-slate-50/40">
          <h2 className="text-sm font-bold text-slate-800 uppercase tracking-wide">
            Danh sách môn học &amp; Điểm số chi tiết
          </h2>
          <span className="text-xs text-slate-400 italic">
            * Nhấp vào môn học hoặc nút Chi tiết để xem phiếu điểm &amp; cơ cấu trọng số
          </span>
        </div>

        {/* Mobile / Tablet Grade Cards (< lg) */}
        <div className="lg:hidden p-3 space-y-3 bg-slate-50/40">
          {grades.length === 0 ? (
            <div className="bg-white rounded-xl border border-slate-200 text-center py-10 px-4 text-slate-400 text-sm font-medium">
              {loading ? 'Đang tải bảng điểm...' : 'Chưa có dữ liệu điểm học phần trong học kỳ này.'}
            </div>
          ) : (
            grades.map((g, idx) => {
              const isPublished = g.da_cong_bo !== false;
              const isBanned = g.dieu_kien_du_thi === 'CamThi' || g.dieu_kien_du_thi === 'cam_thi';

              return (
                <div
                  key={g.dang_ky_hoc_phan_id || idx}
                  onClick={() => setSelectedCourse(g)}
                  className="bg-white rounded-xl border border-slate-200 p-4 space-y-3 cursor-pointer active:bg-slate-50 transition-colors"
                >
                  {/* Header: Title + Subtitle + Result Badge */}
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="min-w-0">
                      <h3 className="text-[15px] font-bold text-slate-900 leading-snug">{g.ten_mon}</h3>
                      <p className="text-[13px] text-slate-500 mt-0.5 font-mono">
                        {g.ma_mon} • {g.so_tin_chi} TC{g.ten_hoc_ky ? ` • ${g.ten_hoc_ky}` : ''}
                      </p>
                    </div>

                    <div className="shrink-0">
                      {isBanned ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                          Cấm thi
                        </span>
                      ) : !isPublished ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 text-[#1B4498] border border-blue-200">
                          Chờ công bố
                        </span>
                      ) : g.ket_qua === 'Dat' ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Đạt</span>
                        </span>
                      ) : g.ket_qua === 'KhongDat' ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                          <AlertCircle className="w-3.5 h-3.5" />
                          <span>Chưa đạt</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 text-slate-600">
                          Chờ
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Metadata Rows */}
                  <dl className="space-y-1.5 text-[13px] pt-2 border-t border-slate-100">
                    <div className="flex justify-between gap-3">
                      <dt className="text-slate-500">Thành phần (CC / GK / CK)</dt>
                      <dd className="font-semibold text-slate-800">
                        <span className="text-[#1B4498]">{formatScore(g.diem_chuyen_can)}</span>
                        {' / '}
                        {formatScore(g.diem_giua_ky)}
                        {' / '}
                        {isPublished ? formatScore(g.diem_cuoi_ky) : 'Chấm'}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-3">
                      <dt className="text-slate-500">Tổng kết (Hệ 10 / Hệ 4 / Chữ)</dt>
                      <dd className="font-bold text-slate-900">
                        {isPublished ? formatScore(g.diem_tong_ket_he10) : '-'}
                        {' • '}
                        <span className="text-[#1B4498]">{isPublished ? formatScore(g.diem_tong_ket_he4) : '-'}</span>
                        {' • '}
                        <span>{isPublished && g.diem_chu ? g.diem_chu : '-'}</span>
                      </dd>
                    </div>
                    {g.khong_tinh_tbc && (
                      <div className="flex justify-between gap-3">
                        <dt className="text-slate-500">Ghi chú</dt>
                        <dd className="text-slate-600">Không tính TBC</dd>
                      </div>
                    )}
                  </dl>

                  {/* Action Footer */}
                  <div className="pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedCourse(g);
                      }}
                      className="w-full h-11 inline-flex items-center justify-center gap-2 rounded-xl bg-blue-50 hover:bg-blue-100 text-[#1B4498] font-semibold text-sm transition-colors cursor-pointer"
                    >
                      <Eye className="w-4 h-4" />
                      <span>Xem chi tiết điểm</span>
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Desktop Full Table (Chuẩn NTU: kèm Học kỳ/Năm học & Không tính TBC) */}
        <div className="hidden lg:block overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-200 text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                <th className="py-3 px-2.5 text-center w-10">STT</th>
                <th className="py-3 px-2.5 w-32 whitespace-nowrap">HỌC KỲ / NĂM</th>
                <th className="py-3 px-2.5 w-24 whitespace-nowrap">MÃ MÔN</th>
                <th className="py-3 px-2.5 min-w-[190px]">TÊN MÔN HỌC</th>
                <th className="py-3 px-2 text-center w-14 whitespace-nowrap">SỐ TC</th>
                <th className="py-3 px-2.5 text-center w-28 bg-blue-50/60 text-[#1B4498] whitespace-nowrap">
                  <div className="flex items-center justify-center gap-1">
                    <Camera className="w-3.5 h-3.5 text-[#1B4498]" />
                    <span>CHUYÊN CẦN</span>
                  </div>
                </th>
                <th className="py-3 px-2 text-center w-16 whitespace-nowrap">GIỮA KỲ</th>
                <th className="py-3 px-2 text-center w-16 whitespace-nowrap">CUỐI KỲ</th>
                <th className="py-3 px-2 text-center w-16 font-bold text-slate-900 whitespace-nowrap">HỆ 10</th>
                <th className="py-3 px-2 text-center w-16 font-bold text-[#1B4498] whitespace-nowrap">HỆ 4</th>
                <th className="py-3 px-2 text-center w-14 font-bold text-slate-800 whitespace-nowrap">CHỮ</th>
                <th className="py-3 px-2 text-center w-20 whitespace-nowrap" title="Môn điều kiện (GDQP, GDTC, chứng chỉ) không tính vào GPA/CPA">K.TÍNH TBC</th>
                <th className="py-3 px-2.5 text-center w-28 whitespace-nowrap">KẾT QUẢ</th>
                <th className="py-3 px-2 text-center w-14 sticky right-0 bg-slate-50/95 shadow-[-4px_0_6px_-2px_rgba(0,0,0,0.06)] z-10 whitespace-nowrap">CHI TIẾT</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {grades.length === 0 ? (
                <tr>
                  <td colSpan={14} className="text-center py-12 text-slate-400 font-medium">
                    {loading ? 'Đang tải bảng điểm...' : 'Chưa có dữ liệu điểm học phần trong học kỳ này.'}
                  </td>
                </tr>
              ) : (
                grades.map((g, idx) => {
                  const isPublished = g.da_cong_bo !== false;
                  const isBanned = g.dieu_kien_du_thi === 'CamThi' || g.dieu_kien_du_thi === 'cam_thi';

                  return (
                    <tr
                      key={g.dang_ky_hoc_phan_id || idx}
                      onClick={() => setSelectedCourse(g)}
                      className="hover:bg-blue-50/40 transition-colors cursor-pointer group"
                    >
                      <td className="py-3 px-2.5 text-center text-xs text-slate-400 font-medium">{idx + 1}</td>
                      <td className="py-3 px-2.5 whitespace-nowrap">
                        <div className="font-semibold text-slate-700 text-[11px]">{g.ten_hoc_ky || '—'}</div>
                        <div className="text-[10px] text-slate-400 font-mono">{g.nam_hoc || ''}</div>
                      </td>
                      <td className="py-3 px-2.5 font-mono font-bold text-xs text-[#1B4498] whitespace-nowrap">
                        {g.ma_mon}
                      </td>
                      <td className="py-3 px-2.5">
                        <div className="font-semibold text-slate-900 group-hover:text-[#1B4498] transition-colors">
                          {g.ten_mon}
                        </div>
                        <span className="block text-[11px] font-normal text-slate-400 font-mono mt-0.5">
                          {g.ma_lhp}
                        </span>
                      </td>
                      <td className="py-3 px-2 text-center font-bold text-slate-800">
                        {g.so_tin_chi}
                      </td>

                      {/* Điểm Chuyên cần */}
                      <td className="py-3 px-2.5 text-center bg-blue-50/20 whitespace-nowrap">
                        <span className="font-bold text-[#1B4498] text-sm">
                          {formatScore(g.diem_chuyen_can)}
                        </span>
                        {g.tong_so_buoi_da_hoc > 0 && (
                          <span className="block text-[10px] text-slate-500 font-medium mt-0.5">
                            ({g.so_buoi_co_mat}/{g.tong_so_buoi_da_hoc} buổi)
                          </span>
                        )}
                      </td>

                      {/* Điểm Giữa kỳ */}
                      <td className="py-3 px-2 text-center font-semibold text-slate-800">
                        {formatScore(g.diem_giua_ky)}
                      </td>

                      {/* Điểm Cuối kỳ */}
                      <td className="py-3 px-2 text-center font-semibold text-slate-800">
                        {isPublished ? formatScore(g.diem_cuoi_ky) : (
                          <span className="text-[11px] text-amber-600 font-medium">Chờ điểm</span>
                        )}
                      </td>

                      {/* Hệ 10 */}
                      <td className="py-3 px-2 text-center font-black text-slate-900 text-sm">
                        {isPublished ? formatScore(g.diem_tong_ket_he10) : '-'}
                      </td>

                      {/* Hệ 4 */}
                      <td className="py-3 px-2 text-center font-black text-[#1B4498] text-sm">
                        {isPublished ? formatScore(g.diem_tong_ket_he4) : '-'}
                      </td>

                      {/* Điểm chữ */}
                      <td className="py-3 px-2 text-center">
                        {isPublished && g.diem_chu ? (
                          <span className="px-2 py-0.5 rounded font-black text-xs bg-slate-100 text-slate-800 border border-slate-200">
                            {g.diem_chu}
                          </span>
                        ) : (
                          '-'
                        )}
                      </td>

                      {/* Không tính TBC */}
                      <td className="py-3 px-2 text-center">
                        {g.khong_tinh_tbc ? (
                          <span
                            className="inline-flex items-center justify-center w-5 h-5 rounded bg-slate-200 text-slate-700 font-bold text-[11px]"
                            title="Môn điều kiện — Không tính vào GPA/CPA"
                          >
                            ✓
                          </span>
                        ) : (
                          <span className="inline-block w-4 h-4 rounded border border-slate-200 bg-white" title="Có tính vào GPA/CPA" />
                        )}
                      </td>

                      {/* Kết quả */}
                      <td className="py-3 px-2.5 text-center whitespace-nowrap">
                        {isBanned ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                            Cấm thi
                          </span>
                        ) : !isPublished ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-blue-50 text-[#1B4498] border border-blue-200">
                            Chưa công bố
                          </span>
                        ) : g.ket_qua === 'Dat' ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Đạt</span>
                          </span>
                        ) : g.ket_qua === 'KhongDat' ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                            <AlertCircle className="w-3.5 h-3.5" />
                            <span>Chưa đạt</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 text-slate-600">
                            <span>Chờ</span>
                          </span>
                        )}
                      </td>

                      {/* Nút xem chi tiết */}
                      <td className="py-3 px-2 text-center sticky right-0 bg-white group-hover:bg-slate-50/95 shadow-[-4px_0_6px_-2px_rgba(0,0,0,0.06)] z-10">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedCourse(g);
                          }}
                          className="p-1.5 text-slate-400 hover:text-[#1B4498] hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                          title="Xem chi tiết điểm"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 3B. DANH SÁCH HỌC PHẦN CHƯA TÍCH LŨY (Đối soát trực tiếp với Khung CTĐT — Chuẩn Cổng SV NTU) */}
      {uncompletedCourses.length > 0 && (
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200/80 overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between flex-wrap gap-2 bg-slate-50/50">
            <div>
              <h2 className="text-sm font-bold text-slate-800 uppercase tracking-wide flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-[#1B4498]" />
                <span>Danh sách học phần chưa tích lũy ({uncompletedCourses.length} học phần trong CTĐT)</span>
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Tự động đồng bộ từ Chương trình đào tạo khung — các môn sẽ tự động rời khỏi danh sách này khi bạn hoàn thành đạt điểm.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowUncompleted((v) => !v)}
              className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-600 cursor-pointer"
            >
              {showUncompleted ? 'Thu gọn' : 'Mở rộng'}
            </button>
          </div>

          {showUncompleted && (
            <>
              {/* Mobile Cards (< md) */}
              <div className="md:hidden p-3 space-y-3 bg-slate-50/40">
                {uncompletedCourses.map((uc, i) => (
                  <div key={uc.id || i} className="bg-white rounded-xl border border-slate-200 p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[15px] font-bold text-slate-900 leading-snug">{uc.ten_mon}</div>
                        <div className="text-[13px] text-slate-500 font-mono mt-0.5">
                          {uc.ma_mon} • Kỳ {uc.hoc_ky_goi_y} • {uc.so_tin_chi} TC
                        </div>
                      </div>
                      {uc.loai_hoc_phan === 'BatBuoc' ? (
                        <span className="px-2.5 py-0.5 rounded-full bg-blue-50 text-[#1B4498] font-bold text-[11px] shrink-0">
                          Bắt buộc
                        </span>
                      ) : (
                        <span className="px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 font-bold text-[11px] shrink-0">
                          Tự chọn
                        </span>
                      )}
                    </div>
                    <dl className="space-y-1.5 text-[13px] pt-2 border-t border-slate-100">
                      <div className="flex justify-between gap-3">
                        <dt className="text-slate-500">Khối kiến thức</dt>
                        <dd className="font-medium text-slate-800 text-right">
                          {khoiLabels[uc.khoi_kien_thuc] || uc.khoi_kien_thuc || '—'}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-3">
                        <dt className="text-slate-500">Tổng số tiết</dt>
                        <dd className="font-medium text-slate-800">{uc.so_tiet || uc.so_tin_chi * 15} tiết</dd>
                      </div>
                      {uc.dieu_kien_tien_quyet && (
                        <div className="flex justify-between gap-3">
                          <dt className="text-slate-500">Tiên quyết</dt>
                          <dd className="font-medium text-slate-800 text-right">{uc.dieu_kien_tien_quyet}</dd>
                        </div>
                      )}
                      {uc.khong_tinh_tbc && (
                        <div className="flex justify-between gap-3">
                          <dt className="text-slate-500">Ghi chú</dt>
                          <dd className="text-slate-600">Không tính TBC</dd>
                        </div>
                      )}
                    </dl>
                  </div>
                ))}
              </div>

              {/* Desktop Table (md+) */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                      <th className="py-2.5 px-3">Khối kiến thức</th>
                      <th className="py-2.5 px-3 whitespace-nowrap">Mã học phần</th>
                      <th className="py-2.5 px-3 min-w-[200px]">Tên học phần</th>
                      <th className="py-2.5 px-2 text-center whitespace-nowrap">Kỳ thứ</th>
                      <th className="py-2.5 px-2 text-center whitespace-nowrap">Số TC</th>
                      <th className="py-2.5 px-2 text-center whitespace-nowrap">Tổng tiết</th>
                      <th className="py-2.5 px-3">Điều kiện tiên quyết</th>
                      <th className="py-2.5 px-2 text-center whitespace-nowrap">Loại HP</th>
                      <th className="py-2.5 px-2 text-center whitespace-nowrap">K.Tính TBC</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    {uncompletedCourses.map((uc, i) => (
                      <tr key={uc.id || i} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-2.5 px-3 text-slate-500 whitespace-nowrap">
                          {khoiLabels[uc.khoi_kien_thuc] || uc.khoi_kien_thuc || '—'}
                        </td>
                        <td className="py-2.5 px-3 font-mono font-bold text-[#1B4498] whitespace-nowrap">
                          {uc.ma_mon}
                        </td>
                        <td className="py-2.5 px-3 font-medium text-slate-900">
                          {uc.ten_mon}
                        </td>
                        <td className="py-2.5 px-2 text-center font-semibold text-slate-700">
                          Kỳ {uc.hoc_ky_goi_y}
                        </td>
                        <td className="py-2.5 px-2 text-center font-bold text-[#1B4498]">
                          {uc.so_tin_chi}
                        </td>
                        <td className="py-2.5 px-2 text-center text-slate-600">
                          {uc.so_tiet || uc.so_tin_chi * 15}
                        </td>
                        <td className="py-2.5 px-3 text-[11px] text-slate-500 max-w-[180px] truncate" title={uc.dieu_kien_tien_quyet || ''}>
                          {uc.dieu_kien_tien_quyet || '—'}
                        </td>
                        <td className="py-2.5 px-2 text-center whitespace-nowrap">
                          {uc.loai_hoc_phan === 'BatBuoc' ? (
                            <span className="px-2 py-0.5 rounded bg-blue-50 text-[#1B4498] font-semibold text-[11px]">Bắt buộc</span>
                          ) : (
                            <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-700 font-semibold text-[11px]">Tự chọn</span>
                          )}
                        </td>
                        <td className="py-2.5 px-2 text-center">
                          {uc.khong_tinh_tbc ? (
                            <span className="inline-flex items-center justify-center w-5 h-5 rounded bg-slate-200 text-slate-700 font-bold text-[11px]">✓</span>
                          ) : (
                            <span className="text-slate-300">—</span>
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
      )}

      {/* 4. MODAL XEM CHI TIẾT ĐIỂM TỪNG MÔN HỌC (Tone Trắng Sáng, Tinh Tế) */}
      {selectedCourse && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/40 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-3xl max-w-xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl border border-slate-200">
            {/* Modal Header */}
            <div className="p-4 sm:p-6 border-b border-slate-100 bg-slate-50/70 flex items-start justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#1B4498] mb-1">
                  <Award className="w-4 h-4 shrink-0" />
                  <span>Phiếu Chi Tiết Điểm Học Phần</span>
                </div>
                <h3 className="text-base sm:text-xl font-bold text-slate-900 break-words">{selectedCourse.ten_mon}</h3>
                <p className="text-xs text-slate-500 mt-0.5 font-mono break-words">
                  Mã LHP: {selectedCourse.ma_lhp} • Số tín chỉ: {selectedCourse.so_tin_chi} • GV: {selectedCourse.ten_giang_vien || 'Bộ môn'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCourse(null)}
                aria-label="Đóng"
                className="min-w-[36px] min-h-[36px] flex items-center justify-center hover:bg-slate-200/70 rounded-full text-slate-400 hover:text-slate-600 transition-colors cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Content */}
            <div className="p-4 sm:p-6 space-y-5 text-xs sm:text-sm overflow-y-auto flex-1">
              {/* Tình trạng công bố */}
              <div className="flex flex-wrap items-center justify-between gap-2 p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
                <span className="font-semibold text-slate-700">Tình trạng công bố:</span>
                {selectedCourse.da_cong_bo !== false ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                    <CheckCircle2 size={13} />
                    <span>Đã công bố chính thức</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200">
                    <Clock size={13} />
                    <span>Đang trong tiến trình chấm &amp; thẩm định</span>
                  </span>
                )}
              </div>

              {/* 3 Cột Điểm Thành Phần Kèm Trọng Số */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-center">
                <div className="p-3.5 sm:p-4 rounded-xl bg-blue-50/60 border border-blue-100">
                  <div className="text-xs font-bold text-[#1B4498]">
                    Chuyên cần ({Math.round((selectedCourse.ty_le_chuyen_can || 0.1) * 100)}%)
                  </div>
                  <div className="text-2xl font-black text-[#1B4498] mt-1">
                    {formatScore(selectedCourse.diem_chuyen_can)}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1">
                    {selectedCourse.so_buoi_co_mat || 0}/{selectedCourse.tong_so_buoi_da_hoc || 0} buổi học
                  </div>
                </div>

                <div className="p-3.5 sm:p-4 rounded-xl bg-indigo-50/60 border border-indigo-100">
                  <div className="text-xs font-bold text-indigo-800">
                    Giữa kỳ ({Math.round((selectedCourse.ty_le_giua_ky || 0.3) * 100)}%)
                  </div>
                  <div className="text-2xl font-black text-indigo-900 mt-1">
                    {formatScore(selectedCourse.diem_giua_ky)}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1">Đánh giá quá trình</div>
                </div>

                <div className="col-span-2 sm:col-span-1 p-3.5 sm:p-4 rounded-xl bg-emerald-50/60 border border-emerald-100">
                  <div className="text-xs font-bold text-emerald-800">
                    Cuối kỳ ({Math.round((selectedCourse.ty_le_cuoi_ky || 0.6) * 100)}%)
                  </div>
                  <div className="text-2xl font-black text-emerald-900 mt-1">
                    {selectedCourse.da_cong_bo !== false ? formatScore(selectedCourse.diem_cuoi_ky) : '-'}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1">Thi kết thúc học phần</div>
                </div>
              </div>

              {/* Tổng Kết & Quy Đổi */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 rounded-xl bg-slate-50 border border-slate-200 text-center">
                <div>
                  <div className="text-[11px] font-semibold text-slate-500">Thang 10</div>
                  <div className="text-lg font-black text-slate-900 mt-0.5">
                    {selectedCourse.da_cong_bo !== false ? formatScore(selectedCourse.diem_tong_ket_he10) : '-'}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] font-semibold text-slate-500">Thang 4</div>
                  <div className="text-lg font-black text-[#1B4498] mt-0.5">
                    {selectedCourse.da_cong_bo !== false ? formatScore(selectedCourse.diem_tong_ket_he4) : '-'}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] font-semibold text-slate-500">Điểm chữ</div>
                  <div className="text-lg font-black text-slate-900 mt-0.5">
                    {selectedCourse.da_cong_bo !== false ? (selectedCourse.diem_chu || '-') : '-'}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] font-semibold text-slate-500">Kết quả</div>
                  <div className="mt-1">
                    {selectedCourse.dieu_kien_du_thi === 'CamThi' ? (
                      <span className="font-bold text-amber-600 text-xs">Cấm thi</span>
                    ) : selectedCourse.da_cong_bo === false ? (
                      <span className="font-bold text-[#1B4498] text-xs">Chờ duyệt</span>
                    ) : selectedCourse.ket_qua === 'Dat' ? (
                      <span className="font-bold text-emerald-600 text-xs">Đạt</span>
                    ) : (
                      <span className="font-bold text-rose-600 text-xs">Không đạt</span>
                    )}
                  </div>
                </div>
              </div>

              {/* Thông tin thi cử & Check-in */}
              {selectedCourse.so_bao_danh && (
                <div className="p-4 rounded-xl bg-blue-50/50 border border-blue-100 space-y-2">
                  <div className="text-xs font-bold text-[#1B4498] flex items-center gap-1.5">
                    <UserCheck size={14} />
                    <span>Thông tin ca thi kết thúc môn:</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-600">
                    <div>Số báo danh: <strong className="text-slate-800">{selectedCourse.so_bao_danh}</strong></div>
                    <div>Vị trí ngồi: <strong className="text-slate-800">{selectedCourse.vi_tri_ngoi || 'Chưa xếp'}</strong></div>
                    <div>Phòng thi: <strong className="text-slate-800">{selectedCourse.phong_thi || '-'}</strong></div>
                    <div>Ngày thi: <strong className="text-slate-800">{selectedCourse.ngay_thi ? new Date(selectedCourse.ngay_thi).toLocaleDateString('vi-VN') : '-'}</strong></div>
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-4 bg-slate-50/80 border-t border-slate-100 flex justify-end shrink-0">
              <button
                type="button"
                onClick={() => setSelectedCourse(null)}
                className="px-5 py-2.5 min-h-[44px] rounded-xl bg-[#1B4498] hover:bg-blue-800 text-white font-semibold text-xs transition cursor-pointer shadow-sm"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

