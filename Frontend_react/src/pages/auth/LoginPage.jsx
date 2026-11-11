import React, { useState, useEffect } from 'react';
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
  ExternalLink
} from 'lucide-react';
import FaceCameraScanner from '../../components/auth/FaceCameraScanner';
import ForgotPasswordModal from '../../components/auth/ForgotPasswordModal';

export default function LoginPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialMode = searchParams.get('mode') === 'face' ? 'face' : 'account';
  const [activeTab, setActiveTab] = useState(initialMode);
  const [showForgotModal, setShowForgotModal] = useState(false);

  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('123456');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const { user, login } = useAuth();
  const navigate = useNavigate();

  // Tự động chuyển hướng nếu người dùng đã có phiên đăng nhập
  useEffect(() => {
    if (user?.role) {
      navigateByRole(user.role);
    }
  }, [user]);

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
        navigateByRole(res.data.user.role);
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
    navigateByRole(userData.role);
  };

  const fillDemo = (demoUser, demoPass) => {
    setUsername(demoUser);
    setPassword(demoPass);
    setError('');
    if (activeTab === 'face') {
      setActiveTab('account');
    }
  };

  return (
    <div className="min-h-screen w-full flex flex-col lg:flex-row bg-[#faf8ff] text-slate-800 antialiased overflow-x-hidden">
      {/* ========================================================= */}
      {/* NỬA TRÁI (LEFT HERO SECTION ~ 52%)                       */}
      {/* ========================================================= */}
      <div className="relative hidden lg:flex lg:w-[52%] xl:w-[54%] flex-col justify-between p-8 xl:p-12 text-white overflow-hidden select-none min-h-screen">
        {/* Background Campus Image */}
        <div className="absolute inset-0 z-0">
          <img
            src="https://lh3.googleusercontent.com/aida-public/AB6AXuARYoCPDZs7fVmpYsYoDP0V8E_4OFv4qSVlskdlS85gY4plF4HZLeVlfJ9QKwXZ5w956CJFiUqPhmpUaIGP7_DnyOPzGiiI-tZLRaSa3--3NCC00RZWc9IW0uA-z2mEj7jVL8gdEtz3PZqbwMbx99oUEIbS8X4IS6NmGzjedWuQVIW_r3uv4vjhCmSy_rCQB-Quonv98bNZ8HHvQReL_2pdROcEOWGjcpZ4vi-oDJ2HAOIY9WNm5R2zyA"
            alt="Khuôn viên Đại học Nguyễn Trãi"
            className="w-full h-full object-cover object-center filter brightness-[0.75] contrast-[1.05]"
          />
          {/* Deep Navy Gradient Overlay */}
          <div className="absolute inset-0 bg-gradient-to-tr from-[#06193a]/95 via-[#0b2b62]/85 to-[#164893]/75" />
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_30%,rgba(37,99,235,0.35)_0%,transparent_70%)]" />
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
      <div className="flex-1 flex flex-col justify-between px-6 sm:px-12 xl:px-20 py-8 bg-[#faf8ff] min-h-screen overflow-y-auto">
        {/* Mobile Header (hiển thị trên màn hình nhỏ) */}
        <div className="lg:hidden flex items-center justify-between pb-6 border-b border-slate-200/80 mb-4">
          <Link to="/" className="flex items-center gap-3">
            <div className="w-10 h-10 p-1 bg-white rounded-xl shadow-sm flex items-center justify-center border border-slate-200">
              <img
                src="/logo-smartedu2.png"
                alt="SmartEdu Logo"
                className="w-full h-full object-contain"
              />
            </div>
            <div>
              <h2 className="text-xs font-bold text-slate-800 uppercase tracking-wide">TRƯỜNG ĐH NGUYỄN TRÃI</h2>
              <p className="text-[11px] text-slate-500">Face Attendance Platform</p>
            </div>
          </Link>
          <span className="text-xs bg-emerald-50 text-emerald-700 px-2.5 py-1 rounded-full font-medium border border-emerald-200">
            Trực tuyến
          </span>
        </div>

        {/* Centered Form Container */}
        <div className="w-full max-w-[430px] mx-auto my-auto py-4">
          {/* Login Card Header */}
          <div className="text-center mb-6">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#001944] tracking-tight">
              {activeTab === 'face' ? 'Đăng nhập Face AI' : 'Đăng nhập'}
            </h2>
            <p className="text-xs sm:text-[13px] text-slate-500 mt-2">
              {activeTab === 'face'
                ? 'Chào mừng bạn đến với hệ thống nhận diện khuôn mặt thông minh.'
                : 'Chào mừng bạn đến với hệ thống quản lý đào tạo và khảo thí.'}
            </p>
          </div>

          {/* Main Container Card */}
          <div className="bg-white rounded-2xl shadow-[0_4px_25px_rgba(0,25,68,0.06)] border border-slate-100 p-6 sm:p-7">
            {/* Toggle Tabs: Tài khoản vs Khuôn mặt */}
            <div className="grid grid-cols-2 p-1 bg-slate-100/90 rounded-xl mb-6 text-xs sm:text-sm font-semibold border border-slate-200/60" role="tablist">
              <button
                type="button"
                onClick={() => {
                  setActiveTab('account');
                  setError('');
                }}
                className={`py-2.5 px-3 rounded-lg flex items-center justify-center gap-1.5 transition cursor-pointer ${
                  activeTab === 'account'
                    ? 'bg-white text-[#0f3168] font-bold shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <User size={15} className={activeTab === 'account' ? 'text-[#0f3168]' : 'text-slate-500'} />
                <span>Tài khoản</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveTab('face');
                  setError('');
                }}
                className={`py-2.5 px-3 rounded-lg flex items-center justify-center gap-1.5 transition cursor-pointer ${
                  activeTab === 'face'
                    ? 'bg-white text-[#0B2356] font-bold shadow-sm border border-slate-200/80'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Camera size={15} className={activeTab === 'face' ? 'text-orange-500' : 'text-slate-500'} />
                <span>Khuôn mặt</span>
              </button>
            </div>

            {/* Error Message */}
            {error && (
              <div className="flex items-center gap-2 p-3 bg-red-50 border border-red-200 rounded-xl text-red-700 text-xs mb-4 animate-in fade-in">
                <AlertCircle size={15} className="flex-shrink-0 text-red-600" />
                <span className="font-medium text-[11px] sm:text-xs leading-normal">{error}</span>
              </div>
            )}

            {/* TAB 1: FORM ĐĂNG NHẬP MẬT KHẨU (Mẫu mauTrangLogin) */}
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
                      placeholder="Nhập email / mã SV / mã GV"
                      className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:border-[#144893] focus:ring-2 focus:ring-[#144893]/15 transition"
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
                      className="text-xs font-medium text-[#164893] hover:underline cursor-pointer"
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
                      className="w-full pl-10 pr-10 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:border-[#144893] focus:ring-2 focus:ring-[#144893]/15 transition"
                    />
                    <button
                      type="button"
                      aria-label="Hiện hoặc ẩn mật khẩu"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-600 focus:outline-none cursor-pointer"
                    >
                      {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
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
                    className="w-4 h-4 rounded text-[#164893] border-slate-300 focus:ring-[#164893]/30 cursor-pointer"
                  />
                  <label htmlFor="rememberMe" className="ml-2 text-xs text-slate-600 select-none cursor-pointer">
                    Ghi nhớ đăng nhập
                  </label>
                </div>

                {/* CTA Submit Button */}
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full mt-2 py-3 px-4 bg-[#144893] hover:bg-[#0f3773] active:bg-[#0b2854] text-white font-semibold text-xs sm:text-sm rounded-xl shadow-md shadow-blue-900/15 hover:shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-75"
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
                  onClick={() => alert('Cổng SSO Cán bộ & Sinh viên NTU đang hoạt động đồng bộ.')}
                  className="w-full py-2.5 px-4 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs sm:text-sm font-medium rounded-xl shadow-xs flex items-center justify-center gap-2.5 transition cursor-pointer"
                >
                  <GraduationCap size={16} className="text-[#144893]" />
                  <span>Đăng nhập qua Cổng thông tin NTU / HCMUT</span>
                </button>

                {/* Quick Demo Account Pills */}
                <div className="mt-5 pt-3 border-t border-slate-200/70 text-center">
                  <p className="text-[10px] uppercase font-bold tracking-wider text-slate-400 mb-2">
                    Đăng nhập kiểm thử (Demo)
                  </p>
                  <div className="grid grid-cols-4 gap-1.5 text-[11px]">
                    <button
                      type="button"
                      onClick={() => fillDemo('admin', '123456')}
                      className="py-1 px-1 bg-white hover:bg-blue-50 hover:text-[#144893] border border-slate-200 rounded-lg text-slate-600 transition cursor-pointer shadow-2xs font-medium"
                    >
                      Admin
                    </button>
                    <button
                      type="button"
                      onClick={() => fillDemo('chungtrinh', '123456')}
                      className="py-1 px-1 bg-white hover:bg-blue-50 hover:text-[#144893] border border-slate-200 rounded-lg text-slate-600 transition cursor-pointer shadow-2xs font-medium"
                    >
                      QL Khoa
                    </button>
                    <button
                      type="button"
                      onClick={() => fillDemo('gv01', '123456')}
                      className="py-1 px-1 bg-white hover:bg-blue-50 hover:text-[#144893] border border-slate-200 rounded-lg text-slate-600 transition cursor-pointer shadow-2xs font-medium"
                    >
                      Giảng viên
                    </button>
                    <button
                      type="button"
                      onClick={() => fillDemo('sv01', '123456')}
                      className="py-1 px-1 bg-white hover:bg-blue-50 hover:text-[#144893] border border-slate-200 rounded-lg text-slate-600 transition cursor-pointer shadow-2xs font-medium"
                    >
                      Sinh viên
                    </button>
                  </div>
                </div>
              </form>
            )}

            {/* TAB 2: KHUNG CAMERA NHẬN DIỆN FACE AI (Mẫu mauTrangLogin_face) */}
            {activeTab === 'face' && (
              <FaceCameraScanner
                onSuccess={handleFaceSuccess}
                onError={(err) => setError(err)}
                onSwitchToAccount={() => {
                  setActiveTab('account');
                  setError('');
                }}
                onSelectDemo={(user, pass) => fillDemo(user, pass)}
              />
            )}
          </div>

          {/* Registration Help Footer */}
          <div className="text-center text-xs text-slate-500 pt-4">
            Chưa có tài khoản quản trị?
            <a href="#" className="text-[#144893] hover:underline font-semibold ml-1">
              Liên hệ Phòng Đào tạo (Đăng ký)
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
