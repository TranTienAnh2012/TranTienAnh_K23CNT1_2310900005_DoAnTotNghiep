import React, { useState, useRef, useEffect } from 'react';
import { Link, NavLink, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../../../hooks/useAuth';
import {
  ArrowRight,
  ChevronDown,
  Menu,
  X,
  LogIn,
  LogOut,
  User,
  LayoutDashboard,
  GraduationCap
} from 'lucide-react';

export default function AdmissionsHeader() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, isAuthenticated, logout } = useAuth();

  const [studentDropdownOpen, setStudentDropdownOpen] = useState(false);
  const [schoolsDropdownOpen, setSchoolsDropdownOpen] = useState(false);
  const [moreNavDropdownOpen, setMoreNavDropdownOpen] = useState(false);
  const [accountDropdownOpen, setAccountDropdownOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);

  const studentDropdownRef = useRef(null);
  const schoolsDropdownRef = useRef(null);
  const moreNavDropdownRef = useRef(null);
  const accountDropdownRef = useRef(null);

  // Theo dõi vị trí cuộn trang với cơ chế Hysteresis (vùng đệm trễ 60px - 130px) + requestAnimationFrame chống nháy 100%
  useEffect(() => {
    let ticking = false;

    const handleScroll = () => {
      if (!ticking) {
        window.requestAnimationFrame(() => {
          const y = window.scrollY;
          // Ngưỡng bật: khi cuộn xuống qua 130px (đã cuộn qua toàn bộ header)
          if (y > 130) {
            setIsScrolled(true);
          } 
          // Ngưỡng tắt: chỉ khi cuộn ngược lại hẳn sát đỉnh (< 60px)
          else if (y < 60) {
            setIsScrolled(false);
          }
          ticking = false;
        });
        ticking = true;
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();

    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Close dropdowns on click outside or Escape
  useEffect(() => {
    function handleClickOutside(event) {
      if (studentDropdownRef.current && !studentDropdownRef.current.contains(event.target)) {
        setStudentDropdownOpen(false);
      }
      if (schoolsDropdownRef.current && !schoolsDropdownRef.current.contains(event.target)) {
        setSchoolsDropdownOpen(false);
      }
      if (moreNavDropdownRef.current && !moreNavDropdownRef.current.contains(event.target)) {
        setMoreNavDropdownOpen(false);
      }
      if (accountDropdownRef.current && !accountDropdownRef.current.contains(event.target)) {
        setAccountDropdownOpen(false);
      }
    }
    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        setStudentDropdownOpen(false);
        setSchoolsDropdownOpen(false);
        setMoreNavDropdownOpen(false);
        setAccountDropdownOpen(false);
        setMobileMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  // Close mobile drawer on route change
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  const dashboardLink =
    isAuthenticated && user
      ? user.role === 'admin'
        ? '/admin'
        : user.role === 'faculty_manager'
          ? '/faculty'
          : user.role === 'teacher'
            ? '/teacher'
            : '/student'
      : '/login';

  const roleLabel =
    user?.role === 'admin'
      ? 'Quản trị viên'
      : user?.role === 'faculty_manager'
        ? 'Quản lý Khoa'
        : user?.role === 'teacher'
          ? 'Giảng viên'
          : 'Sinh viên';

  const displayName = user?.profile?.ho_ten || user?.username || 'Tài khoản';

  const navLinkClass = ({ isActive }) =>
    `transition-colors py-1.5 font-semibold rounded focus-visible:outline-none focus-visible:ring-2 ${
      isScrolled
        ? isActive
          ? 'text-white border-b-2 border-sky-300 font-bold focus-visible:ring-white/80'
          : 'text-blue-100/90 hover:text-white focus-visible:ring-white/80'
        : isActive
          ? 'text-[#1B4498] border-b-2 border-[#1B4498] font-bold focus-visible:ring-blue-500'
          : 'text-slate-700 hover:text-[#1B4498] focus-visible:ring-blue-500'
    }`;

  const mobileNavLinkClass = ({ isActive }) =>
    `block px-3 py-2.5 min-h-[44px] flex items-center text-sm font-semibold rounded-lg transition-colors ${
      isActive
        ? 'text-[#1B4498] bg-blue-50 font-bold'
        : 'text-slate-800 hover:text-[#1B4498] hover:bg-blue-50/70'
    }`;

  return (
    <header className="w-full relative z-40">
      {/* Tier 1: Top Utility Bar - Nằm tự nhiên ở đầu trang */}
      <div className="bg-[#1B4498] text-white text-xs select-none">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 flex items-center justify-between min-h-[44px] gap-2 sm:gap-4">
          
          {/* Left: Schools list (Tách dropdown Xem thêm ra ngoài vùng overflow-x-auto để không bị cắt) */}
          <div className="flex items-center gap-2 sm:gap-3 min-w-0 shrink">
            <div className="flex items-center gap-2 sm:gap-3 text-[11px] sm:text-xs font-semibold text-white/90 overflow-x-auto whitespace-nowrap py-1 min-w-0 scrollbar-none [scrollbar-width:none]">
              <Link to="/tuyensinh/nganh-hoc" className="hover:text-sky-200 transition-colors shrink-0">CNTT &amp; AI</Link>
              <span className="text-white/30 shrink-0" aria-hidden="true">|</span>
              <Link to="/tuyensinh/nganh-hoc" className="hover:text-sky-200 transition-colors shrink-0">Kinh tế</Link>
              <span className="text-white/30 shrink-0 hidden sm:inline" aria-hidden="true">|</span>
              <Link to="/tuyensinh/nganh-hoc" className="hover:text-sky-200 transition-colors shrink-0 hidden sm:inline">Kỹ thuật</Link>
              <span className="text-white/30 shrink-0 hidden lg:inline" aria-hidden="true">|</span>
              <Link to="/tuyensinh/nganh-hoc" className="hover:text-sky-200 transition-colors shrink-0 hidden lg:inline">NN-KHXH</Link>
              <span className="text-white/30 shrink-0 hidden xl:inline" aria-hidden="true">|</span>
              <Link to="/tuyensinh/nganh-hoc" className="hover:text-sky-200 transition-colors shrink-0 hidden xl:inline">Sức khỏe</Link>
              <span className="text-white/30 shrink-0 hidden xl:inline" aria-hidden="true">|</span>
              <Link to="/tuyensinh/nganh-hoc" className="hover:text-sky-200 transition-colors shrink-0 hidden xl:inline">Du lịch</Link>
            </div>

            {/* Dropdown xem thêm đặt NGOÀI vùng overflow-x-auto */}
            <div className="relative items-center shrink-0 hidden sm:inline-flex" ref={schoolsDropdownRef}>
              <button
                type="button"
                aria-expanded={schoolsDropdownOpen}
                aria-haspopup="true"
                onClick={() => setSchoolsDropdownOpen(!schoolsDropdownOpen)}
                className="hover:text-sky-200 transition-colors shrink-0 font-medium inline-flex items-center gap-1 cursor-pointer min-h-[44px] px-1.5 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
              >
                <span>Xem thêm</span>
                <ChevronDown className={`w-3 h-3 opacity-80 transition-transform ${schoolsDropdownOpen ? 'rotate-180' : ''}`} />
              </button>
              {schoolsDropdownOpen && (
                <div className="absolute left-0 top-full mt-1.5 w-60 max-w-[calc(100vw-24px)] bg-white rounded-xl shadow-2xl border border-slate-200 py-2 px-2.5 z-50 text-slate-800 text-xs font-normal normal-case animate-dropdown-in">
                  <Link to="/tuyensinh/nganh-hoc" onClick={() => setSchoolsDropdownOpen(false)} className="block px-2.5 py-2 text-slate-700 hover:text-[#1B4498] hover:bg-blue-50 rounded-lg transition-colors">
                    Trường Du lịch &amp; Khách sạn
                  </Link>
                  <Link to="/tuyensinh/nganh-hoc" onClick={() => setSchoolsDropdownOpen(false)} className="block px-2.5 py-2 text-slate-700 hover:text-[#1B4498] hover:bg-blue-50 rounded-lg transition-colors">
                    Khối ngành Sức khỏe &amp; Sinh học
                  </Link>
                  <Link to="/tuyensinh/trai-nghiem" onClick={() => setSchoolsDropdownOpen(false)} className="block px-2.5 py-2 text-slate-700 hover:text-[#1B4498] hover:bg-blue-50 rounded-lg transition-colors">
                    Viện Nghiên cứu Đổi mới sáng tạo
                  </Link>
                </div>
              )}
            </div>
          </div>

          {/* Right: Tools & Student Portal */}
          <div className="shrink-0 flex items-center gap-2 sm:gap-3 text-[11px] sm:text-xs font-semibold text-white/90 whitespace-nowrap pl-2 border-l border-white/20">
            {/* Sinh viên dropdown */}
            <div className="relative inline-flex items-center text-left" ref={studentDropdownRef}>
              <button
                type="button"
                aria-expanded={studentDropdownOpen}
                aria-haspopup="true"
                onClick={() => setStudentDropdownOpen(!studentDropdownOpen)}
                className="inline-flex items-center gap-1 min-h-[44px] px-1 hover:text-sky-200 transition-colors cursor-pointer text-[11px] sm:text-xs font-semibold text-white/95 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
              >
                <GraduationCap className="w-3.5 h-3.5 text-sky-200" />
                <span>Sinh viên</span>
                <ChevronDown className={`w-3 h-3 opacity-80 transition-transform ${studentDropdownOpen ? 'rotate-180' : ''}`} />
              </button>

              {studentDropdownOpen && (
                <div className="absolute right-0 top-full mt-1.5 w-64 max-w-[calc(100vw-24px)] bg-white rounded-xl shadow-2xl border border-slate-200 py-2 px-2.5 z-50 text-slate-800 text-xs font-normal normal-case animate-dropdown-in">
                  <Link
                    to="/login"
                    onClick={() => setStudentDropdownOpen(false)}
                    className="block py-2.5 px-2 text-slate-800 hover:text-[#1B4498] hover:bg-blue-50 rounded-lg font-semibold transition-colors"
                  >
                    Cổng thông tin đào tạo SmartEdu
                  </Link>
                  <Link
                    to="/doi-song-sinh-vien"
                    onClick={() => setStudentDropdownOpen(false)}
                    className="block py-2 px-2 text-slate-700 hover:text-[#1B4498] hover:bg-blue-50 rounded-lg transition-colors"
                  >
                    Hoạt động sinh viên &amp; CLB
                  </Link>
                  <Link
                    to="/tuyensinh/xet-tuyen"
                    onClick={() => setStudentDropdownOpen(false)}
                    className="block py-2 px-2 text-slate-700 hover:text-[#1B4498] hover:bg-blue-50 rounded-lg transition-colors"
                  >
                    Sổ tay thí sinh &amp; xét tuyển
                  </Link>
                </div>
              )}
            </div>

            <span className="text-white/30 hidden sm:inline" aria-hidden="true">|</span>
            <Link to="/" className="hidden sm:inline-flex items-center min-h-[44px] hover:text-sky-200 transition-colors">
              Trang chủ NTU
            </Link>
            <span className="text-white/30" aria-hidden="true">|</span>

            {/* Login / Active Session Dropdown */}
            {isAuthenticated && user ? (
              <div className="relative inline-flex items-center text-left" ref={accountDropdownRef}>
                <button
                  type="button"
                  aria-expanded={accountDropdownOpen}
                  aria-haspopup="true"
                  onClick={() => setAccountDropdownOpen(!accountDropdownOpen)}
                  className="hover:text-sky-200 transition-colors inline-flex items-center gap-1.5 min-h-[44px] px-1.5 font-bold text-sky-100 cursor-pointer rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
                  title={`Đang đăng nhập: ${displayName} (${roleLabel})`}
                >
                  <User className="w-3.5 h-3.5 text-sky-200" />
                  <span className="max-w-[110px] truncate">{user.username || displayName}</span>
                  <ChevronDown className={`w-3 h-3 opacity-80 transition-transform ${accountDropdownOpen ? 'rotate-180' : ''}`} />
                </button>
                {accountDropdownOpen && (
                  <div className="absolute right-0 top-full mt-1.5 w-60 max-w-[calc(100vw-24px)] bg-white rounded-xl shadow-2xl border border-slate-200 py-2 px-2.5 z-50 text-slate-800 text-xs font-normal normal-case animate-dropdown-in">
                    <div className="px-2.5 py-2 border-b border-slate-100 mb-1">
                      <div className="text-[10px] uppercase font-bold text-slate-400">Đang đăng nhập ({roleLabel})</div>
                      <div className="text-xs font-bold text-slate-900 truncate mt-0.5">{displayName}</div>
                    </div>
                    <Link
                      to={dashboardLink}
                      onClick={() => setAccountDropdownOpen(false)}
                      className="flex items-center gap-2 py-2 px-2.5 text-slate-800 hover:text-[#1B4498] hover:bg-blue-50 rounded-lg font-semibold transition-colors"
                    >
                      <LayoutDashboard className="w-3.5 h-3.5 text-[#1B4498]" />
                      <span>Vào Cổng làm việc</span>
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        setAccountDropdownOpen(false);
                        logout();
                      }}
                      className="w-full flex items-center gap-2 py-2 px-2.5 text-rose-600 hover:bg-rose-50 rounded-lg font-semibold transition-colors cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Đăng xuất</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <Link
                to="/login"
                className="hover:text-sky-200 transition-colors inline-flex items-center gap-1 min-h-[44px] font-bold text-sky-100"
                title="Đăng nhập tài khoản SmartEdu"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Đăng nhập</span>
              </Link>
            )}
          </div>

        </div>
      </div>

      {/* Tier 2: Main Navigation Bar (Có placeholder giữ chỗ h-16 sm:h-20 chống nháy 100%) */}
      <div className="h-16 sm:h-20 w-full">
        <div className={`w-full transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
          isScrolled
            ? 'fixed top-0 left-0 right-0 z-50 bg-[#1B4498] shadow-lg shadow-blue-950/25 border-b border-blue-900/60 animate-header-slide-down'
            : 'relative bg-white border-b border-slate-200/80'
        }`}>
        <nav aria-label="Điều hướng tuyển sinh" className={`max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 flex items-center justify-between gap-1.5 sm:gap-5 relative z-40 transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
          isScrolled ? 'h-14 py-1' : 'h-16 sm:h-20'
        }`}>
          {/* Logo Branding */}
          <Link to="/tuyensinh" className="min-w-0 shrink flex items-center gap-1.5 sm:gap-3 group rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500" data-purpose="site-logo">
            <img
              src="/logo-smartedu2.png"
              alt="SmartEdu Platform"
              className={`object-contain shrink-0 rounded-lg bg-white p-0.5 group-hover:scale-105 transition-all duration-300 ${
                isScrolled ? 'h-8 w-8 sm:h-9 sm:w-9' : 'h-8 w-8 sm:h-11 sm:w-11'
              }`}
            />
            <div className={`flex flex-col border-l pl-2 sm:pl-3 leading-tight transition-colors duration-300 ${
              isScrolled ? 'border-white/30' : 'border-slate-200'
            }`}>
              <span className={`text-sm sm:text-base font-extrabold tracking-tight transition-colors ${
                isScrolled ? 'text-white' : 'text-[#0b192e] group-hover:text-[#1B4498]'
              }`}>
                Smart<span className="text-[#E85A2A]">Edu</span>
              </span>
              <span className={`text-[9px] sm:text-[10px] uppercase font-bold tracking-[0.12em] sm:tracking-[0.16em] ${
                isScrolled ? 'text-sky-200' : 'text-[#1B4498]'
              }`}>
                TUYỂN SINH 2026
              </span>
            </div>
            <span className={`ml-1 pl-2.5 border-l text-[10px] font-semibold tracking-wider uppercase leading-snug hidden sm:inline-block shrink-0 transition-colors duration-300 ${
              isScrolled ? 'border-white/30 text-white/90' : 'border-slate-300 text-slate-600'
            }`}>
              Đại học<br />Nguyễn Trãi
            </span>
          </Link>

          {/* Navigation Menu Items (Desktop ≥ 1280px with React Router DOM) */}
          <ul className="hidden xl:flex items-center space-x-6 2xl:space-x-8 text-[14px] 2xl:text-[15px] font-semibold whitespace-nowrap">
            <li><NavLink to="/tuyensinh" end className={navLinkClass}>Tổng quan</NavLink></li>
            <li><NavLink to="/tuyensinh/xet-tuyen" className={navLinkClass}>Phương thức xét tuyển</NavLink></li>
            <li><NavLink to="/tuyensinh/nganh-hoc" className={navLinkClass}>Ngành đào tạo</NavLink></li>
            <li><NavLink to="/tuyensinh/trai-nghiem" className={navLinkClass}>Trải nghiệm học tập</NavLink></li>
            <li><NavLink to="/tuyensinh/hoc-phi" className={navLinkClass}>Học phí &amp; Học bổng</NavLink></li>
            <li><NavLink to="/tuyensinh/faq" className={navLinkClass}>Hỏi đáp FAQ</NavLink></li>
          </ul>

          {/* Medium Screen Nav (1024px - 1279px) */}
          <ul className="hidden lg:flex xl:hidden items-center space-x-4 text-xs font-semibold whitespace-nowrap">
            <li><NavLink to="/tuyensinh" end className={navLinkClass}>Tổng quan</NavLink></li>
            <li><NavLink to="/tuyensinh/xet-tuyen" className={navLinkClass}>Xét tuyển</NavLink></li>
            <li><NavLink to="/tuyensinh/nganh-hoc" className={navLinkClass}>Ngành học</NavLink></li>
            <li><NavLink to="/tuyensinh/hoc-phi" className={navLinkClass}>Học phí</NavLink></li>
            
            <li className="relative" ref={moreNavDropdownRef}>
              <button
                type="button"
                aria-expanded={moreNavDropdownOpen}
                aria-haspopup="true"
                onClick={() => setMoreNavDropdownOpen(!moreNavDropdownOpen)}
                className={`transition-colors flex items-center gap-1 cursor-pointer py-1.5 font-semibold ${
                  isScrolled ? 'text-blue-100 hover:text-white' : 'text-slate-700 hover:text-[#1B4498]'
                }`}
              >
                <span>Mục khác</span>
                <ChevronDown className="w-3.5 h-3.5" />
              </button>
              {moreNavDropdownOpen && (
                <div className="absolute right-0 top-full mt-2 bg-white rounded-xl shadow-2xl border border-slate-200 p-2 text-xs min-w-[190px] max-w-[calc(100vw-24px)] z-50 animate-dropdown-in">
                  <Link to="/tuyensinh/trai-nghiem" onClick={() => setMoreNavDropdownOpen(false)} className="block px-3 py-2 text-slate-700 hover:text-[#1B4498] hover:bg-blue-50 rounded-lg">
                    Trải nghiệm học tập
                  </Link>
                  <Link to="/tuyensinh/faq" onClick={() => setMoreNavDropdownOpen(false)} className="block px-3 py-2 text-slate-700 hover:text-[#1B4498] hover:bg-blue-50 rounded-lg">
                    Hỏi đáp tuyển sinh (FAQ)
                  </Link>
                  <Link to="/" onClick={() => setMoreNavDropdownOpen(false)} className="block px-3 py-2 text-slate-700 hover:text-[#1B4498] hover:bg-blue-50 rounded-lg">
                    Trang chủ NTU
                  </Link>
                </div>
              )}
            </li>
          </ul>

          {/* CTA Action Button & Mobile Trigger */}
          <div className="shrink-0 flex items-center gap-1 sm:gap-2.5">
            <Link
              to="/tuyensinh/dang-ky"
              className="human-interactive inline-flex items-center justify-center gap-1 sm:gap-1.5 min-h-[38px] sm:min-h-[44px] px-3 sm:px-5 bg-[#C84316] hover:bg-[#B03912] text-white text-[11px] sm:text-sm font-semibold rounded-full shadow-sm transition-all cursor-pointer whitespace-nowrap"
            >
              <span className="sm:hidden">Tư vấn</span>
              <span className="hidden sm:inline">Đăng ký tư vấn</span>
              <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
            </Link>

            {/* Mobile Drawer Trigger */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-expanded={mobileMenuOpen}
              className={`lg:hidden w-10 h-10 sm:w-11 sm:h-11 inline-flex items-center justify-center rounded-lg transition-colors cursor-pointer ${
                isScrolled ? 'text-white hover:bg-white/10' : 'text-slate-700 hover:text-[#1B4498] hover:bg-blue-50'
              }`}
              aria-label="Mở Menu"
            >
              {mobileMenuOpen ? <X size={21} /> : <Menu size={21} />}
            </button>
          </div>
        </nav>
      </div>
      </div>

      {/* Mobile Slide-over Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu điều hướng tuyển sinh">
          <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm" onClick={() => setMobileMenuOpen(false)} />
          <div className="fixed inset-y-0 right-0 max-w-xs w-[85vw] sm:w-full bg-white shadow-2xl flex flex-col z-50 animate-fade-in">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <div className="flex items-center space-x-2.5">
                <img
                  src="/logo-smartedu2.png"
                  alt="NTU Logo"
                  className="w-8 h-8 object-contain rounded"
                />
                <div>
                  <span className="font-extrabold text-sm text-[#0b192e]">Smart<span className="text-[#E85A2A]">Edu</span> Tuyển sinh</span>
                  <span className="text-[10px] block text-slate-500 font-semibold uppercase">Đại học Nguyễn Trãi 2026</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Đóng menu"
                className="w-11 h-11 min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-200 transition-colors"
              >
                <X size={20} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-1">
              <NavLink to="/tuyensinh" end className={mobileNavLinkClass} onClick={() => setMobileMenuOpen(false)}>
                Tổng quan Tuyển sinh 2026
              </NavLink>
              <NavLink to="/tuyensinh/xet-tuyen" className={mobileNavLinkClass} onClick={() => setMobileMenuOpen(false)}>
                Phương thức &amp; Đề án xét tuyển
              </NavLink>
              <NavLink to="/tuyensinh/nganh-hoc" className={mobileNavLinkClass} onClick={() => setMobileMenuOpen(false)}>
                Ngành đào tạo &amp; Chỉ tiêu
              </NavLink>
              <NavLink to="/tuyensinh/trai-nghiem" className={mobileNavLinkClass} onClick={() => setMobileMenuOpen(false)}>
                Trải nghiệm học tập &amp; Nghiên cứu
              </NavLink>
              <NavLink to="/tuyensinh/hoc-phi" className={mobileNavLinkClass} onClick={() => setMobileMenuOpen(false)}>
                Học phí &amp; Chính sách học bổng
              </NavLink>
              <NavLink to="/tuyensinh/faq" className={mobileNavLinkClass} onClick={() => setMobileMenuOpen(false)}>
                Hỏi đáp tuyển sinh (FAQ)
              </NavLink>

              <div className="pt-4 mt-4 border-t border-slate-100 space-y-2">
                <Link
                  to="/"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center min-h-[44px] px-3 py-2 text-xs font-semibold text-slate-700 hover:text-[#1B4498] hover:bg-blue-50 rounded-lg"
                >
                  ← Về Trang chủ Đại học Nguyễn Trãi
                </Link>
                {isAuthenticated && user ? (
                  <div className="space-y-1.5 pt-1">
                    <div className="px-3 text-[11px] text-slate-500">
                      Đang đăng nhập: <strong className="text-slate-800">{displayName}</strong> ({roleLabel})
                    </div>
                    <Link
                      to={dashboardLink}
                      onClick={() => setMobileMenuOpen(false)}
                      className="flex items-center min-h-[44px] px-3 py-2 text-xs font-semibold text-[#1B4498] bg-blue-50/70 hover:bg-blue-100 rounded-lg"
                    >
                      Vào Cổng làm việc ({roleLabel}) →
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        setMobileMenuOpen(false);
                        logout();
                      }}
                      className="w-full flex items-center gap-2 min-h-[44px] px-3 py-2 text-xs font-semibold text-rose-600 bg-rose-50 hover:bg-rose-100 rounded-lg"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Đăng xuất tài khoản</span>
                    </button>
                  </div>
                ) : (
                  <Link
                    to="/login"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center min-h-[44px] px-3 py-2 text-xs font-semibold text-[#1B4498] bg-blue-50/70 hover:bg-blue-100 rounded-lg"
                  >
                    Đăng nhập cổng đào tạo SmartEdu →
                  </Link>
                )}
              </div>
            </div>

            <div className="p-4 border-t border-slate-200 bg-slate-50">
              <Link
                to="/tuyensinh/dang-ky"
                onClick={() => setMobileMenuOpen(false)}
                className="w-full min-h-[44px] flex items-center justify-center gap-2 px-4 py-3 bg-[#1B4498] hover:bg-[#15367A] text-white font-bold text-xs rounded-xl shadow transition-colors"
              >
                <span>Đăng ký nhận tư vấn xét tuyển</span>
                <ArrowRight size={14} />
              </Link>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}

