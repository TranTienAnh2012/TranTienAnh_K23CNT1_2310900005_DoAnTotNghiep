import React, { useState, useRef, useEffect } from 'react';
import { Link, NavLink, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../../hooks/useAuth';
import {
  Search,
  ChevronDown,
  ChevronRight,
  Menu,
  X,
  LogIn,
  GraduationCap,
  BookOpen,
  UserCheck,
  Calendar,
  Award
} from 'lucide-react';

export default function UniversityHeader() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();

  const [studentDropdownOpen, setStudentDropdownOpen] = useState(false);
  const [schoolsDropdownOpen, setSchoolsDropdownOpen] = useState(false);
  const [moreNavDropdownOpen, setMoreNavDropdownOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchModalOpen, setSearchModalOpen] = useState(false);
  const [headerSearchKeyword, setHeaderSearchKeyword] = useState('');

  const studentDropdownRef = useRef(null);
  const schoolsDropdownRef = useRef(null);
  const moreNavDropdownRef = useRef(null);

  // Close dropdowns when clicking outside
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
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Close mobile drawer on route change
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  const dashboardLink = user
    ? user.role === 'admin'
      ? '/admin'
      : user.role === 'faculty_manager'
        ? '/faculty'
        : user.role === 'teacher'
          ? '/teacher'
          : '/student'
    : '/login';

  const dashboardLabel = user
    ? user.role === 'admin'
      ? 'Quản trị'
      : user.role === 'faculty_manager'
        ? 'Cổng Khoa'
        : user.role === 'teacher'
          ? 'Bàn Giảng viên'
          : 'Bàn Sinh viên'
    : 'Đăng nhập';

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (headerSearchKeyword.trim()) {
      navigate(`/tuyensinh?q=${encodeURIComponent(headerSearchKeyword.trim())}`);
      setSearchModalOpen(false);
    }
  };

  const navLinkClass = ({ isActive }) =>
    `py-2 transition-colors font-semibold ${
      isActive
        ? 'text-[#E85A2A] border-b-2 border-[#E85A2A]'
        : 'text-gray-700 hover:text-[#E85A2A]'
    }`;

  const mobileNavLinkClass = ({ isActive }) =>
    `block px-3 py-2.5 text-sm font-semibold rounded-lg transition-colors ${
      isActive
        ? 'text-[#E85A2A] bg-orange-50 font-bold'
        : 'text-gray-700 hover:text-[#E85A2A] hover:bg-orange-50/50'
    }`;

  return (
    <header className="sticky top-0 z-40 shadow-sm bg-white w-full">
      {/* =====================================================================
          TIER 1: TOP UTILITY BAR (#1b4498)
      ===================================================================== */}
      <div className="bg-[#1b4498] text-white text-xs select-none">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between min-h-[40px] gap-2 sm:gap-4">

          {/* Left: Member Schools */}
          <div className="flex items-center gap-2 sm:gap-3 overflow-x-auto whitespace-nowrap py-1.5 text-[11px] sm:text-xs shrink min-w-0 pr-2 scrollbar-none [scrollbar-width:none]">
            <span className="text-white/60 font-semibold uppercase text-[10px] tracking-wider hidden lg:inline-block shrink-0">
              Khối ngành:
            </span>
            <Link to="/dao-tao" className="hover:text-orange-300 transition-colors shrink-0">Trường Kỹ thuật</Link>
            <span className="text-white/30 font-light shrink-0">|</span>
            <Link to="/dao-tao" className="hover:text-orange-300 transition-colors shrink-0">Trường CNTT</Link>
            <span className="text-white/30 font-light shrink-0">|</span>
            <Link to="/dao-tao" className="hover:text-orange-300 transition-colors shrink-0">Trường Kinh tế</Link>
            <span className="text-white/30 font-light shrink-0 hidden md:inline">|</span>
            <Link to="/dao-tao" className="hover:text-orange-300 transition-colors shrink-0 hidden md:inline">Trường NN-KHXH</Link>
            <span className="text-white/30 font-light shrink-0 hidden md:inline">|</span>
            <Link to="/dao-tao" className="hover:text-orange-300 transition-colors shrink-0 hidden md:inline">Trường Y-Dược</Link>

            {/* Dropdown More Schools */}
            <div className="relative inline-flex items-center shrink-0" ref={schoolsDropdownRef}>
              <button
                type="button"
                onClick={() => setSchoolsDropdownOpen(!schoolsDropdownOpen)}
                className="hover:text-orange-300 transition-colors font-medium inline-flex items-center gap-1 cursor-pointer focus:outline-none"
              >
                <span>Xem thêm</span>
                <ChevronDown className={`w-3 h-3 opacity-80 transition-transform duration-200 ${schoolsDropdownOpen ? 'rotate-180' : ''}`} />
              </button>

              {schoolsDropdownOpen && (
                <div className="absolute left-0 top-full mt-1.5 z-50 bg-white rounded-xl shadow-2xl border border-gray-200 min-w-[210px] p-2 text-left animate-in fade-in zoom-in-95 duration-150">
                  <div className="px-3 py-1.5 text-[10px] font-bold text-gray-400 uppercase tracking-wider border-b border-gray-100">
                    Trường & Viện thành viên
                  </div>
                  <Link
                    to="/dao-tao"
                    onClick={() => setSchoolsDropdownOpen(false)}
                    className="block px-3 py-2 text-xs font-medium text-gray-700 hover:text-[#E85A2A] hover:bg-orange-50 rounded-lg transition-colors"
                  >
                    Trường Du lịch & Khách sạn
                  </Link>
                  <Link
                    to="/dao-tao"
                    onClick={() => setSchoolsDropdownOpen(false)}
                    className="block px-3 py-2 text-xs font-medium text-gray-700 hover:text-[#E85A2A] hover:bg-orange-50 rounded-lg transition-colors"
                  >
                    Trường Công nghệ Sinh học
                  </Link>
                  <Link
                    to="/nghien-cuu"
                    onClick={() => setSchoolsDropdownOpen(false)}
                    className="block px-3 py-2 text-xs font-medium text-gray-700 hover:text-[#E85A2A] hover:bg-orange-50 rounded-lg transition-colors"
                  >
                    Viện Nghiên cứu Đổi mới sáng tạo
                  </Link>
                </div>
              )}
            </div>
          </div>

          {/* Right: Tools & Utilities */}
          <div className="flex items-center gap-2.5 sm:gap-3.5 text-[11px] sm:text-xs shrink-0 whitespace-nowrap pl-2 border-l border-white/20">
            {/* Sinh viên Dropdown */}
            <div className="relative inline-flex items-center" ref={studentDropdownRef}>
              <button
                type="button"
                onClick={() => setStudentDropdownOpen(!studentDropdownOpen)}
                className="hover:text-orange-300 transition-colors flex items-center gap-1 font-medium cursor-pointer focus:outline-none"
              >
                <GraduationCap className="w-3.5 h-3.5 text-orange-300" />
                <span>Sinh viên</span>
                <ChevronDown className={`w-3 h-3 opacity-80 transition-transform duration-200 ${studentDropdownOpen ? 'rotate-180' : ''}`} />
              </button>

              {studentDropdownOpen && (
                <div className="absolute right-0 top-full mt-1.5 z-50 bg-white rounded-xl shadow-2xl border border-gray-200 min-w-[260px] p-2 text-left animate-in fade-in zoom-in-95 duration-150">
                  <div className="px-3 py-1.5 text-[10px] font-bold text-gray-400 uppercase tracking-wider border-b border-gray-100 flex items-center justify-between">
                    <span>Cổng Dịch vụ Sinh viên</span>
                    <span className="text-[9px] bg-emerald-100 text-emerald-700 px-1.5 py-0.5 rounded font-bold">Online</span>
                  </div>
                  <Link
                    to="/login"
                    onClick={() => setStudentDropdownOpen(false)}
                    className="flex items-center gap-2.5 px-3 py-2.5 text-xs font-semibold text-gray-800 hover:text-[#E85A2A] hover:bg-orange-50/80 rounded-lg transition-colors border-b border-dashed border-gray-100"
                  >
                    <UserCheck className="w-4 h-4 text-[#E85A2A]" />
                    <div>
                      <div className="text-gray-900 font-bold">Cổng Đào tạo SmartEdu</div>
                      <div className="text-[10px] text-gray-500 font-normal">Điểm danh, xem điểm, lịch học</div>
                    </div>
                  </Link>
                  <Link
                    to="/doi-song-sinh-vien"
                    onClick={() => setStudentDropdownOpen(false)}
                    className="flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-gray-700 hover:text-[#E85A2A] hover:bg-orange-50/80 rounded-lg transition-colors"
                  >
                    <Calendar className="w-3.5 h-3.5 text-gray-400" />
                    <span>Hoạt động phong trào & CLB</span>
                  </Link>
                  <Link
                    to="/tin-tuc"
                    onClick={() => setStudentDropdownOpen(false)}
                    className="flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-gray-700 hover:text-[#E85A2A] hover:bg-orange-50/80 rounded-lg transition-colors"
                  >
                    <BookOpen className="w-3.5 h-3.5 text-gray-400" />
                    <span>Sổ tay sinh viên & Quy chế</span>
                  </Link>
                </div>
              )}
            </div>

            <span className="text-white/30 font-light hidden sm:inline">|</span>
            <Link to="/doi-song-sinh-vien" className="hover:text-orange-300 transition-colors hidden sm:inline">
              Thư viện
            </Link>

            <span className="text-white/30 font-light">|</span>
            <Link to={dashboardLink} className="hover:text-orange-300 transition-colors inline-flex items-center gap-1 font-bold text-orange-200">
              <LogIn className="w-3 h-3" />
              <span>{dashboardLabel}</span>
            </Link>
          </div>

        </div>
      </div>

      {/* =====================================================================
          TIER 2: MAIN HEADER NAVIGATION BAR
      ===================================================================== */}
      <div className="bg-white border-b border-gray-200/90">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between gap-4 lg:gap-6 relative z-30">

          {/* Brand Logo */}
          <Link
            to="/"
            aria-label="SmartEdu Platform Home"
            className="flex items-center space-x-3 group shrink-0"
          >
            <img
              src="https://lh3.googleusercontent.com/aida-public/AB6AXuBe_rtTpLRh8z4nU5Hdnrkt3T2Me5ookoS5iKC3aGHdds2Gd7yc1QTbWyOfDXqln-sfNQBbaxdm-Q4sCqgFYpQyf31IVy5Fvbnl-NArrXuUNJS2iqwCZUCFRWTfUMLKLVlzFV9Ns5piV1J1ydef-AUKaouuJPqUW-04csb0E-ziyPRzV2P7qTLGc8wNjKQ5vxufbLyuFadjA8vBtfbD7jhpC22tuJbCxP35k3hljzm0YJ1Vs_yBHCP1fw"
              alt="SmartEdu Edu Platform"
              className="h-10 w-10 sm:h-11 sm:w-11 object-contain shrink-0 rounded transition-transform group-hover:scale-105"
            />
            <div className="flex flex-col leading-tight shrink-0">
              <span className="text-lg sm:text-xl font-extrabold tracking-tight text-[#0b192e]">
                Smart<span className="text-[#E85A2A]">Edu</span>
              </span>
              <span className="text-[9px] font-bold tracking-widest uppercase text-gray-500">Edu Platform</span>
            </div>
            <span className="ml-1 sm:ml-2 pl-2 sm:pl-3 border-l border-gray-300 text-[10px] sm:text-[11px] font-semibold tracking-wider text-gray-600 uppercase leading-snug hidden sm:inline-block shrink-0">
              Đại học<br />Nguyễn Trãi
            </span>
          </Link>

          {/* Main Navigation Menu (Desktop & Laptop Responsive with React Router DOM) */}
          <nav className="hidden xl:flex items-center gap-5 2xl:gap-7 text-sm font-semibold text-gray-700 whitespace-nowrap">
            <NavLink to="/" end className={navLinkClass}>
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

          {/* Mid-screen Nav (Between lg: 1024px and xl: 1280px) */}
          <nav className="hidden lg:flex xl:hidden items-center gap-3.5 text-xs font-semibold text-gray-700 whitespace-nowrap">
            <NavLink to="/" end className={navLinkClass}>Trang chủ</NavLink>
            <NavLink to="/gioi-thieu" className={navLinkClass}>Giới thiệu</NavLink>
            <NavLink to="/tin-tuc" className={navLinkClass}>Tin tức</NavLink>
            <NavLink to="/tuyensinh" className={navLinkClass}>Tuyển sinh</NavLink>
            <NavLink to="/dao-tao" className={navLinkClass}>Đào tạo</NavLink>

            {/* Dropdown for remaining links */}
            <div className="relative inline-flex items-center" ref={moreNavDropdownRef}>
              <button
                type="button"
                onClick={() => setMoreNavDropdownOpen(!moreNavDropdownOpen)}
                className="hover:text-[#E85A2A] text-gray-600 transition-colors flex items-center gap-1 font-semibold py-1.5 cursor-pointer"
              >
                <span>Mục khác</span>
                <ChevronDown className="w-3.5 h-3.5" />
              </button>
              {moreNavDropdownOpen && (
                <div className="absolute right-0 top-full mt-2 bg-white rounded-xl shadow-2xl border border-gray-200 min-w-[180px] p-2 text-left z-50">
                  <Link
                    to="/nghien-cuu"
                    onClick={() => setMoreNavDropdownOpen(false)}
                    className="block px-3 py-2 text-xs font-medium text-gray-700 hover:text-[#E85A2A] hover:bg-orange-50 rounded-lg transition-colors"
                  >
                    Khoa học công nghệ
                  </Link>
                  <Link
                    to="/doi-song-sinh-vien"
                    onClick={() => setMoreNavDropdownOpen(false)}
                    className="block px-3 py-2 text-xs font-medium text-gray-700 hover:text-[#E85A2A] hover:bg-orange-50 rounded-lg transition-colors"
                  >
                    Đời sống sinh viên
                  </Link>
                </div>
              )}
            </div>
          </nav>

          {/* Right Action buttons */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {/* Search Trigger */}
            <button
              type="button"
              onClick={() => setSearchModalOpen(true)}
              className="p-2 sm:p-2.5 text-gray-600 hover:text-[#E85A2A] transition-colors rounded-lg hover:bg-gray-100 cursor-pointer"
              title="Tìm kiếm thông tin"
            >
              <Search className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>

            {/* Cổng Tuyển sinh CTA button */}
            <Link
              to="/tuyensinh"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#E85A2A] hover:bg-[#d44e20] text-white text-xs font-bold shadow-sm transition-colors"
            >
              <span>Cổng Tuyển sinh 2026</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </Link>

            {/* Mobile Menu Button */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden p-2 text-gray-600 hover:text-gray-900 rounded-lg hover:bg-gray-100 cursor-pointer"
              aria-label="Menu"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>

        </div>
      </div>

      {/* Mobile Slide-over Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setMobileMenuOpen(false)} />
          <div className="fixed inset-y-0 right-0 max-w-xs w-full bg-white shadow-2xl p-6 z-50 flex flex-col justify-between overflow-y-auto">
            <div>
              <div className="flex items-center justify-between pb-4 border-b border-gray-100">
                <div className="flex items-center gap-2">
                  <span className="text-base font-extrabold text-[#0b192e]">Smart<span className="text-[#E85A2A]">Edu</span></span>
                  <span className="text-[10px] text-gray-500 font-semibold uppercase">Đại học Nguyễn Trãi</span>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-1 rounded text-gray-400 hover:text-gray-700"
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
                  Tin tức & Sự kiện
                </NavLink>
                <NavLink to="/tuyensinh" className={mobileNavLinkClass} onClick={() => setMobileMenuOpen(false)}>
                  Tuyển sinh 2026
                </NavLink>
                <NavLink to="/dao-tao" className={mobileNavLinkClass} onClick={() => setMobileMenuOpen(false)}>
                  Đào tạo & Ngành học
                </NavLink>
                <NavLink to="/nghien-cuu" className={mobileNavLinkClass} onClick={() => setMobileMenuOpen(false)}>
                  Khoa học công nghệ
                </NavLink>
                <NavLink to="/doi-song-sinh-vien" className={mobileNavLinkClass} onClick={() => setMobileMenuOpen(false)}>
                  Đời sống sinh viên
                </NavLink>
              </div>
            </div>

            <div className="pt-6 border-t border-gray-100">
              <Link
                to={dashboardLink}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#0b192e] text-white text-xs font-bold"
                onClick={() => setMobileMenuOpen(false)}
              >
                <LogIn className="w-4 h-4" />
                <span>{dashboardLabel}</span>
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Search Modal */}
      {searchModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-gray-100">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100 mb-4">
              <h3 className="text-sm font-bold text-gray-900 uppercase tracking-wider">
                Tìm kiếm thông tin SmartEdu
              </h3>
              <button
                type="button"
                onClick={() => setSearchModalOpen(false)}
                className="p-1 rounded-lg hover:bg-gray-100 text-gray-400 hover:text-gray-700"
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
                  className="w-full px-4 py-3 pl-11 text-sm rounded-xl border border-gray-200 focus:outline-none focus:border-[#E85A2A] focus:ring-2 focus:ring-[#E85A2A]/20"
                  autoFocus
                />
                <Search className="w-5 h-5 text-gray-400 absolute left-3.5 top-3.5" />
              </div>
              <div className="mt-4 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSearchModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-100 rounded-lg"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-bold text-white bg-[#E85A2A] hover:bg-[#d44e20] rounded-lg shadow-sm"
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
