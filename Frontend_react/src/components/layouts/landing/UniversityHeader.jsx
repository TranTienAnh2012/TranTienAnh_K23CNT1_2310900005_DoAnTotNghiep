import React, { useState, useRef, useEffect } from 'react';
import { Link, NavLink, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../../hooks/useAuth';
import {
  Search,
  ChevronDown,
  ChevronRight,
  Menu,
  X,
  GraduationCap,
  BookOpen,
  UserCheck,
  Calendar,
  Shield,
  Building2,
  LogOut
} from 'lucide-react';

export default function UniversityHeader() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, isAuthenticated, logout } = useAuth();

  const [studentDropdownOpen, setStudentDropdownOpen] = useState(false);
  const [schoolsDropdownOpen, setSchoolsDropdownOpen] = useState(false);
  const [moreNavDropdownOpen, setMoreNavDropdownOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchModalOpen, setSearchModalOpen] = useState(false);
  const [headerSearchKeyword, setHeaderSearchKeyword] = useState('');
  const [isScrolled, setIsScrolled] = useState(false);

  const studentDropdownRef = useRef(null);
  const schoolsDropdownRef = useRef(null);
  const moreNavDropdownRef = useRef(null);

  // Theo dõi vị trí cuộn trang với cơ chế Hysteresis (vùng đệm trễ 60px - 130px) + requestAnimationFrame chống nháy
  useEffect(() => {
    let ticking = false;

    const handleScroll = () => {
      if (!ticking) {
        window.requestAnimationFrame(() => {
          const y = window.scrollY;
          if (y > 130) {
            setIsScrolled(true);
          } else if (y < 60) {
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

  // Đóng dropdown khi click ra ngoài và đóng toàn bộ popover/modal khi bấm phím Esc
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
    }

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        setStudentDropdownOpen(false);
        setSchoolsDropdownOpen(false);
        setMoreNavDropdownOpen(false);
        setMobileMenuOpen(false);
        setSearchModalOpen(false);
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  // Tự đóng mobile drawer khi đổi route
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  const studentPortalLink = isAuthenticated && user?.role === 'student' ? '/student' : '/login/student';
  const teacherPortalLink = isAuthenticated && user?.role === 'teacher' ? '/teacher' : '/login/teacher';
  const facultyPortalLink = isAuthenticated && user?.role === 'faculty_manager' ? '/faculty' : '/login/faculty';
  const adminPortalLink = isAuthenticated && user?.role === 'admin' ? '/admin' : '/login/admin';

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (headerSearchKeyword.trim()) {
      navigate(`/tuyensinh?q=${encodeURIComponent(headerSearchKeyword.trim())}`);
      setSearchModalOpen(false);
    }
  };

  const navLinkClass = ({ isActive }) =>
    `py-1.5 transition-colors font-semibold rounded focus-visible:outline-none focus-visible:ring-2 ${
      isScrolled
        ? isActive
          ? 'text-white border-b-2 border-sky-300 font-bold focus-visible:ring-white/80'
          : 'text-blue-100/90 hover:text-white focus-visible:ring-white/80'
        : isActive
          ? 'text-[#1B4498] border-b-2 border-[#1B4498] font-bold focus-visible:ring-blue-500'
          : 'text-slate-700 hover:text-[#1B4498] focus-visible:ring-blue-500'
    }`;

  const mobileNavLinkClass = ({ isActive }) =>
    `block px-3 py-2.5 text-sm font-semibold rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
      isActive
        ? 'text-[#1B4498] bg-blue-50 font-bold'
        : 'text-slate-700 hover:text-[#1B4498] hover:bg-blue-50/60'
    }`;

  return (
    <header className="w-full relative z-40">
      {/* =====================================================================
          TIER 1: TOP UTILITY BAR (#1b4498)
      ===================================================================== */}
      <div className="bg-[#1b4498] text-white text-xs select-none">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 flex items-center justify-between min-h-[40px] gap-2 sm:gap-4">

          {/* Left: Khối ngành (tách dropdown Xem thêm ra ngoài vùng overflow-x-auto để không bị cắt) */}
          <div className="flex items-center gap-2 sm:gap-3 min-w-0 shrink">
            <div className="flex items-center gap-2 sm:gap-3 overflow-x-auto whitespace-nowrap py-1.5 text-[11px] sm:text-xs min-w-0 pr-1 scrollbar-none [scrollbar-width:none]">
              <span className="text-blue-200/80 font-semibold uppercase text-[10px] tracking-wider hidden lg:inline-block shrink-0">
                Đơn vị đào tạo:
              </span>
              <Link to="/dao-tao" className="hover:text-sky-200 transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 rounded">
                Khoa CNTT &amp; AI
              </Link>
              <span className="text-white/30 font-light shrink-0" aria-hidden="true">|</span>
              <Link to="/dao-tao" className="hover:text-sky-200 transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 rounded">
                Khoa Kinh tế
              </Link>
              <span className="text-white/30 font-light shrink-0 hidden sm:inline" aria-hidden="true">|</span>
              <Link to="/dao-tao" className="hover:text-sky-200 transition-colors shrink-0 hidden sm:inline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 rounded">
                Khoa Kiến trúc &amp; Mỹ thuật
              </Link>
              <span className="text-white/30 font-light shrink-0 hidden lg:inline" aria-hidden="true">|</span>
              <Link to="/dao-tao" className="hover:text-sky-200 transition-colors shrink-0 hidden lg:inline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 rounded">
                Khoa Ngoại ngữ
              </Link>
            </div>

            {/* Dropdown Xem thêm đặt ngoài vùng overflow-x-auto */}
            <div className="relative items-center shrink-0 hidden sm:inline-flex" ref={schoolsDropdownRef}>
              <button
                type="button"
                aria-expanded={schoolsDropdownOpen}
                aria-haspopup="true"
                onClick={() => setSchoolsDropdownOpen(!schoolsDropdownOpen)}
                className="hover:text-sky-200 transition-colors font-medium inline-flex items-center gap-1 cursor-pointer min-h-[40px] px-1.5 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
              >
                <span>Xem thêm</span>
                <ChevronDown className={`w-3 h-3 opacity-80 transition-transform duration-200 ${schoolsDropdownOpen ? 'rotate-180' : ''}`} />
              </button>

              {schoolsDropdownOpen && (
                <div className="absolute left-0 top-full mt-1.5 z-50 bg-white rounded-xl shadow-2xl border border-slate-200 min-w-[230px] max-w-[calc(100vw-24px)] p-2 text-left animate-dropdown-in">
                  <div className="px-3 py-1.5 text-[10px] font-bold text-slate-400 uppercase tracking-wider border-b border-slate-100">
                    Khoa &amp; Viện trực thuộc NTU
                  </div>
                  <Link
                    to="/dao-tao"
                    onClick={() => setSchoolsDropdownOpen(false)}
                    className="block px-3 py-2 text-xs font-medium text-slate-700 hover:text-[#1B4498] hover:bg-blue-50 rounded-lg transition-colors"
                  >
                    Khoa Truyền thông &amp; Quan hệ công chúng
                  </Link>
                  <Link
                    to="/dao-tao"
                    onClick={() => setSchoolsDropdownOpen(false)}
                    className="block px-3 py-2 text-xs font-medium text-slate-700 hover:text-[#1B4498] hover:bg-blue-50 rounded-lg transition-colors"
                  >
                    Khoa Quản trị Kinh doanh &amp; Du lịch
                  </Link>
                  <Link
                    to="/nghien-cuu"
                    onClick={() => setSchoolsDropdownOpen(false)}
                    className="block px-3 py-2 text-xs font-medium text-slate-700 hover:text-[#1B4498] hover:bg-blue-50 rounded-lg transition-colors"
                  >
                    Viện Nghiên cứu Đổi mới sáng tạo
                  </Link>
                </div>
              )}
            </div>
          </div>

          {/* Right: Thư viện & Cổng thông tin Dropdown */}
          <div className="flex items-center gap-2.5 sm:gap-3.5 text-[11px] sm:text-xs shrink-0 whitespace-nowrap pl-2 border-l border-white/20">
            <Link
              to="/doi-song-sinh-vien"
              className="hover:text-sky-200 transition-colors hidden sm:inline font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 rounded"
            >
              Thư viện
            </Link>

            <span className="text-white/30 font-light hidden sm:inline" aria-hidden="true">|</span>

            {/* Cổng thông tin Dropdown */}
            <div className="relative inline-flex items-center" ref={studentDropdownRef}>
              <button
                type="button"
                aria-expanded={studentDropdownOpen}
                aria-haspopup="true"
                onClick={() => setStudentDropdownOpen(!studentDropdownOpen)}
                className="hover:text-sky-200 transition-colors flex items-center gap-1.5 font-semibold cursor-pointer min-h-[44px] px-1.5 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
              >
                <GraduationCap className="w-3.5 h-3.5 text-sky-200" />
                <span>Cổng thông tin</span>
                <ChevronDown className={`w-3 h-3 opacity-80 transition-transform duration-200 ${studentDropdownOpen ? 'rotate-180' : ''}`} />
              </button>

              {studentDropdownOpen && (
                <div className="absolute right-0 top-full mt-1.5 z-50 bg-white rounded-xl shadow-2xl border border-slate-200 w-[290px] max-w-[calc(100vw-24px)] p-2 text-left animate-dropdown-in">
                  <div className="px-3 py-1.5 text-[10px] font-bold text-slate-400 uppercase tracking-wider border-b border-slate-100 flex items-center justify-between mb-1">
                    <span>Cổng thông tin SmartEdu</span>
                    <span className="text-[9px] bg-blue-50 text-blue-700 border border-blue-200 px-1.5 py-0.5 rounded font-bold">Online</span>
                  </div>

                  {isAuthenticated && user && (
                    <div className="mx-1 mb-1.5 px-2.5 py-2 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[10px] text-slate-500 font-semibold">Đang đăng nhập</div>
                        <div className="text-xs font-bold text-slate-900 truncate">
                          {user.profile?.ho_ten || user.username}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setStudentDropdownOpen(false);
                          logout();
                        }}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-rose-50 text-rose-600 hover:bg-rose-100 text-[11px] font-bold shrink-0 cursor-pointer"
                      >
                        <LogOut className="w-3 h-3" />
                        Đăng xuất
                      </button>
                    </div>
                  )}

                  {/* 1. Cổng Sinh viên */}
                  <Link
                    to={studentPortalLink}
                    onClick={() => setStudentDropdownOpen(false)}
                    className="flex items-center gap-3 px-3 py-2.5 text-xs hover:bg-blue-50/80 rounded-lg transition-colors group"
                  >
                    <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0 group-hover:bg-blue-600 group-hover:text-white transition-colors">
                      <GraduationCap className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-slate-900 font-bold group-hover:text-[#1B4498]">
                        {user?.role === 'student' ? 'Vào Cổng Sinh viên' : 'Cổng Sinh viên'}
                      </div>
                      <div className="text-[10px] text-slate-500 font-normal">Điểm danh Face AI, xem điểm, lịch học</div>
                    </div>
                  </Link>

                  {/* 2. Cổng Giảng viên */}
                  <Link
                    to={teacherPortalLink}
                    onClick={() => setStudentDropdownOpen(false)}
                    className="flex items-center gap-3 px-3 py-2.5 text-xs hover:bg-blue-50/80 rounded-lg transition-colors group"
                  >
                    <div className="w-8 h-8 rounded-lg bg-sky-50 text-sky-700 flex items-center justify-center shrink-0 group-hover:bg-[#1B4498] group-hover:text-white transition-colors">
                      <UserCheck className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-slate-900 font-bold group-hover:text-[#1B4498]">
                        {user?.role === 'teacher' ? 'Vào Cổng Giảng viên' : 'Cổng Giảng viên'}
                      </div>
                      <div className="text-[10px] text-slate-500 font-normal">Lịch dạy, duyệt điểm danh &amp; nhập điểm</div>
                    </div>
                  </Link>

                  {/* 3. Cổng Quản lý Khoa */}
                  <Link
                    to={facultyPortalLink}
                    onClick={() => setStudentDropdownOpen(false)}
                    className="flex items-center gap-3 px-3 py-2.5 text-xs hover:bg-blue-50/80 rounded-lg transition-colors group"
                  >
                    <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center shrink-0 group-hover:bg-[#1B4498] group-hover:text-white transition-colors">
                      <Building2 className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-slate-900 font-bold group-hover:text-[#1B4498]">
                        {user?.role === 'faculty_manager' ? 'Vào Cổng Khoa' : 'Cổng Quản lý Khoa'}
                      </div>
                      <div className="text-[10px] text-slate-500 font-normal">Kiểm duyệt bảng điểm &amp; CTĐT Khoa</div>
                    </div>
                  </Link>

                  {/* 4. Cổng Quản trị (Admin) */}
                  <Link
                    to={adminPortalLink}
                    onClick={() => setStudentDropdownOpen(false)}
                    className="flex items-center gap-3 px-3 py-2.5 text-xs hover:bg-slate-100 rounded-lg transition-colors group border-b border-dashed border-slate-100 mb-1"
                  >
                    <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center shrink-0 group-hover:bg-slate-900 group-hover:text-white transition-colors">
                      <Shield className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-slate-900 font-bold">
                        {user?.role === 'admin' ? 'Vào Cổng Quản trị' : 'Cổng Quản trị (Admin)'}
                      </div>
                      <div className="text-[10px] text-slate-500 font-normal">Điều hành hệ thống &amp; khóa sổ điểm</div>
                    </div>
                  </Link>

                  {/* Tiện ích thêm */}
                  <Link
                    to="/doi-song-sinh-vien"
                    onClick={() => setStudentDropdownOpen(false)}
                    className="flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-700 hover:text-[#1B4498] hover:bg-blue-50 rounded-lg transition-colors"
                  >
                    <Calendar className="w-3.5 h-3.5 text-slate-400" />
                    <span>Hoạt động phong trào &amp; CLB</span>
                  </Link>
                  <Link
                    to="/tin-tuc"
                    onClick={() => setStudentDropdownOpen(false)}
                    className="flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-700 hover:text-[#1B4498] hover:bg-blue-50 rounded-lg transition-colors"
                  >
                    <BookOpen className="w-3.5 h-3.5 text-slate-400" />
                    <span>Sổ tay sinh viên &amp; Quy chế</span>
                  </Link>
                </div>
              )}
            </div>
          </div>

        </div>
      </div>

      {/* =====================================================================
          TIER 2: MAIN HEADER NAVIGATION BAR (Placeholder h-16 sm:h-20 chống giật)
      ===================================================================== */}
      <div className="h-16 sm:h-20 w-full">
        <div
          className={`w-full transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
            isScrolled
              ? 'fixed top-0 left-0 right-0 z-50 bg-[#1b4498] shadow-lg shadow-blue-950/25 border-b border-blue-900/60 animate-header-slide-down'
              : 'relative bg-white border-b border-slate-200/90'
          }`}
        >
          <div
            className={`max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 flex items-center justify-between gap-1.5 sm:gap-4 lg:gap-6 relative z-30 transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
              isScrolled ? 'h-14 py-1' : 'h-16 sm:h-20'
            }`}
          >

            {/* Brand Logo (dùng ảnh local /logo-smartedu2.png đồng nhất, gọn gàng trên mobile 360-375px) */}
            <Link
              to="/"
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              aria-label="Trang chủ SmartEdu Đại học Nguyễn Trãi"
              className="flex items-center gap-1.5 sm:gap-3 group min-w-0 shrink rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              <img
                src="/logo-smartedu2.png"
                alt="Logo SmartEdu Đại học Nguyễn Trãi"
                className={`object-contain shrink-0 rounded transition-all duration-300 group-hover:scale-105 bg-white p-0.5 ${
                  isScrolled ? 'h-8 w-8 sm:h-9 sm:w-9' : 'h-8 w-8 sm:h-11 sm:w-11'
                }`}
              />
              <div className="flex flex-col leading-tight shrink-0">
                <span
                  className={`text-[15px] sm:text-xl font-extrabold tracking-tight transition-colors duration-300 ${
                    isScrolled ? 'text-white' : 'text-[#0b192e]'
                  }`}
                >
                  Smart<span className="text-[#E85A2A]">Edu</span>
                </span>
                <span
                  className={`text-[9px] font-bold tracking-widest uppercase transition-colors duration-300 hidden min-[420px]:block ${
                    isScrolled ? 'text-blue-200/80' : 'text-slate-500'
                  }`}
                >
                  Platform
                </span>
              </div>
              <span
                className={`ml-1 sm:ml-2 pl-2 sm:pl-3 border-l text-[10px] sm:text-[11px] font-semibold tracking-wider uppercase leading-snug hidden sm:inline-block shrink-0 transition-colors duration-300 ${
                  isScrolled ? 'border-white/30 text-white/90' : 'border-slate-300 text-slate-600'
                }`}
              >
                Đại học<br />Nguyễn Trãi
              </span>
            </Link>

            {/* Main Navigation Menu (Desktop xl+) */}
            <nav aria-label="Điều hướng chính" className="hidden xl:flex items-center gap-5 2xl:gap-7 text-sm font-semibold whitespace-nowrap">
              <NavLink to="/" end onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} className={navLinkClass}>
                Trang chủ
              </NavLink>
              <NavLink to="/gioi-thieu" className={navLinkClass}>
                Giới thiệu
              </NavLink>
              <NavLink to="/tin-tuc" className={navLinkClass}>
                Tin tức
              </NavLink>
              <NavLink to="/tuyensinh" className={navLinkClass}>
                Tuyển sinh
              </NavLink>
              <NavLink to="/dao-tao" className={navLinkClass}>
                Đào tạo
              </NavLink>
              <NavLink to="/nghien-cuu" className={navLinkClass}>
                Khoa học công nghệ
              </NavLink>
              <NavLink to="/doi-song-sinh-vien" className={navLinkClass}>
                Đời sống SV
              </NavLink>
            </nav>

            {/* Mid-screen Nav (lg .. xl) */}
            <nav aria-label="Điều hướng rút gọn" className="hidden lg:flex xl:hidden items-center gap-3.5 text-xs font-semibold whitespace-nowrap">
              <NavLink to="/" end onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} className={navLinkClass}>
                Trang chủ
              </NavLink>
              <NavLink to="/gioi-thieu" className={navLinkClass}>Giới thiệu</NavLink>
              <NavLink to="/tin-tuc" className={navLinkClass}>Tin tức</NavLink>
              <NavLink to="/tuyensinh" className={navLinkClass}>Tuyển sinh</NavLink>
              <NavLink to="/dao-tao" className={navLinkClass}>Đào tạo</NavLink>

              <div className="relative inline-flex items-center" ref={moreNavDropdownRef}>
                <button
                  type="button"
                  aria-expanded={moreNavDropdownOpen}
                  aria-haspopup="true"
                  onClick={() => setMoreNavDropdownOpen(!moreNavDropdownOpen)}
                  className={`transition-colors flex items-center gap-1 font-semibold py-1.5 cursor-pointer rounded focus-visible:outline-none focus-visible:ring-2 ${
                    isScrolled
                      ? 'text-blue-100 hover:text-white focus-visible:ring-white/80'
                      : 'text-slate-600 hover:text-[#1B4498] focus-visible:ring-blue-500'
                  }`}
                >
                  <span>Mục khác</span>
                  <ChevronDown className="w-3.5 h-3.5" />
                </button>
                {moreNavDropdownOpen && (
                  <div className="absolute right-0 top-full mt-2 bg-white rounded-xl shadow-2xl border border-slate-200 min-w-[185px] p-2 text-left z-50 animate-dropdown-in">
                    <Link
                      to="/nghien-cuu"
                      onClick={() => setMoreNavDropdownOpen(false)}
                      className="block px-3 py-2 text-xs font-medium text-slate-700 hover:text-[#1B4498] hover:bg-blue-50 rounded-lg transition-colors"
                    >
                      Khoa học công nghệ
                    </Link>
                    <Link
                      to="/doi-song-sinh-vien"
                      onClick={() => setMoreNavDropdownOpen(false)}
                      className="block px-3 py-2 text-xs font-medium text-slate-700 hover:text-[#1B4498] hover:bg-blue-50 rounded-lg transition-colors"
                    >
                      Đời sống sinh viên
                    </Link>
                  </div>
                )}
              </div>
            </nav>

            {/* Right Action buttons (Gọn gàng, không bị cắt nút menu ở màn 360px-375px) */}
            <div className="flex items-center gap-1 sm:gap-2.5 shrink-0">
              {/* Search Trigger */}
              <button
                type="button"
                onClick={() => setSearchModalOpen(true)}
                aria-label="Mở hộp tìm kiếm thông tin"
                className={`w-9 h-9 sm:w-11 sm:h-11 inline-flex items-center justify-center transition-colors rounded-lg cursor-pointer focus-visible:outline-none focus-visible:ring-2 ${
                  isScrolled
                    ? 'text-white/90 hover:text-white hover:bg-white/10 focus-visible:ring-white/80'
                    : 'text-slate-600 hover:text-[#1B4498] hover:bg-blue-50 focus-visible:ring-blue-500'
                }`}
                title="Tìm kiếm thông tin"
              >
                <Search className="w-4 h-4 sm:w-5 sm:h-5" />
              </button>

              {/* Cổng Tuyển sinh CTA button — Điểm nhấn cam tinh tế duy nhất trên Header (#C84316 đạt WCAG AA >= 4.6:1) */}
              <Link
                to="/tuyensinh"
                className="human-interactive inline-flex items-center justify-center gap-1 min-h-[36px] sm:min-h-[44px] px-2.5 sm:px-4 rounded-full bg-[#C84316] hover:bg-[#B03912] text-white text-[11px] sm:text-xs font-bold shadow-sm transition-all duration-300 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#C84316]"
              >
                <span className="sm:hidden">Tuyển sinh</span>
                <span className="hidden sm:inline">Cổng Tuyển sinh 2026</span>
                <ChevronRight className="w-3.5 h-3.5 shrink-0" />
              </Link>

              {/* Mobile Menu Button */}
              <button
                type="button"
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                aria-expanded={mobileMenuOpen}
                aria-label={mobileMenuOpen ? 'Đóng menu điều hướng' : 'Mở menu điều hướng'}
                className={`lg:hidden w-10 h-10 sm:w-11 sm:h-11 inline-flex items-center justify-center rounded-lg cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 ${
                  isScrolled
                    ? 'text-white hover:bg-white/10 focus-visible:ring-white/80'
                    : 'text-slate-700 hover:text-[#1B4498] hover:bg-blue-50 focus-visible:ring-blue-500'
                }`}
              >
                {mobileMenuOpen ? <X className="w-5 h-5 sm:w-6 sm:h-6" /> : <Menu className="w-5 h-5 sm:w-6 sm:h-6" />}
              </button>
            </div>

          </div>
        </div>
      </div>

      {/* Mobile Slide-over Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Menu điều hướng di động"
        >
          <div className="fixed inset-0 bg-slate-950/50 backdrop-blur-sm" onClick={() => setMobileMenuOpen(false)} />
          <div className="fixed inset-y-0 right-0 max-w-xs w-[85vw] sm:w-full bg-white shadow-2xl p-5 z-50 flex flex-col justify-between overflow-y-auto">
            <div>
              <div className="flex items-center justify-between pb-4 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <img src="/logo-smartedu2.png" alt="SmartEdu" className="w-7 h-7 object-contain" />
                  <div>
                    <div className="text-sm font-extrabold text-[#0b192e]">
                      Smart<span className="text-[#E85A2A]">Edu</span>
                    </div>
                    <div className="text-[10px] text-slate-500 font-semibold uppercase">Đại học Nguyễn Trãi</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Đóng menu"
                  className="w-11 h-11 min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="mt-4 space-y-1">
                <NavLink to="/" end className={mobileNavLinkClass} onClick={() => setMobileMenuOpen(false)}>
                  Trang chủ
                </NavLink>
                <NavLink to="/gioi-thieu" className={mobileNavLinkClass} onClick={() => setMobileMenuOpen(false)}>
                  Giới thiệu trường
                </NavLink>
                <NavLink to="/tin-tuc" className={mobileNavLinkClass} onClick={() => setMobileMenuOpen(false)}>
                  Tin tức &amp; Sự kiện
                </NavLink>
                <NavLink to="/tuyensinh" className={mobileNavLinkClass} onClick={() => setMobileMenuOpen(false)}>
                  Tuyển sinh 2026
                </NavLink>
                <NavLink to="/dao-tao" className={mobileNavLinkClass} onClick={() => setMobileMenuOpen(false)}>
                  Đào tạo &amp; Ngành học
                </NavLink>
                <NavLink to="/nghien-cuu" className={mobileNavLinkClass} onClick={() => setMobileMenuOpen(false)}>
                  Khoa học công nghệ
                </NavLink>
                <NavLink to="/doi-song-sinh-vien" className={mobileNavLinkClass} onClick={() => setMobileMenuOpen(false)}>
                  Đời sống sinh viên
                </NavLink>
              </div>
            </div>

            <div className="pt-5 border-t border-slate-100 space-y-2.5">
              <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider px-1">
                Cổng thông tin theo vai trò
              </div>
              <div className="grid grid-cols-1 gap-2">
                <Link
                  to={studentPortalLink}
                  className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-blue-50 text-blue-800 border border-blue-200 text-xs font-bold"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  <GraduationCap className="w-4 h-4 text-blue-600" />
                  <span>{user?.role === 'student' ? 'Vào Cổng Sinh viên' : 'Cổng Sinh viên'}</span>
                </Link>
                <Link
                  to={teacherPortalLink}
                  className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-sky-50 text-sky-900 border border-sky-200 text-xs font-bold"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  <UserCheck className="w-4 h-4 text-sky-700" />
                  <span>{user?.role === 'teacher' ? 'Vào Cổng Giảng viên' : 'Cổng Giảng viên'}</span>
                </Link>
                <Link
                  to={facultyPortalLink}
                  className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-slate-50 text-slate-800 border border-slate-200 text-xs font-bold"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  <Building2 className="w-4 h-4 text-slate-600" />
                  <span>{user?.role === 'faculty_manager' ? 'Vào Cổng Khoa' : 'Cổng Quản lý Khoa'}</span>
                </Link>
                <Link
                  to={adminPortalLink}
                  className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-[#1B4498] text-white text-xs font-bold"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  <Shield className="w-4 h-4 text-sky-200" />
                  <span>{user?.role === 'admin' ? 'Vào Cổng Quản trị' : 'Cổng Quản trị (Admin)'}</span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Search Modal */}
      {searchModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Tìm kiếm thông tin SmartEdu"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSearchModalOpen(false);
          }}
        >
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 animate-dropdown-in">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
                Tìm kiếm thông tin SmartEdu
              </h3>
              <button
                type="button"
                onClick={() => setSearchModalOpen(false)}
                aria-label="Đóng hộp tìm kiếm"
                className="w-11 h-11 min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSearchSubmit}>
              <div className="relative">
                <input
                  type="text"
                  placeholder="Nhập từ khóa ngành học, tin tức, tuyển sinh..."
                  value={headerSearchKeyword}
                  onChange={(e) => setHeaderSearchKeyword(e.target.value)}
                  className="w-full min-h-[44px] px-4 py-2.5 pl-11 text-base sm:text-sm rounded-xl border border-slate-200 focus:outline-none focus:border-[#1B4498] focus:ring-2 focus:ring-[#1B4498]/20"
                  autoFocus
                />
                <Search className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              </div>
              <div className="mt-4 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSearchModalOpen(false)}
                  className="min-h-[44px] px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="min-h-[44px] px-5 py-2 text-xs font-bold text-white bg-[#1B4498] hover:bg-[#15367A] rounded-lg shadow-sm cursor-pointer"
                >
                  Tìm kiếm
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </header>
  );
}
