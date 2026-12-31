import React, { useState, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { teacherService } from '../../services/teacherService';
import Notification from '../../components/common/Notification';
import TeacherFaceAttendanceModal from './TeacherFaceAttendanceModal';
import FallbackApprovalPanel from '../../components/attendance/FallbackApprovalPanel';
import toast from '../../utils/notify';
import {
  CheckCircle2,
  Clock,
  XCircle,
  Camera,
  Check,
  AlertCircle,
  Calendar,
  Users,
  Search,
  BookOpenCheck,
  MapPin,
  Sparkles,
  ScanFace,
  Lock,
  Unlock,
  RefreshCw
} from 'lucide-react';

export default function AttendanceManager() {
  const [searchParams] = useSearchParams();
  const initialSessionId = searchParams.get('sessionId');
  const highlightFallbackId = searchParams.get('fallbackRequestId');

  const [schedule, setSchedule] = useState([]);
  const [selectedSessionId, setSelectedSessionId] = useState(initialSessionId || '');
  const [sessionData, setSessionData] = useState(null);
  const [attendees, setAttendees] = useState([]);
  const [fallbackRequests, setFallbackRequests] = useState([]);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [showFaceModal, setShowFaceModal] = useState(false);

  const teacherAttendanceMeta = useMemo(() => {
    if (!sessionData) return { gateStatus: 'WAITING', checkinAt: null, checkoutAt: null };
    let parsed = null;
    try {
      parsed = sessionData.ghi_chu ? JSON.parse(sessionData.ghi_chu) : null;
    } catch (_) {
      parsed = null;
    }
    const ta = parsed?.teacher_attendance || null;
    const statusCol = sessionData.trang_thai_diem_danh || 'ChuaDiemDanh';
    const isClosed = statusCol === 'DaDong' || (!sessionData.is_active && Boolean(ta?.checkout_at));
    const isOpen = !isClosed && Boolean(sessionData.is_active) && statusCol === 'DangDiemDanh' && Boolean(ta?.checkin_at);
    return {
      gateStatus: isClosed ? 'CLOSED' : isOpen ? 'OPEN' : 'WAITING',
      checkinAt: ta?.checkin_at || null,
      checkoutAt: ta?.checkout_at || null
    };
  }, [sessionData]);

  useEffect(() => {
    if (initialSessionId) {
      setSelectedSessionId(String(initialSessionId));
    }
  }, [initialSessionId]);

  useEffect(() => {
    async function loadSchedule() {
      try {
        const res = await teacherService.getMySchedule();
        if (res.success && res.data.length > 0) {
          setSchedule(res.data);
          if (!selectedSessionId) {
            // Ưu tiên chọn buổi học HÔM NAY (đang mở cổng trước, sau đó đến buổi hôm nay bất kỳ), không chọn nhầm buổi ngày mai!
            const now = new Date();
            const todayYmd = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
            const todayOpen = res.data.find(
              (s) => String(s.ngay_hoc || '').substring(0, 10) === todayYmd && (s.trang_thai_diem_danh === 'DangDiemDanh' || s.is_active)
            );
            const todayAny = res.data.find((s) => String(s.ngay_hoc || '').substring(0, 10) === todayYmd);
            const bestDefault = todayOpen || todayAny || res.data[0];
            setSelectedSessionId(String(bestDefault.id));
          }
        }
      } catch (err) {
        console.warn('Lỗi tải lịch dạy:', err.message);
      }
    }
    loadSchedule();
  }, []);

  const loadAttendance = async (sessionId) => {
    if (!sessionId) return;
    setLoading(true);
    try {
      const res = await teacherService.getSessionAttendance(sessionId);
      if (res.success) {
        setSessionData(res.data.session);
        setAttendees(res.data.attendees || []);
      }
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    } finally {
      setLoading(false);
    }
  };

  const loadFallbackRequests = async () => {
    try {
      const res = await teacherService.getFallbackRequests();
      if (res?.success) {
        setFallbackRequests(Array.isArray(res.data) ? res.data : []);
      }
    } catch (err) {
      console.warn('Lỗi tải yêu cầu điểm danh sự cố camera:', err?.message);
    }
  };

  const handleReviewFallback = async (requestId, payload, item = null) => {
    try {
      const res = await teacherService.reviewFallbackRequest(requestId, payload);
      if (res?.success) {
        toast.success(res.message || 'Đã xử lý yêu cầu điểm danh dự phòng!');
        const targetSessionId = item?.buoi_hoc_id ? String(item.buoi_hoc_id) : selectedSessionId;
        if (item?.buoi_hoc_id && String(item.buoi_hoc_id) !== String(selectedSessionId)) {
          setSelectedSessionId(String(item.buoi_hoc_id));
        }
        await Promise.all([
          loadFallbackRequests(),
          targetSessionId ? loadAttendance(targetSessionId) : Promise.resolve()
        ]);
      } else {
        toast.error(res?.message || 'Không thể xử lý yêu cầu.');
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || 'Lỗi khi duyệt yêu cầu.');
      loadFallbackRequests();
    }
  };

  useEffect(() => {
    loadFallbackRequests();
    const timer = setInterval(loadFallbackRequests, 30000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (selectedSessionId) {
      loadAttendance(selectedSessionId);
    }
  }, [selectedSessionId]);

  const handleManualOverride = async (sinhVienId, newStatus) => {
    try {
      const res = await teacherService.manualOverride(selectedSessionId, {
        sinh_vien_id: sinhVienId,
        trang_thai: newStatus
      });
      if (res.success) {
        setNotice({ type: 'success', message: 'Cập nhật điểm danh thành công!' });
        loadAttendance(selectedSessionId);
      }
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    }
  };

  const presentCount = attendees.filter((a) => a.trang_thai === 'Present').length;
  const lateCount = attendees.filter((a) => a.trang_thai === 'Late').length;
  const absentCount = attendees.filter((a) => a.trang_thai === 'Absent' || !a.trang_thai).length;

  const filteredAttendees = attendees.filter((a) => {
    const matchSearch =
      !searchTerm ||
      a.ho_ten?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      a.ma_sv?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      a.ten_lop?.toLowerCase().includes(searchTerm.toLowerCase());

    const matchStatus =
      statusFilter === 'all' ||
      (statusFilter === 'Present' && a.trang_thai === 'Present') ||
      (statusFilter === 'Late' && a.trang_thai === 'Late') ||
      (statusFilter === 'Absent' && (a.trang_thai === 'Absent' || !a.trang_thai));

    return matchSearch && matchStatus;
  });

  return (
    <div className="space-y-6 w-full animate-fade-in">
      {notice && (
        <Notification
          type={notice.type}
          message={notice.message}
          onClose={() => setNotice(null)}
        />
      )}

      {showFaceModal && sessionData && (
        <TeacherFaceAttendanceModal
          session={sessionData}
          onClose={() => setShowFaceModal(false)}
          onRefresh={() => loadAttendance(selectedSessionId)}
        />
      )}

      {/* Khu duyệt yêu cầu điểm danh sự cố Camera của Sinh viên (GV hoặc Admin duyệt) */}
      <FallbackApprovalPanel
        title="Duyệt điểm danh sự cố Camera của Sinh viên"
        subtitle="Sinh viên đứng đúng vị trí GPS gửi ảnh minh chứng + lý do khi camera lỗi. Khi bạn duyệt, hệ thống tự động ghi nhận Đúng giờ / Đi muộn theo đúng mốc giờ sinh viên đã gửi và báo qua Firebase."
        requests={fallbackRequests}
        highlightId={highlightFallbackId}
        role="teacher"
        onRefresh={loadFallbackRequests}
        onReview={handleReviewFallback}
        onSelectSession={(sid) => {
          setSelectedSessionId(String(sid));
          loadAttendance(sid);
        }}
      />

      {/* Header & Bộ chọn buổi học */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2.5 tracking-tight">
            <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center border border-blue-200 shadow-sm shrink-0">
              <BookOpenCheck size={22} />
            </div>
            Duyệt & Quản Lý Điểm Danh Lớp Học
          </h1>
          <p className="text-slate-500 text-sm mt-1">
            Theo dõi trạng thái điểm danh Face AI + GPS và duyệt thủ công linh hoạt cho từng sinh viên
          </p>
        </div>

        {/* Dropdown chọn Buổi học */}
        <div className="w-full lg:w-96">
          <label className="block text-[11px] font-bold text-slate-600 uppercase tracking-wider mb-1">
            Chọn Buổi Học Cần Điểm Danh
          </label>
          <div className="relative">
            <select
              value={selectedSessionId}
              onChange={(e) => setSelectedSessionId(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-base sm:text-xs font-semibold text-slate-800 shadow-sm focus:outline-none focus:ring-2 focus:ring-[#1B4498]/20 focus:border-[#1B4498] cursor-pointer"
            >
              {schedule.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.ngay_hoc} - {s.ca_hoc} | {s.ten_lhp} ({s.phong_hoc})
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Thông tin buổi học & KPI */}
      {sessionData && (
        <div className="bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 shadow-sm space-y-4">
          {/* Banner Trạng Thái Mở Ca Điểm Danh Face AI của Giảng Viên */}
          <div
            className={`rounded-xl p-3.5 border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
              teacherAttendanceMeta.gateStatus === 'OPEN'
                ? 'bg-emerald-50/80 border-emerald-200 text-emerald-900'
                : teacherAttendanceMeta.gateStatus === 'CLOSED'
                  ? 'bg-slate-100 border-slate-200 text-slate-700'
                  : 'bg-amber-50/90 border-amber-200 text-amber-900'
            }`}
          >
            <div className="flex items-start sm:items-center gap-2.5 text-xs">
              <div
                className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                  teacherAttendanceMeta.gateStatus === 'OPEN'
                    ? 'bg-emerald-600 text-white'
                    : teacherAttendanceMeta.gateStatus === 'CLOSED'
                      ? 'bg-slate-500 text-white'
                      : 'bg-amber-500 text-white'
                }`}
              >
                {teacherAttendanceMeta.gateStatus === 'OPEN' ? <Unlock size={16} /> : <Lock size={16} />}
              </div>
              <div>
                <div className="font-bold">
                  {teacherAttendanceMeta.gateStatus === 'OPEN'
                    ? 'Cổng điểm danh sinh viên ĐANG MỞ'
                    : teacherAttendanceMeta.gateStatus === 'CLOSED'
                      ? 'Ca học ĐÃ KẾT THÚC & ĐÓNG CỔNG điểm danh'
                      : 'Chưa xác thực mở ca — Sinh viên CHƯA THỂ điểm danh'}
                </div>
                <div className="text-[11px] opacity-85 mt-0.5">
                  {teacherAttendanceMeta.gateStatus === 'OPEN' && teacherAttendanceMeta.checkinAt
                    ? `Giảng viên đã xác thực khuôn mặt mở ca lúc ${new Date(teacherAttendanceMeta.checkinAt).toLocaleTimeString('vi-VN')}. Sinh viên lớp này có thể điểm danh Face AI + GPS.`
                    : teacherAttendanceMeta.gateStatus === 'CLOSED' && teacherAttendanceMeta.checkoutAt
                      ? `Giảng viên đã xác thực kết thúc ca lúc ${new Date(teacherAttendanceMeta.checkoutAt).toLocaleTimeString('vi-VN')}.`
                      : 'Vui lòng nhận diện khuôn mặt Giảng viên để bắt đầu ca học và mở cổng điểm danh cho sinh viên trong lớp.'}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0 w-full sm:w-auto">
              <button
                type="button"
                onClick={() => loadAttendance(selectedSessionId)}
                className="min-h-[40px] p-2.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-600 transition-colors cursor-pointer shrink-0"
                title="Làm mới danh sách điểm danh"
              >
                <RefreshCw size={15} className={loading ? 'animate-spin text-[#1B4498]' : ''} />
              </button>
              <button
                type="button"
                onClick={() => setShowFaceModal(true)}
                className="flex-1 sm:flex-none min-h-[40px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#1B4498] hover:bg-[#153578] text-white text-xs font-bold shadow-sm transition-colors cursor-pointer"
              >
                <ScanFace size={15} className="shrink-0" />
                <span>
                  {teacherAttendanceMeta.gateStatus === 'OPEN'
                    ? 'Xác thực Kết thúc ca / Hỗ trợ SV'
                    : 'Nhận diện Khuôn mặt Mở ca'}
                </span>
              </button>
            </div>
          </div>

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-100">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-[#1B4498]/10 text-[#1B4498] border border-[#1B4498]/20">
                  {sessionData.ma_lhp}
                </span>
                <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
                  Phòng: {sessionData.phong_hoc}
                </span>
              </div>
              <h2 className="text-lg font-extrabold text-slate-900 mt-1.5">
                {sessionData.ten_lhp} — {sessionData.ten_mon}
              </h2>
              <div className="text-xs text-slate-500 mt-1 flex items-center gap-4 flex-wrap">
                <span className="flex items-center gap-1">
                  <Calendar size={13} className="text-slate-400 shrink-0" />
                  Ngày học: <strong className="text-slate-700">{sessionData.ngay_hoc}</strong>
                </span>
                <span className="flex items-center gap-1">
                  <Clock size={13} className="text-slate-400 shrink-0" />
                  Ca học: <strong className="text-slate-700">{sessionData.ca_hoc}</strong>
                </span>
              </div>
            </div>

            {/* Thống kê nhanh */}
            <div className="grid grid-cols-2 sm:flex sm:items-center gap-2.5 sm:flex-wrap">
              <div className="bg-slate-50 px-3.5 py-2 rounded-xl border border-slate-200 text-center">
                <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Sĩ Số</div>
                <div className="text-base font-black text-slate-900">{attendees.length}</div>
              </div>
              <div className="bg-emerald-50 px-3.5 py-2 rounded-xl border border-emerald-200 text-center">
                <div className="text-[10px] font-bold text-emerald-700 uppercase tracking-wider">Có Mặt</div>
                <div className="text-base font-black text-emerald-700">{presentCount}</div>
              </div>
              <div className="bg-amber-50 px-3.5 py-2 rounded-xl border border-amber-200 text-center">
                <div className="text-[10px] font-bold text-amber-700 uppercase tracking-wider">Đi Muộn</div>
                <div className="text-base font-black text-amber-700">{lateCount}</div>
              </div>
              <div className="bg-rose-50 px-3.5 py-2 rounded-xl border border-rose-200 text-center">
                <div className="text-[10px] font-bold text-rose-700 uppercase tracking-wider">Vắng Mặt</div>
                <div className="text-base font-black text-rose-700">{absentCount}</div>
              </div>
            </div>
          </div>

          {/* Thanh lọc & tìm kiếm */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-1">
            <div className="relative w-full sm:w-72">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
              <input
                type="text"
                placeholder="Tìm sinh viên theo tên, mã SV, lớp..."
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
                Tất cả ({attendees.length})
              </button>
              <button
                onClick={() => setStatusFilter('Present')}
                className={`px-3 py-1.5 min-h-[44px] md:min-h-0 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  statusFilter === 'Present'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                }`}
              >
                Có mặt ({presentCount})
              </button>
              <button
                onClick={() => setStatusFilter('Late')}
                className={`px-3 py-1.5 min-h-[44px] md:min-h-0 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  statusFilter === 'Late'
                    ? 'bg-amber-600 text-white shadow-sm'
                    : 'bg-amber-50 text-amber-700 hover:bg-amber-100'
                }`}
              >
                Đi muộn ({lateCount})
              </button>
              <button
                onClick={() => setStatusFilter('Absent')}
                className={`px-3 py-1.5 min-h-[44px] md:min-h-0 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  statusFilter === 'Absent'
                    ? 'bg-rose-600 text-white shadow-sm'
                    : 'bg-rose-50 text-rose-700 hover:bg-rose-100'
                }`}
              >
                Vắng ({absentCount})
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mobile Card View (< md) với cụm nút trạng thái segmented full-width */}
      <div className="md:hidden flex flex-col gap-3">
        {loading ? (
          <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-slate-500">
            <div className="inline-block animate-spin rounded-full h-6 w-6 border-4 border-[#1B4498] border-t-transparent"></div>
            <p className="mt-2 text-[13px] font-semibold">Đang cập nhật danh sách sinh viên...</p>
          </div>
        ) : filteredAttendees.length === 0 ? (
          <div className="bg-white rounded-xl border border-dashed border-slate-200 p-8 text-center text-slate-400">
            <Users className="mx-auto mb-2 opacity-30" size={32} />
            <p className="text-sm font-semibold text-slate-600">Không tìm thấy sinh viên nào phù hợp</p>
            <p className="text-[13px] text-slate-500 mt-0.5">Thử đổi từ khóa hoặc bộ lọc trạng thái</p>
          </div>
        ) : (
          filteredAttendees.map((r) => {
            const isPresent = r.trang_thai === 'Present';
            const isLate = r.trang_thai === 'Late';
            const isAbsent = r.trang_thai === 'Absent' || !r.trang_thai;

            return (
              <div key={r.sinh_vien_id} className="m-card bg-white rounded-xl border border-slate-200 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {r.captured_image_url ? (
                      <img
                        src={`http://localhost:5000${r.captured_image_url}`}
                        alt="Check-in AI"
                        className="w-10 h-10 rounded-xl object-cover border border-slate-200 shrink-0"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-xl bg-[#1B4498]/10 text-[#1B4498] font-bold text-sm flex items-center justify-center shrink-0 border border-[#1B4498]/20">
                        {r.ho_ten ? r.ho_ten.charAt(0).toUpperCase() : 'S'}
                      </div>
                    )}
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-[15px] font-bold text-slate-900 leading-snug break-words">{r.ho_ten}</p>
                      <p className="text-[13px] text-slate-500 break-words">
                        <span className="font-mono">{r.ma_sv}</span> · {r.ten_lop || 'Chưa gán'}
                      </p>
                    </div>
                  </div>
                  <div className="shrink-0">
                    {isPresent ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                        <CheckCircle2 size={11} /> Có mặt
                      </span>
                    ) : isLate ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                        <Clock size={11} /> Muộn
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                        <XCircle size={11} /> Vắng
                      </span>
                    )}
                  </div>
                </div>

                <dl className="mt-3 pt-3 border-t border-slate-100 grid grid-cols-[minmax(84px,34%)_1fr] gap-x-3 gap-y-2.5 text-[13px]">
                  <dt className="text-slate-500 leading-5">Giờ check-in</dt>
                  <dd className="text-slate-800 leading-5 font-mono">{r.thoi_gian_checkin || '---'}</dd>
                  <dt className="text-slate-500 leading-5">Phương thức</dt>
                  <dd className="text-slate-800 leading-5 flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                        r.phuong_thuc === 'FaceAI'
                          ? 'bg-blue-50 text-blue-700 border-blue-200'
                          : 'bg-slate-100 text-slate-600 border-slate-200'
                      }`}
                    >
                      <Sparkles size={10} />
                      {r.phuong_thuc === 'FaceAI' ? 'FaceAI' : 'Thủ công'}
                    </span>
                    {r.similarity_score && (
                      <span className="font-bold text-[#1B4498] font-mono">AI {(r.similarity_score * 100).toFixed(0)}%</span>
                    )}
                  </dd>
                </dl>

                {/* Segmented Full-Width Controls */}
                <div className="mt-3 pt-3 border-t border-slate-100">
                <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-xl">
                  <button
                    type="button"
                    onClick={() => handleManualOverride(r.sinh_vien_id, 'Present')}
                    className={`h-11 rounded-lg text-sm font-semibold transition-all cursor-pointer ${
                      isPresent
                        ? 'bg-emerald-600 text-white shadow-sm'
                        : 'bg-white text-emerald-700 hover:bg-emerald-50'
                    }`}
                  >
                    Có mặt
                  </button>
                  <button
                    type="button"
                    onClick={() => handleManualOverride(r.sinh_vien_id, 'Late')}
                    className={`h-11 rounded-lg text-sm font-semibold transition-all cursor-pointer ${
                      isLate
                        ? 'bg-amber-600 text-white shadow-sm'
                        : 'bg-white text-amber-700 hover:bg-amber-50'
                    }`}
                  >
                    Muộn
                  </button>
                  <button
                    type="button"
                    onClick={() => handleManualOverride(r.sinh_vien_id, 'Absent')}
                    className={`h-11 rounded-lg text-sm font-semibold transition-all cursor-pointer ${
                      isAbsent
                        ? 'bg-rose-600 text-white shadow-sm'
                        : 'bg-white text-rose-700 hover:bg-rose-50'
                    }`}
                  >
                    Vắng
                  </button>
                </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Bảng danh sách sinh viên (md+) */}
      <div className="hidden md:block bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase font-bold text-[11px] tracking-wider whitespace-nowrap">
                <th className="py-2.5 px-3">Sinh Viên</th>
                <th className="py-2.5 px-2.5">Lớp Sinh Hoạt</th>
                <th className="py-2.5 px-2.5">Ảnh Điểm Danh</th>
                <th className="py-2.5 px-2.5">Thời Gian</th>
                <th className="py-2.5 px-2.5">Phương Thức</th>
                <th className="py-2.5 px-2.5">Trạng Thái</th>
                <th className="py-2.5 px-3 text-center md:sticky md:right-0 bg-slate-50/95 md:shadow-[-4px_0_6px_-2px_rgba(0,0,0,0.06)] z-10">Duyệt Thủ Công (Override)</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100 font-medium">
              {loading ? (
                <tr>
                  <td colSpan="7" className="py-8 text-center text-slate-400">
                    <div className="inline-block animate-spin rounded-full h-6 w-6 border-4 border-[#1B4498] border-t-transparent"></div>
                    <p className="mt-2 text-xs font-semibold">Đang cập nhật danh sách sinh viên...</p>
                  </td>
                </tr>
              ) : filteredAttendees.length === 0 ? (
                <tr>
                  <td colSpan="7" className="py-8 text-center text-slate-400">
                    <Users className="mx-auto mb-2 opacity-30" size={32} />
                    <p className="text-xs font-semibold text-slate-600">Không tìm thấy sinh viên nào phù hợp</p>
                    <p className="text-[11px] text-slate-400 mt-0.5">Thử đổi từ khóa hoặc bộ lọc trạng thái</p>
                  </td>
                </tr>
              ) : (
                filteredAttendees.map((r) => {
                  const isPresent = r.trang_thai === 'Present';
                  const isLate = r.trang_thai === 'Late';
                  const isAbsent = r.trang_thai === 'Absent' || !r.trang_thai;

                  return (
                    <tr key={r.sinh_vien_id} className="hover:bg-slate-50/70 transition-colors group">
                      {/* Sinh viên */}
                      <td className="py-2 px-3 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 rounded-full bg-[#1B4498]/10 text-[#1B4498] font-bold text-xs flex items-center justify-center shrink-0 border border-[#1B4498]/20 shadow-sm">
                            {r.ho_ten ? r.ho_ten.charAt(0).toUpperCase() : 'S'}
                          </div>
                          <div>
                            <div className="font-bold text-slate-900 truncate max-w-[140px]">{r.ho_ten}</div>
                            <div className="text-[10px] font-mono text-slate-400">{r.ma_sv}</div>
                          </div>
                        </div>
                      </td>

                      {/* Lớp */}
                      <td className="py-2 px-2.5 whitespace-nowrap text-slate-700 font-semibold text-xs">
                        {r.ten_lop || 'Chưa gán'}
                      </td>

                      {/* Ảnh AI */}
                      <td className="py-2 px-2.5 whitespace-nowrap">
                        {r.captured_image_url ? (
                          <div className="flex items-center gap-1.5">
                            <img
                              src={`http://localhost:5000${r.captured_image_url}`}
                              alt="Check-in AI"
                              className="w-8 h-8 rounded-lg object-cover border border-slate-200 shadow-sm"
                            />
                            {r.similarity_score && (
                              <span className="text-[11px] font-bold text-[#1B4498] font-mono">
                                {(r.similarity_score * 100).toFixed(0)}%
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
                        {r.thoi_gian_checkin || '---'}
                      </td>

                      {/* Phương thức */}
                      <td className="py-2 px-2.5 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                            r.phuong_thuc === 'FaceAI'
                              ? 'bg-blue-50 text-blue-700 border-blue-200'
                              : 'bg-slate-100 text-slate-600 border-slate-200'
                          }`}
                        >
                          <Sparkles size={10} />
                          {r.phuong_thuc === 'FaceAI' ? 'FaceAI' : 'Thủ công'}
                        </span>
                      </td>

                      {/* Trạng thái */}
                      <td className="py-2 px-2.5 whitespace-nowrap">
                        {isPresent ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <CheckCircle2 size={11} /> Có mặt
                          </span>
                        ) : isLate ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                            <Clock size={11} /> Muộn
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                            <XCircle size={11} /> Vắng
                          </span>
                        )}
                      </td>

                      {/* Nút override */}
                      <td className="py-2 px-3 whitespace-nowrap text-center md:sticky md:right-0 bg-white group-hover:bg-slate-50/95 md:shadow-[-4px_0_6px_-2px_rgba(0,0,0,0.06)] z-10">
                        <div className="inline-flex items-center gap-1">
                          <button
                            onClick={() => handleManualOverride(r.sinh_vien_id, 'Present')}
                            className={`px-2 py-0.5 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                              isPresent
                                ? 'bg-emerald-600 text-white shadow-sm'
                                : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                            }`}
                            title="Xác nhận Có mặt"
                          >
                            Có mặt
                          </button>
                          <button
                            onClick={() => handleManualOverride(r.sinh_vien_id, 'Late')}
                            className={`px-2 py-0.5 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                              isLate
                                ? 'bg-amber-600 text-white shadow-sm'
                                : 'bg-amber-50 text-amber-700 hover:bg-amber-100'
                            }`}
                            title="Đánh dấu Đi muộn"
                          >
                            Muộn
                          </button>
                          <button
                            onClick={() => handleManualOverride(r.sinh_vien_id, 'Absent')}
                            className={`px-2 py-0.5 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                              isAbsent
                                ? 'bg-rose-600 text-white shadow-sm'
                                : 'bg-rose-50 text-rose-700 hover:bg-rose-100'
                            }`}
                            title="Đánh dấu Vắng mặt"
                          >
                            Vắng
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
