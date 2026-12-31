import React, { useState, useEffect } from 'react';
import { teacherService } from '../../services/teacherService';
import Notification from '../../components/common/Notification';
import {
  ShieldAlert,
  CheckCircle2,
  Clock,
  Building2,
  Calendar,
  Users,
  Search,
  UserCheck,
  AlertTriangle,
  FileCheck2,
  Camera,
  Lock,
  Unlock,
  RefreshCw
} from 'lucide-react';

export default function ExamSupervision() {
  const [exams, setExams] = useState([]);
  const [selectedExamId, setSelectedExamId] = useState('');
  const [examData, setExamData] = useState(null);
  const [candidates, setCandidates] = useState([]);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [togglingGate, setTogglingGate] = useState(false);

  const loadExamsList = async () => {
    try {
      const res = await teacherService.getExams();
      if (res?.success && Array.isArray(res.data)) {
        setExams(res.data);
        if (res.data.length > 0 && !selectedExamId) {
          setSelectedExamId(res.data[0].id);
        }
      }
    } catch (err) {
      console.warn('Lỗi nạp danh sách ca thi:', err.message);
    }
  };

  const handleToggleExamGate = async () => {
    if (!selectedExamId) return;
    if (examData?.is_expired || examData?.lifecycle_status === 'ENDED') {
      setNotice({ type: 'error', message: 'Ca thi đã hết giờ thi thực tế, không thể mở lại cổng check-in.' });
      return;
    }
    setTogglingGate(true);
    try {
      const res = await teacherService.toggleExamGate(selectedExamId);
      if (res?.success) {
        setNotice({ type: 'success', message: res.message || 'Cập nhật trạng thái cổng phòng thi thành công!' });
        await Promise.all([loadSupervision(selectedExamId), loadExamsList()]);
      }
    } catch (err) {
      setNotice({ type: 'error', message: err.message || 'Không thể cập nhật cổng phòng thi.' });
    } finally {
      setTogglingGate(false);
    }
  };

  useEffect(() => {
    loadExamsList();
  }, []);

  const loadSupervision = async (examId) => {
    if (!examId) return;
    setLoading(true);
    try {
      const res = await teacherService.getExamSupervision(examId);
      if (res.success) {
        setExamData(res.data.exam);
        setCandidates(res.data.candidates || []);
      }
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (selectedExamId) {
      loadSupervision(selectedExamId);
    }
  }, [selectedExamId]);

  const handleUpdateStatus = async (sinhVienId, newStatus) => {
    try {
      const res = await teacherService.updateCandidateStatus(selectedExamId, {
        sinh_vien_id: sinhVienId,
        trang_thai: newStatus
      });
      if (res.success) {
        setNotice({ type: 'success', message: 'Cập nhật trạng thái thí sinh thành công!' });
        loadSupervision(selectedExamId);
      }
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    }
  };

  // Lọc thí sinh theo từ khóa và trạng thái
  const filteredCandidates = candidates.filter((c) => {
    const matchSearch =
      !searchTerm ||
      c.ho_ten?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.ma_sv?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.so_bao_danh?.toLowerCase().includes(searchTerm.toLowerCase());

    const matchStatus =
      statusFilter === 'all' ||
      (statusFilter === 'checkin' && c.trang_thai === 'checkin') ||
      (statusFilter === 'suspicious' && c.trang_thai === 'suspicious') ||
      (statusFilter === 'pending' && (!c.trang_thai || c.trang_thai === 'chua_vao'));

    return matchSearch && matchStatus;
  });

  const checkedInCount = candidates.filter((c) => c.trang_thai === 'checkin').length;
  const suspiciousCount = candidates.filter((c) => c.trang_thai === 'suspicious').length;
  const pendingCount = candidates.length - checkedInCount - suspiciousCount;

  return (
    <div className="space-y-6 w-full animate-fade-in">
      {notice && (
        <Notification
          type={notice.type}
          message={notice.message}
          onClose={() => setNotice(null)}
        />
      )}

      {/* Header & Bộ chọn ca thi */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2.5 tracking-tight">
            <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#1B4498] flex items-center justify-center border border-blue-200/80 shadow-sm shrink-0">
              <FileCheck2 size={22} />
            </div>
            Điểm Danh Ca Thi (Face AI + GPS)
          </h1>
          <p className="text-slate-500 text-sm mt-1">
            Mở/đóng cổng check-in phòng thi, đối chiếu ảnh nhận diện Face AI và xác nhận thí sinh vào phòng thi
          </p>
        </div>

        {/* Dropdown chọn Ca thi */}
        <div className="w-full lg:w-[26rem]">
          <label className="block text-[11px] font-bold text-slate-600 uppercase tracking-wider mb-1">
            Chọn Ca Thi Được Phân Công Điểm Danh
          </label>
          <div className="relative">
            {exams.length === 0 ? (
              <div className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-500">
                Chưa có ca thi nào được phân công cho bạn
              </div>
            ) : (
              <select
                value={selectedExamId}
                onChange={(e) => setSelectedExamId(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-base sm:text-xs font-semibold text-slate-800 shadow-sm focus:outline-none focus:ring-2 focus:ring-[#1B4498]/20 focus:border-[#1B4498] cursor-pointer"
              >
                {exams.map((ex) => {
                  const isExExpired = Boolean(ex.is_expired || ex.lifecycle_status === 'ENDED');
                  const statusLabel = isExExpired
                    ? 'Đã hết giờ'
                    : ex.is_active
                      ? 'Đang mở'
                      : 'Chưa mở';
                  const dateLabel = String(ex.ngay_thi || '').slice(0, 10);
                  return (
                    <option key={ex.id} value={ex.id}>
                      [{statusLabel}] {dateLabel} ({String(ex.gio_bat_dau || '').slice(0, 5)} - {String(ex.gio_ket_thuc || '').slice(0, 5)}) | {ex.ten_mon} - P.{ex.phong_thi}
                    </option>
                  );
                })}
              </select>
            )}
          </div>
        </div>
      </div>

      {/* Thông tin chi tiết & KPI ca thi */}
      {examData && (() => {
        const isExamExpired = Boolean(examData.is_expired || examData.lifecycle_status === 'ENDED');
        return (
        <div className="bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 shadow-sm space-y-4">
          {/* Thanh điều khiển Mở / Đóng cổng check-in phòng thi */}
          <div
            className={`rounded-xl p-3.5 border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
              isExamExpired
                ? 'bg-slate-100 border-slate-200 text-slate-600'
                : examData.is_active
                  ? 'bg-emerald-50/80 border-emerald-200 text-emerald-900'
                  : 'bg-slate-100 border-slate-200 text-slate-700'
            }`}
          >
            <div className="flex items-start sm:items-center gap-2.5 text-xs">
              <div
                className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                  isExamExpired
                    ? 'bg-slate-400 text-white'
                    : examData.is_active
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-500 text-white'
                }`}
              >
                {isExamExpired ? <Clock size={16} /> : examData.is_active ? <Unlock size={16} /> : <Lock size={16} />}
              </div>
              <div>
                <div className="font-bold">
                  {isExamExpired
                    ? `Ca thi phòng ${examData.phong_thi} ĐÃ HẾT GIỜ THI`
                    : examData.is_active
                      ? `Cổng Check-in Phòng thi ${examData.phong_thi} ĐANG MỞ`
                      : `Cổng Check-in Phòng thi ${examData.phong_thi} ĐANG ĐÓNG`}
                </div>
                <div className="text-[11px] opacity-85 mt-0.5">
                  {isExamExpired
                    ? 'Ca thi đã hết giờ thi — Cổng Check-in đã tự động đóng theo thời gian thực và không thể mở lại.'
                    : examData.is_active
                      ? 'Thí sinh có thể chọn phòng thi này trên cổng Sinh viên để mở Camera xác thực Face AI + GPS.'
                      : 'Thí sinh chỉ thấy lịch thi và chưa thể mở Camera check-in cho đến khi giám thị mở cổng.'}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0 w-full sm:w-auto">
              <button
                type="button"
                onClick={() => loadSupervision(selectedExamId)}
                className="min-h-[40px] p-2.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-600 transition-colors cursor-pointer shrink-0"
                title="Làm mới danh sách thí sinh"
              >
                <RefreshCw size={15} className={loading ? 'animate-spin text-[#1B4498]' : ''} />
              </button>
              {isExamExpired ? (
                <span className="flex-1 sm:flex-none min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-slate-200 text-slate-600 border border-slate-300 cursor-not-allowed select-none">
                  <Lock size={14} className="shrink-0" />
                  <span>Đã hết giờ — Tự động đóng</span>
                </span>
              ) : (
                <button
                  type="button"
                  disabled={togglingGate}
                  onClick={handleToggleExamGate}
                  className={`flex-1 sm:flex-none min-h-[40px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs font-bold shadow-sm transition-colors cursor-pointer disabled:opacity-60 ${
                    examData.is_active
                      ? 'bg-rose-600 hover:bg-rose-700 text-white'
                      : 'bg-[#1B4498] hover:bg-[#153578] text-white'
                  }`}
                >
                  {examData.is_active ? <Lock size={14} className="shrink-0" /> : <Unlock size={14} className="shrink-0" />}
                  <span>{examData.is_active ? 'Đóng cổng phòng thi' : 'Mở cổng check-in phòng thi'}</span>
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-100">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-purple-50 text-purple-700 border border-purple-200">
                  Mã MH: {examData.ma_mon}
                </span>
                <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-[#1B4498]/10 text-[#1B4498] border border-[#1B4498]/20">
                  Phòng: {examData.phong_thi}
                </span>
              </div>
              <h2 className="text-lg font-extrabold text-slate-900 mt-1.5">
                {examData.ten_mon}
              </h2>
              <div className="text-xs text-slate-500 mt-1 flex items-center gap-4 flex-wrap">
                <span className="flex items-center gap-1">
                  <Calendar size={13} className="text-slate-400 shrink-0" />
                  Ngày thi: <strong className="text-slate-700">{examData.ngay_thi}</strong>
                </span>
                <span className="flex items-center gap-1">
                  <Clock size={13} className="text-slate-400 shrink-0" />
                  Thời gian: <strong className="text-slate-700">{examData.gio_bat_dau} – {examData.gio_ket_thuc}</strong>
                </span>
              </div>
            </div>

            {/* Quick KPI stats */}
            <div className="grid grid-cols-2 sm:flex sm:items-center gap-2.5 sm:flex-wrap">
              <div className="bg-slate-50 px-3.5 py-2 rounded-xl border border-slate-200 text-center">
                <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Tổng Sĩ Số</div>
                <div className="text-base font-black text-slate-900">{candidates.length}</div>
              </div>
              <div className="bg-emerald-50 px-3.5 py-2 rounded-xl border border-emerald-200 text-center">
                <div className="text-[10px] font-bold text-emerald-700 uppercase tracking-wider">Đã Vào Phòng</div>
                <div className="text-base font-black text-emerald-700">{checkedInCount}</div>
              </div>
              <div className="bg-rose-50 px-3.5 py-2 rounded-xl border border-rose-200 text-center">
                <div className="text-[10px] font-bold text-rose-700 uppercase tracking-wider">Nghi Vấn</div>
                <div className="text-base font-black text-rose-700">{suspiciousCount}</div>
              </div>
              <div className="bg-amber-50 px-3.5 py-2 rounded-xl border border-amber-200 text-center">
                <div className="text-[10px] font-bold text-amber-700 uppercase tracking-wider">Chưa Đến</div>
                <div className="text-base font-black text-amber-700">{pendingCount}</div>
              </div>
            </div>
          </div>

          {/* Thanh tìm kiếm & Bộ lọc nhanh */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-1">
            <div className="relative w-full sm:w-72">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
              <input
                type="text"
                placeholder="Tìm thí sinh theo tên, mã SV, SBD..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full min-h-[42px] pl-9 pr-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-base sm:text-xs font-medium text-slate-800 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1B4498]/20 focus:border-[#1B4498] transition-all"
              />
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                onClick={() => setStatusFilter('all')}
                className={`px-3 py-1.5 min-h-[44px] md:min-h-0 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  statusFilter === 'all'
                    ? 'bg-[#1B4498] text-white shadow-sm'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                Tất cả ({candidates.length})
              </button>
              <button
                onClick={() => setStatusFilter('checkin')}
                className={`px-3 py-1.5 min-h-[44px] md:min-h-0 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  statusFilter === 'checkin'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                }`}
              >
                Đã vào ({checkedInCount})
              </button>
              <button
                onClick={() => setStatusFilter('suspicious')}
                className={`px-3 py-1.5 min-h-[44px] md:min-h-0 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  statusFilter === 'suspicious'
                    ? 'bg-rose-600 text-white shadow-sm'
                    : 'bg-rose-50 text-rose-700 hover:bg-rose-100'
                }`}
              >
                Nghi vấn ({suspiciousCount})
              </button>
              <button
                onClick={() => setStatusFilter('pending')}
                className={`px-3 py-1.5 min-h-[44px] md:min-h-0 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  statusFilter === 'pending'
                    ? 'bg-amber-600 text-white shadow-sm'
                    : 'bg-amber-50 text-amber-700 hover:bg-amber-100'
                }`}
              >
                Chưa đến ({pendingCount})
              </button>
            </div>
          </div>
        </div>
        );
      })()}

      {/* Mobile Card View (< md) với cụm nút trạng thái segmented full-width */}
      <div className="md:hidden flex flex-col gap-3">
        {loading ? (
          <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-slate-500">
            <div className="inline-block animate-spin rounded-full h-6 w-6 border-4 border-[#1B4498] border-t-transparent"></div>
            <p className="mt-2 text-[13px] font-semibold">Đang cập nhật danh sách phòng thi...</p>
          </div>
        ) : filteredCandidates.length === 0 ? (
          <div className="bg-white rounded-xl border border-dashed border-slate-200 p-8 text-center text-slate-400">
            <Users className="mx-auto mb-2 opacity-30" size={32} />
            <p className="text-sm font-semibold text-slate-600">Không tìm thấy thí sinh nào phù hợp</p>
            <p className="text-[13px] text-slate-500 mt-0.5">Thử đổi từ khóa hoặc bộ lọc trạng thái</p>
          </div>
        ) : (
          filteredCandidates.map((c) => {
            const isCheckin = c.trang_thai === 'checkin';
            const isSuspicious = c.trang_thai === 'suspicious';

            return (
              <div key={c.sinh_vien_id} className="m-card bg-white rounded-xl border border-slate-200 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {c.captured_image_url ? (
                      <img
                        src={`http://localhost:5000${c.captured_image_url}`}
                        alt="Webcam capture"
                        className="w-10 h-10 rounded-xl object-cover border border-slate-200 shrink-0"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-xl bg-[#1B4498]/10 text-[#1B4498] font-bold text-sm flex items-center justify-center shrink-0 border border-[#1B4498]/20">
                        {c.ho_ten ? c.ho_ten.charAt(0).toUpperCase() : 'S'}
                      </div>
                    )}
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-[15px] font-bold text-slate-900 leading-snug break-words">{c.ho_ten}</p>
                      <p className="text-[13px] text-slate-500 break-words">
                        <span className="font-mono font-semibold text-slate-800">SBD: {c.so_bao_danh || '---'}</span>
                        {' · '}
                        <span className="font-mono">{c.ma_sv}</span>
                      </p>
                    </div>
                  </div>
                  <div className="shrink-0">
                    {isCheckin ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                        <CheckCircle2 size={11} /> Đã vào
                      </span>
                    ) : isSuspicious ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200 animate-pulse">
                        <ShieldAlert size={11} /> Nghi vấn
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-500 border border-slate-200">
                        Chưa vào
                      </span>
                    )}
                  </div>
                </div>

                <dl className="mt-3 pt-3 border-t border-slate-100 grid grid-cols-[minmax(84px,34%)_1fr] gap-x-3 gap-y-2.5 text-[13px]">
                  <dt className="text-slate-500 leading-5">Lớp</dt>
                  <dd className="text-slate-800 leading-5 min-w-0 break-words">{c.ten_lop || 'Chưa gán'}</dd>
                  <dt className="text-slate-500 leading-5">Vị trí</dt>
                  <dd className="text-slate-800 leading-5 font-mono">{c.vi_tri_ngoi || 'Bàn ' + (c.so_bao_danh || '#')}</dd>
                  <dt className="text-slate-500 leading-5">Check-in</dt>
                  <dd className="text-slate-800 leading-5">
                    <span className="font-mono">{c.thoi_gian_checkin || '---'}</span>
                    {c.similarity_score && (
                      <span className="ml-2 font-bold text-[#1B4498] font-mono">
                        Khớp {(c.similarity_score * 100).toFixed(0)}%
                      </span>
                    )}
                  </dd>
                </dl>

                {/* Segmented Full-Width Action Buttons */}
                <div className="mt-3 pt-3 border-t border-slate-100">
                <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-xl">
                  <button
                    type="button"
                    onClick={() => handleUpdateStatus(c.sinh_vien_id, 'checkin')}
                    className={`h-11 px-1 rounded-lg text-sm font-semibold transition-all cursor-pointer ${
                      isCheckin
                        ? 'bg-emerald-600 text-white shadow-sm'
                        : 'bg-white text-emerald-700 hover:bg-emerald-50'
                    }`}
                  >
                    Hợp lệ (Cho vào)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleUpdateStatus(c.sinh_vien_id, 'suspicious')}
                    className={`h-11 px-1 rounded-lg text-sm font-semibold transition-all cursor-pointer ${
                      isSuspicious
                        ? 'bg-rose-600 text-white shadow-sm'
                        : 'bg-white text-rose-700 hover:bg-rose-50'
                    }`}
                  >
                    Đánh dấu Nghi vấn
                  </button>
                </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Bảng danh sách thí sinh (md+) */}
      <div className="hidden md:block bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase font-bold text-[11px] tracking-wider whitespace-nowrap">
                <th className="py-2.5 px-2.5 text-center w-12">SBD</th>
                <th className="py-2.5 px-3">Thí Sinh</th>
                <th className="py-2.5 px-2.5">Lớp Sinh Hoạt</th>
                <th className="py-2.5 px-2.5">Vị Trí Ngồi</th>
                <th className="py-2.5 px-2.5">Xác Thực FaceAI</th>
                <th className="py-2.5 px-2.5">Thời Gian</th>
                <th className="py-2.5 px-2.5">Trạng Thái</th>
                <th className="py-2.5 px-3 text-center md:sticky md:right-0 bg-slate-50/95 md:shadow-[-4px_0_6px_-2px_rgba(0,0,0,0.06)] z-10">Xác Nhận Điểm Danh</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100 font-medium">
              {loading ? (
                <tr>
                  <td colSpan="8" className="py-8 text-center text-slate-400">
                    <div className="inline-block animate-spin rounded-full h-6 w-6 border-4 border-[#1B4498] border-t-transparent"></div>
                    <p className="mt-2 text-xs font-semibold">Đang cập nhật danh sách phòng thi...</p>
                  </td>
                </tr>
              ) : filteredCandidates.length === 0 ? (
                <tr>
                  <td colSpan="8" className="py-8 text-center text-slate-400">
                    <Users className="mx-auto mb-2 opacity-30" size={32} />
                    <p className="text-xs font-semibold text-slate-600">Không tìm thấy thí sinh nào phù hợp</p>
                    <p className="text-[11px] text-slate-400 mt-0.5">Thử đổi từ khóa hoặc bộ lọc trạng thái</p>
                  </td>
                </tr>
              ) : (
                filteredCandidates.map((c) => {
                  const isCheckin = c.trang_thai === 'checkin';
                  const isSuspicious = c.trang_thai === 'suspicious';

                  return (
                    <tr key={c.sinh_vien_id} className="hover:bg-slate-50/70 transition-colors group">
                      {/* SBD */}
                      <td className="py-2 px-2.5 text-center whitespace-nowrap">
                        <span className="font-mono font-bold text-slate-900 bg-slate-100 px-2 py-0.5 rounded border border-slate-200 text-xs">
                          {c.so_bao_danh || '---'}
                        </span>
                      </td>

                      {/* Họ tên & Mã SV */}
                      <td className="py-2 px-3 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 rounded-full bg-[#1B4498]/10 text-[#1B4498] font-bold text-xs flex items-center justify-center shrink-0 border border-[#1B4498]/20 shadow-sm">
                            {c.ho_ten ? c.ho_ten.charAt(0).toUpperCase() : 'S'}
                          </div>
                          <div>
                            <div className="font-bold text-slate-900 truncate max-w-[140px]">{c.ho_ten}</div>
                            <div className="text-[10px] font-mono text-slate-400">{c.ma_sv}</div>
                          </div>
                        </div>
                      </td>

                      {/* Lớp */}
                      <td className="py-2 px-2.5 whitespace-nowrap text-slate-700 font-medium text-xs">
                        {c.ten_lop || 'Chưa gán'}
                      </td>

                      {/* Vị trí ngồi */}
                      <td className="py-2 px-2.5 whitespace-nowrap">
                        <span className="inline-flex items-center px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-mono text-[11px] font-semibold">
                          {c.vi_tri_ngoi || 'Bàn ' + (c.so_bao_danh || '#')}
                        </span>
                      </td>

                      {/* Ảnh Check-in FaceAI */}
                      <td className="py-2 px-2.5 whitespace-nowrap">
                        {c.captured_image_url ? (
                          <div className="flex items-center gap-1.5">
                            <img
                              src={`http://localhost:5000${c.captured_image_url}`}
                              alt="Webcam capture"
                              className="w-8 h-8 rounded-lg object-cover border border-slate-200 shadow-sm"
                            />
                            {c.similarity_score && (
                              <span className="text-[11px] font-bold text-[#1B4498] font-mono">
                                {(c.similarity_score * 100).toFixed(0)}%
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-400 italic flex items-center gap-1">
                            <Camera size={12} /> Chưa có
                          </span>
                        )}
                      </td>

                      {/* Thời gian */}
                      <td className="py-2 px-2.5 whitespace-nowrap text-[11px] text-slate-600 font-mono">
                        {c.thoi_gian_checkin || '---'}
                      </td>

                      {/* Trạng thái */}
                      <td className="py-2 px-2.5 whitespace-nowrap">
                        {isCheckin ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <CheckCircle2 size={11} /> Đã vào phòng
                          </span>
                        ) : isSuspicious ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200 animate-pulse">
                            <ShieldAlert size={11} /> Nghi vấn
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-500 border border-slate-200">
                            Chưa vào
                          </span>
                        )}
                      </td>

                      {/* Xử lý nhanh */}
                      <td className="py-2 px-3 whitespace-nowrap text-center md:sticky md:right-0 bg-white group-hover:bg-slate-50/95 md:shadow-[-4px_0_6px_-2px_rgba(0,0,0,0.06)] z-10">
                        <div className="inline-flex items-center gap-1">
                          <button
                            onClick={() => handleUpdateStatus(c.sinh_vien_id, 'checkin')}
                            className={`px-2 py-0.5 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                              isCheckin
                                ? 'bg-emerald-600 text-white shadow-sm'
                                : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                            }`}
                            title="Xác nhận cho thí sinh vào phòng thi"
                          >
                            Hợp lệ
                          </button>
                          <button
                            onClick={() => handleUpdateStatus(c.sinh_vien_id, 'suspicious')}
                            className={`px-2 py-0.5 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                              isSuspicious
                                ? 'bg-rose-600 text-white shadow-sm'
                                : 'bg-rose-50 text-rose-700 hover:bg-rose-100'
                            }`}
                            title="Đánh dấu nghi vấn gian lận thi cử"
                          >
                            Nghi vấn
                          </button>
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
    </div>
  );
}
