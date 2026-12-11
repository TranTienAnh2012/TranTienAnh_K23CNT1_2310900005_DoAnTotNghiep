import React, { useState, useRef, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../../hooks/useAuth';
import toast from '../../../utils/notify';
import {
  ArrowRight,
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  ChevronRight,
  Menu,
  X,
  LogIn,
  Repeat,
  Check,
  CheckCircle2,
  Sparkles,
  Search,
  GraduationCap,
  BookOpen,
  PhoneCall,
  UserCheck,
  Calendar,
  Award
} from 'lucide-react';

export default function AdmissionsLandingLayout() {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [studentDropdownOpen, setStudentDropdownOpen] = useState(false);
  const [schoolsDropdownOpen, setSchoolsDropdownOpen] = useState(false);
  const [moreNavDropdownOpen, setMoreNavDropdownOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // FAQ Accordion State (Mặc định mở câu 0)
  const [openFaqIndex, setOpenFaqIndex] = useState(0);

  // Form State
  const [formRole, setFormRole] = useState('student');
  const [formData, setFormData] = useState({
    fullName: '',
    phone: '',
    email: '',
    major: '',
    province: '',
    question: '',
    agreement: true
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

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

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
  };

  const handleFormSubmit = (e) => {
    e.preventDefault();
    if (!formData.fullName || !formData.phone || !formData.agreement) {
      toast.warning('Vui lòng điền đầy đủ họ tên, số điện thoại và đồng ý điều khoản.');
      return;
    }
    setIsSubmitting(true);
    setTimeout(() => {
      setIsSubmitting(false);
      setIsSuccess(true);
      setTimeout(() => {
        setIsSuccess(false);
        setFormData({
          fullName: '',
          phone: '',
          email: '',
          major: '',
          province: '',
          question: '',
          agreement: true
        });
      }, 5000);
    }, 800);
  };

  const faqList = [
    {
      q: 'Đại học Nguyễn Trãi có những phương thức xét tuyển nào?',
      a: 'Năm 2026, Trường Đại học Nguyễn Trãi áp dụng các phương thức xét tuyển linh hoạt: Xét kết quả học bạ THPT (điểm tổng kết cả năm lớp 12 hoặc điểm trung bình 3 học kỳ từ 18.0 điểm trở lên); Xét kết quả thi tốt nghiệp THPT năm 2026; Xét tuyển thẳng và ưu tiên xét tuyển theo quy chế của Bộ GD&ĐT và Đề án riêng của Nhà trường.'
    },
    {
      q: 'Làm sao để chọn ngành phù hợp với bản thân?',
      a: 'Bạn hãy bắt đầu từ sở thích, tính cách và năng khiếu của mình kết hợp với xu hướng phát triển nghề nghiệp trong 4-5 năm tới. Đội ngũ chuyên gia tư vấn hướng nghiệp của NTU luôn sẵn sàng làm bài test trắc nghiệm tính cách (Holland/MBTI) và trao đổi trực tiếp 1-1 để định hướng cho bạn.'
    },
    {
      q: 'Tôi có thể tìm thông tin học phí ở đâu?',
      a: 'Thông tin học phí được công khai minh bạch trong Đề án tuyển sinh chính thức tại website tuyensinh.phenikaa-uni.edu.vn / tuyensinh.ntu-hn.edu.vn. Nhà trường cam kết lộ trình học phí ổn định, không phát sinh chi phí ẩn trong suốt khóa đào tạo.'
    },
    {
      q: 'Học bổng và hỗ trợ tài chính được công bố khi nào?',
      a: 'Quỹ học bổng "Khát vọng Thủ khoa" và các gói học bổng Tài năng, Doanh nghiệp (từ 50% đến 100% học phí toàn khóa) được công bố cùng đợt xét tuyển sớm và xét tuyển chính thức. Thí sinh có thể nộp hồ sơ xin học bổng ngay khi đăng ký xét tuyển.'
    },
    {
      q: 'Phụ huynh có thể đồng hành cùng con như thế nào?',
      a: 'Nhà trường luôn tổ chức các buổi "Open Day - Ngày hội trải nghiệm" dành riêng cho phụ huynh và học sinh tham quan giảng đường, phòng lab, ký túc xá và trực tiếp trò chuyện với Ban Giám hiệu, Trưởng khoa để hiểu rõ môi trường đào tạo.'
    },
    {
      q: 'Tôi muốn tìm hiểu trường trực tiếp thì làm thế nào?',
      a: 'Bạn và gia đình có thể đến trực tiếp Trung tâm Tuyển sinh & Truyền thông tại Cơ sở đào tạo của Trường Đại học Nguyễn Trãi (từ 8h00 - 17h30 các ngày trong tuần) hoặc đăng ký tour tham quan trường qua form đăng ký tư vấn bên dưới.'
    }
  ];

  return (
    <div className="min-h-screen bg-white text-slate-800 font-sans antialiased selection:bg-[#f05a22] selection:text-white">
      {/* =========================================================================
          FLOATING QUICK SWITCHER (Hỗ trợ chuyển đổi nhanh giữa các phân hệ khi demo)
      ========================================================================= */}
      <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2 bg-[#0b2046]/95 text-white p-2 sm:p-2.5 rounded-full shadow-2xl border-2 border-[#f05a22] backdrop-blur-md">
        <span className="hidden sm:inline text-xs font-bold pl-2 text-orange-400 flex items-center gap-1.5">
          <Repeat size={13} /> Giao diện:
        </span>
        <button
          type="button"
          onClick={() => navigate('/')}
          className="px-3 py-1.5 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium hover:text-white transition-colors cursor-pointer"
        >
          ← 1. Trang Chủ NTU
        </button>
        <button
          type="button"
          className="px-3 py-1.5 rounded-full bg-[#f05a22] text-white text-xs font-bold shadow-sm"
        >
          2. Cổng Tuyển Sinh (Hiện tại)
        </button>
        <button
          type="button"
          onClick={() => navigate(dashboardLink)}
          className="px-3 py-1.5 rounded-full bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition-colors cursor-pointer flex items-center gap-1"
        >
          <LogIn size={12} />
          <span>{dashboardLabel}</span>
        </button>
      </div>

      {/* =========================================================================
          NAVIGATION HEADER
      ========================================================================= */}
      <header className="sticky top-0 z-50 bg-white shadow-sm border-b border-slate-200/80 transition-all">
        {/* Tier 1: Top Utility Bar */}
        <div className="bg-[#1b4389] text-white text-xs border-b border-white/10 select-none">
          <div className="max-w-7xl mx-auto px-4 sm:px-8 py-2 flex items-center justify-between min-h-[40px] gap-4">
            
            {/* Left: Schools list */}
            <div className="flex items-center space-x-2 sm:space-x-3 text-[11px] sm:text-xs font-semibold text-white/90 overflow-x-auto whitespace-nowrap py-1 scrollbar-none [scrollbar-width:none]">
              <a href="#nganh-hoc" className="hover:text-amber-300 transition-colors shrink-0">Trường Kỹ thuật</a>
              <span className="text-white/40 shrink-0">|</span>
              <a href="#nganh-hoc" className="hover:text-amber-300 transition-colors shrink-0">Trường CNTT</a>
              <span className="text-white/40 shrink-0">|</span>
              <a href="#nganh-hoc" className="hover:text-amber-300 transition-colors shrink-0">Trường Kinh tế</a>
              <span className="text-white/40 shrink-0 hidden md:inline">|</span>
              <a href="#nganh-hoc" className="hover:text-amber-300 transition-colors shrink-0 hidden md:inline">Trường NN-KHXH</a>
              <span className="text-white/40 shrink-0 hidden md:inline">|</span>
              <a href="#nganh-hoc" className="hover:text-amber-300 transition-colors shrink-0 hidden md:inline">Trường Y-Dược</a>
              <span className="text-white/40 shrink-0 hidden lg:inline">|</span>
              <a href="#nganh-hoc" className="hover:text-amber-300 transition-colors shrink-0 hidden lg:inline">Trường CNSLN</a>
              <span className="text-white/40 shrink-0 hidden lg:inline">|</span>
              <a href="#nganh-hoc" className="hover:text-amber-300 transition-colors shrink-0 hidden lg:inline">Trường Du lịch</a>
              <span className="text-white/40 shrink-0">|</span>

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
                    <a href="#nganh-hoc" onClick={() => setSchoolsDropdownOpen(false)} className="block py-2 text-slate-700 hover:text-[#f05a22] transition-colors border-b border-dashed border-slate-100">
                      Trường Du lịch & Khách sạn
                    </a>
                    <a href="#nganh-hoc" onClick={() => setSchoolsDropdownOpen(false)} className="block py-2 text-slate-700 hover:text-[#f05a22] transition-colors border-b border-dashed border-slate-100">
                      Trường Công nghệ Sinh học
                    </a>
                    <a href="#trai-nghiem" onClick={() => setSchoolsDropdownOpen(false)} className="block py-2 text-slate-700 hover:text-[#f05a22] transition-colors">
                      Viện Nghiên cứu Đổi mới sáng tạo
                    </a>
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
                    <a
                      href="#campus-life"
                      onClick={() => setStudentDropdownOpen(false)}
                      className="block py-2 px-1 text-slate-700 hover:text-[#f05a22] transition-colors border-b border-dashed border-slate-100"
                    >
                      Hoạt động sinh viên
                    </a>
                    <a
                      href="#xet-tuyen"
                      onClick={() => setStudentDropdownOpen(false)}
                      className="block py-2 px-1 text-slate-700 hover:text-[#f05a22] transition-colors border-b border-dashed border-slate-100"
                    >
                      Sổ tay sinh viên
                    </a>
                    <a
                      href="#footer"
                      onClick={() => setStudentDropdownOpen(false)}
                      className="block py-2 px-1 text-slate-700 hover:text-[#f05a22] transition-colors"
                    >
                      Cựu sinh viên
                    </a>
                  </div>
                )}
              </div>

              <span className="text-white/40">|</span>
              <a href="#campus-life" className="hover:text-amber-300 transition-colors">Thư viện</a>
              <span className="text-white/40">|</span>
              <a href="#footer" className="hover:text-amber-300 transition-colors">Liên hệ</a>
              <span className="text-white/40">|</span>

              {/* Login Shortcut */}
              <Link
                to={dashboardLink}
                className="hover:text-amber-300 transition-colors inline-flex items-center gap-1 font-bold text-orange-200"
                title="Đăng nhập tài khoản"
              >
                <LogIn className="w-3 h-3" />
                <span className="hidden sm:inline">{dashboardLabel}</span>
              </Link>

              {/* Language flags */}
              <span className="text-white/40">|</span>
              <div className="flex items-center space-x-1.5 pl-1">
                <button type="button" className="hover:opacity-80 transition-opacity text-sm leading-none" title="Tiếng Việt">🇻🇳</button>
                <button type="button" className="hover:opacity-80 transition-opacity text-sm leading-none opacity-60 hover:opacity-100" title="English">🇬🇧</button>
              </div>
            </div>

          </div>
        </div>

        {/* Tier 2: Main Navigation Bar */}
        <nav className="max-w-7xl mx-auto px-4 sm:px-8 h-20 flex items-center justify-between gap-6 relative z-40">
          {/* Logo Branding */}
          <Link to="/" className="shrink-0 flex items-center gap-3 group" data-purpose="site-logo">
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
                EDU PLATFORM
              </span>
            </div>
            <span className="ml-1 pl-2 border-l border-gray-300 text-[10px] font-semibold tracking-wider text-gray-500 uppercase leading-snug hidden sm:inline-block shrink-0">
              Đại học<br />Nguyễn Trãi
            </span>
          </Link>

          {/* Navigation Menu Items (Desktop ≥ 1280px) */}
          <ul className="hidden xl:flex items-center space-x-6 2xl:space-x-8 text-[14px] 2xl:text-[15px] font-semibold text-[#0b2046] whitespace-nowrap py-2">
            <li className="shrink-0"><a className="hover:text-[#f05a22] transition-colors" href="#vi-sao-phenikaa">Giới thiệu</a></li>
            <li className="shrink-0"><a className="hover:text-[#f05a22] transition-colors" href="#trai-nghiem">Tin tức</a></li>
            <li className="shrink-0"><a className="hover:text-[#f05a22] transition-colors" href="#xet-tuyen">Xét tuyển</a></li>
            <li className="shrink-0"><a className="hover:text-[#f05a22] transition-colors" href="#nganh-hoc">Đào tạo</a></li>
            <li className="shrink-0"><a className="hover:text-[#f05a22] transition-colors" href="#trai-nghiem">Khoa học công nghệ</a></li>
            <li className="shrink-0"><a className="hover:text-[#f05a22] transition-colors" href="#campus-life">Hợp tác đối ngoại</a></li>
            <li className="shrink-0"><a className="hover:text-[#f05a22] transition-colors" href="#faq">ĐBCL</a></li>
            <li className="shrink-0"><a className="hover:text-[#f05a22] transition-colors" href="#campus-life">Tuyển dụng</a></li>
          </ul>

          {/* Medium Screen Nav (1024px - 1279px) */}
          <ul className="hidden lg:flex xl:hidden items-center space-x-4 text-xs font-semibold text-[#0b2046] whitespace-nowrap">
            <li><a className="hover:text-[#f05a22] transition-colors" href="#vi-sao-phenikaa">Giới thiệu</a></li>
            <li><a className="hover:text-[#f05a22] transition-colors" href="#trai-nghiem">Tin tức</a></li>
            <li><a className="hover:text-[#f05a22] transition-colors" href="#xet-tuyen">Xét tuyển</a></li>
            <li><a className="hover:text-[#f05a22] transition-colors" href="#nganh-hoc">Đào tạo</a></li>
            
            <li className="relative" ref={moreNavDropdownRef}>
              <button
                type="button"
                onClick={() => setMoreNavDropdownOpen(!moreNavDropdownOpen)}
                className="hover:text-[#f05a22] transition-colors flex items-center gap-1 cursor-pointer"
              >
                <span>Mục khác</span>
                <ChevronDown className="w-3.5 h-3.5" />
              </button>
              {moreNavDropdownOpen && (
                <div className="absolute right-0 top-full mt-2 bg-white rounded-xl shadow-2xl border border-slate-100 p-2 text-xs min-w-[180px] z-50">
                  <a href="#trai-nghiem" onClick={() => setMoreNavDropdownOpen(false)} className="block px-3 py-2 text-slate-700 hover:text-[#f05a22] hover:bg-orange-50 rounded-lg">KH & Công nghệ</a>
                  <a href="#campus-life" onClick={() => setMoreNavDropdownOpen(false)} className="block px-3 py-2 text-slate-700 hover:text-[#f05a22] hover:bg-orange-50 rounded-lg">Hợp tác đối ngoại</a>
                  <a href="#faq" onClick={() => setMoreNavDropdownOpen(false)} className="block px-3 py-2 text-slate-700 hover:text-[#f05a22] hover:bg-orange-50 rounded-lg">Đảm bảo chất lượng</a>
                  <a href="#campus-life" onClick={() => setMoreNavDropdownOpen(false)} className="block px-3 py-2 text-slate-700 hover:text-[#f05a22] hover:bg-orange-50 rounded-lg">Tuyển dụng</a>
                </div>
              )}
            </li>
          </ul>

          {/* CTA Action Button & Mobile Trigger */}
          <div className="shrink-0 flex items-center space-x-3">
            <a
              href="#form-dang-ky"
              className="inline-flex items-center gap-2 bg-[#f05a22] hover:bg-[#d94b17] text-white text-xs sm:text-sm font-semibold px-4 sm:px-5 py-2.5 rounded-full shadow-md hover:shadow-orange-500/20 transition-all cursor-pointer"
            >
              <span>Đăng ký tư vấn</span>
              <ArrowRight className="w-4 h-4" />
            </a>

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
                    <span className="font-extrabold text-sm text-[#0b2046]">SmartEdu</span>
                    <span className="text-[10px] block text-gray-500 font-semibold uppercase">Đại học Nguyễn Trãi</span>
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
                <a
                  href="#vi-sao-phenikaa"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block px-3 py-2.5 text-sm font-semibold text-slate-800 hover:text-[#f05a22] hover:bg-orange-50 rounded-lg transition-colors"
                >
                  Giới thiệu Nhà trường
                </a>
                <a
                  href="#xet-tuyen"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block px-3 py-2.5 text-sm font-bold text-[#f05a22] hover:bg-orange-50 rounded-lg transition-colors"
                >
                  Tuyển sinh Đại học 2026
                </a>
                <a
                  href="#nganh-hoc"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block px-3 py-2.5 text-sm font-semibold text-slate-800 hover:text-[#f05a22] hover:bg-orange-50 rounded-lg transition-colors"
                >
                  Ngành đào tạo
                </a>
                <a
                  href="#trai-nghiem"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block px-3 py-2.5 text-sm font-semibold text-slate-800 hover:text-[#f05a22] hover:bg-orange-50 rounded-lg transition-colors"
                >
                  Trải nghiệm học tập & Nghiên cứu
                </a>
                <a
                  href="#campus-life"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block px-3 py-2.5 text-sm font-semibold text-slate-800 hover:text-[#f05a22] hover:bg-orange-50 rounded-lg transition-colors"
                >
                  Đời sống sinh viên & CLB
                </a>
                <a
                  href="#faq"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block px-3 py-2.5 text-sm font-semibold text-slate-800 hover:text-[#f05a22] hover:bg-orange-50 rounded-lg transition-colors"
                >
                  Hỏi đáp tuyển sinh (FAQ)
                </a>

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
                <a
                  href="#form-dang-ky"
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-[#f05a22] hover:bg-[#d94b17] text-white font-bold text-xs rounded-xl shadow transition-colors"
                >
                  <span>Đăng ký nhận tư vấn xét tuyển</span>
                  <ArrowRight size={14} />
                </a>
              </div>
            </div>
          </div>
        )}
      </header>

      {/* =========================================================================
          HERO SECTION
      ========================================================================= */}
      <section className="relative bg-[#0b2046] text-white overflow-hidden" data-purpose="hero-section">
        <div className="max-w-7xl mx-auto px-4 sm:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[580px] lg:items-center py-12 lg:py-0">
            {/* Hero Text Column */}
            <div className="lg:col-span-7 z-10 pr-0 lg:pr-8 flex flex-col justify-center">
              <div className="inline-flex items-center gap-2 text-[#f05a22] text-xs font-bold uppercase tracking-wider mb-4">
                <span className="w-6 h-0.5 bg-[#f05a22]"></span>
                <span>TUYỂN SINH ĐẠI HỌC • SMARTEDU x ĐẠI HỌC NGUYỄN TRÃI</span>
              </div>
              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.15] mb-6">
                Tương lai của bạn.<br />
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-orange-400 to-amber-300">
                  Bắt đầu từ điều bạn chọn.
                </span>
              </h1>
              <p className="text-slate-300 text-base sm:text-lg leading-relaxed max-w-xl mb-8">
                Chọn một ngành học. Mở ra nhiều khả năng. Khám phá hành trình học tập và trưởng thành của riêng bạn tại SmartEdu x Đại học Nguyễn Trãi.
              </p>
              
              <div className="flex flex-wrap items-center gap-4 mb-8">
                <a
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-md bg-[#f05a22] hover:bg-[#d94b17] text-white text-sm font-bold shadow-lg transition-all cursor-pointer"
                  href="#form-dang-ky"
                >
                  <span>Đăng ký tư vấn</span>
                  <ArrowUpRight className="w-4 h-4" />
                </a>
                <a
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-md bg-white/10 hover:bg-white/20 border border-white/20 text-white text-sm font-semibold backdrop-blur-sm transition-all cursor-pointer"
                  href="#nganh-hoc"
                >
                  <span>Khám phá ngành học</span>
                  <ArrowUpRight className="w-4 h-4" />
                </a>
              </div>

              <div className="flex items-center gap-3 pt-4 border-t border-slate-700/60 text-xs text-slate-300 max-w-lg">
                <CheckCircle2 className="w-4 h-4 text-[#f05a22] shrink-0" />
                <span>Dành cho thí sinh và phụ huynh đang tìm kiếm một lựa chọn đại học phù hợp.</span>
              </div>
            </div>

            {/* Hero Media Column */}
            <div className="lg:col-span-5 relative mt-8 lg:mt-0 flex justify-center items-end">
              <div className="relative w-full max-w-md lg:max-w-none h-[420px] lg:h-[540px] rounded-2xl overflow-hidden shadow-2xl border-4 border-white/10">
                <img
                  alt="Sinh viên năng động trong khuôn viên trường"
                  className="w-full h-full object-cover object-center"
                  src="https://lh3.googleusercontent.com/aida-public/AB6AXuBfTHP6KYhPGQsTEpgvog7MetY1n33YwJUdzfb7nTchFDV8_uJqlZrxMjvGzQ1f_DBgg1C6J3r_nBxIiWkx1TlTYeX5LAnBJws5N89swpOjATA7QqkGR37BlSQvtQRVNj2elgWhVOVQxHLQWkC-_bPEpDnpAdkH26P4Hbr24nGYIVO2OfDyE9Up7U1yhW5pWpZN0GVCb3L8EanVJSB1QHONN51eWJuPgDhEn32OZg3x"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0b2046] via-transparent to-transparent opacity-80"></div>
                
                {/* Floating Tag on Image Bottom */}
                <div className="absolute bottom-6 left-6 right-6 p-4 rounded-xl bg-slate-900/80 backdrop-blur-md border border-white/10 flex items-center justify-between">
                  <div>
                    <span className="block text-[11px] uppercase tracking-wider text-[#f05a22] font-bold">
                      CÙNG BẠN KHÁM PHÁ TIỀM NĂNG
                    </span>
                    <p className="text-sm font-semibold text-white">Mở khởi đầu mới. Một phiên bản mới của bạn.</p>
                  </div>
                  <a
                    className="w-8 h-8 rounded-full bg-[#f05a22] flex items-center justify-center text-white shrink-0 hover:scale-105 transition-transform cursor-pointer"
                    href="#vi-sao-phenikaa"
                    aria-label="Cuộn xuống khám phá"
                  >
                    <ChevronDown className="w-4 h-4" />
                  </a>
                </div>
              </div>
            </div>

          </div>
        </div>
      </section>

      {/* =========================================================================
          VALUES SECTION (#vi-sao-phenikaa)
      ========================================================================= */}
      <section className="py-20 bg-white" data-purpose="values-section" id="vi-sao-phenikaa">
        <div className="max-w-7xl mx-auto px-4 sm:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start mb-12">
            <div className="lg:col-span-4">
              <span className="text-[#f05a22] text-xs font-bold uppercase tracking-wider block mb-2">
                — VÌ SAO CHỌN ĐẠI HỌC NGUYỄN TRÃI?
              </span>
              <h2 className="text-3xl font-extrabold text-slate-900 tracking-tight leading-snug">
                Không chỉ chọn trường.<br />Chọn cách bạn trưởng thành.
              </h2>
            </div>

            <div className="lg:col-span-8 grid grid-cols-1 md:grid-cols-3 gap-6 pt-2">
              {/* Card 1 */}
              <div className="p-6 rounded-xl bg-slate-50 border border-slate-100 hover:border-[#f05a22]/40 hover:shadow-lg transition-all group">
                <div className="w-12 h-12 rounded-lg bg-orange-100 text-[#f05a22] flex items-center justify-center mb-5 group-hover:scale-110 transition-transform">
                  <BookOpen className="w-6 h-6" />
                </div>
                <h3 className="text-lg font-bold text-slate-900 mb-2">Học bằng khám phá</h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Đặt câu hỏi, kết nối kiến thức và phát triển tư duy độc lập.
                </p>
              </div>

              {/* Card 2 */}
              <div className="p-6 rounded-xl bg-slate-50 border border-slate-100 hover:border-[#f05a22]/40 hover:shadow-lg transition-all group">
                <div className="w-12 h-12 rounded-lg bg-blue-100 text-[#0b2046] flex items-center justify-center mb-5 group-hover:scale-110 transition-transform">
                  <Sparkles className="w-6 h-6" />
                </div>
                <h3 className="text-lg font-bold text-slate-900 mb-2">Hiểu từ trải nghiệm</h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Tìm hiểu cách kiến thức được vận dụng trong thực hành và nghiên cứu.
                </p>
              </div>

              {/* Card 3 */}
              <div className="p-6 rounded-xl bg-slate-50 border border-slate-100 hover:border-[#f05a22]/40 hover:shadow-lg transition-all group">
                <div className="w-12 h-12 rounded-lg bg-amber-100 text-amber-600 flex items-center justify-center mb-5 group-hover:scale-110 transition-transform">
                  <Award className="w-6 h-6" />
                </div>
                <h3 className="text-lg font-bold text-slate-900 mb-2">Lớn lên cùng cộng đồng</h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Gặp gỡ những người bạn mới, chia sẻ đam mê và cùng phát triển.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =========================================================================
          FIELDS OF STUDY SECTION (#nganh-hoc)
      ========================================================================= */}
      <section className="py-20 bg-slate-50 border-t border-slate-200/60" data-purpose="study-fields" id="nganh-hoc">
        <div className="max-w-7xl mx-auto px-4 sm:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between mb-12">
            <div>
              <span className="text-[#f05a22] text-xs font-bold uppercase tracking-wider block mb-2">
                — BẮT ĐẦU TỪ ĐIỀU BẠN YÊU THÍCH
              </span>
              <h2 className="text-3xl font-extrabold text-slate-900 tracking-tight">
                Bạn muốn tạo dấu ấn trong lĩnh vực nào?
              </h2>
            </div>
            <a
              className="mt-4 md:mt-0 inline-flex items-center text-sm font-bold text-[#0b2046] hover:text-[#f05a22] transition-colors"
              href="#xet-tuyen"
            >
              <span>Tra cứu ngành tuyển sinh</span>
              <ArrowUpRight className="w-4 h-4 ml-1.5" />
            </a>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* Sticky left guidance column */}
            <div className="lg:col-span-4 bg-white p-8 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col justify-between">
              <div>
                <h3 className="text-2xl font-bold text-slate-900 mb-4 leading-snug">
                  Đam mê là điểm bắt đầu. Hiểu mình là bước tiếp theo.
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed mb-6">
                  Hãy bắt đầu từ sở thích, thế mạnh và điều bạn muốn đóng góp. Đội ngũ tư vấn sẽ cùng bạn tìm hiểu lựa chọn phù hợp.
                </p>
              </div>
              <div>
                <a
                  className="inline-flex items-center text-sm font-bold text-[#f05a22] hover:underline"
                  href="#form-dang-ky"
                >
                  <span>Tôi cần tư vấn chọn ngành</span>
                  <ArrowRight className="w-4 h-4 ml-1" />
                </a>
                <p className="mt-4 text-xs text-slate-400">
                  Các nhóm trên giúp định hướng khám phá. Danh mục ngành, mã ngành, chỉ tiêu và điều kiện tuyển sinh được công bố trong đề án tuyển sinh chính thức.
                </p>
              </div>
            </div>

            {/* 6 Faculty Cards Grid */}
            <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Card 1 */}
              <div className="group bg-white p-6 rounded-xl border border-slate-200/80 hover:border-[#f05a22] hover:shadow-md transition-all flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <span className="w-10 h-10 rounded-lg bg-orange-50 text-[#f05a22] flex items-center justify-center font-mono font-bold text-lg">
                      &lt;/&gt;
                    </span>
                    <span className="text-slate-400 group-hover:text-[#f05a22] transition-colors">↗</span>
                  </div>
                  <h4 className="text-lg font-bold text-slate-900 group-hover:text-[#f05a22] transition-colors mb-2">
                    Công nghệ &amp; Máy tính
                  </h4>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    Khám phá thế giới số, dữ liệu và các giải pháp thông minh.
                  </p>
                </div>
              </div>

              {/* Card 2 */}
              <div className="group bg-white p-6 rounded-xl border border-slate-200/80 hover:border-[#f05a22] hover:shadow-md transition-all flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <span className="w-10 h-10 rounded-lg bg-blue-50 text-[#0b2046] flex items-center justify-center font-mono font-bold text-lg">
                      ⚙
                    </span>
                    <span className="text-slate-400 group-hover:text-[#f05a22] transition-colors">↗</span>
                  </div>
                  <h4 className="text-lg font-bold text-slate-900 group-hover:text-[#f05a22] transition-colors mb-2">
                    Kỹ thuật &amp; Công nghệ
                  </h4>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    Tìm hiểu cách thiết kế, chế tạo và vận hành thế giới quanh ta.
                  </p>
                </div>
              </div>

              {/* Card 3 */}
              <div className="group bg-white p-6 rounded-xl border border-slate-200/80 hover:border-[#f05a22] hover:shadow-md transition-all flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <span className="w-10 h-10 rounded-lg bg-red-50 text-red-500 flex items-center justify-center font-mono font-bold text-lg">
                      ✚
                    </span>
                    <span className="text-slate-400 group-hover:text-[#f05a22] transition-colors">↗</span>
                  </div>
                  <h4 className="text-lg font-bold text-slate-900 group-hover:text-[#f05a22] transition-colors mb-2">
                    Sức khỏe
                  </h4>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    Tìm hiểu hành trình chăm sóc con người bằng kiến thức và sự thấu cảm.
                  </p>
                </div>
              </div>

              {/* Card 4 */}
              <div className="group bg-white p-6 rounded-xl border border-slate-200/80 hover:border-[#f05a22] hover:shadow-md transition-all flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <span className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center font-mono font-bold text-lg">
                      📊
                    </span>
                    <span className="text-slate-400 group-hover:text-[#f05a22] transition-colors">↗</span>
                  </div>
                  <h4 className="text-lg font-bold text-slate-900 group-hover:text-[#f05a22] transition-colors mb-2">
                    Kinh tế &amp; Kinh doanh
                  </h4>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    Gặp gỡ những người bạn mới, chia sẻ đam mê và tạo ra giá trị trong kinh doanh.
                  </p>
                </div>
              </div>

              {/* Card 5 */}
              <div className="group bg-white p-6 rounded-xl border border-slate-200/80 hover:border-[#f05a22] hover:shadow-md transition-all flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <span className="w-10 h-10 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center font-mono font-bold text-lg">
                      🗣
                    </span>
                    <span className="text-slate-400 group-hover:text-[#f05a22] transition-colors">↗</span>
                  </div>
                  <h4 className="text-lg font-bold text-slate-900 group-hover:text-[#f05a22] transition-colors mb-2">
                    Ngôn ngữ &amp; Xã hội
                  </h4>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    Kết nối văn hóa, con người và những góc nhìn đa chiều.
                  </p>
                </div>
              </div>

              {/* Card 6 */}
              <div className="group bg-white p-6 rounded-xl border border-slate-200/80 hover:border-[#f05a22] hover:shadow-md transition-all flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <span className="w-10 h-10 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center font-mono font-bold text-lg">
                      🧪
                    </span>
                    <span className="text-slate-400 group-hover:text-[#f05a22] transition-colors">↗</span>
                  </div>
                  <h4 className="text-lg font-bold text-slate-900 group-hover:text-[#f05a22] transition-colors mb-2">
                    Khoa học &amp; Nghiên cứu
                  </h4>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    Đi từ những câu hỏi nền tảng đến các khám phá mới.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =========================================================================
          LEARNING EXPERIENCE SECTION (#trai-nghiem)
      ========================================================================= */}
      <section className="py-20 bg-[#0b2046] text-white relative overflow-hidden" data-purpose="learning-experience" id="trai-nghiem">
        <div className="max-w-7xl mx-auto px-4 sm:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            {/* Visual Column */}
            <div className="lg:col-span-6 relative">
              <div className="rounded-2xl overflow-hidden shadow-2xl border border-white/10 relative">
                <img
                  alt="Sinh viên làm việc nhóm trong phòng thí nghiệm"
                  className="w-full h-[400px] object-cover"
                  src="https://lh3.googleusercontent.com/aida-public/AB6AXuCN6TcBH114OMGzARf8DyVkqzf8IZwTq4_-_mA4cgYZhWBx-kCWjpWKYYnrlFV8hCNCQYGQ-qKSZ9u3IZ59jIUebEKIMFrYr5F9Rwr6ovQpH0iq5rCzrxZd4d3c7fB7qD3HVX8k3qT8VOtxZbovxaeWVaOvlbxV8qaNz56cWQdjtSSV1ZMU9bAbngCrwcbKpSrxrsu4LRjmfeWtzh7VuXGYsyKH4edtgxqA-jx1BU5s"
                />
                <div className="absolute -bottom-1 -left-1 bg-white p-6 rounded-tr-2xl shadow-xl max-w-xs text-slate-800">
                  <span className="text-[10px] uppercase font-bold text-[#f05a22] tracking-wider">
                    HỌC TỪ NHỮNG ĐIỀU THẬT
                  </span>
                  <p className="text-sm font-bold mt-1 text-slate-900">
                    Ý tưởng bắt đầu từ một câu hỏi.
                  </p>
                </div>
              </div>
            </div>

            {/* Content Column */}
            <div className="lg:col-span-6">
              <span className="text-[#f05a22] text-xs font-bold uppercase tracking-wider block mb-2">
                — TRẢI NGHIỆM HỌC TẬP
              </span>
              <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight mb-4 leading-tight">
                Không chỉ nghe giảng.<br />Hãy thử, làm và khám phá.
              </h2>
              <p className="text-slate-300 text-sm leading-relaxed mb-8">
                Đại học là nơi bạn rèn cách suy nghĩ, đặt vấn đề và cùng tác chiến. Khám phá các hình thức học tập và trải nghiệm phong phú của sinh viên Đại học Nguyễn Trãi.
              </p>

              <div className="space-y-6">
                {/* Item 1 */}
                <div className="flex items-start gap-4">
                  <span className="text-[#f05a22] font-mono font-bold text-lg pt-0.5">01</span>
                  <div>
                    <h4 className="text-base font-bold text-white mb-1">Kết nối kiến thức với thực hành</h4>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      Tìm hiểu phòng học, phòng thực hành và hoạt động chuyên môn.
                    </p>
                  </div>
                </div>

                {/* Item 2 */}
                <div className="flex items-start gap-4">
                  <span className="text-[#f05a22] font-mono font-bold text-lg pt-0.5">02</span>
                  <div>
                    <h4 className="text-base font-bold text-white mb-1">Nuôi dưỡng tinh thần nghiên cứu</h4>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      Khám phá cách đặt câu hỏi và tiếp cận một vấn đề khoa học.
                    </p>
                  </div>
                </div>

                {/* Item 3 */}
                <div className="flex items-start gap-4">
                  <span className="text-[#f05a22] font-mono font-bold text-lg pt-0.5">03</span>
                  <div>
                    <h4 className="text-base font-bold text-white mb-1">Chuẩn bị cho hành trình nghề nghiệp</h4>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      Chủ động tìm hiểu nghề nghiệp, phát triển kỹ năng và xây dựng định hướng.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =========================================================================
          CAMPUS LIFE SECTION (#campus-life)
      ========================================================================= */}
      <section className="py-20 bg-white" data-purpose="campus-life" id="campus-life">
        <div className="max-w-7xl mx-auto px-4 sm:px-8">
          <div className="mb-12">
            <span className="text-[#f05a22] text-xs font-bold uppercase tracking-wider block mb-2">
              — THANH XUÂN CÓ BẠN, CÓ ĐẠI HỌC NGUYỄN TRÃI
            </span>
            <h2 className="text-3xl font-extrabold text-slate-900 tracking-tight">
              Hơn một giảng đường. Một phần tuổi trẻ.
            </h2>
            <p className="text-sm text-slate-600 mt-2 max-w-2xl leading-relaxed">
              Những người bạn cùng chí hướng, một hoạt động mới, một đam mê vừa tìm thấy. Trải nghiệm đại học được viết nên từ cả những điều ngoài trang sách.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            {/* Big Left Photo Card */}
            <div className="lg:col-span-7 flex flex-col">
              <div className="relative rounded-2xl overflow-hidden shadow-sm h-72 sm:h-96 w-full">
                <img
                  alt="Sinh viên hòa mình trong các hoạt động phong trào"
                  className="w-full h-full object-cover"
                  src="https://lh3.googleusercontent.com/aida-public/AB6AXuDQaJjALQG2JQJxREf5xG_xQ4G1kkmKjC9RkrcarOeBmFdlXFnVaixTXv6lsLGnFQfeV-gAhFGjAFEukn8U0p9NxqAaAc-t99SKUCqYUCqwHqjN8m-x_JpCB7PuFliXtL601LdqB7TR-Y6Dr1TPhDPXH1UHgNRcSjZ6SUxuxWUkJqkjHBNELyuIRwGy3xeP64XFodP-uvbO_7RYwgpWU5GRF8Iaz3tqlkHIyUzTBV_L"
                />
              </div>
              <div className="p-6 bg-slate-50 rounded-2xl border border-slate-100 mt-4 flex justify-between items-center">
                <div>
                  <a className="text-base font-bold text-slate-900 hover:text-[#f05a22] transition-colors flex items-center gap-1" href="#campus-life">
                    <span>Tìm thấy cộng đồng của riêng bạn</span>
                    <span className="text-[#f05a22] text-xs font-semibold">— THANH XUÂN CÓ BẠN, CÓ ĐẠI HỌC NGUYỄN TRÃI</span>
                  </a>
                  <p className="text-xs text-slate-500 mt-1">
                    Câu lạc bộ, hoạt động cộng đồng và những kết nối đáng nhớ.
                  </p>
                </div>
              </div>
            </div>

            {/* Right Side Photos & Banner */}
            <div className="lg:col-span-5 flex flex-col justify-between space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="rounded-xl overflow-hidden h-40">
                    <img
                      alt="CLB Sinh viên"
                      className="w-full h-full object-cover"
                      src="https://lh3.googleusercontent.com/aida-public/AB6AXuB1uz3al6g0i2Z6YtTv03ustjYewl3Xgu4mGAmygYyCw3nckJ_PL9R0ZdZvoKnDTIlop24z32zfnUTT3d6th9jz-8jeJrD3yQ4IvcJWEzMZ_wSOuyHdUodtA4MStwCObX_t9sN43_2zygZYweb2VtqRwVbRLAlgo_ecobC7DwvCWSxS5JZg9D8Cvn0z095fS_bHtmh7-PE1BakKOfT5yyowR5UzjNaypKbpHwwOm3oe"
                    />
                  </div>
                  <p className="text-xs font-bold text-slate-800 mt-2">Năng lượng từ đam mê</p>
                </div>
                <div>
                  <div className="rounded-xl overflow-hidden h-40">
                    <img
                      alt="Không gian thư viện"
                      className="w-full h-full object-cover"
                      src="https://lh3.googleusercontent.com/aida-public/AB6AXuAobQArH_a4cGPbrqfQzrEP93ttvYdZ-YRu19fLwck1KXV5ZZzmbwAE7CQeudWmB36184uW9LtJefyP8GNRCqufU_xYwdg2GKpvEjK4H_MumvLQZ0IYZi-F1RbA97BNH-sVbHtJtnSj2NnuiRQpYkEHFf87bWb5G9K1NmrTlPa-SIXPmFSzzAbmztNHmv60VotuhNy7EjZMNk5rfTMkX1S35RVZ1IcUUkr94q_3Rhwm"
                    />
                  </div>
                  <p className="text-xs font-bold text-slate-800 mt-2">Một góc để tập trung</p>
                </div>
              </div>

              <div className="bg-orange-50 border border-orange-200/60 p-6 rounded-2xl flex flex-col justify-between">
                <h4 className="text-base font-bold text-[#0b2046] mb-2">
                  Đến để học. Ở lại trong những kỷ niệm.
                </h4>
                <a className="inline-flex items-center text-xs font-bold text-[#f05a22] hover:underline" href="#campus-life">
                  <span>Khám phá đời sống sinh viên</span>
                  <ArrowRight className="w-4 h-4 ml-1" />
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =========================================================================
          ADMISSION PROCESS SECTION (#xet-tuyen)
      ========================================================================= */}
      <section className="py-20 bg-slate-50 border-t border-slate-200/70" data-purpose="admission-process" id="xet-tuyen">
        <div className="max-w-7xl mx-auto px-4 sm:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between mb-12">
            <div>
              <span className="text-[#f05a22] text-xs font-bold uppercase tracking-wider block mb-2">
                — TỪNG BƯỚC ĐẾN GẦN LỰA CHỌN CỦA BẠN
              </span>
              <h2 className="text-3xl font-extrabold text-slate-900 tracking-tight">
                Hành trình xét tuyển, rõ ràng từ đầu
              </h2>
            </div>
            <a
              className="mt-4 md:mt-0 inline-flex items-center text-xs font-bold text-[#0b2046] hover:text-[#f05a22] transition-colors"
              href="#form-dang-ky"
            >
              <span>Thông báo tuyển sinh chính thức</span>
              <ArrowUpRight className="w-3.5 h-3.5 ml-1" />
            </a>
          </div>

          {/* 4 Steps Flow */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
            {/* Step 1 */}
            <div className="bg-white p-6 rounded-xl border border-slate-200/80 shadow-sm relative hover:border-[#f05a22]/50 hover:shadow-md transition-all">
              <span className="inline-block px-2 py-1 rounded bg-orange-100 text-[#f05a22] font-mono font-bold text-xs mb-4">
                01
              </span>
              <h4 className="text-base font-bold text-slate-900 mb-2">Tìm hiểu &amp; lựa chọn</h4>
              <p className="text-xs text-slate-600 leading-relaxed">
                Khám phá ngành học, điều kiện và phương thức xét tuyển trong đề án hiện hành.
              </p>
            </div>

            {/* Step 2 */}
            <div className="bg-white p-6 rounded-xl border border-slate-200/80 shadow-sm relative hover:border-[#f05a22]/50 hover:shadow-md transition-all">
              <span className="inline-block px-2 py-1 rounded bg-orange-100 text-[#f05a22] font-mono font-bold text-xs mb-4">
                02
              </span>
              <h4 className="text-base font-bold text-slate-900 mb-2">Chuẩn bị hồ sơ</h4>
              <p className="text-xs text-slate-600 leading-relaxed">
                Đối chiếu yêu cầu, chuẩn bị thông tin và giấy tờ theo hướng dẫn chính thức.
              </p>
            </div>

            {/* Step 3 */}
            <div className="bg-white p-6 rounded-xl border border-slate-200/80 shadow-sm relative hover:border-[#f05a22]/50 hover:shadow-md transition-all">
              <span className="inline-block px-2 py-1 rounded bg-orange-100 text-[#f05a22] font-mono font-bold text-xs mb-4">
                03
              </span>
              <h4 className="text-base font-bold text-slate-900 mb-2">Đăng ký xét tuyển</h4>
              <p className="text-xs text-slate-600 leading-relaxed">
                Thực hiện đăng ký theo đúng kênh, quy trình và thời gian được công bố.
              </p>
            </div>

            {/* Step 4 */}
            <div className="bg-white p-6 rounded-xl border border-slate-200/80 shadow-sm relative hover:border-[#f05a22]/50 hover:shadow-md transition-all">
              <span className="inline-block px-2 py-1 rounded bg-orange-100 text-[#f05a22] font-mono font-bold text-xs mb-4">
                04
              </span>
              <h4 className="text-base font-bold text-slate-900 mb-2">Theo dõi &amp; xác nhận</h4>
              <p className="text-xs text-slate-600 leading-relaxed">
                Kiểm tra kết quả và thực hiện các bước xác nhận nhập học theo thông báo.
              </p>
            </div>
          </div>

          {/* Info Notification Note */}
          <div className="bg-orange-50/60 border border-orange-200 rounded-lg p-4 flex items-center gap-3 text-xs text-slate-700">
            <CheckCircle2 className="w-4 h-4 text-[#f05a22] shrink-0" />
            <span>
              Phương thức, chỉ tiêu, mốc thời gian và yêu cầu hồ sơ có thể thay đổi theo từng kỳ tuyển sinh. Luôn đối chiếu thông báo tại cổng tuyển sinh chính thức trước khi đăng ký.
            </span>
          </div>
        </div>
      </section>

      {/* =========================================================================
          FAQ SECTION (#faq)
      ========================================================================= */}
      <section className="py-20 bg-white" data-purpose="faq-section" id="faq">
        <div className="max-w-7xl mx-auto px-4 sm:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
            {/* Left Side */}
            <div className="lg:col-span-4">
              <span className="text-[#f05a22] text-xs font-bold uppercase tracking-wider block mb-2">
                — BẠN HỎI, ĐẠI HỌC NGUYỄN TRÃI ĐỒNG HÀNH
              </span>
              <h2 className="text-3xl font-extrabold text-slate-900 tracking-tight leading-snug mb-4">
                Những điều bạn đang băn khoăn.
              </h2>
              <p className="text-sm text-slate-600 mb-8 leading-relaxed">
                Chọn trường là một quyết định quan trọng. Hãy tìm hiểu kỹ và trao đổi cùng gia đình trước khi bắt đầu.
              </p>
              
              <div className="p-6 bg-slate-50 border border-slate-200 rounded-xl">
                <h4 className="text-sm font-bold text-slate-900 mb-1">Chủ động kế hoạch tài chính</h4>
                <p className="text-xs text-slate-600 mb-3 leading-relaxed">
                  Tìm hiểu học phí, học bổng và chính sách hỗ trợ theo thông báo áp dụng cho khóa tuyển sinh của bạn.
                </p>
                <a className="inline-flex items-center text-xs font-bold text-[#f05a22] hover:underline" href="#form-dang-ky">
                  <span>Tra cứu chính sách chính thức</span>
                  <ArrowUpRight className="w-3.5 h-3.5 ml-1" />
                </a>
              </div>
            </div>

            {/* Right Accordion List */}
            <div className="lg:col-span-8 space-y-3.5">
              {faqList.map((faq, index) => {
                const isOpen = openFaqIndex === index;
                return (
                  <div
                    key={index}
                    className={`border rounded-xl p-5 bg-white transition-all cursor-pointer ${
                      isOpen ? 'border-[#f05a22]/50 shadow-sm' : 'border-slate-200 hover:border-slate-300'
                    }`}
                    onClick={() => setOpenFaqIndex(isOpen ? -1 : index)}
                  >
                    <div className="flex justify-between items-center gap-4">
                      <h4 className={`text-sm sm:text-base font-bold ${isOpen ? 'text-[#f05a22]' : 'text-slate-900'}`}>
                        {faq.q}
                      </h4>
                      <span className={`text-lg font-bold leading-none shrink-0 transition-transform ${isOpen ? 'text-[#f05a22] rotate-180' : 'text-slate-400'}`}>
                        {isOpen ? '—' : '+'}
                      </span>
                    </div>

                    {isOpen && (
                      <div className="mt-3 text-xs sm:text-sm text-slate-600 leading-relaxed border-t border-slate-100 pt-3 animate-in fade-in duration-200">
                        <p>{faq.a}</p>
                        <a
                          href="#form-dang-ky"
                          className="inline-flex items-center text-xs font-bold text-[#f05a22] mt-2 hover:underline"
                        >
                          <span>Xem thông tin tuyển sinh chi tiết</span>
                          <ArrowUpRight className="w-3.5 h-3.5 ml-1" />
                        </a>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* =========================================================================
          CONSULTATION FORM SECTION (#form-dang-ky)
      ========================================================================= */}
      <section className="py-20 bg-[#0b2046] text-white relative" data-purpose="consultation-section" id="form-dang-ky">
        <div className="max-w-7xl mx-auto px-4 sm:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
            {/* Lead Copy Left */}
            <div className="lg:col-span-5">
              <span className="text-[#f05a22] text-xs font-bold uppercase tracking-wider block mb-2">
                — BƯỚC TIẾP THEO LÀ CỦA BẠN
              </span>
              <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight mb-6 leading-tight">
                Bạn có câu hỏi.<br />Chúng mình cùng tìm câu trả lời.
              </h2>
              <p className="text-slate-300 text-sm leading-relaxed mb-8">
                Để lại thông tin và nội dung bạn quan tâm. SmartEdu x Đại học Nguyễn Trãi sẽ đồng hành cùng bạn trong hành trình tìm hiểu ngành học và tuyển sinh.
              </p>

              <ul className="space-y-4 text-xs sm:text-sm text-slate-200 mb-8">
                <li className="flex items-center gap-3">
                  <div className="w-5 h-5 rounded-full bg-[#f05a22]/20 flex items-center justify-center shrink-0">
                    <Check className="w-3.5 h-3.5 text-[#f05a22]" />
                  </div>
                  <span>Tìm hiểu ngành học và định hướng nghề nghiệp</span>
                </li>
                <li className="flex items-center gap-3">
                  <div className="w-5 h-5 rounded-full bg-[#f05a22]/20 flex items-center justify-center shrink-0">
                    <Check className="w-3.5 h-3.5 text-[#f05a22]" />
                  </div>
                  <span>Hướng dẫn tra cứu thông tin xét tuyển</span>
                </li>
                <li className="flex items-center gap-3">
                  <div className="w-5 h-5 rounded-full bg-[#f05a22]/20 flex items-center justify-center shrink-0">
                    <Check className="w-3.5 h-3.5 text-[#f05a22]" />
                  </div>
                  <span>Giải đáp cho thí sinh và phụ huynh</span>
                </li>
              </ul>

              <div className="text-[11px] text-slate-400">
                Thông tin đầy đủ tại cổng tuyển sinh chính thức tuyensinh.phenikaa-uni.edu.vn ↗
              </div>
            </div>

            {/* Consultation Form Card */}
            <div className="lg:col-span-7">
              <form
                className="bg-white text-slate-800 p-8 sm:p-10 rounded-2xl shadow-2xl border border-slate-100"
                data-purpose="advising-form"
                onSubmit={handleFormSubmit}
              >
                <h3 className="text-xl font-bold text-slate-900 mb-1">Đăng ký tư vấn</h3>
                <p className="text-xs text-slate-500 mb-6">Các trường có dấu * là thông tin bắt buộc.</p>

                {isSuccess && (
                  <div className="mb-6 p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs sm:text-sm flex items-center gap-3 animate-in fade-in">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                    <div>
                      <p className="font-bold">Đăng ký thành công!</p>
                      <p className="text-emerald-700 text-xs">Ban tuyển sinh Đại học Nguyễn Trãi sẽ liên hệ với bạn trong vòng 24 giờ.</p>
                    </div>
                  </div>
                )}

                {/* Role Selector */}
                <div className="mb-5">
                  <label className="block text-xs font-semibold text-slate-700 mb-2">Bạn là: *</label>
                  <div className="flex items-center space-x-6 text-sm">
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="radio"
                        name="role"
                        value="student"
                        checked={formRole === 'student'}
                        onChange={(e) => setFormRole(e.target.value)}
                        className="text-[#f05a22] focus:ring-[#f05a22] border-slate-300"
                      />
                      <span className="text-xs font-medium text-slate-700">Học sinh / Thí sinh</span>
                    </label>
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="radio"
                        name="role"
                        value="parent"
                        checked={formRole === 'parent'}
                        onChange={(e) => setFormRole(e.target.value)}
                        className="text-[#f05a22] focus:ring-[#f05a22] border-slate-300"
                      />
                      <span className="text-xs font-medium text-slate-700">Phụ huynh học sinh</span>
                    </label>
                  </div>
                </div>

                {/* Full Name & Phone */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Họ và tên *</label>
                    <input
                      name="fullName"
                      value={formData.fullName}
                      onChange={handleInputChange}
                      className="w-full text-xs rounded-lg border-slate-300 focus:border-[#f05a22] focus:ring-[#f05a22] py-2.5 px-3"
                      placeholder="Nhập họ và tên"
                      required
                      type="text"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Số điện thoại *</label>
                    <input
                      name="phone"
                      value={formData.phone}
                      onChange={handleInputChange}
                      className="w-full text-xs rounded-lg border-slate-300 focus:border-[#f05a22] focus:ring-[#f05a22] py-2.5 px-3"
                      placeholder="Nhập số điện thoại"
                      required
                      type="tel"
                    />
                  </div>
                </div>

                {/* Email Address */}
                <div className="mb-4">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Địa chỉ email</label>
                  <input
                    name="email"
                    value={formData.email}
                    onChange={handleInputChange}
                    className="w-full text-xs rounded-lg border-slate-300 focus:border-[#f05a22] focus:ring-[#f05a22] py-2.5 px-3"
                    placeholder="Nhập địa chỉ email của bạn"
                    type="email"
                  />
                </div>

                {/* Program & Province Dropdowns */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Lĩnh vực quan tâm *</label>
                    <select
                      name="major"
                      value={formData.major}
                      onChange={handleInputChange}
                      className="w-full text-xs rounded-lg border-slate-300 focus:border-[#f05a22] focus:ring-[#f05a22] py-2.5 px-3 text-slate-600"
                    >
                      <option value="">Chọn lĩnh vực quan tâm</option>
                      <option value="cntt">Công nghệ &amp; Máy tính</option>
                      <option value="kythuat">Kỹ thuật &amp; Công nghệ</option>
                      <option value="suckhoe">Khối ngành Sức khỏe</option>
                      <option value="kinhte">Kinh tế &amp; Kinh doanh</option>
                      <option value="ngonngu">Ngôn ngữ &amp; Xã hội</option>
                      <option value="khoahoc">Khoa học &amp; Nghiên cứu</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Tỉnh / Thành phố</label>
                    <select
                      name="province"
                      value={formData.province}
                      onChange={handleInputChange}
                      className="w-full text-xs rounded-lg border-slate-300 focus:border-[#f05a22] focus:ring-[#f05a22] py-2.5 px-3 text-slate-600"
                    >
                      <option value="">Chọn nơi bạn sinh sống</option>
                      <option value="hanoi">Hà Nội</option>
                      <option value="hcm">TP. Hồ Chí Minh</option>
                      <option value="danang">Đà Nẵng</option>
                      <option value="haiphong">Hải Phòng</option>
                      <option value="other">Tỉnh thành khác</option>
                    </select>
                  </div>
                </div>

                {/* Question Textarea */}
                <div className="mb-5">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Bạn muốn được tư vấn điều gì?</label>
                  <textarea
                    name="question"
                    value={formData.question}
                    onChange={handleInputChange}
                    className="w-full text-xs rounded-lg border-slate-300 focus:border-[#f05a22] focus:ring-[#f05a22] py-2 px-3 resize-none"
                    placeholder="Chia sẻ câu hỏi hoặc nguyện vọng của bạn..."
                    rows="3"
                  ></textarea>
                </div>

                {/* Privacy Policy Agreement */}
                <div className="mb-6">
                  <label className="inline-flex items-start gap-2.5 cursor-pointer">
                    <input
                      name="agreement"
                      checked={formData.agreement}
                      onChange={handleInputChange}
                      className="rounded text-[#f05a22] focus:ring-[#f05a22] border-slate-300 mt-0.5"
                      required
                      type="checkbox"
                    />
                    <span className="text-[11px] text-slate-500 leading-normal">
                      Tôi đồng ý để SmartEdu và Đại học Nguyễn Trãi sử dụng thông tin này để cung cấp thông tin liên hệ và tư vấn tuyển sinh theo chính sách quyền riêng tư.
                    </span>
                  </label>
                </div>

                {/* Submit CTA */}
                <button
                  className="w-full bg-[#f05a22] hover:bg-[#d94b17] text-white text-sm font-bold py-3.5 px-6 rounded-lg shadow-lg hover:shadow-orange-500/25 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  type="submit"
                  disabled={isSubmitting}
                >
                  <span>{isSubmitting ? 'Đang gửi đăng ký...' : 'Gửi đăng ký tư vấn'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <p className="text-[11px] text-center text-slate-400 mt-3">
                  Đăng ký tư vấn không thay thế hồ sơ đăng ký xét tuyển.
                </p>
              </form>
            </div>
          </div>
        </div>
      </section>

      {/* =========================================================================
          MAIN FOOTER
      ========================================================================= */}
      <footer className="bg-slate-950 text-slate-400 pt-16 pb-8 border-t border-slate-800" data-purpose="site-footer" id="footer">
        <div className="max-w-7xl mx-auto px-4 sm:px-8">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10 mb-12">
            {/* Col 1: Brand Info */}
            <div className="lg:col-span-4">
              <div className="flex items-center gap-3 bg-white/10 p-3 rounded-lg w-fit mb-3">
                <img
                  src="https://lh3.googleusercontent.com/aida-public/AB6AXuAZdh5eFGjajLg9poSkGUva2cX-bcgsZgIm5_-R-QTpHZZoMhlo-rxWEE-dZON8PG4qqUU-f713JZ7EKw3kbm5WFaqlZuWokYBreuhg3tKRf1G8NMJJQjSXEhHMXxV13ZwhczNbxms46bFy28IWuFvvv_wbYmslRt7EfkB8bJjXmgb2Xv7RrRtDu1gcZe9kvevtsUYKm7uLJNq9w71de5sFT6XKzl6Mez7GA1re-j2PAuuLEcIftdplCQ"
                  alt="SmartEdu Edu Platform"
                  className="h-10 w-10 object-contain bg-white rounded-lg p-1 shrink-0"
                />
                <div className="flex flex-col">
                  <span className="text-base font-extrabold text-white tracking-tight leading-snug">SmartEdu</span>
                  <span className="text-[10px] uppercase font-bold tracking-[0.2em] text-[#f05a22] leading-tight">EDU PLATFORM</span>
                </div>
              </div>
              <p className="text-xs text-slate-400 mt-3 leading-relaxed max-w-sm">
                SmartEdu x Đại học Nguyễn Trãi: Kết nối tri thức. Khơi mở tiềm năng. Cùng kiến tạo những giá trị mới.
              </p>
              <div className="flex items-center gap-4 mt-4 text-xs font-semibold text-slate-300">
                <a className="hover:text-[#f05a22] flex items-center gap-1" href="#footer">
                  <span>Trang cộng đồng</span>
                  <span>↗</span>
                </a>
                <span className="text-slate-600">•</span>
                <a className="hover:text-[#f05a22] flex items-center gap-1" href="#footer">
                  <span>Kênh video</span>
                  <span>↗</span>
                </a>
              </div>
            </div>

            {/* Col 2: Khám phá */}
            <div className="lg:col-span-2">
              <h4 className="text-xs font-bold text-white uppercase tracking-wider mb-4">Khám phá</h4>
              <ul className="space-y-2.5 text-xs">
                <li><a className="hover:text-white transition-colors" href="#vi-sao-phenikaa">Về Đại học Nguyễn Trãi</a></li>
                <li><a className="hover:text-white transition-colors" href="#nganh-hoc">Đào tạo và ngành học</a></li>
                <li><a className="hover:text-white transition-colors" href="#trai-nghiem">Khoa học và công nghệ</a></li>
                <li><a className="hover:text-white transition-colors" href="#campus-life">Đời sống sinh viên</a></li>
              </ul>
            </div>

            {/* Col 3: Dành cho thí sinh */}
            <div className="lg:col-span-3">
              <h4 className="text-xs font-bold text-white uppercase tracking-wider mb-4">Dành cho thí sinh</h4>
              <ul className="space-y-2.5 text-xs">
                <li><a className="hover:text-white transition-colors" href="#xet-tuyen">Thông tin tuyển sinh</a></li>
                <li><a className="hover:text-white transition-colors" href="#xet-tuyen">Hướng dẫn xét tuyển</a></li>
                <li><a className="hover:text-white transition-colors" href="#faq">Học phí và học bổng</a></li>
                <li><a className="hover:text-white transition-colors" href="#form-dang-ky">Đăng ký tư vấn</a></li>
              </ul>
            </div>

            {/* Col 4: Kết nối chính thức */}
            <div className="lg:col-span-3">
              <h4 className="text-xs font-bold text-white uppercase tracking-wider mb-4">Kết nối chính thức</h4>
              <ul className="space-y-2.5 text-xs">
                <li><a className="hover:text-white transition-colors" href="https://ntu-hn.edu.vn" target="_blank" rel="noreferrer">ntu-hn.edu.vn</a></li>
                <li><a className="hover:text-white transition-colors" href="https://tuyensinh.ntu-hn.edu.vn" target="_blank" rel="noreferrer">tuyensinh.ntu-hn.edu.vn</a></li>
                <li><a className="hover:text-white transition-colors flex items-center gap-1" href="#footer">Thông tin liên hệ ↗</a></li>
                <li><a className="hover:text-white transition-colors flex items-center gap-1" href="#footer">Bản đồ đến trường ↗</a></li>
              </ul>
            </div>
          </div>

          {/* Bottom Bar */}
          <div className="border-t border-slate-900 pt-6 flex flex-col sm:flex-row justify-between items-center text-[11px] text-slate-500 gap-3">
            <div>© SmartEdu x Đại học Nguyễn Trãi. Thông tin chi tiết được cập nhật trên website chính thức.</div>
            <div className="flex items-center gap-6">
              <a className="hover:text-slate-400" href="#footer">Quyền riêng tư</a>
              <span>•</span>
              <a className="hover:text-slate-400" href="#footer">Điều khoản sử dụng</a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
