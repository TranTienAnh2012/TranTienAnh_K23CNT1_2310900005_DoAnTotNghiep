import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import {
  User,
  Camera,
  Lock,
  Mail,
  Eye,
  EyeOff,
  AlertCircle,
  ArrowRight,
  ArrowLeft,
  Users,
  FileText,
  CheckCircle2,
  GraduationCap,
  Shield,
  Building2,
  ExternalLink,
  UserCheck
} from 'lucide-react';
import FaceCameraScanner from '../../components/auth/FaceCameraScanner';
import ForgotPasswordModal from '../../components/auth/ForgotPasswordModal';

const PORTAL_CONFIG = {
  student: {
    role: 'student',
    label: 'Cổng Sinh viên',
    badge: 'CỔNG THÔNG TIN SINH VIÊN',
    title: 'Đăng nhập Sinh viên',
    subtitle: 'Tra cứu lịch học, điểm danh Face AI + GPS, xem điểm thi & học phí.',
    defaultUser: 'sv01',
    placeholder: 'Nhập Mã sinh viên hoặc Username (VD: sv01)',
    icon: GraduationCap,
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
    iconBgClass: 'bg-blue-600 text-white',
    demoAccounts: [
      { label: 'SV Mẫu (sv01)', user: 'sv01', pass: '123456' },
      { label: 'Trần Tiến Anh', user: '2310900005', pass: '123456' }
    ]
  },
  teacher: {
    role: 'teacher',
    label: 'Cổng Giảng viên',
    badge: 'CỔNG LÀM VIỆC GIẢNG VIÊN',
    title: 'Đăng nhập Giảng viên',
    subtitle: 'Quản lý lịch giảng dạy, duyệt điểm danh lớp học và nhập điểm học phần.',
    defaultUser: 'gv01',
    placeholder: 'Nhập Mã giảng viên hoặc Username (VD: gv01)',
    icon: UserCheck,
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    iconBgClass: 'bg-emerald-600 text-white',
    demoAccounts: [
      { label: 'TS. Hùng (gv01)', user: 'gv01', pass: '123456' },
      { label: 'GV Lê Trọng Nhất', user: 'TrongNhat', pass: '123456' }
    ]
  },
  faculty_manager: {
    role: 'faculty_manager',
    label: 'Cổng Quản lý Khoa',
    badge: 'CỔNG BAN CHỦ NHIỆM KHOA',
    title: 'Đăng nhập Quản lý Khoa',
    subtitle: 'Kiểm duyệt bảng điểm, quản lý chương trình đào tạo & hồ sơ sinh viên Khoa.',
    defaultUser: 'chungtrinh',
    placeholder: 'Nhập tài khoản Cán bộ Khoa (VD: chungtrinh)',
    icon: Building2,
    badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    iconBgClass: 'bg-indigo-600 text-white',
    demoAccounts: [
      { label: 'Trịnh Văn Chung', user: 'chungtrinh', pass: '123456' },
      { label: 'Giáo vụ Khoa', user: 'khoacntt', pass: '123456' }
    ]
  },
  admin: {
    role: 'admin',
    label: 'Cổng Quản trị (Admin)',
    badge: 'CỔNG QUẢN TRỊ TRUNG TÂM',
    title: 'Đăng nhập Quản trị (Admin)',
    subtitle: 'Điều hành toàn diện hệ thống đào tạo, khóa sổ điểm & cấu hình GPS/Face AI.',
    defaultUser: 'admin',
    placeholder: 'Nhập tài khoản Quản trị viên (VD: admin)',
    icon: Shield,
    badgeClass: 'bg-slate-100 text-slate-800 border-slate-300',
    iconBgClass: 'bg-slate-900 text-white',
    demoAccounts: [
      { label: 'Quản trị viên (admin)', user: 'admin', pass: '123456' }
    ]
  }
};

const ROLE_LABELS = {
  student: 'Sinh viên',
  teacher: 'Giảng viên',
  faculty_manager: 'Quản lý Khoa',
  admin: 'Quản trị viên (Admin)'
};

