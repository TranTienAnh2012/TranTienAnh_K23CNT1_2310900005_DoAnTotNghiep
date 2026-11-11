import React, { useState, useRef, useEffect } from 'react';
import { Link, NavLink, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../../../hooks/useAuth';
import {
  ArrowRight,
  ChevronDown,
  Menu,
  X,
  LogIn,
  GraduationCap
} from 'lucide-react';

export default function AdmissionsHeader() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();

  const [studentDropdownOpen, setStudentDropdownOpen] = useState(false);
  const [schoolsDropdownOpen, setSchoolsDropdownOpen] = useState(false);
  const [moreNavDropdownOpen, setMoreNavDropdownOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const studentDropdownRef = useRef(null);
  const schoolsDropdownRef = useRef(null);
  const moreNavDropdownRef = useRef(null);

  // Close dropdowns on click outside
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

  const navLinkClass = ({ isActive }) =>
    `transition-colors py-2 font-semibold ${
      isActive
        ? 'text-[#f05a22] border-b-2 border-[#f05a22] font-bold'
        : 'text-[#0b2046] hover:text-[#f05a22]'
    }`;

  const mobileNavLinkClass = ({ isActive }) =>
    `block px-3 py-2.5 text-sm font-semibold rounded-lg transition-colors ${
      isActive
        ? 'text-[#f05a22] bg-orange-50 font-bold'
        : 'text-slate-800 hover:text-[#f05a22] hover:bg-orange-50'
    }`;

  return (
    <header className="sticky top-0 z-50 bg-white shadow-sm border-b border-slate-200/80 transition-all">
      {/* Tier 1: Top Utility Bar */}
      <div className="bg-[#1b4389] text-white text-xs border-b border-white/10 select-none">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 py-2 flex items-center justify-between min-h-[40px] gap-4">
          
          {/* Left: Schools list */}
          <div className="flex items-center space-x-2 sm:space-x-3 text-[11px] sm:text-xs font-semibold text-white/90 overflow-x-auto whitespace-nowrap py-1 scrollbar-none [scrollbar-width:none]">
            <Link to="/tuyensinh/nganh-hoc" className="hover:text-amber-300 transition-colors shrink-0">Trường Kỹ thuật</Link>
            <span className="text-white/40 shrink-0">|</span>
            <Link to="/tuyensinh/nganh-hoc" className="hover:text-amber-300 transition-colors shrink-0">Trường CNTT</Link>
            <span className="text-white/40 shrink-0">|</span>
            <Link to="/tuyensinh/nganh-hoc" className="hover:text-amber-300 transition-colors shrink-0">Trường Kinh tế</Link>
            <span className="text-white/40 shrink-0 hidden md:inline">|</span>
            <Link to="/tuyensinh/nganh-hoc" className="hover:text-amber-300 transition-colors shrink-0 hidden md:inline">Trường NN-KHXH</Link>
            <span className="text-white/40 shrink-0 hidden md:inline">|</span>
            <Link to="/tuyensinh/nganh-hoc" className="hover:text-amber-300 transition-colors shrink-0 hidden md:inline">Trường Y-Dược</Link>
            <span className="text-white/40 shrink-0 hidden lg:inline">|</span>
            <Link to="/tuyensinh/nganh-hoc" className="hover:text-amber-300 transition-colors shrink-0 hidden lg:inline">Trường Du lịch</Link>

            {/* Dropdown xem thêm */}
            <div className="relative inline-flex items-center shrink-0" ref={schoolsDropdownRef}>
              <button
                type="button"
                onClick={() => setSchoolsDropdownOpen(!schoolsDropdownOpen)}
                className="hover:text-amber-300 transition-colors shrink-0 font-medium inline-flex items-center gap-1 cursor-pointer"
              >
                <span>Xem thêm</span>
                <ChevronDown className={`w-3 h-3 opacity-70 transition-transform ${schoolsDropdownOpen ? 'rotate-180' : ''}`} />
              </button>
              {schoolsDropdownOpen && (
                <div className="absolute left-0 top-full mt-2 w-56 bg-white rounded-xl shadow-2xl border border-slate-100 py-2 px-3 z-50 text-slate-800 text-xs font-normal normal-case animate-in fade-in zoom-in-95 duration-150">
                  <Link to="/tuyensinh/nganh-hoc" onClick={() => setSchoolsDropdownOpen(false)} className="block py-2 text-slate-700 hover:text-[#f05a22] transition-colors border-b border-dashed border-slate-100">
                    Trường Du lịch & Khách sạn
                  </Link>
                  <Link to="/tuyensinh/nganh-hoc" onClick={() => setSchoolsDropdownOpen(false)} className="block py-2 text-slate-700 hover:text-[#f05a22] transition-colors border-b border-dashed border-slate-100">
                    Trường Công nghệ Sinh học
                  </Link>
                  <Link to="/tuyensinh/trai-nghiem" onClick={() => setSchoolsDropdownOpen(false)} className="block py-2 text-slate-700 hover:text-[#f05a22] transition-colors">
                    Viện Nghiên cứu Đổi mới sáng tạo
                  </Link>
                </div>
              )}
            </div>
          </div>

          {/* Right: Tools & Student Portal */}
          <div className="shrink-0 flex items-center space-x-2 sm:space-x-3 text-[11px] sm:text-xs font-semibold text-white/90">
            {/* Sinh viên dropdown */}
            <div className="relative py-0.5 inline-block text-left" ref={studentDropdownRef}>
              <button
                type="button"
                onClick={() => setStudentDropdownOpen(!studentDropdownOpen)}
                className="inline-flex items-center gap-1 hover:text-amber-300 transition-colors cursor-pointer text-[11px] sm:text-xs font-semibold text-white/90 focus:outline-none"
              >
                <GraduationCap className="w-3.5 h-3.5 text-orange-200" />
                <span>Sinh viên</span>
                <ChevronDown className={`w-3 h-3 opacity-70 transition-transform ${studentDropdownOpen ? 'rotate-180' : ''}`} />
              </button>

              {studentDropdownOpen && (
                <div className="absolute right-0 top-full mt-1.5 w-64 bg-white rounded-xl shadow-2xl border border-slate-100 py-2 px-3 z-50 text-slate-800 text-xs font-normal normal-case animate-in fade-in zoom-in-95 duration-150">
                  <Link
                    to="/login"
                    onClick={() => setStudentDropdownOpen(false)}
                    className="block py-2.5 px-1 text-slate-800 hover:text-[#f05a22] font-semibold transition-colors border-b border-dashed border-slate-200"
                  >
                    Cổng thông tin đào tạo SmartEdu
                  </Link>
                  <Link
                    to="/doi-song-sinh-vien"
                    onClick={() => setStudentDropdownOpen(false)}
                    className="block py-2 px-1 text-slate-700 hover:text-[#f05a22] transition-colors border-b border-dashed border-slate-100"
                  >
                    Hoạt động sinh viên & CLB
                  </Link>
                  <Link
                    to="/tuyensinh/xet-tuyen"
                    onClick={() => setStudentDropdownOpen(false)}
                    className="block py-2 px-1 text-slate-700 hover:text-[#f05a22] transition-colors"
                  >
                    Sổ tay thí sinh & xét tuyển
                  </Link>
                </div>
              )}
            </div>

            <span className="text-white/40">|</span>
            <Link to="/" className="hover:text-amber-300 transition-colors">Trang chủ NTU</Link>
            <span className="text-white/40">|</span>

            {/* Login Shortcut */}
            <Link
              to={dashboardLink}
              className="hover:text-amber-300 transition-colors inline-flex items-center gap-1 font-bold text-orange-200"
              title="Đăng nhập tài khoản"
            >
              <LogIn className="w-3 h-3" />
              <span>{dashboardLabel}</span>
            </Link>
          </div>

        </div>
      </div>

      {/* Tier 2: Main Navigation Bar */}
      <nav className="max-w-7xl mx-auto px-4 sm:px-8 h-20 flex items-center justify-between gap-6 relative z-40">
        {/* Logo Branding */}
        <Link to="/tuyensinh" className="shrink-0 flex items-center gap-3 group" data-purpose="site-logo">
          <img
            src="https://lh3.googleusercontent.com/aida-public/AB6AXuCz9tbTSRXbVMtIyLJYv0nWO18NyI4vuYXkho_ObLwzK6Bbc8zZcpZV0rbVnEsrKVQ2wHqJALX9SJqGEEZnmt7dgeRAaxDI7gVREDob9tgYpgicPhb-wn_1oVkV7QA0dBFTzpy5mozBlHxdWmZaHkZLferfaKMEkGrSkl6ctRMGgzTti85h8nKq5qAws67CojwL8uSitdXOcjhzatWRgBjP6g9D0Wo5UX73Hvw6uM5CksKucWWfKy7Rfg"
            alt="SmartEdu Edu Platform"
            className="h-11 w-11 object-contain shrink-0 group-hover:scale-105 transition-transform"
          />
          <div className="flex flex-col border-l border-slate-200 pl-3 leading-tight">
            <span className="text-sm font-extrabold tracking-tight text-[#0b2046] group-hover:text-[#f05a22] transition-colors">
              SmartEdu
            </span>
            <span className="text-[10px] uppercase font-bold tracking-[0.2em] text-[#f05a22]">
              TUYỂN SINH 2026
            </span>
          </div>
          <span className="ml-1 pl-2 border-l border-gray-300 text-[10px] font-semibold tracking-wider text-gray-500 uppercase leading-snug hidden sm:inline-block shrink-0">
            Đại học<br />Nguyễn Trãi
          </span>
        </Link>

        {/* Navigation Menu Items (Desktop ≥ 1280px with React Router DOM) */}
        <ul className="hidden xl:flex items-center space-x-6 2xl:space-x-8 text-[14px] 2xl:text-[15px] font-semibold whitespace-nowrap py-2">
          <li><NavLink to="/tuyensinh" end className={navLinkClass}>Tổng quan</NavLink></li>
          <li><NavLink to="/tuyensinh/xet-tuyen" className={navLinkClass}>Phương thức xét tuyển</NavLink></li>
          <li><NavLink to="/tuyensinh/nganh-hoc" className={navLinkClass}>Ngành đào tạo</NavLink></li>
          <li><NavLink to="/tuyensinh/trai-nghiem" className={navLinkClass}>Trải nghiệm học tập</NavLink></li>
          <li><NavLink to="/tuyensinh/hoc-phi" className={navLinkClass}>Học phí & Học bổng</NavLink></li>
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
              onClick={() => setMoreNavDropdownOpen(!moreNavDropdownOpen)}
              className="hover:text-[#f05a22] text-[#0b2046] transition-colors flex items-center gap-1 cursor-pointer py-2 font-semibold"
            >
              <span>Mục khác</span>
              <ChevronDown className="w-3.5 h-3.5" />
            </button>
            {moreNavDropdownOpen && (
              <div className="absolute right-0 top-full mt-2 bg-white rounded-xl shadow-2xl border border-slate-100 p-2 text-xs min-w-[180px] z-50">
                <Link to="/tuyensinh/trai-nghiem" onClick={() => setMoreNavDropdownOpen(false)} className="block px-3 py-2 text-slate-700 hover:text-[#f05a22] hover:bg-orange-50 rounded-lg">
                  Trải nghiệm học tập
                </Link>
                <Link to="/tuyensinh/faq" onClick={() => setMoreNavDropdownOpen(false)} className="block px-3 py-2 text-slate-700 hover:text-[#f05a22] hover:bg-orange-50 rounded-lg">
                  Hỏi đáp tuyển sinh (FAQ)
                </Link>
                <Link to="/" onClick={() => setMoreNavDropdownOpen(false)} className="block px-3 py-2 text-slate-700 hover:text-[#f05a22] hover:bg-orange-50 rounded-lg">
                  Trang chủ NTU
                </Link>
              </div>
            )}
          </li>
        </ul>

        {/* CTA Action Button & Mobile Trigger */}
        <div className="shrink-0 flex items-center space-x-3">
          <Link
            to="/tuyensinh/dang-ky"
            className="inline-flex items-center gap-2 bg-[#f05a22] hover:bg-[#d94b17] text-white text-xs sm:text-sm font-semibold px-4 sm:px-5 py-2.5 rounded-full shadow-md hover:shadow-orange-500/20 transition-all cursor-pointer"
          >
            <span>Đăng ký tư vấn</span>
            <ArrowRight className="w-4 h-4" />
          </Link>

          {/* Mobile Drawer Trigger */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="lg:hidden p-2 text-slate-700 hover:text-[#f05a22] hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
            aria-label="Mở Menu"
          >
            {mobileMenuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </nav>

      {/* Mobile Slide-over Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setMobileMenuOpen(false)} />
          <div className="fixed inset-y-0 right-0 max-w-sm w-full bg-white shadow-2xl flex flex-col z-50 animate-in slide-in-from-right duration-250">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <div className="flex items-center space-x-2.5">
                <img
                  src="https://lh3.googleusercontent.com/aida-public/AB6AXuCz9tbTSRXbVMtIyLJYv0nWO18NyI4vuYXkho_ObLwzK6Bbc8zZcpZV0rbVnEsrKVQ2wHqJALX9SJqGEEZnmt7dgeRAaxDI7gVREDob9tgYpgicPhb-wn_1oVkV7QA0dBFTzpy5mozBlHxdWmZaHkZLferfaKMEkGrSkl6ctRMGgzTti85h8nKq5qAws67CojwL8uSitdXOcjhzatWRgBjP6g9D0Wo5UX73Hvw6uM5CksKucWWfKy7Rfg"
                  alt="NTU Logo"
                  className="w-8 h-8 object-contain rounded"
                />
                <div>
                  <span className="font-extrabold text-sm text-[#0b2046]">SmartEdu Tuyển sinh</span>
                  <span className="text-[10px] block text-gray-500 font-semibold uppercase">Đại học Nguyễn Trãi 2026</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 rounded-lg text-gray-500 hover:text-gray-900 hover:bg-gray-200 transition-colors"
              >
                <X size={20} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-1">
              <NavLink to="/tuyensinh" end className={mobileNavLinkClass} onClick={() => setMobileMenuOpen(false)}>
                Tổng quan Tuyển sinh 2026
              </NavLink>
              <NavLink to="/tuyensinh/xet-tuyen" className={mobileNavLinkClass} onClick={() => setMobileMenuOpen(false)}>
                Phương thức & Đề án xét tuyển
              </NavLink>
              <NavLink to="/tuyensinh/nganh-hoc" className={mobileNavLinkClass} onClick={() => setMobileMenuOpen(false)}>
                Ngành đào tạo & Chỉ tiêu
              </NavLink>
              <NavLink to="/tuyensinh/trai-nghiem" className={mobileNavLinkClass} onClick={() => setMobileMenuOpen(false)}>
                Trải nghiệm học tập & Nghiên cứu
              </NavLink>
              <NavLink to="/tuyensinh/hoc-phi" className={mobileNavLinkClass} onClick={() => setMobileMenuOpen(false)}>
                Học phí & Chính sách học bổng
              </NavLink>
              <NavLink to="/tuyensinh/faq" className={mobileNavLinkClass} onClick={() => setMobileMenuOpen(false)}>
                Hỏi đáp tuyển sinh (FAQ)
              </NavLink>

              <div className="pt-4 mt-4 border-t border-slate-100 space-y-2">
                <Link
                  to="/"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block px-3 py-2 text-xs font-semibold text-slate-700 hover:text-[#f05a22] hover:bg-slate-50 rounded-lg"
                >
                  ← Về Trang chủ Đại học Nguyễn Trãi
                </Link>
                <Link
                  to={dashboardLink}
                  onClick={() => setMobileMenuOpen(false)}
                  className="block px-3 py-2 text-xs font-semibold text-indigo-600 hover:bg-indigo-50 rounded-lg"
                >
                  Đăng nhập cổng đào tạo SmartEdu →
                </Link>
              </div>
            </div>

            <div className="p-4 border-t border-slate-200 bg-slate-50">
              <Link
                to="/tuyensinh/dang-ky"
                onClick={() => setMobileMenuOpen(false)}
                className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-[#f05a22] hover:bg-[#d94b17] text-white font-bold text-xs rounded-xl shadow transition-colors"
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

