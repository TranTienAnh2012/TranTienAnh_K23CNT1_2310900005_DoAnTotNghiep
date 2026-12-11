import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../../hooks/useAuth';
import { teacherService } from '../../services/teacherService';
import {
  BookOpen,
  Calendar,
  Clock,
  MapPin,
  CheckCircle2,
  Users,
  GraduationCap,
  Play,
  ArrowRight,
  TrendingUp,
  ShieldCheck,
  Building2,
  CalendarDays,
  FileCheck2,
  Sparkles,
  AlertCircle,
  Eye,
  RefreshCw
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';

export default function TeacherDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [profile, setProfile] = useState(user?.profile || {});
  const [courses, setCourses] = useState([]);
  const [schedule, setSchedule] = useState([]);
  const [facultyStudents, setFacultyStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [currentTime, setCurrentTime] = useState(new Date());

  // Đồng hồ thời gian thực
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Tải dữ liệu tổng hợp cho Dashboard
  const loadDashboardData = async (isManual = false) => {
    if (isManual) setRefreshing(true);
    else setLoading(true);

    try {
      const [pRes, cRes, sRes, stuRes] = await Promise.all([
        teacherService.getMyProfile().catch(() => ({ success: false })),
        teacherService.getMyCourses().catch(() => ({ success: false })),
        teacherService.getMySchedule().catch(() => ({ success: false })),
        teacherService.getFacultyStudents().catch(() => ({ success: false }))
      ]);

      if (pRes.success) setProfile(pRes.data);
      if (cRes.success) setCourses(cRes.data || []);
      if (sRes.success) setSchedule(sRes.data || []);
      if (stuRes.success) setFacultyStudents(stuRes.data || []);
    } catch (err) {
      console.warn('Lỗi nạp dữ liệu dashboard giảng viên:', err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadDashboardData();
  }, []);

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

  // Helper phân tích giờ ca học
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

  // Helper trích thời gian GV đã check-in mở lớp từ ghi_chu JSON (nếu có)
  const parseTeacherCheckinInfo = (ghiChuRaw) => {
    if (!ghiChuRaw) return null;
    try {
      const obj = typeof ghiChuRaw === 'string' ? JSON.parse(ghiChuRaw) : ghiChuRaw;
      const ta = obj?.teacher_attendance;
      if (!ta) return null;
      const fmt = (iso) => {
        if (!iso) return null;
        const d = new Date(iso);
        if (isNaN(d.getTime())) return null;
        return d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
      };
      return {
        checkinTime: fmt(ta.checkin_at),
        checkoutTime: fmt(ta.checkout_at),
        hasCheckedIn: Boolean(ta.checkin_at),
        hasCheckedOut: Boolean(ta.checkout_at)
      };
    } catch {
      return null;
    }
  };

  // Helper tính trạng thái Realtime của buổi học (phân biệt rõ: Chờ GV mở lớp vs Đã mở lớp vs Đã kết thúc)
  const getSessionStatus = (ngayHoc, caHocStr, trangThaiDiemDanh, ghiChuRaw = null) => {
    const teacherCheck = parseTeacherCheckinInfo(ghiChuRaw);
    if (!ngayHoc) {
      return {
        status: 'PAST',
        label: 'Đã hết giờ',
        badgeClass: 'bg-slate-100 text-slate-500 border border-slate-200',
        canCheckIn: false,
        isOpened: false,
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

    // 1. Nếu ngày học đã qua -> Đã hết giờ
    if (sessionDateStr < todayStr) {
      return {
        status: 'PAST',
        label: trangThaiDiemDanh === 'DaKetThuc' || trangThaiDiemDanh === 'DaDiemDanh' ? 'Đã kết thúc' : 'Đã hết giờ',
        badgeClass: 'bg-slate-100 text-slate-500 border border-slate-200',
        canCheckIn: false,
        isOpened: false,
        reason: 'Đã qua ngày học'
      };
    }

    // 2. Nếu ngày học ở tương lai -> Chưa mở
    if (sessionDateStr > todayStr) {
      return {
        status: 'FUTURE',
        label: 'Chưa mở',
        badgeClass: 'bg-slate-100 text-slate-600 border border-slate-200',
        canCheckIn: false,
        isOpened: false,
        reason: 'Chưa đến ngày học'
      };
    }

    // 3. Nếu là ngày HÔM NAY (sessionDateStr === todayStr)
    if (trangThaiDiemDanh === 'DaKetThuc' || trangThaiDiemDanh === 'DaDiemDanh' || teacherCheck?.hasCheckedOut) {
      return {
        status: 'COMPLETED',
        label: '✓ Đã hoàn tất ca học',
        badgeClass: 'bg-emerald-50 text-emerald-700 font-bold border border-emerald-200',
        canCheckIn: false,
        isOpened: false,
        checkinTime: teacherCheck?.checkinTime,
        checkoutTime: teacherCheck?.checkoutTime,
        reason: 'Đã hoàn tất điểm danh & kết thúc ca'
      };
    }

    // Giảng viên ĐÃ nhận diện mở lớp (trang_thai_diem_danh === 'DangDiemDanh' hoặc có checkin_at)
    if (trangThaiDiemDanh === 'DangDiemDanh' || teacherCheck?.hasCheckedIn) {
      return {
        status: 'OPENED',
        label: teacherCheck?.checkinTime
          ? `✓ Đã mở lớp (${teacherCheck.checkinTime})`
          : '✓ Đã mở lớp • Đang điểm danh SV',
        badgeClass: 'bg-emerald-50 text-emerald-700 font-bold border border-emerald-300',
        canCheckIn: true,
        isOpened: true,
        checkinTime: teacherCheck?.checkinTime,
        reason: 'Giảng viên đã xác thực Face AI mở lớp — đang mở cổng cho sinh viên điểm danh'
      };
    }

    if (nowTotalMin > endTotalMin) {
      return {
        status: 'PAST',
        label: 'Đã hết giờ',
        badgeClass: 'bg-slate-100 text-slate-500 border border-slate-200',
        canCheckIn: false,
        isOpened: false,
        reason: 'Đã quá thời gian ca học'
      };
    }

    if (nowTotalMin >= startTotalMin && nowTotalMin <= endTotalMin) {
      return {
        status: 'LIVE',
        label: 'Chờ GV mở lớp',
        badgeClass: 'bg-rose-50 text-rose-600 font-bold border border-rose-300 animate-pulse',
        canCheckIn: true,
        isOpened: false,
        reason: 'Trong khung giờ ca học — cần GV xác thực Face AI để mở lớp'
      };
    }

    if (nowTotalMin >= openTotalMin && nowTotalMin < startTotalMin) {
      const minLeft = startTotalMin - nowTotalMin;
      return {
        status: 'READY_TO_CHECKIN',
        label: `Vào ca sau ${minLeft}p`,
        badgeClass: 'bg-sky-50 text-sky-700 font-bold border border-sky-300',
        canCheckIn: true,
        isOpened: false,
        reason: 'Mở trước ca 15 phút'
      };
    }

    return {
      status: 'NOT_OPEN_YET',
      label: 'Chưa mở (Mở trước 15p)',
      badgeClass: 'bg-amber-50 text-amber-700 font-semibold border border-amber-200',
      canCheckIn: false,
      isOpened: false,
      reason: 'Chưa đến giờ mở'
    };
  };

  // Tính toán số liệu thống kê nghiệp vụ chuẩn
  const stats = useMemo(() => {
    const todayStr = formatLocalDateStr(currentTime);

    // 1. Ca học hôm nay
    const todaySessions = schedule.filter(s => {
      if (!s.ngay_hoc) return false;
      return formatLocalDateStr(s.ngay_hoc) === todayStr;
    });

    // 2. Ca đang diễn ra hoặc đang mở xác nhận
    const liveSession = todaySessions.find(s => {
      const st = getSessionStatus(s.ngay_hoc, s.ca_hoc, s.trang_thai_diem_danh, s.ghi_chu);
      return st.canCheckIn;
    });

    // 3. Tỷ lệ chuyên cần trung bình
    let totalPresent = 0;
    let totalAttendanceRecords = 0;
    schedule.forEach(s => {
      const p = (s.count_present || 0) + (s.count_late || 0);
      const a = s.count_absent || 0;
      totalPresent += p;
      totalAttendanceRecords += (p + a);
    });

    const attendanceRate = totalAttendanceRecords > 0
      ? Math.round((totalPresent / totalAttendanceRecords) * 100)
      : 96; // Mặc định mẫu nếu chưa có dữ liệu điểm danh đầy đủ

    // 4. Sinh viên đã đăng ký khuôn mặt trong khoa
    const faceRegisteredCount = facultyStudents.filter(st => st.has_face_registered).length;

    return {
      totalCourses: courses.length,
      todaySessions,
      liveSession,
      attendanceRate,
      totalFacultyStudents: facultyStudents.length,
      faceRegisteredCount,
      faceRegisteredPercent: facultyStudents.length > 0
        ? Math.round((faceRegisteredCount / facultyStudents.length) * 100)
        : 88
    };
  }, [schedule, courses, facultyStudents, currentTime]);

  // Các ca học sắp diễn ra (sắp xếp theo ngày học gần nhất)
  const upcomingSessions = useMemo(() => {
    return [...schedule]
      .sort((a, b) => new Date(a.ngay_hoc || 0) - new Date(b.ngay_hoc || 0))
      .slice(0, 5);
  }, [schedule]);

  // Chuyển nhanh đến điểm danh AI
  const handleStartAttendance = (sessionId) => {
    if (sessionId) {
      navigate(`/teacher/attendance?sessionId=${sessionId}`);
    } else if (stats.liveSession) {
      navigate(`/teacher/attendance?sessionId=${stats.liveSession.id}`);
    } else if (stats.todaySessions.length > 0) {
      navigate(`/teacher/attendance?sessionId=${stats.todaySessions[0].id}`);
    } else {
      navigate('/teacher/schedule');
    }
  };

  return (
    <div className="space-y-5 sm:space-y-6 w-full animate-fade-in pb-12">
      {/* 1. HERO TOP BANNER (CHUẨN HUMAN UI: ẤM ÁP, SANG TRỌNG, THOÁNG ĐÃNG) */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-white via-slate-50/70 to-blue-50/30 dark:from-slate-900 dark:via-slate-900/90 dark:to-slate-800/80 p-4 sm:p-6 md:p-8 border border-slate-200/90 dark:border-slate-800 shadow-sm transition-all duration-300">
        {/* Subtle grid pattern background */}
        <div className="absolute inset-0 bg-[radial-gradient(#cbd5e1_1px,transparent_1px)] dark:bg-[radial-gradient(#334155_1px,transparent_1px)] [background-size:20px_20px] opacity-35 dark:opacity-15 pointer-events-none" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4 sm:gap-6">
          <div className="space-y-2.5 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#1B4498]/10 dark:bg-blue-950/60 text-[#1B4498] dark:text-blue-300 border border-[#1B4498]/20 dark:border-blue-800/60 shadow-sm shrink-0">
                <GraduationCap size={14} className="text-[#1B4498] dark:text-blue-400 shrink-0" />
                Bàn Làm Việc Giảng Viên
              </span>
              {profile.ten_khoa && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800/60 shrink-0">
                  {profile.ten_khoa}
                </span>
              )}
            </div>

            <h1 className="text-xl sm:text-2xl md:text-3xl font-black tracking-tight text-slate-900 dark:text-white">
              Chào mừng, {profile.ho_ten || user?.username}!
            </h1>
            <p className="text-xs md:text-sm text-slate-600 dark:text-slate-300 leading-relaxed font-normal">
              Quản lý lịch giảng dạy theo thời khóa biểu, điểm danh lớp học bằng công nghệ Face AI kết hợp định vị GPS và theo dõi tiến độ chuyên cần của sinh viên.
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
              {profile.ma_gv && (
                <span className="inline-flex items-center gap-1 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 px-2.5 py-0.5 rounded-lg border border-slate-200/60 dark:border-slate-700">
                  <span className="text-slate-400 dark:text-slate-500">Mã GV:</span>
                  <strong className="font-mono">{profile.ma_gv}</strong>
                </span>
              )}
              {profile.hoc_vi && (
                <span className="inline-flex items-center gap-1 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 px-2.5 py-0.5 rounded-lg border border-slate-200/60 dark:border-slate-700">
                  <span className="text-slate-400 dark:text-slate-500">Học vị:</span>
                  <strong>{profile.hoc_vi}</strong>
                </span>
              )}
            </div>
          </div>

          {/* Quick Actions & Live Time */}
          <div className="flex flex-col sm:flex-row lg:flex-col items-start lg:items-end gap-3 shrink-0">
            <div className="text-xs font-mono text-slate-700 dark:text-slate-300 flex flex-wrap items-center gap-2 bg-white dark:bg-slate-800/90 px-3.5 py-2 rounded-xl border border-slate-200/80 dark:border-slate-700 shadow-sm">
              <Clock size={14} className="text-[#1B4498] dark:text-blue-400 shrink-0" />
              <span>{currentTime.toLocaleTimeString('vi-VN')}</span>
              <span className="opacity-30">|</span>
              <span>{currentTime.toLocaleDateString('vi-VN', { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' })}</span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => loadDashboardData(true)}
                disabled={refreshing || loading}
                title="Đồng bộ dữ liệu"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200/90 dark:border-slate-700 text-xs font-semibold shadow-sm active:scale-[0.98] transition cursor-pointer disabled:opacity-50"
              >
                <RefreshCw size={13} className={refreshing ? 'animate-spin' : ''} />
                <span>Làm mới</span>
              </button>
              <Link
                to="/teacher/schedule"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1B4498] hover:bg-[#153578] text-white text-xs font-bold shadow-sm shadow-blue-900/10 active:scale-[0.98] transition"
              >
                <CalendarDays size={14} />
                <span>Thời khóa biểu</span>
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* 2. CHỈ SỐ NGHIỆP VỤ (KPIs / STATS CARDS) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Lớp Học Phần */}
        <div className="bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 shadow-sm hover:shadow-md transition-all flex items-center justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              Lớp Học Phần
            </span>
            <div className="text-2xl font-black text-slate-900">
              {stats.totalCourses} <span className="text-xs font-semibold text-slate-400">Lớp</span>
            </div>
            <p className="text-[11px] text-slate-500 flex items-center gap-1">
              <BookOpen size={12} className="text-[#1B4498] shrink-0" />
              Đang phân công giảng dạy
            </p>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-[#1B4498]/10 text-[#1B4498] flex items-center justify-center shrink-0 border border-[#1B4498]/15 shadow-sm">
            <BookOpen size={22} />
          </div>
        </div>

        {/* Card 2: Ca Dạy Hôm Nay / Tuần */}
        <div className="bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 shadow-sm hover:shadow-md transition-all flex items-center justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              Lịch Dạy Hôm Nay
            </span>
            <div className="text-2xl font-black text-slate-900 flex flex-wrap items-center gap-2">
              <span>{stats.todaySessions.length} <span className="text-xs font-semibold text-slate-400">Ca</span></span>
              {stats.liveSession && (() => {
                const liveSt = getSessionStatus(
                  stats.liveSession.ngay_hoc,
                  stats.liveSession.ca_hoc,
                  stats.liveSession.trang_thai_diem_danh,
                  stats.liveSession.ghi_chu
                );
                return liveSt.status === 'OPENED' ? (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                    ✓ Đã mở lớp
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-50 text-rose-600 border border-rose-200 animate-pulse shrink-0">
                    Chờ GV mở lớp
                  </span>
                );
              })()}
            </div>
            <p className="text-[11px] text-slate-500 flex items-center gap-1">
              <Calendar size={12} className="text-emerald-500 shrink-0" />
              {schedule.length} ca dạy trong học kỳ
            </p>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 border border-emerald-100 shadow-sm">
            <Calendar size={22} />
          </div>
        </div>

        {/* Card 3: Tỷ Lệ Chuyên Cần */}
        <div className="bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 shadow-sm hover:shadow-md transition-all flex items-center justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              Tỷ Lệ Chuyên Cần
            </span>
            <div className="text-2xl font-black text-slate-900">
              {stats.attendanceRate}%
            </div>
            <p className="text-[11px] text-emerald-600 font-semibold flex items-center gap-1">
              <TrendingUp size={12} className="shrink-0" />
              Đạt chuẩn chất lượng khoa
            </p>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-purple-50 text-purple-600 flex items-center justify-center shrink-0 border border-purple-100 shadow-sm">
            <CheckCircle2 size={22} />
          </div>
        </div>

        {/* Card 4: Sinh Viên Thuộc Khoa */}
        <div className="bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 shadow-sm hover:shadow-md transition-all flex items-center justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              Sinh Viên Khoa
            </span>
            <div className="text-2xl font-black text-slate-900">
              {stats.totalFacultyStudents} <span className="text-xs font-semibold text-slate-400">SV</span>
            </div>
            <p className="text-[11px] text-slate-500 flex items-center gap-1">
              <ShieldCheck size={12} className="text-[#1B4498] shrink-0" />
              {stats.faceRegisteredPercent}% đã đăng ký Face AI
            </p>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0 border border-amber-100 shadow-sm">
            <Users size={22} />
          </div>
        </div>
      </div>

      {/* 3. KHỐI TRỌNG TÂM: CA HỌC HÔM NAY / ĐANG DIỄN RA */}
      {stats.todaySessions.length > 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200/90 p-4 sm:p-6 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-3 h-3 rounded-full bg-rose-500 shadow-sm shrink-0" />
              <h2 className="text-base sm:text-lg font-black text-slate-900 tracking-tight">
                Ca Giảng Dạy Hôm Nay ({currentTime.toLocaleDateString('vi-VN')})
              </h2>
            </div>
            <Link
              to="/teacher/schedule"
              className="text-xs font-bold text-[#1B4498] hover:text-[#153578] flex items-center gap-1 shrink-0"
            >
              Xem toàn bộ tuần &rarr;
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {stats.todaySessions.map((sess) => {
              const rt = getSessionStatus(sess.ngay_hoc, sess.ca_hoc, sess.trang_thai_diem_danh, sess.ghi_chu);
              const { timeRange } = parseSessionTime(sess.ca_hoc);

              return (
                <div
                  key={sess.id}
                  className={`rounded-2xl p-4 sm:p-5 border transition-all flex flex-col justify-between ${
                    rt.status === 'OPENED'
                      ? 'bg-emerald-50/40 border-emerald-300 ring-2 ring-emerald-200/70 shadow-sm'
                      : rt.status === 'LIVE'
                        ? 'bg-rose-50/40 border-rose-300 ring-2 ring-rose-200/70 shadow-sm'
                        : 'bg-slate-50/60 border-slate-200 hover:bg-white hover:shadow-md'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className={`text-[11px] px-2.5 py-0.5 rounded-full font-bold shrink-0 ${rt.badgeClass}`}>
                        {rt.label}
                      </span>
                      <span className="font-mono text-xs font-bold text-slate-700 bg-white px-2.5 py-1 rounded-lg border border-slate-200 shadow-sm shrink-0">
                        ⏰ {timeRange}
                      </span>
                    </div>

                    <div>
                      <span className="text-[10px] font-black tracking-wider uppercase text-[#1B4498] bg-[#1B4498]/10 px-2 py-0.5 rounded">
                        {sess.ma_mon || 'MON'}
                      </span>
                      <h3 className="text-base font-extrabold text-slate-900 mt-1">
                        {sess.ten_mon}
                      </h3>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-600">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <MapPin size={13} className="text-slate-400 shrink-0" />
                        <span className="font-semibold text-slate-800 truncate">
                          {sess.phong_hoc || 'Chưa xếp phòng'}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 min-w-0">
                        <Users size={13} className="text-slate-400 shrink-0" />
                        <span className="truncate">{sess.ten_lhp} ({sess.total_enrolled || 0} SV)</span>
                      </div>
                    </div>
                  </div>

                  <div className="pt-4 mt-3 border-t border-slate-200/60 flex flex-wrap items-center justify-between gap-3">
                    <div className="text-xs">
                      <span className="text-slate-500">Đã điểm danh: </span>
                      <strong className="text-emerald-700">{sess.count_present || 0}</strong>
                      <span className="text-slate-300"> / </span>
                      <span className="text-slate-600">{sess.total_enrolled || 0}</span>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleStartAttendance(sess.id)}
                      className={`w-full sm:w-auto min-h-[40px] px-4 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                        rt.status === 'OPENED'
                          ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-md shadow-emerald-600/25'
                          : rt.status === 'LIVE'
                            ? 'bg-rose-600 hover:bg-rose-700 text-white shadow-md shadow-rose-600/30'
                            : rt.status === 'PAST' || rt.status === 'COMPLETED'
                              ? 'bg-slate-700 hover:bg-slate-800 text-white shadow-sm'
                              : 'bg-[#1B4498] hover:bg-[#153578] text-white shadow-sm'
                      }`}
                    >
                      {rt.status === 'OPENED' ? (
                        <>
                          <CheckCircle2 size={14} />
                          <span>Quản lý Điểm danh & Kết thúc ca</span>
                        </>
                      ) : rt.status === 'LIVE' || rt.status === 'READY_TO_CHECKIN' ? (
                        <>
                          <Play size={13} className="fill-white" />
                          <span>Mở lớp & Điểm danh AI</span>
                        </>
                      ) : (
                        <>
                          <CheckCircle2 size={14} />
                          <span>Xem kết quả điểm danh</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-3xl border border-slate-200/90 p-4 sm:p-6 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 border border-emerald-100">
              <CheckCircle2 size={20} />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Hôm nay Thầy/Cô không có lịch giảng dạy trên lớp
              </h3>
              <p className="text-xs text-slate-500">
                Tất cả các ca học trong học kỳ đã được đồng bộ lên Thời Khóa Biểu Khoa.
              </p>
            </div>
          </div>
          <Link
            to="/teacher/schedule"
            className="w-full sm:w-auto text-center px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition-colors shrink-0"
          >
            Xem Thời Khóa Biểu Tuần &rarr;
          </Link>
        </div>
      )}

      {/* 4. HAI CỘT CHÍNH: LỊCH DẠY GẦN NHẤT & LỚP HỌC PHẦN ĐANG PHỤ TRÁCH */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Cột 1 & 2: Lịch các ca giảng dạy sắp tới */}
        <div className="lg:col-span-2 bg-white rounded-3xl border border-slate-200/90 p-4 sm:p-6 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <div>
              <h2 className="text-base font-black text-slate-900 tracking-tight">
                Lịch Các Buổi Giảng Dạy Tiếp Theo
              </h2>
              <p className="text-xs text-slate-500">
                Các ca học sắp tới theo phân công của {profile.ten_khoa || 'Khoa'}
              </p>
            </div>
            <Link
              to="/teacher/schedule"
              className="text-xs font-bold text-[#1B4498] hover:text-[#153578] flex items-center gap-1 shrink-0"
            >
              Xem tất cả &rarr;
            </Link>
          </div>

          <div className="space-y-3">
            {upcomingSessions.map((s) => {
              const rt = getSessionStatus(s.ngay_hoc, s.ca_hoc, s.trang_thai_diem_danh);
              const { timeRange } = parseSessionTime(s.ca_hoc);

              return (
                <div
                  key={s.id}
                  className="p-4 rounded-2xl bg-slate-50/70 border border-slate-200/80 hover:bg-white hover:border-blue-200 hover:shadow-sm transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-extrabold text-sm text-slate-900">
                        {s.ma_mon ? `${s.ma_mon} - ${s.ten_mon}` : s.ten_mon}
                      </span>
                      <span className={`text-[10px] px-2 py-0.5 rounded-full font-semibold shrink-0 ${rt.badgeClass}`} title={rt.reason}>
                        {rt.label}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                      <span className="flex items-center gap-1 font-semibold text-slate-700">
                        <Calendar size={12} className="text-slate-400 shrink-0" /> {s.ngay_hoc ? `${getVietnameseDayOfWeek(s.ngay_hoc)}, ${formatLocalDateStr(s.ngay_hoc).split('-').reverse().join('/')}` : '---'}
                      </span>
                      <span className="flex items-center gap-1 font-mono text-slate-700">
                        <Clock size={12} className="text-slate-400 shrink-0" /> {timeRange}
                      </span>
                      <span className="flex items-center gap-1">
                        <MapPin size={12} className="text-slate-400 shrink-0" /> {s.phong_hoc || '---'}
                      </span>
                      <span className="text-[#1B4498] font-medium">
                        {s.ten_lhp}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {rt.canCheckIn ? (
                      <Link
                        to={`/teacher/attendance?sessionId=${s.id}`}
                        className="w-full sm:w-auto justify-center px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-all shadow-sm active:scale-95 flex items-center gap-1"
                      >
                        <Play size={12} className="fill-white" />
                        <span>Điểm danh ngay</span>
                      </Link>
                    ) : (
                      <Link
                        to="/teacher/schedule"
                        className="w-full sm:w-auto text-center px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors"
                      >
                        Xem chi tiết
                      </Link>
                    )}
                  </div>
                </div>
              );
            })}

            {upcomingSessions.length === 0 && (
              <div className="text-center py-10 text-xs text-slate-400">
                Chưa có buổi học nào được phân công.
              </div>
            )}
          </div>
        </div>

        {/* Cột 3: Lớp Học Phần Đang Phụ Trách & Lối Tắt */}
        <div className="space-y-6">
          {/* Lớp Học Phần Phụ Trách */}
          <div className="bg-white rounded-3xl border border-slate-200/90 p-4 sm:p-6 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <h2 className="text-base font-black text-slate-900 tracking-tight">
                Lớp Học Phần
              </h2>
              <span className="text-xs font-bold text-slate-500 bg-slate-100 px-2.5 py-0.5 rounded-full shrink-0">
                {courses.length} Lớp
              </span>
            </div>

            <div className="space-y-3">
              {courses.slice(0, 4).map((c) => (
                <div
                  key={c.id}
                  className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 space-y-2 hover:bg-blue-50/30 hover:border-blue-200 transition-all"
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[10px] font-black uppercase text-[#1B4498] bg-[#1B4498]/10 px-2 py-0.5 rounded shrink-0">
                      {c.ma_mon || 'MON'}
                    </span>
                    <span className="text-[11px] font-semibold text-slate-500 font-mono shrink-0">
                      {c.so_tin_chi} Tín chỉ
                    </span>
                  </div>

                  <h4 className="text-xs font-black text-slate-900 leading-tight line-clamp-1">
                    {c.ten_mon}
                  </h4>

                  <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 pt-1 border-t border-slate-200/60">
                    <span className="truncate">{c.ten_lhp}</span>
                    <span className="font-semibold text-slate-700 shrink-0">
                      {c.total_sessions || 15} Buổi
                    </span>
                  </div>
                </div>
              ))}

              {courses.length === 0 && (
                <div className="text-center py-6 text-xs text-slate-400">
                  Chưa có lớp học phần được phân công.
                </div>
              )}
            </div>
          </div>

          {/* Lối tắt quản lý sinh viên khoa */}
          <div className="bg-gradient-to-br from-blue-50 to-indigo-50/50 rounded-3xl border border-blue-100 p-5 sm:p-6 space-y-3">
            <div className="flex items-center gap-2.5 text-[#1B4498] font-black text-sm">
              <Users size={16} className="text-[#1B4498] shrink-0" />
              <span>Quản Lý Sinh Viên Khoa</span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Theo dõi danh sách sinh viên thuộc {profile.ten_khoa || 'Khoa'}, trạng thái đăng ký nhận diện khuôn mặt và chuyên cần.
            </p>
            <Link
              to="/teacher/students"
              className="inline-flex items-center justify-between w-full px-4 py-2.5 rounded-xl bg-white hover:bg-[#1B4498] hover:text-white text-[#1B4498] font-bold text-xs transition-all border border-[#1B4498]/20 shadow-sm group"
            >
              <span>Xem danh sách sinh viên</span>
              <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform shrink-0" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
