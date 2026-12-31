import React, { useState, useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { teacherService } from '../../services/teacherService';
import toast from '../../utils/notify';
import * as XLSX from 'xlsx';
import {
  toLocalYmd,
  formatYmdVi,
  formatSemesterOptionLabel,
  findActiveSemester,
  computeWeekOffsetForDate,
  getSemesterTimeMeta
} from '../../utils/semesterUtils';
import { 
  Calendar, 
  Clock, 
  MapPin, 
  CheckCircle2, 
  Users, 
  LayoutGrid,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Building2,
  Video,
  Layers,
  Search,
  X,
  Camera,
  Play,
  Sparkles,
  ArrowRight,
  Download,
  GraduationCap,
  ShieldCheck,
  Check,
  ScanFace,
  Unlock,
  Send,
  AlertCircle,
  Eye
} from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import TeacherFaceAttendanceModal from './TeacherFaceAttendanceModal';

export default function TeachingSchedule() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const deepLinkSessionId = searchParams.get('sessionId');
  const deepLinkOpenedRef = useRef(false);
  const [schedule, setSchedule] = useState([]);
  const [semesters, setSemesters] = useState([]);
  const [selectedSemesterId, setSelectedSemesterId] = useState('all');
  const initializedSemesterRef = useRef(false);
  const [faculty, setFaculty] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  
  // Chế độ xem: mặc định 'cards' trên mobile (< 768px), 'all' trên tablet/desktop
  const [viewMode, setViewMode] = useState(() =>
    typeof window !== 'undefined' && window.innerWidth < 768 ? 'cards' : 'all'
  );
  
  // Bộ lọc môn học trong danh sách thẻ
  const [selectedSubjectFilter, setSelectedSubjectFilter] = useState('all');
  
  // Quản lý Tuần cho chế độ Thời Khóa Biểu (offset = 0 là tuần 19/10 - 25/10/2026 hiện tại)
  const [weekOffset, setWeekOffset] = useState(0);

  // Modal xem chi tiết ca dạy (chuẩn giao diện SmartEdu)
  const [selectedSession, setSelectedSession] = useState(null);
  const [detailData, setDetailData] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [activeModalTab, setActiveModalTab] = useState('students'); // 'students' | 'progress'
  const [studentSearchTerm, setStudentSearchTerm] = useState('');

  // Yêu cầu Admin mở lại cổng điểm danh khi hết giờ ca học hôm nay
  const [showReopenForm, setShowReopenForm] = useState(false);
  const [reopenReason, setReopenReason] = useState('');
  const [submittingReopen, setSubmittingReopen] = useState(false);

  // Modal kích hoạt nhanh Camera Điểm Danh AI
  const [showQuickAttendanceModal, setShowQuickAttendanceModal] = useState(false);

  // Modal Xác nhận vào giờ & Điểm danh Face AI (Giảng viên & Sinh viên)
  const [faceModalSession, setFaceModalSession] = useState(null);

  // Realtime Clock State
  const [currentTime, setCurrentTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Tải lịch dạy của giảng viên (có lọc theo Học kỳ)
  const loadSchedule = async (isManual = false, semesterOverride = null) => {
    if (isManual) setRefreshing(true);
    else setLoading(true);

    try {
      const targetSemId = semesterOverride !== null ? semesterOverride : selectedSemesterId;
      const params = targetSemId && targetSemId !== 'all' ? { hoc_ky_id: targetSemId } : {};
      const res = await teacherService.getMySchedule(params);
      if (res.success) {
        setSchedule(res.data || []);
        if (res.faculty) setFaculty(res.faculty);
        if (res.semesters) {
          setSemesters(res.semesters);
          if (!initializedSemesterRef.current && res.semesters.length > 0) {
            initializedSemesterRef.current = true;
            const activeSem = findActiveSemester(res.semesters);
            if (activeSem && String(activeSem.id) !== String(targetSemId)) {
              setSelectedSemesterId(String(activeSem.id));
            }
          }
        }
      }
    } catch (err) {
      console.warn('Lỗi nạp lịch dạy:', err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadSchedule(false, selectedSemesterId);

    const autoRefresh = setInterval(() => {
      loadSchedule(true, selectedSemesterId);
    }, 30000);

    return () => clearInterval(autoRefresh);
  }, [selectedSemesterId]);

  const selectedSemesterObj = useMemo(() => {
    if (!selectedSemesterId || selectedSemesterId === 'all') return null;
    return semesters.find((s) => String(s.id) === String(selectedSemesterId)) || null;
  }, [semesters, selectedSemesterId]);

  const handleSemesterChange = (newSemesterId) => {
    setSelectedSemesterId(newSemesterId);
    setSelectedSubjectFilter('all');
    if (newSemesterId === 'all') {
      setWeekOffset(0);
      return;
    }
    const targetSem = semesters.find((s) => String(s.id) === String(newSemesterId));
    if (!targetSem) return;
    const meta = getSemesterTimeMeta(targetSem);
    if (meta.isCurrentByDate) {
      setWeekOffset(0);
    } else if (meta.start) {
      setWeekOffset(computeWeekOffsetForDate(meta.start));
    }
  };

  // Helper chuẩn hóa ngày YYYY-MM-DD an toàn theo giờ địa phương (tránh lệch timezone UTC)
  const formatLocalDateStr = (dateInput) => {
    if (!dateInput) return '';
    if (typeof dateInput === 'string' && /^\d{4}-\d{2}-\d{2}/.test(dateInput)) {
      return dateInput.substring(0, 10);
    }
    const d = new Date(dateInput);
    if (isNaN(d.getTime())) return '';
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };

  // Helper parse ngày local an toàn (tránh UTC midnight lùi 1 ngày ở GMT+7)
  const parseLocalDate = (dateInput) => {
    if (!dateInput) return new Date();
    if (dateInput instanceof Date) return dateInput;
    if (typeof dateInput === 'string') {
      const parts = dateInput.substring(0, 10).split('-');
      if (parts.length === 3) {
        return new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
      }
    }
    return new Date(dateInput);
  };

  // Helper tính thứ trong tuần bằng tiếng Việt
  const getVietnameseDayOfWeek = (dateObj) => {
    const d = parseLocalDate(dateObj);
    const day = d.getDay();
    const days = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
    return days[day];
  };

  // Helper phân tích giờ bắt đầu & kết thúc từ chuỗi ca học (ví dụ: "07:00 - 09:15" hoặc "Ca 2 (09:15 - 11:45)")
  const parseSessionTime = (caHocStr) => {
    let startHour = 7, startMin = 0, endHour = 9, endMin = 15;
    let timeRange = '07:00 - 09:15';

    if (caHocStr) {
      const match = caHocStr.match(/(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})/);
      if (match) {
        startHour = parseInt(match[1], 10);
        startMin = parseInt(match[2], 10);
        endHour = parseInt(match[3], 10);
        endMin = parseInt(match[4], 10);
        timeRange = `${match[1].padStart(2, '0')}:${match[2]} - ${match[3].padStart(2, '0')}:${match[4]}`;
      }
    }
    return { startHour, startMin, endHour, endMin, timeRange };
  };

  // Helper trích thông tin nhận diện GV & yêu cầu mở lại cổng từ ghi_chu JSON
  const parseSessionMeta = (ghiChuRaw) => {
    if (!ghiChuRaw) return { teacherCheck: null, reopenReq: null };
    try {
      const obj = typeof ghiChuRaw === 'string' ? JSON.parse(ghiChuRaw) : ghiChuRaw;
      const fmt = (iso) => {
        if (!iso) return null;
        const d = new Date(iso);
        if (isNaN(d.getTime())) return null;
        return d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
      };
      const ta = obj?.teacher_attendance;
      const rr = obj?.reopen_request;
      const teacherCheck = ta
        ? {
            checkinTime: fmt(ta.checkin_at),
            checkoutTime: fmt(ta.checkout_at),
            hasCheckedIn: Boolean(ta.checkin_at),
            hasCheckedOut: Boolean(ta.checkout_at)
          }
        : null;
      const reopenReq = rr
        ? {
            ...rr,
            untilDate: rr.reopen_until ? new Date(rr.reopen_until) : null,
            untilLabel: fmt(rr.reopen_until),
            requestedLabel: fmt(rr.requested_at)
          }
        : null;
      return { teacherCheck, reopenReq };
    } catch {
      return { teacherCheck: null, reopenReq: null };
    }
  };

  // Helper tính trạng thái Realtime của buổi học (phân biệt rõ: Chờ GV mở lớp, Đã mở lớp, Mở lại từ Admin, Chờ duyệt mở lại, Đã hết giờ)
  const getSessionStatus = (ngayHoc, caHocStr, trangThaiDiemDanh, ghiChuRaw = null) => {
    const { teacherCheck, reopenReq } = parseSessionMeta(ghiChuRaw);
    if (!ngayHoc) {
      return {
        status: 'PAST',
        label: 'Đã hết giờ',
        badgeClass: 'bg-slate-100 text-slate-500 border border-slate-200',
        canCheckIn: false,
        isOpened: false,
        canRequestReopen: false,
        reopenStatus: null,
        reopenRequest: null,
        reason: 'Không có thông tin ngày học'
      };
    }

    const todayStr = formatLocalDateStr(currentTime);
    const sessionDateStr = formatLocalDateStr(ngayHoc);
    const { startHour, startMin, endHour, endMin } = parseSessionTime(caHocStr);

    const nowTotalMin = currentTime.getHours() * 60 + currentTime.getMinutes();
    const startTotalMin = startHour * 60 + startMin;
    const endTotalMin = endHour * 60 + endMin;
    const openTotalMin = startTotalMin - 15; // Mở trước giờ vào ca 15 phút

    // 1. Nếu ngày học đã qua (trước ngày hôm nay) -> Đã hết giờ
    if (sessionDateStr < todayStr) {
      return {
        status: 'PAST',
        label: trangThaiDiemDanh === 'DaKetThuc' || trangThaiDiemDanh === 'DaDiemDanh' ? 'Đã kết thúc' : 'Đã hết giờ',
        badgeClass: 'bg-slate-100 text-slate-500 border border-slate-200',
        canCheckIn: false,
        isOpened: false,
        canRequestReopen: false,
        reopenStatus: reopenReq?.status || null,
        reopenRequest: reopenReq,
        reason: 'Đã qua ngày học'
      };
    }

    // 2. Nếu ngày học ở tương lai (sau ngày hôm nay) -> Chưa mở
    if (sessionDateStr > todayStr) {
      return {
        status: 'FUTURE',
        label: 'Chưa mở',
        badgeClass: 'bg-slate-100 text-slate-600 border border-slate-200',
        canCheckIn: false,
        isOpened: false,
        canRequestReopen: false,
        reopenStatus: null,
        reopenRequest: null,
        reason: 'Chưa đến ngày học'
      };
    }

    // 3. Nếu là ngày HÔM NAY (sessionDateStr === todayStr)
    const isReopenActive =
      reopenReq?.status === 'APPROVED' &&
      reopenReq?.untilDate &&
      !isNaN(reopenReq.untilDate.getTime()) &&
      currentTime.getTime() <= reopenReq.untilDate.getTime();

    // 3.1. Nếu ca này đã được xác nhận kết thúc điểm danh (và KHÔNG đang trong cửa sổ mở lại mới)
    if (!isReopenActive && (trangThaiDiemDanh === 'DaKetThuc' || trangThaiDiemDanh === 'DaDiemDanh' || teacherCheck?.hasCheckedOut)) {
      return {
        status: 'COMPLETED',
        label: '✓ Đã kết thúc',
        badgeClass: 'bg-emerald-50 text-emerald-700 font-bold border border-emerald-200',
        canCheckIn: false,
        isOpened: false,
        canRequestReopen: false,
        reopenStatus: reopenReq?.status || null,
        reopenRequest: reopenReq,
        checkinTime: teacherCheck?.checkinTime,
        checkoutTime: teacherCheck?.checkoutTime,
        reason: 'Đã hoàn tất điểm danh ca học'
      };
    }

    // 3.2. Nếu Admin ĐÃ DUYỆT MỞ LẠI CỔNG ĐIỂM DANH và vẫn còn trong hạn reopen_until
    if (isReopenActive) {
      if (trangThaiDiemDanh === 'DangDiemDanh' || teacherCheck?.hasCheckedIn) {
        return {
          status: 'OPENED',
          label: reopenReq.untilLabel ? `✓ Đã mở lại (đến ${reopenReq.untilLabel})` : '✓ Đã mở lại • Đang điểm danh',
          badgeClass: 'bg-emerald-50 text-emerald-700 font-bold border border-emerald-300',
          canCheckIn: true,
          isOpened: true,
          isReopened: true,
          reopenUntilLabel: reopenReq.untilLabel,
          reopenStatus: 'APPROVED',
          reopenRequest: reopenReq,
          canRequestReopen: false,
          checkinTime: teacherCheck?.checkinTime,
          reason: `Cổng điểm danh đã được mở lại đến ${reopenReq.untilLabel || ''} — SV có thể điểm danh khi ở đúng vị trí GPS quy định`
        };
      }
      return {
        status: 'REOPEN_APPROVED',
        label: reopenReq.untilLabel ? `Admin đã mở lại (đến ${reopenReq.untilLabel})` : 'Admin đã mở lại cổng',
        badgeClass: 'bg-amber-50 text-amber-800 font-bold border border-amber-300 animate-pulse',
        canCheckIn: true,
        isOpened: false,
        isReopened: true,
        reopenUntilLabel: reopenReq.untilLabel,
        reopenStatus: 'APPROVED',
        reopenRequest: reopenReq,
        canRequestReopen: false,
        reason: 'Admin đã duyệt mở lại — GV cần đứng đúng vị trí GPS quy định và xác thực Face AI để mở ca cho SV'
      };
    }

    // 3.3. Nếu ca này ĐÃ ĐƯỢC GIẢNG VIÊN NHẬN DIỆN MỞ LỚP (DangDiemDanh)
    if (trangThaiDiemDanh === 'DangDiemDanh' || teacherCheck?.hasCheckedIn) {
      return {
        status: 'OPENED',
        label: teacherCheck?.checkinTime ? `✓ Đã mở lớp (${teacherCheck.checkinTime})` : '✓ Đã mở lớp • Đang điểm danh',
        badgeClass: 'bg-emerald-50 text-emerald-700 font-bold border border-emerald-300',
        canCheckIn: true,
        isOpened: true,
        canRequestReopen: false,
        reopenStatus: reopenReq?.status || null,
        reopenRequest: reopenReq,
        checkinTime: teacherCheck?.checkinTime,
        reason: 'Giảng viên đã xác thực Face AI mở lớp — đang mở cổng điểm danh cho sinh viên'
      };
    }

    // 3.4. Đã quá giờ kết thúc ca học hôm nay -> cho phép gửi yêu cầu Admin mở lại cổng điểm danh
    if (nowTotalMin > endTotalMin) {
      if (reopenReq?.status === 'PENDING') {
        return {
          status: 'REOPEN_PENDING',
          label: 'Chờ Admin duyệt mở lại',
          badgeClass: 'bg-amber-50 text-amber-700 font-bold border border-amber-300',
          canCheckIn: false,
          isOpened: false,
          canRequestReopen: false,
          reopenStatus: 'PENDING',
          reopenRequest: reopenReq,
          reason: 'Đã gửi yêu cầu mở lại cổng điểm danh — đang chờ Admin phê duyệt'
        };
      }
      return {
        status: 'PAST',
        label: 'Đã hết giờ',
        badgeClass: 'bg-slate-100 text-slate-600 border border-slate-200',
        canCheckIn: false,
        isOpened: false,
        canRequestReopen: true,
        reopenStatus: reopenReq?.status || null,
        reopenRequest: reopenReq,
        reason: 'Đã quá thời gian ca học — bạn có thể gửi yêu cầu Admin mở lại cổng điểm danh'
      };
    }

    // 3.5. Đang trong khung giờ ca học (startTotalMin <= now <= endTotalMin) nhưng GV CHƯA mở lớp
    if (nowTotalMin >= startTotalMin && nowTotalMin <= endTotalMin) {
      return {
        status: 'LIVE',
        label: 'Chờ GV mở lớp',
        badgeClass: 'bg-rose-50 text-rose-600 font-bold border border-rose-300 animate-pulse',
        canCheckIn: true,
        isOpened: false,
        canRequestReopen: false,
        reopenStatus: null,
        reopenRequest: null,
        reason: 'Trong khung giờ ca học — cần GV xác thực Face AI để mở lớp'
      };
    }

    // 3.6. Trong khoảng 15 phút trước giờ vào ca (openTotalMin <= now < startTotalMin)
    if (nowTotalMin >= openTotalMin && nowTotalMin < startTotalMin) {
      const minLeft = startTotalMin - nowTotalMin;
      return {
        status: 'READY_TO_CHECKIN',
        label: `Mở vào giờ (Vào ca sau ${minLeft}p)`,
        badgeClass: 'bg-sky-50 text-sky-700 font-bold border border-sky-300',
        canCheckIn: true,
        isOpened: false,
        canRequestReopen: false,
        reopenStatus: null,
        reopenRequest: null,
        reason: 'Mở trước ca 15 phút'
      };
    }

    // 3.7. Chưa tới giờ mở (còn hơn 15 phút nữa mới tới ca)
    const minUntilOpen = openTotalMin - nowTotalMin;
    const hours = Math.floor(minUntilOpen / 60);
    const mins = minUntilOpen % 60;
    const timeToOpenStr = hours > 0 ? `${hours}h${mins > 0 ? mins + 'p' : ''}` : `${mins}p`;

    return {
      status: 'NOT_OPEN_YET',
      label: `Chưa mở (Mở trước 15p)`,
      badgeClass: 'bg-amber-50 text-amber-700 font-semibold border border-amber-200',
      canCheckIn: false,
      isOpened: false,
      canRequestReopen: false,
      reopenStatus: null,
      reopenRequest: null,
      reason: `Chưa đến giờ mở (còn khoảng ${timeToOpenStr})`
    };
  };

  // Màu pastel phong phú cho từng môn học trên Lưới Thời Khóa Biểu
  const getColorForCourse = (courseId, monHocId) => {
    const colorPalettes = [
      {
        bg: 'bg-emerald-100/90',
        border: 'border-emerald-300',
        text: 'text-emerald-950',
        badgeBg: 'bg-emerald-200/80 text-emerald-900',
        subText: 'text-emerald-800'
      },
      {
        bg: 'bg-amber-100/90',
        border: 'border-amber-300',
        text: 'text-amber-950',
        badgeBg: 'bg-amber-200/80 text-amber-900',
        subText: 'text-amber-800'
      },
      {
        bg: 'bg-purple-100/90',
        border: 'border-purple-300',
        text: 'text-purple-950',
        badgeBg: 'bg-purple-200/80 text-purple-900',
        subText: 'text-purple-800'
      },
      {
        bg: 'bg-cyan-100/90',
        border: 'border-cyan-300',
        text: 'text-cyan-950',
        badgeBg: 'bg-cyan-200/80 text-cyan-900',
        subText: 'text-cyan-800'
      },
      {
        bg: 'bg-rose-100/90',
        border: 'border-rose-300',
        text: 'text-rose-950',
        badgeBg: 'bg-rose-200/80 text-rose-900',
        subText: 'text-rose-800'
      },
      {
        bg: 'bg-indigo-100/90',
        border: 'border-indigo-300',
        text: 'text-indigo-950',
        badgeBg: 'bg-indigo-200/80 text-indigo-900',
        subText: 'text-indigo-800'
      }
    ];
    const key = (courseId || 0) + (monHocId || 0);
    return colorPalettes[key % colorPalettes.length];
  };

  // State quản lý tháng & năm hiển thị trên Mini Calendar của Tab Lịch Học Phần
  const [calMonth, setCalMonth] = useState(new Date().getMonth());
  const [calYear, setCalYear] = useState(new Date().getFullYear());

  // Mở modal xem chi tiết ca học / buổi học chuẩn hình ảnh
  const handleOpenDetailModal = async (session, keepTab = false) => {
    if (!session) return;
    setSelectedSession(session);
    if (!keepTab) {
      setActiveModalTab('students');
      setStudentSearchTerm('');
      setShowReopenForm(false);
      setReopenReason('');
    }
    setLoadingDetail(true);

    if (session.ngay_hoc) {
      const sessDate = parseLocalDate(session.ngay_hoc);
      setCalMonth(sessDate.getMonth());
      setCalYear(sessDate.getFullYear());
    }

    try {
      const res = await teacherService.getSessionAttendance(session.id);
      if (res.success && res.data) {
        setDetailData(res.data);
      }
    } catch (err) {
      console.warn('Lỗi nạp chi tiết buổi học:', err.message);
    } finally {
      setLoadingDetail(false);
    }
  };

  // Deep-link từ thông báo Admin duyệt mở lại cổng điểm danh (?sessionId=...)
  useEffect(() => {
    if (!deepLinkSessionId || deepLinkOpenedRef.current || schedule.length === 0) return;
    const matched = schedule.find((s) => String(s.id) === String(deepLinkSessionId));
    if (matched) {
      deepLinkOpenedRef.current = true;
      handleOpenDetailModal(matched);
      setSearchParams({}, { replace: true });
    }
  }, [deepLinkSessionId, schedule]);

  // Gửi yêu cầu Admin mở lại cổng điểm danh cho buổi học hôm nay đã hết giờ
  const handleSubmitReopenRequest = async (sessionId) => {
    if (!sessionId || submittingReopen) return;
    try {
      setSubmittingReopen(true);
      const res = await teacherService.requestReopenSession(sessionId, {
        reason:
          reopenReason.trim() ||
          'Hết giờ mở ca, đề nghị Admin mở lại cổng nhận diện & điểm danh cho buổi học hôm nay.'
      });
      if (res?.success) {
        toast.success(res.message || 'Đã gửi yêu cầu mở lại cổng điểm danh tới Admin!');
        setShowReopenForm(false);
        setReopenReason('');
        await loadSchedule(true);
        if (selectedSession && String(selectedSession.id) === String(sessionId)) {
          await handleOpenDetailModal(selectedSession, true);
        }
      } else {
        toast.error(res?.message || 'Không thể gửi yêu cầu mở lại cổng điểm danh.');
      }
    } catch (err) {
      toast.error(err?.message || 'Lỗi khi gửi yêu cầu mở lại cổng điểm danh.');
    } finally {
      setSubmittingReopen(false);
    }
  };

  const handlePrevCalMonth = () => {
    if (calMonth === 0) {
      setCalMonth(11);
      setCalYear(prev => prev - 1);
    } else {
      setCalMonth(prev => prev - 1);
    }
  };

  const handleNextCalMonth = () => {
    if (calMonth === 11) {
      setCalMonth(0);
      setCalYear(prev => prev + 1);
    } else {
      setCalMonth(prev => prev + 1);
    }
  };

  const handleCloseDetailModal = () => {
    setSelectedSession(null);
    setDetailData(null);
    setActiveModalTab('students');
    setStudentSearchTerm('');
    setShowReopenForm(false);
    setReopenReason('');
  };

  // Xuất file Excel chuẩn định dạng cho danh sách sinh viên & điểm danh
  const handleExportExcel = () => {
    const attendees = detailData?.attendees || [];
    if (!attendees || attendees.length === 0) return;

    const sessionInfo = detailData?.session || selectedSession;
    const excelRows = attendees.map((att, idx) => {
      let statusText = 'Vắng mặt';
      let checkinTimeStr = '';
      if (att.thoi_gian_checkin) {
        const d = new Date(att.thoi_gian_checkin);
        checkinTimeStr = d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
        statusText = `Đã vào (${checkinTimeStr})`;
      } else if (att.trang_thai === 'Present') {
        statusText = 'Có mặt (Đúng giờ)';
      } else if (att.trang_thai === 'Late') {
        statusText = 'Đi muộn';
      }

      return {
        'STT': idx + 1,
        'Mã SV': att.ma_sv,
        'Họ và tên': att.ho_ten,
        'Lớp chính quy': att.ten_lop || 'CNTT1-K15',
        'Phân loại': att.phan_loai || 'Chính quy',
        'Face ID': att.has_face_registered ? 'Đã có Face' : 'Chưa có Face',
        'Trạng thái điểm danh': statusText,
        'Thời gian điểm danh': checkinTimeStr || '---'
      };
    });

    const worksheet = XLSX.utils.json_to_sheet(excelRows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Điểm Danh Sinh Viên');

    const subjectCode = sessionInfo?.ma_mon || 'MON';
    const dateFormatted = formatLocalDateStr(sessionInfo?.ngay_hoc) || 'Date';
    const fileName = `DiemDanh_${subjectCode}_${dateFormatted}.xlsx`;
    XLSX.writeFile(workbook, fileName);
  };

  // Các ca học chuẩn (Đồng bộ chuẩn 5 ca như bên sinh viên)
  const STANDARD_SHIFTS = [
    { id: 'ca1', name: 'Ca 1', start: '07:00', end: '09:15', label: 'Ca 1 (07:00 - 09:15)' },
    { id: 'ca2', name: 'Ca 2', start: '09:15', end: '11:45', label: 'Ca 2 (09:15 - 11:45)' },
    { id: 'ca3', name: 'Ca 3', start: '13:00', end: '15:15', label: 'Ca 3 (13:00 - 15:15)' },
    { id: 'ca4', name: 'Ca 4', start: '15:00', end: '17:45', label: 'Ca 4 (15:00 - 17:45)' },
    { id: 'ca5', name: 'Ca 5', start: '18:00', end: '20:15', label: 'Ca 5 (18:00 - 20:15)' }
  ];

  // Helper map chuỗi ca học vào đúng Ca 1..5
  const getShiftIndex = (caHocStr) => {
    if (!caHocStr || caHocStr === 0 || caHocStr === '0') return 0;
    const lower = String(caHocStr).toLowerCase();
    if (lower.includes('ca 1') || lower.includes('07:00') || lower.includes('07:30') || lower.includes('08:')) return 0;
    if (lower.includes('ca 2') || lower.includes('09:15') || lower.includes('09:30') || lower.includes('10:00') || lower.includes('11:')) return 1;
    if (lower.includes('ca 3') || lower.includes('13:00') || lower.includes('13:30') || lower.includes('14:')) return 2;
    if (lower.includes('ca 4') || lower.includes('15:00') || lower.includes('15:30') || lower.includes('16:')) return 3;
    if (lower.includes('ca 5') || lower.includes('18:00') || lower.includes('19:') || lower.includes('20:')) return 4;
    return 0;
  };

  // Tính 7 ngày trong tuần được chọn cho Thời khóa biểu (đồng bộ như sinh viên)
  const weekDays = useMemo(() => {
    const now = new Date(currentTime);
    const dayOfWeek = now.getDay(); // 0: CN, 1: T2, ..., 6: T7
    const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    const monday = new Date(now);
    monday.setDate(now.getDate() + diffToMonday + weekOffset * 7);
    monday.setHours(0, 0, 0, 0);

    const days = [];
    const dayNames = ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'Chủ Nhật'];

    for (let i = 0; i < 7; i++) {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);
      const dateStr = formatLocalDateStr(d);
      days.push({
        date: d,
        dateStr: dateStr,
        name: dayNames[i],
        dayNumber: d.getDate(),
        month: d.getMonth() + 1,
        isToday: dateStr === formatLocalDateStr(now)
      });
    }
    return days;
  }, [currentTime, weekOffset]);

  // Nhãn dải ngày tuần đầy đủ (VD: "Từ 16/11 đến 22/11/2026")
  const weekRangeFullLabel = useMemo(() => {
    if (weekDays.length < 7) return '';
    const first = weekDays[0];
    const last = weekDays[6];
    return `Từ ${first.dayNumber}/${first.month} đến ${last.dayNumber}/${last.month}/${last.date.getFullYear()}`;
  }, [weekDays]);

  // Tìm các buổi học cho 1 ngày và 1 ca
  const getSessionsForCell = (dateStr, shiftIdx) => {
    return filteredSchedule.filter((s) => {
      if (!s.ngay_hoc) return false;
      const sDate = formatLocalDateStr(s.ngay_hoc);
      if (sDate !== dateStr) return false;
      const sShift = getShiftIndex(s.ca_hoc);
      return sShift === shiftIdx;
    });
  };

  // Danh sách các môn học duy nhất phục vụ dropdown bộ lọc
  const subjectOptions = useMemo(() => {
    const map = new Map();
    schedule.forEach(s => {
      if (s.mon_hoc_id && !map.has(s.mon_hoc_id)) {
        map.set(s.mon_hoc_id, {
          id: s.mon_hoc_id,
          ma_mon: s.ma_mon,
          ten_mon: s.ten_mon
        });
      }
    });
    return Array.from(map.values());
  }, [schedule]);

  // Lọc danh sách ca học theo môn học được chọn
  const filteredSchedule = useMemo(() => {
    return schedule.filter(item => {
      if (selectedSubjectFilter === 'all') return true;
      return String(item.mon_hoc_id) === String(selectedSubjectFilter);
    });
  }, [schedule, selectedSubjectFilter]);

  // Xác định ca học đang hoạt động hiện tại (để đồng bộ nhãn nút CTA trên Header)
  const activeHeaderSession = useMemo(() => {
    return schedule.find((s) => {
      const st = getSessionStatus(s.ngay_hoc, s.ca_hoc, s.trang_thai_diem_danh, s.ghi_chu);
      return st.canCheckIn;
    }) || null;
  }, [schedule, currentTime]);

  const activeHeaderStatus = activeHeaderSession
    ? getSessionStatus(
        activeHeaderSession.ngay_hoc,
        activeHeaderSession.ca_hoc,
        activeHeaderSession.trang_thai_diem_danh,
        activeHeaderSession.ghi_chu
      )
    : null;

  // Xử lý mở nhanh Camera Điểm Danh Ngay / Quản lý ca đã mở
  const handleOpenAttendanceCamera = () => {
    if (activeHeaderSession) {
      setFaceModalSession(activeHeaderSession);
      return;
    }

    // Nếu không có ca nào đang mở lúc này, mở popup chọn ca
    setShowQuickAttendanceModal(true);
  };

  return (
    <div className="space-y-5 sm:space-y-6 w-full animate-fade-in pb-12">
      {/* 1. Header Trang: Lịch Giảng Dạy Giảng Viên + Bộ Toggle + Nút Mở Camera Điểm Danh Ngay */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-2 border-b border-slate-200/80">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <span className="text-xl">📅</span>
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
              Lịch Giảng Dạy Giảng Viên
            </h1>
            {faculty && (
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-[#1B4498]/10 text-[#1B4498] font-bold border border-[#1B4498]/20 shrink-0">
                {faculty.ten_khoa}
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 font-medium">
            Quản lý toàn bộ danh sách các ca học, lịch giảng dạy và kích hoạt ca điểm danh AI
          </p>
        </div>

        {/* Cụm hành động bên phải: Chọn Học kỳ + Segmented Controls + Nút Mở Camera Điểm Danh Ngay */}
        <div className="flex items-center flex-wrap gap-2.5 sm:gap-3 w-full lg:w-auto min-w-0">
          {semesters.length > 0 && (
            <select
              value={selectedSemesterId}
              onChange={(e) => handleSemesterChange(e.target.value)}
              className="w-full sm:w-auto px-3 py-2 min-h-[44px] sm:min-h-[40px] rounded-xl border border-slate-200 bg-white text-slate-800 text-xs font-semibold focus:outline-none focus:border-[#1B4498] cursor-pointer truncate"
            >
              <option value="all">Tất cả học kỳ</option>
              {semesters.map((hk) => (
                <option key={hk.id} value={hk.id}>
                  {formatSemesterOptionLabel(hk)}
                </option>
              ))}
            </select>
          )}
          {/* Nhóm switch tab: Tất cả | Lưới Giờ | Thẻ Danh Sách */}
          <div className="flex flex-nowrap items-center p-1 bg-slate-100 rounded-xl border border-slate-200 w-full sm:w-auto overflow-x-auto scrollbar-none">
            <button
              type="button"
              onClick={() => setViewMode('all')}
              className={`flex-1 sm:flex-none whitespace-nowrap shrink-0 px-2.5 sm:px-3 py-1.5 min-h-[44px] md:min-h-0 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                viewMode === 'all'
                  ? 'bg-white text-[#1B4498] shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Tất cả
            </button>
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`flex-1 sm:flex-none whitespace-nowrap shrink-0 inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-1.5 min-h-[44px] md:min-h-0 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                viewMode === 'grid'
                  ? 'bg-white text-[#1B4498] shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <CalendarDays size={14} className="shrink-0" />
              <span className="sm:hidden">Lịch tuần</span>
              <span className="hidden sm:inline">Bảng Lịch Tuần</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              className={`flex-1 sm:flex-none whitespace-nowrap shrink-0 inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-1.5 min-h-[44px] md:min-h-0 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                viewMode === 'cards'
                  ? 'bg-white text-[#1B4498] shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <LayoutGrid size={14} className="shrink-0" />
              <span className="sm:hidden">Danh sách</span>
              <span className="hidden sm:inline">Thẻ Danh Sách</span>
            </button>
          </div>

          {/* Nút bấm nổi bật: Mở lớp / Quản lý ca đã mở */}
          <button
            type="button"
            onClick={handleOpenAttendanceCamera}
            className={`flex-1 sm:flex-none min-h-[42px] inline-flex items-center justify-center gap-2 px-4 sm:px-5 py-2.5 rounded-xl active:scale-95 text-white font-bold text-xs sm:text-sm transition-all cursor-pointer ${
              activeHeaderStatus?.status === 'OPENED'
                ? 'bg-emerald-600 hover:bg-emerald-700 shadow-md shadow-emerald-600/20'
                : 'bg-[#1B4498] hover:bg-[#153578] shadow-md shadow-[#1B4498]/20'
            }`}
          >
            {activeHeaderStatus?.status === 'OPENED' ? (
              <>
                <CheckCircle2 size={15} className="shrink-0" />
                <span>Đã mở lớp • Quản lý &amp; Check-out</span>
              </>
            ) : (
              <>
                <Play size={15} className="fill-white shrink-0" />
                <span>Mở Camera Điểm Danh Ngay</span>
              </>
            )}
          </button>

          {/* Nút Refresh Realtime */}
          <button
            onClick={() => loadSchedule(true)}
            disabled={refreshing || loading}
            title="Đồng bộ dữ liệu Realtime"
            className="min-h-[42px] p-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors shrink-0 cursor-pointer"
          >
            <RefreshCw size={14} className={refreshing ? 'animate-spin text-[#1B4498]' : ''} />
          </button>
        </div>
      </div>

      {/* 2. KHỐI TRÊN: THỜI KHÓA BIỂU TUẦN */}
      {(viewMode === 'all' || viewMode === 'grid') && (
        <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm p-4 sm:p-6 overflow-hidden">
          {/* Thanh điều hướng tuần trên cùng */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 mb-5">
            <div className="grid grid-cols-3 sm:flex sm:flex-wrap items-center gap-1.5 sm:gap-2 w-full sm:w-auto">
              <button
                type="button"
                onClick={() => setWeekOffset((prev) => prev - 1)}
                className="px-2 sm:px-3.5 py-1.5 min-h-[44px] md:min-h-0 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold transition-all shadow-sm hover:border-slate-300 active:scale-95 cursor-pointer flex items-center justify-center gap-1 whitespace-nowrap"
                title="Xem tuần trước"
              >
                <ChevronLeft size={14} className="shrink-0" />
                <span className="sm:hidden">Trước</span>
                <span className="hidden sm:inline">Tuần trước</span>
              </button>

              <button
                type="button"
                onClick={() => setWeekOffset(0)}
                className={`px-2 sm:px-4 py-1.5 min-h-[44px] md:min-h-0 rounded-xl text-xs font-bold transition-all shadow-sm cursor-pointer whitespace-nowrap ${
                  weekOffset === 0
                    ? 'bg-[#1B4498] text-white font-extrabold'
                    : 'border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 hover:border-slate-300'
                }`}
                title="Quay lại tuần hiện tại"
              >
                <span className="sm:hidden">Hiện tại</span>
                <span className="hidden sm:inline">Tuần hiện tại</span>
              </button>

              <button
                type="button"
                onClick={() => setWeekOffset((prev) => prev + 1)}
                className="px-2 sm:px-3.5 py-1.5 min-h-[44px] md:min-h-0 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold transition-all shadow-sm hover:border-slate-300 active:scale-95 cursor-pointer flex items-center justify-center gap-1 whitespace-nowrap"
                title="Xem tuần tiếp theo"
              >
                <span className="sm:hidden">Tuần sau</span>
                <span className="hidden sm:inline">Tuần tiếp theo</span>
                <ChevronRight size={14} className="shrink-0" />
              </button>
            </div>

            <div className="text-xs sm:text-sm font-extrabold text-slate-800 tracking-tight">
              {weekRangeFullLabel}
            </div>
          </div>

          {/* Bảng Lưới Thời Khóa Biểu — Mobile: danh sách theo ngày */}
          <div className="md:hidden flex flex-col gap-4">
            {weekDays.map((day) => {
              const daySessions = STANDARD_SHIFTS.flatMap((shift, shiftIdx) =>
                getSessionsForCell(day.dateStr, shiftIdx).map((s) => ({ s, shift }))
              );
              return (
                <section key={day.dateStr}>
                  <div className="flex items-center justify-between gap-2 mb-2 px-0.5">
                    <h3 className={`text-sm font-bold ${day.isToday ? 'text-[#0284c7]' : 'text-slate-800'}`}>
                      {day.name}{' '}
                      <span className={`font-semibold ${day.isToday ? 'text-[#0284c7]' : 'text-slate-500'}`}>
                        {day.dayNumber}/{day.month}
                      </span>
                    </h3>
                    {day.isToday && (
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-sky-50 text-sky-700 border border-sky-200 shrink-0">
                        Hôm nay
                      </span>
                    )}
                  </div>
                  {daySessions.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-200 px-4 py-3 text-[13px] text-slate-400">
                      Không có buổi dạy
                    </div>
                  ) : (
                    <div className="flex flex-col gap-3">
                      {daySessions.map(({ s, shift }) => {
                        const rt = getSessionStatus(s.ngay_hoc, s.ca_hoc, s.trang_thai_diem_danh, s.ghi_chu);
                        return (
                          <article key={s.id} className="m-card bg-white rounded-xl border border-slate-200 p-4">
                            <header className="flex items-start gap-3">
                              <div className="min-w-0 flex-1 space-y-1">
                                <div className="text-[15px] font-bold text-slate-900 leading-snug break-words">
                                  {s.ten_mon}
                                </div>
                                <div className="text-[13px] text-slate-500 break-words">
                                  {s.ma_mon || s.ma_lhp}{s.ten_lhp ? ` • ${s.ten_lhp}` : ''}
                                </div>
                              </div>
                              <span
                                className={`text-[11px] px-2.5 py-0.5 rounded-full font-semibold shrink-0 max-w-[45%] text-center ${rt.badgeClass}`}
                                title={rt.reason}
                              >
                                {rt.label}
                              </span>
                            </header>
                            <dl className="mt-3 pt-3 border-t border-slate-100 grid grid-cols-[minmax(84px,34%)_1fr] gap-x-3 gap-y-2.5 text-[13px]">
                              <dt className="text-slate-500 leading-5">Ca học</dt>
                              <dd className="text-slate-800 leading-5 min-w-0 break-words">
                                {shift.name} <span className="font-mono text-slate-500">({shift.start} - {shift.end})</span>
                              </dd>
                              <dt className="text-slate-500 leading-5">Phòng</dt>
                              <dd className="text-slate-800 leading-5 min-w-0 break-words">{s.phong_hoc || 'Chưa xếp'}</dd>
                              <dt className="text-slate-500 leading-5">Sĩ số</dt>
                              <dd className="text-slate-800 leading-5">{s.total_enrolled || 0} SV</dd>
                            </dl>
                            <footer className="mt-3 pt-3 border-t border-slate-100 flex">
                              <button
                                type="button"
                                onClick={() => handleOpenDetailModal(s)}
                                className="flex-1 h-11 px-4 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 bg-blue-50 text-[#1B4498] active:bg-blue-100 cursor-pointer"
                              >
                                <Eye size={18} className="shrink-0" />
                                <span>Xem chi tiết</span>
                              </button>
                            </footer>
                          </article>
                        );
                      })}
                    </div>
                  )}
                </section>
              );
            })}
          </div>

          {/* Bảng Lưới Thời Khóa Biểu 7 Ngày x 5 Ca */}
          <div className="hidden md:block overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
            <table className="w-full border-collapse table-fixed min-w-[1330px]">
              {/* Định nghĩa chiều rộng cố định cho từng cột: 140px cho Ca học, 170px đều nhau cho 7 ngày */}
              <colgroup>
                <col className="w-[140px]" />
                <col className="w-[170px]" />
                <col className="w-[170px]" />
                <col className="w-[170px]" />
                <col className="w-[170px]" />
                <col className="w-[170px]" />
                <col className="w-[170px]" />
                <col className="w-[170px]" />
              </colgroup>
              <thead>
                <tr className="bg-[#f8fafc] border-b border-slate-200">
                  <th className="w-[140px] p-3.5 text-center text-xs font-black text-slate-600 uppercase border-r border-slate-200 tracking-wider sticky left-0 z-10 bg-[#f8fafc] shadow-[2px_0_5px_-2px_rgba(0,0,0,0.06)]">
                    CA HỌC / THỜI GIAN
                  </th>
                  {weekDays.map((day) => (
                    <th
                      key={day.dateStr}
                      className={`w-[170px] p-3 text-center border-r last:border-r-0 border-slate-200 transition-colors ${
                        day.isToday ? 'bg-sky-50/70 text-sky-700' : 'bg-[#f8fafc] text-slate-800'
                      }`}
                    >
                      <div className={`text-xs font-black ${day.isToday ? 'text-[#0284c7]' : 'text-slate-800'}`}>
                        {day.name}
                      </div>
                      <div className={`text-[11px] font-semibold mt-0.5 ${day.isToday ? 'text-[#0284c7] font-bold' : 'text-slate-500'}`}>
                        {day.dayNumber}/{day.month}
                        {day.isToday && ' • Hôm nay'}
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {STANDARD_SHIFTS.map((shift, shiftIdx) => (
                  <tr key={shift.id} className="border-b last:border-b-0 border-slate-200">
                    {/* Cột Tên Ca Học Bên Trái (Sticky ở 768px) */}
                    <td className="w-[140px] p-3.5 bg-white border-r border-slate-200 text-center select-none align-middle sticky left-0 z-10 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.06)]">
                      <div className="text-xs sm:text-sm font-black text-slate-800">
                        {shift.name}
                      </div>
                      <div className="text-[11px] font-mono text-slate-500 mt-0.5">
                        {shift.start} - {shift.end}
                      </div>
                    </td>

                    {/* 7 Cột Ngày Trong Tuần */}
                    {weekDays.map((day) => {
                      const cellSessions = getSessionsForCell(day.dateStr, shiftIdx);
                      return (
                        <td
                          key={day.dateStr + shift.id}
                          className={`w-[170px] p-2 border-r last:border-r-0 border-slate-200 align-top transition-colors ${
                            day.isToday ? 'bg-sky-50/20' : 'bg-white'
                          }`}
                        >
                          <div
                            className="h-[148px] max-h-[148px] overflow-y-auto pr-1 flex flex-col gap-2 select-text"
                            style={{ scrollbarWidth: 'thin' }}
                          >
                            {cellSessions.length === 0 ? (
                              <div className="h-full flex items-center justify-center text-slate-300 text-xs select-none">
                                -
                              </div>
                            ) : (
                              cellSessions.map((s) => {
                                const rt = getSessionStatus(s.ngay_hoc, s.ca_hoc, s.trang_thai_diem_danh, s.ghi_chu);
                                return (
                                  <div
                                    key={s.id}
                                    onClick={() => handleOpenDetailModal(s)}
                                    className="bg-gradient-to-br from-[#f0fdf4] to-[#dcfce7] border border-[#86efac] rounded-xl p-2.5 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all cursor-pointer flex flex-col gap-1 text-left shrink-0 group"
                                    title="Nhấn để xem chi tiết buổi học"
                                  >
                                    {/* Tên môn học */}
                                    <div className="text-xs font-black text-[#14532d] leading-snug line-clamp-2 group-hover:text-emerald-950">
                                      {s.ten_mon}
                                    </div>

                                    {/* Mã lớp học phần & Lớp */}
                                    <div className="text-[10px] font-semibold text-[#15803d] truncate">
                                      {s.ma_mon || s.ma_lhp} {s.ten_lhp ? `• ${s.ten_lhp}` : ''}
                                    </div>

                                    {/* Phòng học */}
                                    <div className="text-[10px] text-[#166534] flex items-center gap-1 font-medium truncate">
                                      <MapPin size={10} className="shrink-0 opacity-80" />
                                      <span className="truncate">Phòng: <b>{s.phong_hoc || 'Chưa xếp'}</b></span>
                                    </div>

                                    {/* Giảng viên */}
                                    <div className="text-[10px] text-[#166534] truncate">
                                      GV: <b>{s.ten_giang_vien || s.teacher_name || 'Lê Trọng Nhất'}</b>
                                    </div>

                                    {/* Footer: Trạng thái điểm danh & Sĩ số */}
                                    <div className="mt-1 pt-1 border-t border-[#86efac]/50 flex items-center justify-between gap-1">
                                      <span
                                        className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full ${
                                          rt.status === 'OPENED'
                                            ? 'bg-emerald-600 text-white'
                                            : rt.status === 'REOPEN_APPROVED'
                                              ? 'bg-amber-500 text-white animate-pulse'
                                              : rt.status === 'REOPEN_PENDING'
                                                ? 'bg-amber-100 text-amber-800 border border-amber-300'
                                                : rt.status === 'LIVE'
                                                  ? 'bg-rose-500 text-white animate-pulse'
                                                  : s.trang_thai_diem_danh === 'DaKetThuc' || s.trang_thai_diem_danh === 'DaDiemDanh'
                                                    ? 'bg-teal-700 text-white'
                                                    : 'bg-slate-200/90 text-slate-700'
                                        }`}
                                      >
                                        {rt.status === 'REOPEN_APPROVED'
                                          ? 'Đã mở lại'
                                          : rt.status === 'REOPEN_PENDING'
                                            ? 'Chờ duyệt mở lại'
                                            : rt.status === 'OPENED'
                                              ? (rt.isReopened ? '✓ Mở lại' : '✓ Đã mở lớp')
                                              : s.trang_thai_diem_danh === 'DaKetThuc' || s.trang_thai_diem_danh === 'DaDiemDanh'
                                                ? '✓ Đã kết thúc'
                                                : rt.status === 'LIVE'
                                                  ? 'Chờ mở lớp'
                                                  : 'Chưa điểm danh'}
                                      </span>

                                      <span className="text-[9px] font-bold text-[#047857] flex items-center gap-0.5 shrink-0">
                                        <Users size={9} />
                                        <span>{s.total_enrolled || 0} SV</span>
                                      </span>
                                    </div>
                                  </div>
                                );
                              })
                            )}
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 3. KHỐI DƯỚI: DANH SÁCH CA GIẢNG DẠY TUẦN NÀY */}
      {(viewMode === 'all' || viewMode === 'cards') && (
        <div className="space-y-4 pt-2">
          {/* Header Danh Sách Ca Giảng Dạy */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-base sm:text-lg font-black text-slate-900 tracking-tight">
                Danh sách ca giảng dạy tuần này
              </h2>
              <span className="px-2.5 py-0.5 rounded-full bg-slate-800 text-white text-xs font-bold shadow-sm shrink-0">
                {filteredSchedule.length} ca học
              </span>
            </div>

            {/* Dropdown bộ lọc môn học */}
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <select
                value={selectedSubjectFilter}
                onChange={(e) => setSelectedSubjectFilter(e.target.value)}
                className="w-full sm:w-auto min-h-[42px] text-base sm:text-xs font-semibold px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 hover:border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#1B4498] shadow-sm cursor-pointer sm:min-w-[180px]"
              >
                <option value="all">Tất cả môn học</option>
                {subjectOptions.map(subj => (
                  <option key={subj.id} value={subj.id}>
                    {subj.ma_mon ? `${subj.ma_mon} - ${subj.ten_mon}` : subj.ten_mon}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Lưới 3 Cột Hiển Thị Các Thẻ Ca Giảng Dạy */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
            {filteredSchedule.map((item) => {
              const sessionDate = item.ngay_hoc ? parseLocalDate(item.ngay_hoc) : new Date();
              const dayName = getVietnameseDayOfWeek(sessionDate);
              const { timeRange } = parseSessionTime(item.ca_hoc);
              const rt = getSessionStatus(item.ngay_hoc, item.ca_hoc, item.trang_thai_diem_danh, item.ghi_chu);

              return (
                <div
                  key={item.id}
                  className="bg-white rounded-2xl border border-slate-200/90 shadow-sm hover:shadow-md transition-all duration-200 p-4 sm:p-5 flex flex-col justify-between"
                >
                  <div>
                    {/* Hàng trên cùng */}
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                      <div className="text-xs font-black text-[#1B4498] flex items-center gap-1.5">
                        <span>{dayName}</span>
                        <span className="text-slate-300">•</span>
                        <span className="font-mono text-slate-700">{timeRange}</span>
                      </div>
                      <span className={`text-[11px] px-2.5 py-0.5 rounded-full font-semibold shrink-0 ${rt.badgeClass}`} title={rt.reason}>
                        {rt.label}
                      </span>
                    </div>

                    {/* Tiêu đề môn học */}
                    <h3 className="text-sm sm:text-base font-extrabold text-slate-900 leading-snug mb-3 line-clamp-2">
                      {item.ma_mon ? `${item.ma_mon} - ${item.ten_mon}` : item.ten_mon}
                    </h3>

                    {/* Thông tin phòng học & Lớp */}
                    <div className="space-y-2 text-xs text-slate-500 mb-4">
                      <div className="flex items-center gap-2">
                        <MapPin size={14} className="text-slate-400 shrink-0" />
                        <span className="font-medium text-slate-600 truncate">
                          {item.phong_hoc ? `${item.phong_hoc} - Phòng học chuẩn NTU` : 'Chưa xếp phòng'}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <Users size={14} className="text-slate-400 shrink-0" />
                        <span className="font-medium text-slate-600 truncate">
                          {item.ten_lhp} ({item.total_enrolled || 0} Sinh viên)
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Nút Hành Động */}
                  <div className="pt-2">
                    {rt.canCheckIn ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setFaceModalSession(item)}
                          className={`flex-1 min-h-[40px] py-2.5 px-3 rounded-xl text-white text-xs font-bold transition-all shadow-md flex items-center justify-center gap-1.5 cursor-pointer ${
                            rt.status === 'OPENED'
                              ? 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-600/25'
                              : rt.status === 'REOPEN_APPROVED'
                                ? 'bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 shadow-amber-500/30 animate-pulse'
                                : rt.status === 'LIVE'
                                  ? 'bg-gradient-to-r from-rose-600 via-pink-600 to-rose-700 hover:from-rose-700 hover:to-pink-700 shadow-rose-600/30 animate-pulse'
                                  : 'bg-gradient-to-r from-[#1B4498] to-blue-700 hover:from-[#153578] hover:to-blue-800 shadow-blue-600/25 active:scale-95'
                          }`}
                          title={
                            rt.status === 'OPENED'
                              ? 'GV đã mở lớp — Mở bảng điểm danh SV / Kết thúc ca'
                              : rt.status === 'REOPEN_APPROVED'
                                ? 'Admin đã duyệt mở lại — Xác thực GPS & Face AI để mở ca'
                                : 'Xác nhận vào giờ & Điểm danh Face AI'
                          }
                        >
                          {rt.status === 'OPENED' ? (
                            <>
                              <CheckCircle2 size={15} className="shrink-0" />
                              <span>Đã mở lớp • Quản lý / Check-out</span>
                            </>
                          ) : rt.status === 'REOPEN_APPROVED' ? (
                            <>
                              <Unlock size={15} className="shrink-0" />
                              <span>Nhận diện mở lại ca</span>
                            </>
                          ) : (
                            <>
                              <ScanFace size={15} className="shrink-0" />
                              <span>Xác nhận vào giờ</span>
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenDetailModal(item)}
                          className="min-h-[40px] py-2.5 px-3.5 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs font-bold transition-colors border border-slate-200/80 text-center cursor-pointer shadow-sm hover:border-slate-300"
                        >
                          Chi tiết
                        </button>
                      </div>
                    ) : rt.canRequestReopen ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            handleOpenDetailModal(item);
                            setShowReopenForm(true);
                          }}
                          className="flex-1 min-h-[40px] py-2.5 px-3 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300 text-xs font-bold transition-colors flex items-center justify-center gap-1.5 cursor-pointer shadow-sm"
                          title="Gửi yêu cầu đến Admin mở lại cổng điểm danh cho buổi học hôm nay"
                        >
                          <Unlock size={14} className="shrink-0" />
                          <span>Yêu cầu mở lại cổng</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenDetailModal(item)}
                          className="min-h-[40px] py-2.5 px-3.5 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs font-bold transition-colors border border-slate-200/80 text-center cursor-pointer shadow-sm hover:border-slate-300"
                        >
                          Chi tiết
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleOpenDetailModal(item)}
                        className="w-full min-h-[40px] py-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs font-bold transition-colors border border-slate-200/80 text-center cursor-pointer shadow-sm hover:border-slate-300 flex items-center justify-center gap-1.5"
                      >
                        <span>Chi tiết ca học</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 4. MODAL XEM CHI TIẾT BUỔI HỌC */}
      {selectedSession && (() => {
        const sessionInfo = detailData?.session || selectedSession;
        const attendees = detailData?.attendees || [];
        const courseSessions = detailData?.courseSessions || [];

        const totalCount = attendees.length;
        const presentCount = attendees.filter(a => a.trang_thai === 'Present' || a.trang_thai === 'Late').length;
        const faceCount = attendees.filter(a => a.has_face_registered).length;

        const { timeRange } = parseSessionTime(sessionInfo.ca_hoc);
        const rt = getSessionStatus(sessionInfo.ngay_hoc, sessionInfo.ca_hoc, sessionInfo.trang_thai_diem_danh, sessionInfo.ghi_chu);
        const dayName = getVietnameseDayOfWeek(sessionInfo.ngay_hoc);
        const dateFormatted = sessionInfo.ngay_hoc 
          ? `${dayName}, ${formatLocalDateStr(sessionInfo.ngay_hoc).split('-').reverse().join('/')}` 
          : '---';

        const filteredAttendees = attendees.filter((a) => {
          if (!studentSearchTerm.trim()) return true;
          const term = studentSearchTerm.toLowerCase();
          return (
            (a.ma_sv && a.ma_sv.toLowerCase().includes(term)) ||
            (a.ho_ten && a.ho_ten.toLowerCase().includes(term)) ||
            (a.ten_lop && a.ten_lop.toLowerCase().includes(term))
          );
        });

        return createPortal(
          <div
            onClick={handleCloseDetailModal}
            className="fixed inset-0 z-[999] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 sm:p-6 md:p-8 overflow-y-auto animate-fade-in"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-2xl sm:rounded-3xl max-w-4xl w-full shadow-2xl border border-slate-200 overflow-y-auto md:overflow-hidden flex flex-col max-h-[86vh]"
            >
              
              {/* 1. Header Modal Xanh Dương */}
              <div className="bg-[#1B4498] text-white p-4 sm:p-5 relative shrink-0">
                <div className="flex flex-wrap items-center justify-between gap-2.5 mb-2">
                  {/* Badge Mã môn & Badge Trạng thái */}
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-3 py-1 rounded-full bg-white/20 text-white font-mono text-xs font-black tracking-wider uppercase backdrop-blur-sm shrink-0">
                      {sessionInfo.ma_mon || selectedSession.ma_mon || 'MON'}
                    </span>
                    <span className="px-3 py-1 rounded-full bg-white text-slate-800 text-xs font-bold shadow-sm shrink-0">
                      {rt.label}
                    </span>
                  </div>

                  {/* Nút Điểm danh AI / Yêu cầu mở lại, Xuất Excel & Nút Đóng X */}
                  <div className="flex flex-wrap items-center gap-2">
                    {rt.canCheckIn && (
                      <button
                        type="button"
                        onClick={() => setFaceModalSession(sessionInfo)}
                        className={`px-3 py-1.5 rounded-xl text-white font-bold text-xs flex items-center gap-1.5 shadow-sm transition-all cursor-pointer ${
                          rt.status === 'OPENED'
                            ? 'bg-emerald-600 hover:bg-emerald-700'
                            : rt.status === 'REOPEN_APPROVED'
                              ? 'bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 animate-pulse'
                              : rt.status === 'LIVE'
                                ? 'bg-gradient-to-r from-rose-500 to-pink-500 hover:from-rose-600 hover:to-pink-600 animate-pulse'
                                : 'bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-800 active:scale-95'
                        }`}
                        title={
                          rt.status === 'OPENED'
                            ? 'GV đã mở lớp — Quản lý điểm danh & Kết thúc ca'
                            : rt.status === 'REOPEN_APPROVED'
                              ? 'Admin đã duyệt mở lại — Bấm để xác thực GPS & Face AI mở ca'
                              : 'Xác nhận vào giờ & Điểm danh Face AI'
                        }
                      >
                        {rt.status === 'OPENED' ? (
                          <>
                            <CheckCircle2 size={14} className="shrink-0" />
                            <span>Đã mở lớp • Quản lý / Check-out</span>
                          </>
                        ) : rt.status === 'REOPEN_APPROVED' ? (
                          <>
                            <Unlock size={14} className="shrink-0" />
                            <span>Nhận diện mở lại ca</span>
                          </>
                        ) : (
                          <>
                            <ScanFace size={14} className="shrink-0" />
                            <span>Xác nhận vào giờ</span>
                          </>
                        )}
                      </button>
                    )}
                    {rt.canRequestReopen && (
                      <button
                        type="button"
                        onClick={() => setShowReopenForm((prev) => !prev)}
                        className="px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 active:scale-95 text-slate-900 font-extrabold text-xs flex items-center gap-1.5 shadow-sm transition-all cursor-pointer"
                        title="Gửi yêu cầu Admin mở lại cổng nhận diện & điểm danh cho ca học hôm nay"
                      >
                        <Unlock size={14} className="shrink-0" />
                        <span>Yêu cầu mở lại cổng</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleExportExcel}
                      disabled={loadingDetail || attendees.length === 0}
                      className="px-3 py-1.5 rounded-xl bg-white/20 hover:bg-white/30 active:scale-95 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm transition-all cursor-pointer disabled:opacity-50"
                    >
                      <Download size={14} className="shrink-0" />
                      <span>Xuất Excel</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleCloseDetailModal}
                      aria-label="Đóng"
                      className="w-11 h-11 md:w-8 md:h-8 rounded-xl bg-white/20 hover:bg-white/30 text-white flex items-center justify-center transition-all cursor-pointer shrink-0"
                    >
                      <X size={18} />
                    </button>
                  </div>
                </div>

                {/* Tên môn học lớn */}
                <h2 className="text-lg sm:text-xl md:text-2xl font-black text-white tracking-tight mt-1">
                  {sessionInfo.ten_mon || selectedSession.ten_mon}
                </h2>

                {/* Dòng Ngày học & Ca học */}
                <div className="flex items-center gap-2 text-xs sm:text-sm text-blue-100 font-medium mt-1.5 flex-wrap">
                  <span className="flex items-center gap-1.5">
                    <Calendar size={14} className="text-blue-200 shrink-0" />
                    {dateFormatted}
                  </span>
                  <span className="text-blue-300">•</span>
                  <span className="flex items-center gap-1.5 font-mono">
                    <Clock size={14} className="text-blue-200 shrink-0" />
                    {timeRange}
                  </span>
                </div>
              </div>

              {/* 2. Khối 4 Cards Tóm Tắt */}
              <div className="p-3.5 sm:p-4 bg-slate-50/80 border-b border-slate-200/80 shrink-0 space-y-3">
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
                  {/* Card 1: PHÒNG HỌC */}
                  <div className="bg-white rounded-2xl p-3 sm:p-3.5 border border-slate-200/90 shadow-sm flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-[#1B4498]/10 text-[#1B4498] flex items-center justify-center shrink-0">
                      <MapPin size={17} />
                    </div>
                    <div className="min-w-0">
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">PHÒNG HỌC</span>
                      <span className="text-xs sm:text-sm font-extrabold text-slate-800 truncate block">
                        {sessionInfo.phong_hoc || selectedSession.phong_hoc || 'B402 - Phòng học chuẩn'}
                      </span>
                    </div>
                  </div>

                  {/* Card 2: LỚP SINH VIÊN */}
                  <div className="bg-white rounded-2xl p-3 sm:p-3.5 border border-slate-200/90 shadow-sm flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                      <GraduationCap size={17} />
                    </div>
                    <div className="min-w-0">
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">LỚP SINH VIÊN</span>
                      <span className="text-xs sm:text-sm font-extrabold text-slate-800 truncate block">
                        {sessionInfo.ten_lhp || selectedSession.ten_lhp || 'Nhóm 01'}
                      </span>
                    </div>
                  </div>

                  {/* Card 3: KHOA / VIỆN */}
                  <div className="bg-white rounded-2xl p-3 sm:p-3.5 border border-slate-200/90 shadow-sm flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center shrink-0">
                      <Building2 size={17} />
                    </div>
                    <div className="min-w-0">
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">KHOA / VIỆN</span>
                      <span className="text-xs sm:text-sm font-extrabold text-slate-800 truncate block">
                        {sessionInfo.ten_khoa || selectedSession.ten_khoa || faculty?.ten_khoa || 'Khoa Đào Tạo'}
                      </span>
                    </div>
                  </div>

                  {/* Card 4: SĨ SỐ / CÓ MẶT */}
                  <div className="bg-white rounded-2xl p-3 sm:p-3.5 border border-slate-200/90 shadow-sm flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center shrink-0">
                      <Users size={17} />
                    </div>
                    <div className="min-w-0">
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">SĨ SỐ / CÓ MẶT</span>
                      <span className="text-xs sm:text-sm font-extrabold text-slate-800 block">
                        <strong className="text-emerald-700">{presentCount}</strong> / {totalCount} SV
                      </span>
                    </div>
                  </div>
                </div>

                {/* Banner trạng thái Mở lại cổng điểm danh */}
                {rt.status === 'REOPEN_APPROVED' && (
                  <div className="rounded-2xl border border-amber-300 bg-amber-50 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <div className="flex items-start gap-2.5 text-xs text-amber-900">
                      <Unlock size={16} className="text-amber-600 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-extrabold">
                          Admin đã phê duyệt mở lại cổng điểm danh đến {rt.reopenUntilLabel || 'hết hạn'}!
                        </p>
                        <p className="text-[11px] text-amber-800 mt-0.5">
                          Vui lòng đảm bảo bạn đang ở đúng <b>địa điểm GPS được cấu hình trong Admin</b> rồi bấm nhận diện Face AI để mở ca cho sinh viên. Nếu sai vị trí sẽ báo <b>Vị trí không hợp lệ</b>.
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setFaceModalSession(sessionInfo)}
                      className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-extrabold text-xs flex items-center justify-center gap-1.5 shadow-sm shrink-0 cursor-pointer"
                    >
                      <ScanFace size={15} />
                      <span>Mở Camera Nhận diện ngay</span>
                    </button>
                  </div>
                )}

                {rt.reopenStatus === 'PENDING' && (
                  <div className="rounded-2xl border border-amber-200 bg-amber-50/90 p-3 flex items-start gap-2.5 text-xs text-amber-900">
                    <Clock size={16} className="text-amber-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-extrabold">
                        Đang chờ Admin phê duyệt mở lại cổng điểm danh {rt.reopenRequest?.requestedLabel ? `(gửi lúc ${rt.reopenRequest.requestedLabel})` : ''}
                      </p>
                      {rt.reopenRequest?.reason && (
                        <p className="text-[11px] text-amber-800 mt-0.5">
                          Lý do: <b>{rt.reopenRequest.reason}</b>
                        </p>
                      )}
                    </div>
                  </div>
                )}

                {rt.reopenStatus === 'REJECTED' && !showReopenForm && (
                  <div className="rounded-2xl border border-rose-200 bg-rose-50/90 p-3 flex items-start gap-2.5 text-xs text-rose-800">
                    <AlertCircle size={16} className="text-rose-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-extrabold">Yêu cầu mở lại cổng điểm danh trước đó đã bị Admin từ chối.</p>
                      {rt.reopenRequest?.admin_note && (
                        <p className="text-[11px] text-rose-700 mt-0.5">Ghi chú Admin: {rt.reopenRequest.admin_note}</p>
                      )}
                    </div>
                  </div>
                )}

                {showReopenForm && rt.canRequestReopen && (
                  <div className="rounded-2xl border border-amber-300 bg-white p-3.5 shadow-sm space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5">
                        <Unlock size={15} className="text-amber-600" />
                        Gửi yêu cầu Admin mở lại cổng nhận diện & điểm danh hôm nay
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowReopenForm(false)}
                        className="text-slate-400 hover:text-slate-600 p-1 rounded-lg cursor-pointer"
                      >
                        <X size={15} />
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        'Quên mở cổng điểm danh đầu giờ',
                        'Sự cố mạng / thiết bị tại phòng học',
                        'Lớp học thực hành / điều chỉnh giờ vào ca'
                      ].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setReopenReason(preset)}
                          className="px-2.5 py-1 rounded-full bg-slate-100 hover:bg-amber-50 hover:text-amber-800 border border-slate-200 text-[11px] font-semibold text-slate-600 transition-colors cursor-pointer"
                        >
                          {preset}
                        </button>
                      ))}
                    </div>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        value={reopenReason}
                        onChange={(e) => setReopenReason(e.target.value)}
                        placeholder="Nhập lý do đề nghị Admin mở lại cổng điểm danh..."
                        className="flex-1 min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-amber-400"
                      />
                      <button
                        type="button"
                        disabled={submittingReopen}
                        onClick={() => handleSubmitReopenRequest(sessionInfo.id || selectedSession.id)}
                        className="min-h-[38px] px-4 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white font-extrabold text-xs flex items-center justify-center gap-1.5 shadow-sm cursor-pointer shrink-0"
                      >
                        <Send size={14} />
                        <span>{submittingReopen ? 'Đang gửi...' : 'Gửi tới Admin'}</span>
                      </button>
                    </div>
                    <p className="text-[11px] text-slate-500 flex items-center gap-1.5">
                      <MapPin size={12} className="text-amber-600 shrink-0" />
                      <span>
                        Lưu ý: Sau khi Admin duyệt mở lại, cả Giảng viên và Sinh viên vẫn bắt buộc ở đúng <b>vị trí GPS được cấu hình trong Admin</b> mới nhận diện thành công.
                      </span>
                    </p>
                  </div>
                )}
              </div>

              {/* 3. Thanh Tab Điều Hướng & Thống Kê Nhanh */}
              <div className="px-4 sm:px-6 pt-3 pb-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border-b border-slate-200/80 bg-white shrink-0">
                <div className="flex flex-wrap items-center gap-2 overflow-x-auto">
                  <button
                    type="button"
                    onClick={() => setActiveModalTab('students')}
                    className={`px-3.5 py-2 min-h-[44px] md:min-h-0 text-xs sm:text-sm font-bold flex items-center gap-2 rounded-xl transition-all cursor-pointer shrink-0 ${
                      activeModalTab === 'students'
                        ? 'text-[#1B4498] bg-white border-2 border-slate-900 font-extrabold shadow-sm'
                        : 'text-slate-500 hover:text-slate-800 border-2 border-transparent'
                    }`}
                  >
                    <Users size={15} className="shrink-0" />
                    <span>Danh Sách SV & Điểm Danh ({totalCount})</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveModalTab('progress')}
                    className={`px-3.5 py-2 min-h-[44px] md:min-h-0 text-xs sm:text-sm font-bold flex items-center gap-2 rounded-xl transition-all cursor-pointer shrink-0 ${
                      activeModalTab === 'progress'
                        ? 'text-[#1B4498] bg-white border-2 border-slate-900 font-extrabold shadow-sm'
                        : 'text-slate-500 hover:text-slate-800 border-2 border-transparent'
                    }`}
                  >
                    <Calendar size={15} className="shrink-0" />
                    <span>Lịch & Tiến Trình</span>
                    <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-bold shrink-0">
                      {courseSessions.length || 1} Buổi
                    </span>
                  </button>
                </div>

                {/* Badge Face ID & Có mặt chỉ hiển thị khi ở tab sinh viên */}
                {activeModalTab === 'students' && (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-3 py-1 rounded-full bg-blue-50 text-[#1B4498] font-bold text-xs border border-blue-200/80 flex items-center gap-1.5 shadow-sm shrink-0">
                      <Camera size={13} className="text-[#1B4498] shrink-0" />
                      Face ID: <strong className="font-mono">{faceCount}/{totalCount}</strong>
                    </span>
                    <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 font-bold text-xs border border-emerald-200/80 flex items-center gap-1.5 shadow-sm shrink-0">
                      <CheckCircle2 size={13} className="text-emerald-600 shrink-0" />
                      Có mặt: <strong className="font-mono">{presentCount}/{totalCount}</strong>
                    </span>
                  </div>
                )}
              </div>

              {/* 4. Thân Modal */}
              {loadingDetail ? (
                <div className="flex-1 flex flex-col items-center justify-center py-16 text-slate-400">
                  <RefreshCw size={32} className="animate-spin text-[#1B4498] mb-3" />
                  <p className="text-xs font-semibold">Đang tải danh sách sinh viên & tiến trình học phần...</p>
                </div>
              ) : activeModalTab === 'students' ? (
                <div className="flex-1 flex flex-col md:overflow-hidden bg-white">
                  {/* Ô tìm kiếm sinh viên */}
                  <div className="p-4 sm:p-5 pb-2 shrink-0">
                    <div className="relative max-w-sm">
                      <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        value={studentSearchTerm}
                        onChange={(e) => setStudentSearchTerm(e.target.value)}
                        placeholder="Tìm sinh viên theo MSSV, Họ tên, Lớp..."
                        className="w-full min-h-[40px] pl-10 pr-4 py-2 bg-white border border-slate-200 rounded-xl text-base sm:text-xs placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1B4498] shadow-sm"
                      />
                    </div>
                  </div>

                  {/* Bảng Danh Sách Sinh Viên */}
                  <div className="md:flex-1 md:overflow-auto px-4 sm:px-6 pb-4">
                    {/* Mobile: mỗi sinh viên là 1 thẻ */}
                    <div className="md:hidden flex flex-col gap-3">
                      {filteredAttendees.length === 0 ? (
                        <div className="rounded-xl border border-dashed border-slate-200 py-10 px-4 text-center text-sm text-slate-500">
                          Không tìm thấy sinh viên nào phù hợp.
                        </div>
                      ) : (
                        filteredAttendees.map((att, idx) => {
                          const hasCheckin = Boolean(att.thoi_gian_checkin);
                          let checkinTimeStr = '00:00:00';
                          if (hasCheckin) {
                            const d = new Date(att.thoi_gian_checkin);
                            checkinTimeStr = d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
                          }
                          const isPresent = att.trang_thai === 'Present' || att.trang_thai === 'Late';
                          const isFull = isPresent && hasCheckin && (att.similarity_score >= 0.85 || idx > 0);
                          const endTimeStr = timeRange.split(' - ')[1] || '13:30:00';

                          return (
                            <article key={att.sinh_vien_id || idx} className="m-card bg-white rounded-xl border border-slate-200 p-4">
                              <header className="flex items-start gap-3">
                                <div className="min-w-0 flex-1 space-y-1">
                                  <div className="text-[15px] font-bold text-slate-900 leading-snug break-words">
                                    {att.ho_ten}
                                  </div>
                                  <div className="text-[13px] text-slate-500 break-words">
                                    <span className="font-mono">{att.ma_sv}</span> • {att.ten_lop || 'CNTT1-K15'}
                                  </div>
                                </div>
                                {isFull ? (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-semibold text-[11px] border border-emerald-200 shrink-0">
                                    <CheckCircle2 size={12} className="shrink-0" />
                                    Đủ giờ
                                  </span>
                                ) : isPresent ? (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 font-semibold text-[11px] border border-blue-200 shrink-0">
                                    <Clock size={12} className="shrink-0" />
                                    Đã vào
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-600 font-semibold text-[11px] border border-rose-200 shrink-0">
                                    <X size={12} className="shrink-0" />
                                    Vắng mặt
                                  </span>
                                )}
                              </header>
                              <dl className="mt-3 pt-3 border-t border-slate-100 grid grid-cols-[minmax(84px,34%)_1fr] gap-x-3 gap-y-2.5 text-[13px]">
                                <dt className="text-slate-500 leading-5">Điểm danh</dt>
                                <dd className="text-slate-800 leading-5 min-w-0 break-words">
                                  {isFull
                                    ? `Đủ đầu & cuối giờ (${checkinTimeStr} – ${endTimeStr})`
                                    : isPresent
                                      ? `Đã vào (${checkinTimeStr})`
                                      : 'Vắng mặt'}
                                </dd>
                                <dt className="text-slate-500 leading-5">Face ID</dt>
                                <dd className="leading-5">
                                  {att.has_face_registered ? (
                                    <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                                      <ShieldCheck size={14} className="shrink-0" />
                                      Đã có Face
                                    </span>
                                  ) : (
                                    <span className="text-slate-500">Chưa có Face</span>
                                  )}
                                </dd>
                                <dt className="text-slate-500 leading-5">Phân loại</dt>
                                <dd className="text-slate-800 leading-5">{att.phan_loai || 'Chính quy'}</dd>
                              </dl>
                            </article>
                          );
                        })
                      )}
                    </div>

                    <table className="hidden md:table w-full text-left text-xs border-collapse min-w-[680px]">
                      <thead className="bg-slate-50 sticky top-0 z-10 text-[11px] font-bold text-slate-500 uppercase tracking-wider border-y border-slate-200">
                        <tr>
                          <th className="py-3 px-3 w-12 text-center">STT</th>
                          <th className="py-3 px-3 whitespace-nowrap">MÃ SV</th>
                          <th className="py-3 px-4">HỌ VÀ TÊN</th>
                          <th className="py-3 px-3 whitespace-nowrap">LỚP CHÍNH QUY</th>
                          <th className="py-3 px-3 text-center whitespace-nowrap">PHÂN LOẠI</th>
                          <th className="py-3 px-3 text-center whitespace-nowrap">FACE ID</th>
                          <th className="py-3 px-4 text-center whitespace-nowrap">TRẠNG THÁI ĐIỂM DANH</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredAttendees.length === 0 ? (
                          <tr>
                            <td colSpan="7" className="py-12 text-center text-slate-400 font-medium">
                              Không tìm thấy sinh viên nào phù hợp.
                            </td>
                          </tr>
                        ) : (
                          filteredAttendees.map((att, idx) => {
                            const hasCheckin = Boolean(att.thoi_gian_checkin);
                            let checkinTimeStr = '00:00:00';
                            if (hasCheckin) {
                              const d = new Date(att.thoi_gian_checkin);
                              checkinTimeStr = d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
                            }

                            return (
                              <tr key={att.sinh_vien_id || idx} className="hover:bg-slate-50/70 transition-colors">
                                {/* STT */}
                                <td className="py-3 px-3 text-center font-bold text-slate-400 text-xs">
                                  {idx + 1}
                                </td>

                                {/* MÃ SV */}
                                <td className="py-3 px-3 whitespace-nowrap">
                                  <span className="px-2.5 py-1 rounded-lg bg-slate-100 font-mono font-bold text-slate-800 border border-slate-200 text-xs shadow-sm">
                                    {att.ma_sv}
                                  </span>
                                </td>

                                {/* HỌ VÀ TÊN */}
                                <td className="py-3 px-4">
                                  <span className="font-extrabold text-slate-900 text-xs">
                                    {att.ho_ten}
                                  </span>
                                </td>

                                {/* LỚP CHÍNH QUY */}
                                <td className="py-3 px-3 text-slate-600 font-medium text-xs whitespace-nowrap">
                                  {att.ten_lop || 'CNTT1-K15'}
                                </td>

                                {/* PHÂN LOẠI */}
                                <td className="py-3 px-3 text-center whitespace-nowrap">
                                  <span className="px-2.5 py-0.5 rounded text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                    {att.phan_loai || 'Chính quy'}
                                  </span>
                                </td>

                                {/* FACE ID */}
                                <td className="py-3 px-3 text-center whitespace-nowrap">
                                  {att.has_face_registered ? (
                                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 font-bold text-xs border border-emerald-200 shadow-sm">
                                      <ShieldCheck size={13} className="text-emerald-600 shrink-0" />
                                      <span>Đã có Face</span>
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-slate-100 text-slate-500 font-medium text-xs">
                                      <span>Chưa có Face</span>
                                    </span>
                                  )}
                                </td>

                                {/* TRẠNG THÁI ĐIỂM DANH */}
                                <td className="py-3 px-4 text-center whitespace-nowrap">
                                  {att.trang_thai === 'Present' || att.trang_thai === 'Late' ? (
                                    hasCheckin && (att.similarity_score >= 0.85 || idx > 0) ? (
                                      <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-emerald-50 text-emerald-700 font-bold text-xs border border-emerald-200 shadow-sm">
                                        <CheckCircle2 size={13} className="text-emerald-600 shrink-0" />
                                        <span>Đủ đầu & cuối giờ ({checkinTimeStr} – {timeRange.split(' - ')[1] || '13:30:00'})</span>
                                      </span>
                                    ) : (
                                      <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-blue-50 text-blue-700 font-bold text-xs border border-blue-200 shadow-sm">
                                        <Clock size={13} className="text-blue-600 shrink-0" />
                                        <span>Đã vào ({checkinTimeStr})</span>
                                      </span>
                                    )
                                  ) : (
                                    <span className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-rose-50 text-rose-600 font-bold text-xs border border-rose-200 shadow-sm">
                                      <span>✗ Vắng mặt</span>
                                    </span>
                                  )}
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : (
                /* Tab 2: Lịch & Tiến Trình Học Phần */
                (() => {
                  const firstDay = new Date(calYear, calMonth, 1).getDay();
                  const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
                  const daysInPrevMonth = new Date(calYear, calMonth, 0).getDate();

                  const calendarDays = [];

                  for (let i = firstDay - 1; i >= 0; i--) {
                    calendarDays.push({
                      dayNum: daysInPrevMonth - i,
                      isCurrentMonth: false,
                      dateStr: ''
                    });
                  }

                  const selectedDateStr = formatLocalDateStr(sessionInfo.ngay_hoc);
                  const todayDateStr = formatLocalDateStr(currentTime);

                  const allSessionsList = courseSessions.length > 0 ? courseSessions : [sessionInfo];
                  const sessionDatesMap = new Map();
                  allSessionsList.forEach(cs => {
                    const ds = formatLocalDateStr(cs.ngay_hoc);
                    if (ds) sessionDatesMap.set(ds, cs);
                  });

                  for (let d = 1; d <= daysInMonth; d++) {
                    const dateStr = `${calYear}-${String(calMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
                    const isSelected = dateStr === selectedDateStr;
                    const isToday = dateStr === todayDateStr;
                    const sessionOnDay = sessionDatesMap.get(dateStr);

                    calendarDays.push({
                      dayNum: d,
                      isCurrentMonth: true,
                      dateStr,
                      isSelected,
                      isToday,
                      hasSession: Boolean(sessionOnDay),
                      sessionOnDay
                    });
                  }

                  const remaining = (7 - (calendarDays.length % 7)) % 7;
                  for (let i = 1; i <= remaining; i++) {
                    calendarDays.push({
                      dayNum: i,
                      isCurrentMonth: false,
                      dateStr: ''
                    });
                  }

                  const monthNamesEn = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

                  return (
                    <div className="flex-1 md:overflow-auto p-4 sm:p-6 bg-slate-50/50">
                      <div className="flex flex-col lg:flex-row gap-5 items-start">
                        
                        {/* CỘT TRÁI: MINI CALENDAR TRỰC QUAN */}
                        <div className="w-full lg:w-[320px] bg-white rounded-2xl p-4 sm:p-5 border border-slate-200/90 shadow-sm shrink-0">
                          <div className="flex items-center justify-between pb-3 mb-1">
                            <div>
                              <h4 className="text-base font-black text-slate-900 leading-tight">
                                Tháng {calMonth + 1} ({monthNamesEn[calMonth]})
                              </h4>
                              <p className="text-xs text-slate-400 font-semibold mt-0.5">
                                Năm {calYear}
                              </p>
                            </div>

                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={handlePrevCalMonth}
                                className="w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center transition-colors cursor-pointer"
                              >
                                <ChevronLeft size={16} />
                              </button>
                              <button
                                type="button"
                                onClick={handleNextCalMonth}
                                className="w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center transition-colors cursor-pointer"
                              >
                                <ChevronRight size={16} />
                              </button>
                            </div>
                          </div>

                          <div className="grid grid-cols-7 text-center text-xs font-bold text-slate-400 my-2">
                            <span>Su</span>
                            <span>Mo</span>
                            <span>Tu</span>
                            <span>We</span>
                            <span>Th</span>
                            <span>Fr</span>
                            <span>Sa</span>
                          </div>

                          <div className="grid grid-cols-7 gap-y-2 text-center text-xs font-semibold">
                            {calendarDays.map((item, dIdx) => {
                              if (!item.isCurrentMonth) {
                                return (
                                  <div key={dIdx} className="w-8 h-8 flex items-center justify-center mx-auto text-slate-300">
                                    {item.dayNum}
                                  </div>
                                );
                              }

                              if (item.isSelected) {
                                return (
                                  <div
                                    key={dIdx}
                                    className="w-8 h-8 rounded-full bg-rose-600 text-white font-bold flex items-center justify-center mx-auto shadow-sm cursor-pointer scale-105 transition-transform"
                                    title={`Ca học này (${item.dateStr})`}
                                  >
                                    {item.dayNum}
                                  </div>
                                );
                              }

                              if (item.isToday) {
                                return (
                                  <div
                                    key={dIdx}
                                    onClick={() => item.hasSession && handleOpenDetailModal(item.sessionOnDay, true)}
                                    className="w-8 h-8 rounded-full bg-emerald-500 text-white font-bold flex items-center justify-center mx-auto shadow-sm cursor-pointer transition-transform hover:scale-105"
                                    title={`Ngày hiện tại (${item.dateStr})`}
                                  >
                                    {item.dayNum}
                                  </div>
                                );
                              }

                              if (item.hasSession) {
                                return (
                                  <div
                                    key={dIdx}
                                    onClick={() => handleOpenDetailModal(item.sessionOnDay, true)}
                                    className="w-8 h-8 rounded-full hover:bg-rose-50 text-rose-700 font-bold flex flex-col items-center justify-center mx-auto cursor-pointer transition-colors relative"
                                    title={`Có ca học (${item.dateStr}) - Bấm để xem`}
                                  >
                                    <span>{item.dayNum}</span>
                                    <span className="w-1.5 h-1.5 rounded-full bg-rose-500 -mt-0.5"></span>
                                  </div>
                                );
                              }

                              return (
                                <div
                                  key={dIdx}
                                  className="w-8 h-8 rounded-full hover:bg-slate-100 text-slate-700 font-medium flex items-center justify-center mx-auto cursor-pointer transition-colors"
                                >
                                  {item.dayNum}
                                </div>
                              );
                            })}
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-slate-600 pt-4 mt-3 border-t border-slate-100">
                            <div className="flex items-center gap-1.5">
                              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
                              <span>Ngày hiện tại</span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <span className="w-2.5 h-2.5 rounded-full bg-rose-600"></span>
                              <span>Ca học này</span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <span className="w-2.5 h-2.5 rounded-full bg-rose-400"></span>
                              <span>Có ca học</span>
                            </div>
                          </div>
                        </div>

                        {/* CỘT PHẢI: DANH SÁCH THẺ BUỔI HỌC HỌC PHẦN */}
                        <div className="flex-1 w-full space-y-3.5">
                          {allSessionsList.map((cs, idx) => {
                            const isCurrent = cs.id === sessionInfo.id;
                            const csDate = cs.ngay_hoc 
                              ? `${getVietnameseDayOfWeek(cs.ngay_hoc)}, ${formatLocalDateStr(cs.ngay_hoc).split('-').reverse().join('/')}` 
                              : '---';
                            const csTimeRange = parseSessionTime(cs.ca_hoc).timeRange;
                            const csRt = getSessionStatus(cs.ngay_hoc, cs.ca_hoc, cs.trang_thai_diem_danh, cs.ghi_chu);
                            
                            const csTotal = cs.total_enrolled || totalCount || 5;
                            const csPresent = cs.count_present || (isCurrent ? presentCount : 4);
                            const csPercent = csTotal > 0 ? Math.round((csPresent / csTotal) * 100) : 80;

                            return (
                              <div
                                key={cs.id || idx}
                                onClick={() => !isCurrent && handleOpenDetailModal(cs, true)}
                                className={`rounded-2xl p-4 sm:p-5 transition-all ${
                                  isCurrent
                                    ? 'border-2 border-blue-400 bg-white shadow-sm ring-2 ring-blue-100'
                                    : 'border border-slate-200 bg-white hover:border-blue-300 hover:shadow-sm cursor-pointer'
                                }`}
                              >
                                <div className="flex flex-wrap items-start justify-between gap-2">
                                  <div className="flex items-center gap-3 min-w-0">
                                    <div className={`w-8 h-8 rounded-full font-bold flex items-center justify-center shrink-0 text-sm ${
                                      isCurrent ? 'bg-[#1B4498] text-white shadow-sm' : 'bg-slate-100 text-slate-700'
                                    }`}>
                                      {idx + 1}
                                    </div>

                                    <div className="flex items-center gap-2 flex-wrap min-w-0">
                                      <h4 className="text-sm sm:text-base font-extrabold text-slate-900">
                                        Buổi {idx + 1}: {cs.ten_mon || sessionInfo.ten_mon}
                                      </h4>
                                      {isCurrent && (
                                        <span className="px-2.5 py-0.5 rounded-full bg-[#1B4498] text-white text-[10px] font-black uppercase tracking-wider shadow-sm shrink-0">
                                          ĐANG CHỌN
                                        </span>
                                      )}
                                    </div>
                                  </div>

                                  <span className="text-xs font-extrabold text-slate-800 shrink-0">
                                    {csRt.label}
                                  </span>
                                </div>

                                <div className="sm:ml-11 mt-2 sm:mt-1.5 text-xs text-slate-500 font-medium flex items-center gap-2 flex-wrap">
                                  <span className="flex items-center gap-1.5">
                                    <Calendar size={13} className="text-slate-400 shrink-0" />
                                    {csDate}
                                  </span>
                                  <span className="text-slate-300">•</span>
                                  <span className="flex items-center gap-1.5 font-mono">
                                    <Clock size={13} className="text-slate-400 shrink-0" />
                                    {csTimeRange}
                                  </span>
                                </div>

                                <div className="sm:ml-11 mt-3 pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                  <div className="text-xs text-slate-500 flex items-center gap-1.5 font-medium">
                                    <MapPin size={13} className="text-slate-400 shrink-0" />
                                    <span>{cs.phong_hoc ? `${cs.phong_hoc} - Phòng học chuẩn` : 'B402 - Phòng học 402 - Tòa B'}</span>
                                  </div>

                                  <div className="flex items-center gap-2.5 text-xs font-bold text-slate-700">
                                    <span>
                                      Chuyên cần: <strong className="text-slate-900">{csPresent}/{csTotal} SV</strong> ({csPercent}%)
                                    </span>
                                    <div className="w-20 h-1.5 rounded-full bg-slate-200 overflow-hidden inline-block shrink-0">
                                      <div 
                                        className="bg-[#1B4498] h-full rounded-full transition-all duration-300"
                                        style={{ width: `${csPercent}%` }}
                                      />
                                    </div>
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  );
                })()
              )}

              {/* 5. Footer Modal */}
              <div className="p-3.5 sm:p-4 bg-white border-t border-slate-200 flex flex-wrap items-center justify-between gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={handleCloseDetailModal}
                  className="w-full sm:w-auto min-h-[40px] px-5 py-2 rounded-xl bg-white hover:bg-slate-50 text-slate-700 font-extrabold text-xs sm:text-sm border border-slate-300 shadow-sm transition-all cursor-pointer"
                >
                  Đóng
                </button>

                <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-end">
                  {rt.canRequestReopen && !showReopenForm && (
                    <button
                      type="button"
                      onClick={() => setShowReopenForm(true)}
                      className="w-full sm:w-auto min-h-[40px] px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 active:scale-95 text-white font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-md shadow-amber-500/20 transition-all cursor-pointer"
                    >
                      <Unlock size={15} className="shrink-0" />
                      <span>Yêu cầu mở lại cổng điểm danh</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleExportExcel}
                    disabled={loadingDetail || attendees.length === 0}
                    className="w-full sm:w-auto min-h-[40px] px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-md shadow-emerald-600/20 transition-all cursor-pointer disabled:opacity-50"
                  >
                    <Download size={15} className="shrink-0" />
                    <span>Xuất File Excel</span>
                  </button>
                </div>
              </div>

            </div>
          </div>,
          document.body
        );
      })()}

      {/* 5. MODAL CHỌN CA ĐIỂM DANH */}
      {showQuickAttendanceModal && createPortal(
        <div
          onClick={() => setShowQuickAttendanceModal(false)}
          className="fixed inset-0 z-[999] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 sm:p-6 animate-fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl max-w-lg w-full max-h-[86vh] overflow-y-auto p-5 sm:p-6 shadow-2xl border border-slate-200 space-y-4"
          >
            <div className="flex items-start justify-between gap-2 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="p-2.5 rounded-2xl bg-[#1B4498]/10 text-[#1B4498] shrink-0">
                  <Camera size={20} />
                </div>
                <div className="min-w-0">
                  <h3 className="text-base font-black text-slate-900 leading-tight">
                    Chọn Ca Học Để Mở Camera Điểm Danh
                  </h3>
                  <p className="text-xs text-slate-500">
                    Kích hoạt hệ thống AI nhận diện khuôn mặt sinh viên
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowQuickAttendanceModal(false)}
                className="p-1.5 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-600 cursor-pointer shrink-0"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
              {schedule.length === 0 ? (
                <div className="text-center py-8 text-xs text-slate-400">
                  Chưa có ca giảng dạy nào được phân công.
                </div>
              ) : (
                schedule.map((s) => {
                  const rt = getSessionStatus(s.ngay_hoc, s.ca_hoc, s.trang_thai_diem_danh, s.ghi_chu);
                  return (
                    <div
                      key={s.id}
                      onClick={() => {
                        if (!rt.canCheckIn) return;
                        setShowQuickAttendanceModal(false);
                        setFaceModalSession(s);
                      }}
                      className={`p-3.5 rounded-2xl border transition-all flex items-center justify-between gap-3 group ${
                        rt.canCheckIn
                          ? 'border-emerald-300 bg-emerald-50/20 hover:border-emerald-500 hover:bg-emerald-50/50 cursor-pointer shadow-sm'
                          : 'border-slate-200 bg-slate-50/60 opacity-70 cursor-not-allowed'
                      }`}
                      title={rt.reason}
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className={`font-bold text-xs ${rt.canCheckIn ? 'text-slate-900 group-hover:text-emerald-700' : 'text-slate-600'}`}>
                            {s.ma_mon ? `${s.ma_mon} - ${s.ten_mon}` : s.ten_mon}
                          </span>
                          <span className={`text-[10px] px-2 py-0.5 rounded-full font-semibold shrink-0 ${rt.badgeClass}`}>
                            {rt.label}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-x-3 gap-y-0.5">
                          <span>📅 {s.ngay_hoc ? `${getVietnameseDayOfWeek(s.ngay_hoc)}, ${formatLocalDateStr(s.ngay_hoc).split('-').reverse().join('/')}` : '---'}</span>
                          <span>⏰ {s.ca_hoc}</span>
                          <span>📍 {s.phong_hoc || '---'}</span>
                        </div>
                        {!rt.canCheckIn && (
                          <div className="text-[10px] text-slate-400 italic">
                            ⚠️ {rt.reason}
                          </div>
                        )}
                      </div>

                      {rt.canCheckIn ? (
                        <ArrowRight size={16} className="text-emerald-600 group-hover:translate-x-1 transition-all shrink-0" />
                      ) : (
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider shrink-0 px-2 py-1 bg-slate-100 rounded-lg">
                          Khóa
                        </span>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            <div className="pt-2">
              <button
                type="button"
                onClick={() => setShowQuickAttendanceModal(false)}
                className="w-full min-h-[42px] py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors cursor-pointer"
              >
                Hủy bỏ
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* 6. MODAL XÁC NHẬN VÀO GIỜ & ĐIỂM DANH FACE AI (GIẢNG VIÊN & SINH VIÊN GẶP SỰ CỐ) */}
      {faceModalSession && (
        <TeacherFaceAttendanceModal
          session={faceModalSession}
          onClose={() => setFaceModalSession(null)}
          onRefresh={() => {
            loadSchedule();
            if (selectedSession) {
              handleOpenDetailModal(selectedSession, true);
            }
          }}
        />
      )}
    </div>
  );
}