export default function LoginPage({ portalRole = null }) {
  const [searchParams] = useSearchParams();
  const activeRole = portalRole || searchParams.get('role') || null;
  const portal = activeRole ? PORTAL_CONFIG[activeRole] : null;
  const PortalIcon = portal?.icon || GraduationCap;

  const initialMode = searchParams.get('mode') === 'face' ? 'face' : 'account';
  const [activeTab, setActiveTab] = useState(initialMode);
  const [showForgotModal, setShowForgotModal] = useState(false);

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [error, setError] = useState('');
  const [ssoNotice, setSsoNotice] = useState('');
  const [loading, setLoading] = useState(false);

  const { user, loading: authLoading, isAuthenticated, login, clearSession } = useAuth();
  const navigate = useNavigate();

  // Reset form khi chuyển cổng đăng nhập để người dùng tự nhập
  useEffect(() => {
    setUsername('');
    setPassword('');
    setError('');
  }, [activeRole]);

  // Chỉ tự động chuyển hướng khi phiên đã được xác thực hợp lệ (có JWT token) và khớp cổng đang mở
  useEffect(() => {
    if (!authLoading && isAuthenticated && user?.role) {
      if (!activeRole || user.role === activeRole) {
        navigateByRole(user.role);
      }
    }
  }, [authLoading, isAuthenticated, user, activeRole]);

  const navigateByRole = (role) => {
    if (role === 'admin') navigate('/admin');
    else if (role === 'faculty_manager') navigate('/faculty');
    else if (role === 'teacher') navigate('/teacher');
    else if (role === 'student') navigate('/student');
    else navigate('/');
  };

  const handleStandardLogin = async (e) => {
    e?.preventDefault();
    setError('');
    setLoading(true);

    try {
      const res = await login(username, password);
      if (res?.success) {
        const loggedUserRole = res.data.user.role;
        // Nếu đang ở cổng dành riêng cho 1 role, kiểm tra đúng role mới cho vào
        if (activeRole && loggedUserRole !== activeRole) {
          clearSession();
          setError(
            `Tài khoản "${res.data.user.username}" thuộc quyền ${ROLE_LABELS[loggedUserRole] || loggedUserRole}. Vui lòng đăng nhập đúng tại cổng dành cho vai trò của bạn.`
          );
          return;
        }
        navigateByRole(loggedUserRole);
      } else {
        setError(res?.message || 'Đăng nhập không thành công. Vui lòng kiểm tra lại thông tin.');
      }
    } catch (err) {
      setError(err?.message || 'Đăng nhập thất bại.');
    } finally {
      setLoading(false);
    }
  };

  const handleFaceSuccess = (userData) => {
    setError('');
    if (activeRole && userData.role !== activeRole) {
      clearSession();
      setError(
        `Khuôn mặt được nhận diện thuộc về ${ROLE_LABELS[userData.role] || userData.role}. Vui lòng sử dụng đúng cổng đăng nhập dành cho vai trò của bạn.`
      );
      return;
    }
    navigateByRole(userData.role);
  };

  const handleFaceError = useCallback((errMsg) => {
    setError(errMsg);
  }, []);

  const handleSwitchToAccountTab = useCallback(() => {
    setActiveTab('account');
    setError('');
  }, []);

  const fillDemo = (demoUser, demoPass) => {
    setUsername(demoUser);
    setPassword(demoPass);
    setError('');
    if (activeTab === 'face') {
      setActiveTab('account');
    }
  };

  return (
    <div className="min-h-screen w-full flex flex-col lg:flex-row bg-[#f8fafc] text-slate-800 antialiased overflow-x-clip">
      {/* ========================================================= */}
      {/* NỬA TRÁI (LEFT HERO SECTION ~ 52%)                       */}
      {/* ========================================================= */}
      <div className="relative hidden lg:flex lg:w-[52%] xl:w-[54%] flex-col justify-between p-8 xl:p-12 text-white overflow-hidden select-none min-h-screen">
        {/* Background Campus Image (Local asset) */}
        <div className="absolute inset-0 z-0">
          <img
            src="/images/landing/hero-campus.jpg"
            alt="Khuôn viên Đại học Nguyễn Trãi"
            className="w-full h-full object-cover object-center filter brightness-[0.75] contrast-[1.05]"
          />
          {/* Deep Navy Gradient Overlay */}
          <div className="absolute inset-0 bg-gradient-to-tr from-[#06193a]/95 via-[#0f2f6d]/85 to-[#1B4498]/75" />
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_30%,rgba(27,68,152,0.35)_0%,transparent_70%)]" />
        </div>

        {/* Top Header: Brand Badge & Return Home */}
        <div className="relative z-10 flex items-center justify-between">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-white/15 border border-white/25 backdrop-blur-md flex items-center justify-center font-bold text-lg text-white shadow-lg">
              F
            </div>
            <div>
              <p className="text-[11px] tracking-widest uppercase font-semibold text-blue-200">HỆ THỐNG</p>
              <h2 className="text-base font-bold text-white tracking-wide leading-tight">Face Attendance</h2>
            </div>
          </div>

          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs text-blue-200/90 hover:text-white bg-white/10 hover:bg-white/15 px-3.5 py-1.5 rounded-full border border-white/15 backdrop-blur-md transition-all shadow-sm"
          >
            <ArrowLeft size={13} className="text-orange-400" />
            <span>Trang chủ NTU</span>
          </Link>
        </div>

        {/* Middle Hero Content */}
        <div className="relative z-10 my-auto py-8 max-w-xl">
          <div className="inline-block mb-3">
            <span className="text-xs uppercase tracking-widest font-semibold text-blue-200/90 pb-1 border-b border-orange-400/80">
              HỆ THỐNG QUẢN LÝ
            </span>
          </div>

          <h1 className="text-4xl xl:text-5xl font-extrabold tracking-tight leading-[1.15] mb-5 text-white">
            {activeTab === 'face' ? (
              <>
                Nhận diện <br />
                khuôn mặt
              </>
            ) : (
              <>
                SmartEdu <br />
                Đại Học Nguyễn Trãi
              </>
            )}
          </h1>

          <p className="text-blue-100/90 text-sm xl:text-base leading-relaxed mb-4 font-normal max-w-lg">
            Ứng dụng Deep Learning phục vụ công tác đào tạo &amp; khảo thí với độ chính xác cao.
          </p>

          <p className="text-xs xl:text-sm text-blue-200/80 italic border-l-2 border-orange-400/90 pl-3">
            "Nơi thực hiện ước mơ của thầy và trò"
          </p>
        </div>

        {/* Bottom Stat Glass Cards & Subfooter */}
        <div className="relative z-10 space-y-5">
          {/* 3 Glass Stats Cards */}
          <div className="grid grid-cols-3 gap-3.5 xl:gap-4">
            {/* Stat 1 */}
            <div className="bg-white/[0.08] hover:bg-white/[0.14] transition-all backdrop-blur-md rounded-2xl p-4 text-center border border-white/15 shadow-lg">
              <div className="w-8 h-8 mx-auto mb-2 rounded-full bg-purple-500/20 text-purple-300 flex items-center justify-center">
                <Users size={16} />
              </div>
              <div className="text-xl xl:text-2xl font-bold tracking-tight text-white">12K+</div>
              <div className="text-[11px] xl:text-xs text-blue-200/80 font-medium mt-0.5">Sinh viên</div>
            </div>

            {/* Stat 2 */}
            <div className="bg-white/[0.08] hover:bg-white/[0.14] transition-all backdrop-blur-md rounded-2xl p-4 text-center border border-white/15 shadow-lg">
              <div className="w-8 h-8 mx-auto mb-2 rounded-full bg-amber-500/20 text-amber-300 flex items-center justify-center">
                <FileText size={16} />
              </div>
              <div className="text-xl xl:text-2xl font-bold tracking-tight text-white">840</div>
              <div className="text-[11px] xl:text-xs text-blue-200/80 font-medium mt-0.5">Kỳ thi</div>
            </div>

            {/* Stat 3 */}
            <div className="bg-white/[0.08] hover:bg-white/[0.14] transition-all backdrop-blur-md rounded-2xl p-4 text-center border border-white/15 shadow-lg">
              <div className="w-8 h-8 mx-auto mb-2 rounded-full bg-emerald-500/20 text-emerald-300 flex items-center justify-center">
                <CheckCircle2 size={16} />
              </div>
              <div className="text-xl xl:text-2xl font-bold tracking-tight text-white">99%</div>
              <div className="text-[11px] xl:text-xs text-blue-200/80 font-medium mt-0.5">Chính xác</div>
            </div>
          </div>

          {/* Academic Footer */}
          <div className="text-[11px] text-blue-200/70 font-light flex items-center justify-between pt-1">
            <span>Phòng Đào tạo &amp; Khảo thí - NTU © 2026</span>
            <span className="inline-flex items-center gap-1.5 text-emerald-400 font-medium">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              YOLOv8-Face Active
            </span>
          </div>
        </div>
      </div>

      {/* ========================================================= */}
      {/* NỬA PHẢI (RIGHT AUTHENTICATION FORM AREA ~ 48%)          */}
      {/* ========================================================= */}
      <div className="flex-1 flex flex-col justify-between px-4 sm:px-8 xl:px-16 py-6 sm:py-8 bg-[#f8fafc] min-h-screen overflow-y-auto">
        {/* Mobile & Tablet Header (hiển thị trên < lg với nút Về trang chủ) */}
        <div className="lg:hidden flex items-center justify-between gap-2 pb-4 border-b border-slate-200/80 mb-4">
          <Link to="/" className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 p-1 bg-white rounded-xl shadow-sm flex items-center justify-center border border-slate-200 shrink-0">
              <img
                src="/logo-smartedu2.png"
                alt="SmartEdu Logo"
                className="w-full h-full object-contain"
              />
            </div>
            <div className="min-w-0">
              <h2 className="text-xs font-bold text-slate-900 uppercase tracking-wide truncate">TRƯỜNG ĐH NGUYỄN TRÃI</h2>
              <p className="text-[11px] text-slate-500 truncate">SmartEdu Face AI Platform</p>
            </div>
          </Link>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 min-h-[40px] px-2.5 sm:px-3 py-1.5 rounded-full bg-white border border-slate-200 hover:border-[#1B4498] text-xs font-semibold text-[#1B4498] shadow-sm shrink-0 transition-colors"
          >
            <ArrowLeft size={14} className="text-[#E85A2A]" />
            <span className="sm:hidden">Trang chủ</span>
            <span className="hidden sm:inline">Về trang chủ</span>
          </Link>
        </div>

        {/* Centered Form Container */}
        <div className="w-full max-w-[440px] mx-auto my-auto py-2 sm:py-4">
          {/* Tablet Compact Hero Strip (768px - 1023px) */}
          <div className="hidden sm:flex lg:hidden items-center justify-between gap-3 px-4 py-3 mb-5 rounded-2xl bg-gradient-to-r from-[#0b192e] to-[#1B4498] text-white shadow-sm">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-sky-200">
                SmartEdu x Đại học Nguyễn Trãi
              </p>
              <p className="text-xs font-semibold text-white mt-0.5">
                Hệ thống Quản lý Đào tạo &amp; Điểm danh Face AI
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-300 bg-white/10 px-2.5 py-1 rounded-full shrink-0">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              Trực tuyến
            </span>
          </div>

          {/* Login Card Header */}
          <div className="text-center mb-5 sm:mb-6">
            {portal && (
              <div className="flex items-center justify-center mb-2.5">
                <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold border ${portal.badgeClass}`}>
                  <PortalIcon size={13} />
                  <span>{portal.badge}</span>
                </span>
              </div>
            )}
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#0b192e] tracking-tight">
              {activeTab === 'face'
                ? (portal ? `${portal.title} (Face AI)` : 'Đăng nhập Face AI')
                : (portal ? portal.title : 'Đăng nhập')}
            </h2>
            <p className="text-xs sm:text-[13px] text-slate-500 mt-2">
              {activeTab === 'face'
                ? 'Chào mừng bạn đến với hệ thống nhận diện khuôn mặt thông minh.'
                : (portal ? portal.subtitle : 'Chào mừng bạn đến với hệ thống quản lý đào tạo và khảo thí.')}
            </p>
          </div>

          {/* Main Container Card */}
          <div className="bg-white rounded-2xl shadow-[0_4px_25px_rgba(0,25,68,0.06)] border border-slate-200/80 p-5 sm:p-7">
            {/* Toggle Tabs: Tài khoản vs Khuôn mặt */}
            <div className="grid grid-cols-2 p-1 bg-slate-100/90 rounded-xl mb-6 text-xs sm:text-sm font-semibold border border-slate-200/60" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'account'}
                onClick={() => {
                  setActiveTab('account');
                  setError('');
                  setSsoNotice('');
                }}
                className={`min-h-[42px] py-2 px-3 rounded-lg flex items-center justify-center gap-1.5 transition cursor-pointer ${
                  activeTab === 'account'
                    ? 'bg-white text-[#1B4498] font-bold shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <User size={15} className={activeTab === 'account' ? 'text-[#1B4498]' : 'text-slate-500'} />
                <span>Tài khoản</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'face'}
                onClick={() => {
                  setActiveTab('face');
                  setError('');
                  setSsoNotice('');
                }}
                className={`min-h-[42px] py-2 px-3 rounded-lg flex items-center justify-center gap-1.5 transition cursor-pointer ${
                  activeTab === 'face'
                    ? 'bg-white text-[#1B4498] font-bold shadow-sm border border-slate-200/80'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Camera size={15} className={activeTab === 'face' ? 'text-[#E85A2A]' : 'text-slate-500'} />
                <span>Khuôn mặt</span>
              </button>
            </div>

            {/* Error Message */}
            {error && (
              <div className="flex items-center gap-2 p-3 bg-red-50 border border-red-200 rounded-xl text-red-700 text-xs mb-4 animate-fade-in">
                <AlertCircle size={15} className="flex-shrink-0 text-red-600" />
                <span className="font-medium text-xs leading-normal">{error}</span>
              </div>
            )}

            {/* Inline SSO Notice (thay thế alert) */}
            {ssoNotice && (
              <div className="flex items-center gap-2 p-3 bg-blue-50 border border-blue-200 rounded-xl text-[#1B4498] text-xs mb-4 animate-fade-in">
                <CheckCircle2 size={15} className="flex-shrink-0 text-[#1B4498]" />
                <span className="font-medium text-xs leading-normal">{ssoNotice}</span>
              </div>
            )}

            {/* TAB 1: FORM ĐĂNG NHẬP MẬT KHẨU */}
            {activeTab === 'account' && (
              <form onSubmit={handleStandardLogin} className="space-y-4">
                {/* Username / Email Field */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5" htmlFor="usernameInput">
                    Email / Mã tài khoản
                  </label>
                  <div className="relative rounded-xl">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                      <User size={15} />
                    </div>
                    <input
                      id="usernameInput"
                      type="text"
                      required
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder={portal?.placeholder || 'Nhập email / mã SV / mã GV'}
                      className="w-full min-h-[44px] pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-base sm:text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:border-[#1B4498] focus:ring-2 focus:ring-[#1B4498]/15 transition"
                    />
                  </div>
                </div>

                {/* Password Field */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-semibold text-slate-700" htmlFor="passwordInput">
                      Mật khẩu
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowForgotModal(true)}
                      className="text-xs font-semibold text-[#1B4498] hover:underline cursor-pointer py-1"
                    >
                      Quên mật khẩu?
                    </button>
                  </div>
                  <div className="relative rounded-xl">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                      <Lock size={15} />
                    </div>
                    <input
                      id="passwordInput"
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••"
                      className="w-full min-h-[44px] pl-10 pr-12 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-base sm:text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:border-[#1B4498] focus:ring-2 focus:ring-[#1B4498]/15 transition"
                    />
                    <button
                      type="button"
                      aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute inset-y-0 right-0 min-w-[44px] min-h-[44px] flex items-center justify-center text-slate-400 hover:text-slate-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B4498] rounded-r-xl cursor-pointer"
                    >
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>

                {/* Remember Me Checkbox */}
                <div className="flex items-center pt-1">
                  <input
                    id="rememberMe"
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="w-4 h-4 rounded accent-[#1B4498] border-slate-300 cursor-pointer"
                  />
                  <label htmlFor="rememberMe" className="ml-2 text-xs text-slate-600 select-none cursor-pointer">
                    Ghi nhớ đăng nhập
                  </label>
                </div>

                {/* CTA Submit Button */}
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full min-h-[46px] mt-2 py-3 px-4 bg-[#1B4498] hover:bg-[#15367A] active:bg-[#0f295c] text-white font-semibold text-sm rounded-xl shadow-md shadow-blue-900/15 hover:shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-75"
                >
                  {loading ? (
                    <span>Đang xác thực...</span>
                  ) : (
                    <>
                      <span>→</span>
                      <span>Đăng nhập</span>
                    </>
                  )}
                </button>

                {/* Divider HOẶC */}
                <div className="relative my-4">
                  <div className="absolute inset-0 flex items-center">
                    <div className="w-full border-t border-slate-200" />
                  </div>
                  <div className="relative flex justify-center text-xs">
                    <span className="bg-white px-3 text-slate-400 font-medium uppercase tracking-wider text-[11px]">
                      HOẶC
                    </span>
                  </div>
                </div>

                {/* Portal / SSO Button */}
                <button
                  type="button"
                  onClick={() =>
                    setSsoNotice(
                      'Cổng SSO Cán bộ & Sinh viên NTU đang đồng bộ trực tiếp với tài khoản SmartEdu. Vui lòng nhập Mã SV/GV và mật khẩu ở phía trên.'
                    )
                  }
                  className="w-full min-h-[44px] py-2.5 px-4 bg-white hover:bg-blue-50/50 border border-slate-200 hover:border-[#1B4498]/40 text-slate-700 text-xs sm:text-sm font-medium rounded-xl shadow-sm flex items-center justify-center gap-2.5 transition cursor-pointer"
                >
                  <GraduationCap size={16} className="text-[#1B4498] shrink-0" />
                  <span>Đăng nhập qua Cổng thông tin NTU</span>
                </button>
              </form>
            )}

            {/* TAB 2: KHUNG CAMERA NHẬN DIỆN FACE AI (Mẫu mauTrangLogin_face) */}
            {activeTab === 'face' && (
              <FaceCameraScanner
                onSuccess={handleFaceSuccess}
                onError={handleFaceError}
                onSwitchToAccount={handleSwitchToAccountTab}
              />
            )}
          </div>

          {/* Registration Help Footer */}
          <div className="text-center text-xs text-slate-500 pt-4 leading-relaxed">
            <span>Chưa có tài khoản?</span>{' '}
            <a href="#" className="text-[#144893] hover:underline font-semibold inline-block">
              Liên hệ Phòng Đào tạo <span className="whitespace-nowrap">(Đăng ký)</span>
            </a>
          </div>
        </div>
      </div>

      {/* Modal Quên mật khẩu qua mã OTP gửi về Email */}
      <ForgotPasswordModal
        isOpen={showForgotModal}
        onClose={() => setShowForgotModal(false)}
        onSuccessReset={(resetUser, newPass) => {
          if (resetUser) setUsername(resetUser);
          if (newPass) setPassword(newPass);
          setActiveTab('account');
        }}
      />
    </div>
  );
}
