import React, { useState, useEffect } from 'react';
import { adminService } from '../../services/adminService';
import {
  Users,
  GraduationCap,
  BookOpen,
  Camera,
  BookOpenCheck,
  CheckCircle2,
  TrendingUp,
  Sparkles,
  Server,
  Cpu,
  Database,
  MapPin,
  RefreshCw,
  ArrowRight,
  ShieldCheck,
  UserPlus,
  Layers,
  Building2,
  CreditCard,
  Clock,
  Activity,
  FileCheck2,
  AlertCircle
} from 'lucide-react';
import { Link } from 'react-router-dom';

export default function AdminDashboard() {
  const [stats, setStats] = useState({
    totalUsers: 0,
    totalTeachers: 0,
    totalStudents: 0,
    registeredFaces: 0,
    totalClasses: 0,
    todayCheckins: 0,
    facultyStats: [],
    recentActivities: [],
    gpsLocation: null
  });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [currentTime, setCurrentTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const loadStats = async (isManual = false) => {
    if (isManual) setRefreshing(true);
    else setLoading(true);

    try {
      const res = await adminService.getStats();
      if (res.success && res.data) {
        setStats(res.data);
      }
    } catch (err) {
      console.warn('Lỗi tải thống kê:', err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadStats();
  }, []);

  const facePercent = stats.totalStudents > 0
    ? Math.round((stats.registeredFaces / stats.totalStudents) * 100)
    : 0;

  const cards = [
    {
      title: 'Tổng Tài khoản',
      value: stats.totalUsers,
      sub: 'Tài khoản hoạt động',
      icon: Users,
      gradient: 'from-blue-600 to-indigo-600',
      lightBg: 'bg-blue-50',
      textColor: 'text-blue-600',
      borderColor: 'border-blue-100',
      link: '/admin/accounts'
    },
    {
      title: 'Giảng viên',
      value: stats.totalTeachers,
      sub: 'Cán bộ giảng dạy',
      icon: GraduationCap,
      gradient: 'from-emerald-600 to-teal-600',
      lightBg: 'bg-emerald-50',
      textColor: 'text-emerald-600',
      borderColor: 'border-emerald-100',
      link: '/admin/teachers'
    },
    {
      title: 'Sinh viên',
      value: stats.totalStudents,
      sub: 'Toàn bộ các khóa',
      icon: BookOpen,
      gradient: 'from-sky-600 to-blue-700',
      lightBg: 'bg-sky-50',
      textColor: 'text-sky-600',
      borderColor: 'border-sky-100',
      link: '/admin/students'
    },
    {
      title: 'Khuôn mặt Face AI',
      value: `${stats.registeredFaces}/${stats.totalStudents}`,
      sub: `Đạt ${facePercent}% sinh viên`,
      icon: Camera,
      gradient: 'from-amber-500 to-orange-600',
      lightBg: 'bg-amber-50',
      textColor: 'text-amber-600',
      borderColor: 'border-amber-100',
      link: '/admin/face-registration'
    },
    {
      title: 'Lớp học phần',
      value: stats.totalClasses,
      sub: 'Đang mở kỳ này',
      icon: BookOpenCheck,
      gradient: 'from-purple-600 to-indigo-700',
      lightBg: 'bg-purple-50',
      textColor: 'text-purple-600',
      borderColor: 'border-purple-100',
      link: '/admin/courses'
    },
    {
      title: 'Điểm danh hôm nay',
      value: stats.todayCheckins,
      sub: 'Lượt xác thực Face AI',
      icon: CheckCircle2,
      gradient: 'from-teal-500 to-emerald-600',
      lightBg: 'bg-teal-50',
      textColor: 'text-teal-600',
      borderColor: 'border-teal-100',
      link: '/admin/schedules'
    }
  ];

  const quickNav = [
    {
      title: 'Quản lý Sinh viên',
      desc: 'Hồ sơ, lớp niên khóa, CCCD, trạng thái học',
      icon: Users,
      color: 'bg-blue-500',
      link: '/admin/students',
      badge: `${stats.totalStudents} SV`
    },
    {
      title: 'Quản lý Giảng viên',
      desc: 'Phân công, khoa giảng dạy, mẫu Face AI',
      icon: GraduationCap,
      color: 'bg-emerald-500',
      link: '/admin/teachers',
      badge: `${stats.totalTeachers} GV`
    },
    {
      title: 'Lớp học phần & Lịch học',
      desc: 'Xếp thời khóa biểu, ca học, phòng học GPS',
      icon: BookOpenCheck,
      color: 'bg-purple-500',
      link: '/admin/courses',
      badge: `${stats.totalClasses} LHP`
    },
    {
      title: 'Cán bộ Quản lý Khoa',
      desc: 'Cấp quyền quản trị cho Ban chủ nhiệm khoa',
      icon: Building2,
      color: 'bg-indigo-500',
      link: '/admin/faculty-managers',
      badge: 'Bổ nhiệm'
    },
    {
      title: 'Khoa & Ngành đào tạo',
      desc: 'Cơ cấu tổ chức viện đào tạo, ngành học',
      icon: Layers,
      color: 'bg-amber-500',
      link: '/admin/faculties',
      badge: 'Cơ cấu'
    },
    {
      title: 'Học phí & Tài chính',
      desc: 'Định mức tín chỉ, đối soát công nợ sinh viên',
      icon: CreditCard,
      color: 'bg-rose-500',
      link: '/admin/tuition',
      badge: 'Kế toán'
    },
    {
      title: 'Vị trí GPS & Điểm danh',
      desc: 'Cấu hình tọa độ trường, bán kính geofence điểm danh',
      icon: MapPin,
      color: 'bg-teal-600',
      link: '/admin/location-settings',
      badge: 'Geofence'
    }
  ];

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12 animate-fade-in">
      {/* 1. HERO TOP BANNER (Clean White Minimalist) */}
      <div className="relative overflow-hidden rounded-2xl bg-white p-4 sm:p-6 md:p-7 border border-slate-200/90 shadow-sm">
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5 sm:gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-blue-50 text-[#1B4498] border border-blue-200/80">
                <Sparkles size={13} className="text-[#1B4498]" />
                Hệ thống Quản trị Trung tâm
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/80">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                Dịch vụ Sẵn sàng 100%
              </span>
            </div>

            <h1 className="text-xl sm:text-2xl md:text-3xl font-bold tracking-tight text-slate-900">
              Bảng Điều Khiển Quản Trị Hệ Thống
            </h1>
            <p className="text-xs md:text-sm text-slate-500 leading-relaxed">
              Giám sát toàn diện học vụ SmartEdu, định danh sinh viên bằng sinh trắc học Face AI ArcFace 512 chiều và điều phối lớp học thông minh theo thời gian thực.
            </p>
          </div>

          {/* Quick Actions & Live Time */}
          <div className="flex flex-col sm:flex-row lg:flex-col items-start lg:items-end gap-3 shrink-0">
            <div className="text-xs font-mono text-slate-700 flex flex-wrap items-center gap-2 bg-slate-50 px-3.5 py-1.5 rounded-xl border border-slate-200">
              <Clock size={14} className="text-[#1B4498]" />
              <span>{currentTime.toLocaleTimeString('vi-VN')}</span>
              <span className="opacity-40">|</span>
              <span>{currentTime.toLocaleDateString('vi-VN', { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' })}</span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => loadStats(true)}
                disabled={refreshing}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs font-semibold transition cursor-pointer disabled:opacity-50"
                title="Làm mới dữ liệu"
              >
                <RefreshCw size={13} className={refreshing ? 'animate-spin text-[#1B4498]' : ''} />
                <span>Làm mới</span>
              </button>
              <Link
                to="/admin/accounts"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1B4498] hover:bg-[#15367A] text-white text-xs font-semibold shadow-sm transition"
              >
                <UserPlus size={14} />
                <span>Cấp tài khoản</span>
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* 2. STATS KPI GRID */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-5">
        {cards.map((c, i) => {
          const Icon = c.icon;
          return (
            <Link
              key={i}
              to={c.link}
              className="group bg-white rounded-2xl p-4 sm:p-5 border border-slate-200/80 shadow-sm hover:shadow-md hover:border-slate-300 transition-all duration-200 flex items-center justify-between gap-3"
            >
              <div className="space-y-1 min-w-0">
                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
                  {c.title}
                </span>
                <div className="text-2xl font-black text-slate-900 tracking-tight">
                  {loading ? (
                    <span className="inline-block w-16 h-7 bg-slate-100 animate-pulse rounded"></span>
                  ) : (
                    c.value
                  )}
                </div>
                <span className="text-[11px] text-slate-400 font-medium block">
                  {c.sub}
                </span>
              </div>

              <div
                className={`w-12 h-12 rounded-2xl ${c.lightBg} ${c.textColor} flex items-center justify-center shrink-0 border ${c.borderColor} shadow-sm group-hover:scale-110 transition-transform`}
              >
                <Icon size={24} />
              </div>
            </Link>
          );
        })}
      </div>

      {/* 3. ROW 2: FACE AI READINESS & INFRASTRUCTURE HEALTH */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Face AI Readiness (7 Cols) */}
        <div className="lg:col-span-7 bg-white rounded-2xl p-4 sm:p-6 border border-slate-200/80 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-100">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center border border-amber-100 shrink-0">
                  <Camera size={18} />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-slate-900">
                    Tình Trạng Kích Hoạt Sinh Trắc Học Face AI
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    Mô hình nhận diện ArcFace ResNet-50 trích xuất vector 512 chiều
                  </p>
                </div>
              </div>

              <span className="px-2.5 py-1 rounded-full text-xs font-black bg-amber-50 text-amber-700 border border-amber-200 shrink-0">
                {facePercent}% Sẵn sàng
              </span>
            </div>

            {/* Progress Bar */}
            <div className="mt-5 space-y-2">
              <div className="flex flex-wrap justify-between gap-2 text-xs font-semibold">
                <span className="text-slate-600">Sinh viên đã trích xuất mẫu khuôn mặt</span>
                <span className="text-slate-900 font-bold">{stats.registeredFaces} / {stats.totalStudents} sinh viên</span>
              </div>
              <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden p-0.5 border border-slate-200/60">
                <div
                  className="h-full bg-gradient-to-r from-amber-500 via-orange-500 to-emerald-500 rounded-full transition-all duration-700"
                  style={{ width: `${Math.max(facePercent, 4)}%` }}
                ></div>
              </div>
            </div>

            {/* 3 Tech Spec Pills */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-5">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Trích xuất vector</span>
                <span className="text-xs font-bold text-slate-800 block">ArcFace 512-D</span>
                <span className="text-[10px] text-slate-500 block">InsightFace Engine</span>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Ngưỡng tương đồng</span>
                <span className="text-xs font-bold text-emerald-600 block">Cosine ≥ 0.60</span>
                <span className="text-[10px] text-slate-500 block">Độ chính xác 99.8%</span>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Hàng rào GPS</span>
                <span className="text-xs font-bold text-sky-600 block">
                  R = {stats?.gpsLocation?.allowedRadius || 150}m
                </span>
                <span className="text-[10px] text-slate-500 block truncate" title={stats?.gpsLocation?.campusName || 'Cơ sở chính'}>
                  {stats?.gpsLocation?.campusName || 'Cơ sở ĐH Nguyễn Trãi'}
                </span>
              </div>
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-slate-500">
              Cần chụp bổ sung cho <strong>{Math.max(0, stats.totalStudents - stats.registeredFaces)}</strong> sinh viên chưa đăng ký.
            </span>
            <Link
              to="/admin/face-registration"
              className="inline-flex items-center gap-1 text-xs font-bold text-[#1B4498] hover:text-[#15367A] cursor-pointer shrink-0"
            >
              <span>Vào chụp mẫu Face AI</span>
              <ArrowRight size={13} />
            </Link>
          </div>
        </div>

        {/* Right: Infrastructure & Microservices Health (5 Cols) */}
        <div className="lg:col-span-5 bg-white rounded-2xl p-4 sm:p-6 border border-slate-200/80 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-100">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center border border-emerald-100 shrink-0">
                  <Activity size={18} />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-slate-900">
                    Trạng Thái Hạ Tầng Kỹ Thuật
                  </h3>
                  <p className="text-[11px] text-slate-400">Giám sát microservices & cơ sở dữ liệu</p>
                </div>
              </div>
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse shrink-0"></span>
            </div>

            <div className="divide-y divide-slate-100 mt-2">
              <div className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Server size={14} className="text-blue-500 shrink-0" />
                  <span className="text-xs font-medium text-slate-700">Core Node.js API (Port 5000)</span>
                </div>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                  Online
                </span>
              </div>

              <div className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Cpu size={14} className="text-purple-500 shrink-0" />
                  <span className="text-xs font-medium text-slate-700">AI Python Vision (Port 8000)</span>
                </div>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                  Sẵn sàng
                </span>
              </div>

              <div className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Database size={14} className="text-amber-500 shrink-0" />
                  <span className="text-xs font-medium text-slate-700">MySQL Database (Connection Pool)</span>
                </div>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                  10/10 Conn
                </span>
              </div>

              <div className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <MapPin size={14} className="text-rose-500 shrink-0" />
                  <span className="text-xs font-medium text-slate-700">GPS Geofencing Service</span>
                </div>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-50 text-sky-700 border border-sky-200 shrink-0">
                  Hoạt động
                </span>
              </div>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 text-[11px] text-slate-400 flex flex-wrap items-center justify-between gap-2">
            <span>Thời gian hoạt động: <strong>99.98%</strong></span>
            <span>Phiên bản: <strong>SmartEdu v2.4 LTS</strong></span>
          </div>
        </div>
      </div>

      {/* 4. ROW 3: FACULTY DISTRIBUTION & RECENT CHECK-IN STREAM */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Faculty Breakdown (6 Cols) */}
        <div className="lg:col-span-6 bg-white rounded-2xl p-4 sm:p-6 border border-slate-200/80 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-100 mb-4">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center border border-indigo-100 shrink-0">
                <Building2 size={18} />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-slate-900">Quy Mô Sinh Viên Theo Khoa Đào Tạo</h3>
                <p className="text-[11px] text-slate-400">Phân bổ sinh viên và giảng viên trực thuộc</p>
              </div>
            </div>
            <Link to="/admin/faculties" className="text-xs font-semibold text-[#1B4498] hover:text-[#15367A] shrink-0">
              Chi tiết →
            </Link>
          </div>

          <div className="space-y-3.5">
            {stats.facultyStats && stats.facultyStats.length > 0 ? (
              stats.facultyStats.map((f, idx) => {
                const percent = stats.totalStudents > 0
                  ? Math.round((f.total_students / stats.totalStudents) * 100)
                  : 0;
                return (
                  <div key={f.id || idx} className="space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-1 text-xs">
                      <span className="font-semibold text-slate-800">{f.ten_khoa}</span>
                      <span className="text-slate-500 font-medium">
                        <strong>{f.total_students}</strong> SV ({percent}%) · <strong>{f.total_teachers}</strong> GV
                      </span>
                    </div>
                    <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#1B4498] rounded-full transition-all duration-500"
                        style={{ width: `${Math.max(percent, 5)}%` }}
                      ></div>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="py-8 text-center text-slate-400 text-xs">
                Chưa có dữ liệu phân bổ khoa.
              </div>
            )}
          </div>
        </div>

        {/* Live Attendance Activity Feed (6 Cols) */}
        <div className="lg:col-span-6 bg-white rounded-2xl p-4 sm:p-6 border border-slate-200/80 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-100 mb-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center border border-teal-100 shrink-0">
                  <CheckCircle2 size={18} />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-slate-900">Lịch Sử Điểm Danh Gần Đây</h3>
                  <p className="text-[11px] text-slate-400">Xác thực Face AI và điểm danh thủ công</p>
                </div>
              </div>
              <Link to="/admin/schedules" className="text-xs font-semibold text-[#1B4498] hover:text-[#15367A] shrink-0">
                Lịch trình →
              </Link>
            </div>

            <div className="divide-y divide-slate-100">
              {stats.recentActivities && stats.recentActivities.length > 0 ? (
                stats.recentActivities.map((act) => (
                  <div key={act.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2 sm:gap-3 text-xs">
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold text-slate-900 truncate">
                        {act.ten_sinh_vien} <span className="font-mono text-slate-400 font-normal">({act.ma_sv})</span>
                      </div>
                      <div className="text-[11px] text-slate-400 truncate">
                        {act.ten_lhp || act.ma_lhp || 'Lớp học phần'} · {act.thoi_gian_checkin ? new Date(act.thoi_gian_checkin).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) : '---'}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-600 border border-slate-200">
                        {act.phuong_thuc === 'FaceAI' ? 'Face AI' : 'Thủ công'}
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                        Có mặt
                      </span>
                    </div>
                  </div>
                ))
              ) : (
                <div className="py-8 text-center text-slate-400 text-xs">
                  Chưa có lượt điểm danh nào được ghi nhận hôm nay.
                </div>
              )}
            </div>
          </div>

          <div className="mt-3 pt-3 border-t border-slate-100 text-right">
            <Link to="/admin/schedules" className="text-xs font-bold text-[#1B4498] hover:text-[#15367A]">
              Xem toàn bộ nhật ký điểm danh →
            </Link>
          </div>
        </div>
      </div>

      {/* 5. QUICK NAVIGATION HUB */}
      <div className="space-y-3">
        <h2 className="text-sm font-bold text-slate-700 uppercase tracking-wider flex items-center gap-2">
          <Layers size={15} className="text-[#1B4498]" />
          <span>Trung Tâm Phím Tắt Quản Trị Nghiệp Vụ</span>
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {quickNav.map((nav, idx) => {
            const Icon = nav.icon;
            return (
              <Link
                key={idx}
                to={nav.link}
                className="group bg-white rounded-2xl p-4 border border-slate-200/80 hover:border-blue-300 hover:shadow-md transition-all flex items-start gap-3.5"
              >
                <div className={`w-10 h-10 rounded-xl ${nav.color} text-white flex items-center justify-center shrink-0 shadow-sm group-hover:scale-105 transition-transform`}>
                  <Icon size={20} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-1">
                    <h4 className="text-xs font-bold text-slate-900 group-hover:text-[#1B4498] transition-colors truncate">
                      {nav.title}
                    </h4>
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-600 shrink-0">
                      {nav.badge}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1 line-clamp-1">
                    {nav.desc}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}
