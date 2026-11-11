import React, { useState, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../../hooks/useAuth';
import UniversityHeader from './UniversityHeader';
import {
  Search,
  ArrowRight,
  ArrowUpRight,
  ChevronDown,
  ChevronRight,
  Menu,
  X,
  LogIn,
  Repeat
} from 'lucide-react';

export default function UniversityLandingLayout() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [activeNewsTab, setActiveNewsTab] = useState('featured');
  const [searchKeyword, setSearchKeyword] = useState('');
  const gocNhinSliderRef = useRef(null);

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
      ? 'Vào Quản trị'
      : user.role === 'faculty_manager'
        ? 'Cổng Khoa'
        : user.role === 'teacher'
          ? 'Bàn Giảng viên'
          : 'Bàn Sinh viên'
    : 'Đăng nhập';

  const scrollGocNhin = (offset) => {
    if (gocNhinSliderRef.current) {
      gocNhinSliderRef.current.scrollBy({ left: offset, behavior: 'smooth' });
    }
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (searchKeyword.trim()) {
      navigate(`/tuyensinh?q=${encodeURIComponent(searchKeyword.trim())}`);
    }
  };

  return (
    <div className="min-h-screen bg-white text-gray-800 font-sans antialiased selection:bg-[#E85A2A] selection:text-white">
      {/* =========================================================================
          FLOATING QUICK SWITCHER (Hỗ trợ chuyển đổi nhanh giữa các phân hệ)
      ========================================================================= */}
      {/* <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2 bg-[#0b192e]/95 text-white p-2 sm:p-2.5 rounded-full shadow-2xl border-2 border-[#E85A2A] backdrop-blur-md">
        <span className="hidden sm:inline text-xs font-bold pl-2 text-orange-400 flex items-center gap-1.5">
          <Repeat size={13} /> Giao diện:
        </span>
        <button
          type="button"
          className="px-3 py-1.5 rounded-full bg-[#E85A2A] text-white text-xs font-bold shadow-sm"
        >
          1. Trang Chủ NTU
        </button>
        <button
          type="button"
          onClick={() => navigate('/tuyensinh')}
          className="px-3 py-1.5 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium hover:text-white transition-colors cursor-pointer"
        >
          2. Cổng Tuyển Sinh →
        </button>
        <button
          type="button"
          onClick={() => navigate(dashboardLink)}
          className="px-3 py-1.5 rounded-full bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition-colors cursor-pointer flex items-center gap-1"
        >
          <LogIn size={12} />
          <span>{dashboardLabel}</span>
        </button>
      </div> */}

      {/* =========================================================================
          MAIN HEADER (Tách thành component UniversityHeader riêng để dễ quản lý & bảo trì)
      ========================================================================= */}
      <UniversityHeader />

      {/* =========================================================================
          HERO SECTION
      ========================================================================= */}
      <section id="hero" className="relative bg-[#0b192e] min-h-[580px] lg:min-h-[640px] flex items-center overflow-hidden">
        {/* Hero Background Image with Overlay */}
        <div className="absolute inset-0 z-0">
          <img
            alt="Khuôn viên Đại học Nguyễn Trãi"
            className="w-full h-full object-cover object-center opacity-30"
            src="https://lh3.googleusercontent.com/aida-public/AB6AXuA5Zx5ZBdqRPiIyceEUeRTSXDuIdPTm564qHLHfo1B3S5hvi-bY3nRLUealXkwTMNq4KTbRpaq0-ZqLlKi_D6wEC_16P704mOYM2mpigbQkfS8Fup2njgKlPFro1aKEAK7fcz2Nl4vsRetZJJMarnvXZpeFoeIa_q9WKo978TyBQKe5bayeCF04V5f-uL8EUnp0P3k72xltFBc9btQnA7wtWFOEDBVKkzCnZfjkpJAh"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#0b192e]/95 via-[#0b192e]/80 to-[#0b192e]/40"></div>
        </div>

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 w-full">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            {/* Main Hero Pitch */}
            <div className="lg:col-span-8">
              <div className="inline-flex items-center gap-2 mb-4">
                <span className="w-2 h-2 rounded-full bg-[#E85A2A]"></span>
                <span className="text-xs font-bold tracking-widest text-orange-400 uppercase">
                  SMARTEDU X ĐẠI HỌC NGUYỄN TRÃI
                </span>
              </div>
              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold text-white tracking-tight leading-tight mb-6">
                Tri thức khai mở.<br />
                Tương lai rộng mở.
              </h1>
              <p className="text-gray-300 text-base sm:text-lg max-w-2xl leading-relaxed mb-8">
                Một môi trường học tập, nghiên cứu và sáng tạo. Nơi mỗi ý tưởng được kết nối với những khả năng mới.
              </p>

              {/* Search Widget */}
              <form onSubmit={handleSearchSubmit} className="max-w-xl bg-white p-2 rounded shadow-2xl flex items-center">
                <div className="pl-3 pr-2 text-gray-400">
                  <Search className="w-5 h-5" />
                </div>
                <input
                  id="hero-search-input"
                  className="w-full border-none focus:outline-none focus:ring-0 text-sm text-gray-800 placeholder-gray-400"
                  placeholder="Bạn đang tìm kiếm thông tin gì?"
                  type="text"
                  value={searchKeyword}
                  onChange={(e) => setSearchKeyword(e.target.value)}
                />
                <button
                  type="submit"
                  className="bg-[#E85A2A] hover:bg-[#d44e20] text-white px-6 py-2.5 rounded text-sm font-medium transition-colors shrink-0 cursor-pointer"
                >
                  Tìm kiếm
                </button>
              </form>

              {/* Quick Search Tags */}
              <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-gray-400">
                <span>Gợi ý:</span>
                <Link className="text-gray-300 hover:text-white underline decoration-gray-600 underline-offset-4" to="/tuyensinh">Tuyển sinh</Link>
                <span className="text-gray-600">•</span>
                <a className="text-gray-300 hover:text-white underline decoration-gray-600 underline-offset-4" href="#academics">Ngành học</a>
                <span className="text-gray-600">•</span>
                <a className="text-gray-300 hover:text-white underline decoration-gray-600 underline-offset-4" href="#essential-info">Học vụ</a>
                <span className="text-gray-600">•</span>
                <a className="text-gray-300 hover:text-white underline decoration-gray-600 underline-offset-4" href="#research">Nghiên cứu</a>
              </div>
            </div>

            {/* Right Side Opportunity Teaser */}
            <div className="lg:col-span-4 flex lg:justify-end">
              <div className="border-l-2 border-[#E85A2A]/60 pl-6 py-2">
                <span className="text-xs font-semibold uppercase tracking-widest text-gray-400 block mb-1">
                  MỘT KẾT NỐI NHIỀU CƠ HỘI
                </span>
                <Link
                  className="group text-lg sm:text-xl font-bold text-white hover:text-[#E85A2A] transition-colors flex items-center"
                  to="/tuyensinh"
                >
                  <span>Bắt đầu hành trình của bạn tại Đại học Nguyễn Trãi</span>
                  <ArrowRight className="w-5 h-5 ml-2 transform group-hover:translate-x-1 transition-transform text-[#E85A2A] shrink-0" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =========================================================================
          QUICK AUDIENCE BAR
      ========================================================================= */}
      <section className="border-b border-gray-200 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-gray-100">
            {/* Audience Item 1 */}
            <Link className="group py-6 sm:px-6 first:pl-0 flex items-start space-x-4 hover:bg-gray-50/50 transition" to="/tuyensinh">
              <div className="p-2.5 rounded bg-orange-50 text-[#E85A2A] group-hover:scale-105 transition-transform">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"></path>
                </svg>
              </div>
              <div>
                <div className="flex items-center text-sm font-bold text-gray-900 group-hover:text-[#E85A2A]">
                  <span>Tôi là thí sinh</span>
                  <ArrowUpRight className="w-3.5 h-3.5 ml-1 text-gray-400 group-hover:text-[#E85A2A]" />
                </div>
                <p className="text-xs text-gray-500 mt-1">Ngành học & tuyển sinh</p>
              </div>
            </Link>

            {/* Audience Item 2 */}
            <Link className="group py-6 sm:px-6 flex items-start space-x-4 hover:bg-gray-50/50 transition" to="/login">
              <div className="p-2.5 rounded bg-blue-50 text-blue-600 group-hover:scale-105 transition-transform">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"></path>
                </svg>
              </div>
              <div>
                <div className="flex items-center text-sm font-bold text-gray-900 group-hover:text-[#E85A2A]">
                  <span>Tôi là sinh viên</span>
                  <ArrowUpRight className="w-3.5 h-3.5 ml-1 text-gray-400 group-hover:text-[#E85A2A]" />
                </div>
                <p className="text-xs text-gray-500 mt-1">Học vụ & dịch vụ sinh viên</p>
              </div>
            </Link>

            {/* Audience Item 3 */}
            <Link className="group py-6 sm:px-6 flex items-start space-x-4 hover:bg-gray-50/50 transition" to="/login">
              <div className="p-2.5 rounded bg-emerald-50 text-emerald-600 group-hover:scale-105 transition-transform">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"></path>
                </svg>
              </div>
              <div>
                <div className="flex items-center text-sm font-bold text-gray-900 group-hover:text-[#E85A2A]">
                  <span>Tôi là giảng viên</span>
                  <ArrowUpRight className="w-3.5 h-3.5 ml-1 text-gray-400 group-hover:text-[#E85A2A]" />
                </div>
                <p className="text-xs text-gray-500 mt-1">Giảng dạy & nghiên cứu</p>
              </div>
            </Link>

            {/* Audience Item 4 */}
            <a className="group py-6 sm:px-6 last:pr-0 flex items-start space-x-4 hover:bg-gray-50/50 transition" href="#community">
              <div className="p-2.5 rounded bg-purple-50 text-purple-600 group-hover:scale-105 transition-transform">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"></path>
                </svg>
              </div>
              <div>
                <div className="flex items-center text-sm font-bold text-gray-900 group-hover:text-[#E85A2A]">
                  <span>Tôi là đối tác</span>
                  <ArrowUpRight className="w-3.5 h-3.5 ml-1 text-gray-400 group-hover:text-[#E85A2A]" />
                </div>
                <p className="text-xs text-gray-500 mt-1">Hợp tác & kết nối</p>
              </div>
            </a>
          </div>
        </div>
      </section>

      {/* =========================================================================
          NEWS & STORIES SECTION (NHỊP SỐNG NGUYỄN TRÃI)
      ========================================================================= */}
      <section id="news" className="py-16 sm:py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Section Header with Category Tabs */}
          <div className="flex flex-col md:flex-row md:items-end justify-between border-b border-gray-200 pb-5 mb-10 gap-4">
            <div>
              <div className="flex items-center space-x-2 text-xs font-semibold uppercase tracking-wider text-[#E85A2A] mb-1">
                <span className="w-2 h-0.5 bg-[#E85A2A]"></span>
                <span>NHỊP SỐNG NGUYỄN TRÃI</span>
              </div>
              <h2 className="text-3xl font-extrabold text-gray-900 tracking-tight">Những câu chuyện đang mở ra</h2>
            </div>
            <div className="flex items-center gap-6">
              <nav className="flex space-x-6 text-sm overflow-x-auto pb-2 md:pb-0">
                <button
                  type="button"
                  onClick={() => setActiveNewsTab('featured')}
                  className={`pb-1 whitespace-nowrap transition cursor-pointer font-bold ${activeNewsTab === 'featured'
                    ? 'text-[#E85A2A] border-b-2 border-[#E85A2A]'
                    : 'text-gray-500 hover:text-gray-900'
                    }`}
                >
                  Nổi bật
                </button>
                <button
                  type="button"
                  onClick={() => setActiveNewsTab('academics')}
                  className={`pb-1 whitespace-nowrap transition cursor-pointer font-bold ${activeNewsTab === 'academics'
                    ? 'text-[#E85A2A] border-b-2 border-[#E85A2A]'
                    : 'text-gray-500 hover:text-gray-900'
                    }`}
                >
                  Đào tạo
                </button>
                <button
                  type="button"
                  onClick={() => setActiveNewsTab('research')}
                  className={`pb-1 whitespace-nowrap transition cursor-pointer font-bold ${activeNewsTab === 'research'
                    ? 'text-[#E85A2A] border-b-2 border-[#E85A2A]'
                    : 'text-gray-500 hover:text-gray-900'
                    }`}
                >
                  Khoa học công nghệ
                </button>
                <button
                  type="button"
                  onClick={() => setActiveNewsTab('activities')}
                  className={`pb-1 whitespace-nowrap transition cursor-pointer font-bold ${activeNewsTab === 'activities'
                    ? 'text-[#E85A2A] border-b-2 border-[#E85A2A]'
                    : 'text-gray-500 hover:text-gray-900'
                    }`}
                >
                  Hoạt động sinh viên
                </button>
                <button
                  type="button"
                  onClick={() => setActiveNewsTab('cooperation')}
                  className={`pb-1 whitespace-nowrap transition cursor-pointer font-bold ${activeNewsTab === 'cooperation'
                    ? 'text-[#E85A2A] border-b-2 border-[#E85A2A]'
                    : 'text-gray-500 hover:text-gray-900'
                    }`}
                >
                  Hợp tác
                </button>
              </nav>
              <a className="text-xs font-semibold text-gray-500 hover:text-[#E85A2A] whitespace-nowrap inline-flex items-center" href="#news">
                Tất cả tin tức ↗
              </a>
            </div>
          </div>

          {/* Content Grid: 1 Featured Card (Left) + 3 List Cards (Right) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Main Featured Article */}
            <article className="lg:col-span-6 group cursor-pointer">
              <div className="overflow-hidden rounded-lg mb-4 bg-gray-100 aspect-video sm:aspect-[16/10]">
                <img
                  alt="Sinh viên Nguyễn Trãi làm việc nhóm"
                  className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                  src="https://lh3.googleusercontent.com/aida-public/AB6AXuDqSghlx9AAKu3AHrXLQA0R9q3obn1PQPf8Ch26U0jeELDxEE7a3QX2Kk0b0gIKGC0eJXRk2LrJCS86pxz_05VNsJ-lDRF9UEMf_8i_4BlSNMUU1DLlvaCm2nLe_9lSPjBmcgV7YkS8nunyesOfHW12AjelqiTCvTjfJpd6VhPLFoDBJPby7Q7hnXAkez3WuDwenOpioeWd9U1_xbO4BqIdGLwWZP3WdNLK1HCUkUu5"
                />
              </div>
              <div className="space-y-2">
                <span className="text-xs font-bold uppercase tracking-wider text-[#E85A2A]">
                  GÓC NHÌN ĐẠI HỌC / HỌC TẬP & SÁNG TẠO
                </span>
                <h3 className="text-2xl font-bold text-gray-900 group-hover:text-[#E85A2A] transition-colors leading-snug">
                  Từ giảng đường đến những ý tưởng giải quyết bài toán thực tiễn
                </h3>
                <p className="text-sm text-gray-600 line-clamp-2 leading-relaxed">
                  Khám phá tinh thần học hỏi, tư duy liên ngành và hành trình biến kiến thức thành trải nghiệm của người học tại Đại học Nguyễn Trãi.
                </p>
                <span className="inline-flex items-center text-sm font-semibold text-[#E85A2A] pt-1 group-hover:underline">
                  Khám phá câu chuyện
                  <ChevronRight className="w-4 h-4 ml-1" />
                </span>
              </div>
            </article>

            {/* Secondary Right List Articles */}
            <div className="lg:col-span-6 space-y-6">
              {/* Secondary Item 1 */}
              <article className="flex flex-col sm:flex-row gap-4 p-3 rounded-lg hover:bg-gray-50 transition group cursor-pointer border-b border-gray-100 sm:border-0 pb-6 sm:pb-3">
                <div className="sm:w-44 h-32 rounded-lg overflow-hidden shrink-0 bg-gray-100">
                  <img
                    alt="Nghiên cứu khoa học"
                    className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                    src="https://lh3.googleusercontent.com/aida-public/AB6AXuDFg0xLlHXRVT4bTHJBnBirmnalgri_Z2rTiRkdYBQ7UkOXoQCGD_EhCCScjfrZq0qEyYqe4eggrWz6m321Uz5GVfXe3NLs-Ene7oUGe2i-uPxpHIk1VrVW4QcbK5114zS4ExqsdFF6mn60op9JHGgfmGaDSpwhYumV_kW251_n-uTmrwHQcFt8zTCKRTcb0G1LldS8Bv6Yd6M-tWF51WvBhUEyKFwrviUlL1zakcc4"
                  />
                </div>
                <div className="flex flex-col justify-center">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#E85A2A]">NGHIÊN CỨU</span>
                  <h4 className="text-base font-bold text-gray-900 group-hover:text-[#E85A2A] transition-colors leading-snug mt-1">
                    Khi câu hỏi hôm nay trở thành hướng nghiên cứu ngày mai
                  </h4>
                  <p className="text-xs text-gray-500 mt-2 line-clamp-2">
                    Tìm hiểu không gian nghiên cứu và tinh thần khám phá.
                  </p>
                </div>
              </article>

              {/* Secondary Item 2 */}
              <article className="flex flex-col sm:flex-row gap-4 p-3 rounded-lg hover:bg-gray-50 transition group cursor-pointer border-b border-gray-100 sm:border-0 pb-6 sm:pb-3">
                <div className="sm:w-44 h-32 rounded-lg overflow-hidden shrink-0 bg-gray-100">
                  <img
                    alt="Đời sống sinh viên"
                    className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                    src="https://lh3.googleusercontent.com/aida-public/AB6AXuCzeL9kleus8h5LQRHauzP4Lt3JOSkr5vd15YzryJlWxd0aHfCtXcNurjl4V3pBRhD_cBim3N5pED_CQ14HamfYe8EB-SUvTe5O-YPr6YYhcz8FrFjTDCcYHX-YdX2hKNelfVNIqu5fKgI619OoZRGEyG8yVh9ZYPeZfWkm9hEJtuppUiOOBPdITRng0jvA-XnQI2k314kxLPcRqtfXO5zMNghCGsv1EBzPuqJ_07x8"
                  />
                </div>
                <div className="flex flex-col justify-center">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#E85A2A]">ĐỜI SỐNG SINH VIÊN</span>
                  <h4 className="text-base font-bold text-gray-900 group-hover:text-[#E85A2A] transition-colors leading-snug mt-1">
                    Một ngày ở Đại học Nguyễn Trãi: học hỏi, kết nối và trưởng thành
                  </h4>
                  <p className="text-xs text-gray-500 mt-2 line-clamp-2">
                    Những góc nhìn gần gũi từ cuộc sống đại học.
                  </p>
                </div>
              </article>

              {/* Secondary Item 3 */}
              <article className="flex flex-col sm:flex-row gap-4 p-3 rounded-lg hover:bg-gray-50 transition group cursor-pointer">
                <div className="sm:w-44 h-32 rounded-lg overflow-hidden shrink-0 bg-gray-100">
                  <img
                    alt="Hợp tác trao đổi"
                    className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                    src="https://lh3.googleusercontent.com/aida-public/AB6AXuB1XNFOTCateiGDCCI5WdixjwZTCA8KlciQ0SKPDvWQh8asMJ5VauCeiZd9iL8EPY8bBjD3CmiBEglBn4Sx7FoD6GoHGZa5izr2icLQSxb8RBrBgjPDGb2a70N19MYdd_Sg4uvRaRO3VVh7zq4736Syz61HTXjkV_L7aNeLnAKF5BP7-TI6loFUYWxhHBESu0o2Xt68C4bZLiYqZ7z4QlifFyIg8csXhXHNPcH6rJj7"
                  />
                </div>
                <div className="flex flex-col justify-center">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#E85A2A]">KẾT NỐI</span>
                  <h4 className="text-base font-bold text-gray-900 group-hover:text-[#E85A2A] transition-colors leading-snug mt-1">
                    Mở rộng góc nhìn qua trao đổi học thuật và hợp tác
                  </h4>
                  <p className="text-xs text-gray-500 mt-2 line-clamp-2">
                    Cùng chia sẻ tri thức và tìm kiếm cơ hội mới.
                  </p>
                </div>
              </article>
            </div>
          </div>
        </div>
      </section>

      {/* =========================================================================
          ESSENTIAL INFO SECTION (THÔNG TIN CẦN BIẾT)
      ========================================================================= */}
      <section id="essential-info" className="py-16 bg-gray-50 border-y border-gray-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            {/* Left Heading */}
            <div className="lg:col-span-5 space-y-4">
              <div className="flex items-center space-x-2 text-xs font-semibold uppercase tracking-wider text-[#E85A2A]">
                <span className="w-2 h-0.5 bg-[#E85A2A]"></span>
                <span>THÔNG TIN CẦN BIẾT</span>
              </div>
              <h2 className="text-3xl sm:text-4xl font-extrabold text-gray-900 tracking-tight leading-tight">
                Đúng thông tin.<br />
                Đúng thời điểm.
              </h2>
              <p className="text-sm text-gray-600 leading-relaxed max-w-sm">
                Lối vào các thông báo chính thức, giúp bạn chủ động trong học tập và công việc.
              </p>
              <a className="inline-flex items-center text-sm font-semibold text-[#E85A2A] hover:underline pt-2" href="#essential-info">
                <span>Xem tất cả thông báo</span>
                <ChevronRight className="w-4 h-4 ml-1" />
              </a>
            </div>

            {/* Right Quick Portal Links List */}
            <div className="lg:col-span-7 bg-white rounded-xl shadow-sm border border-gray-200/80 divide-y divide-gray-100">
              <Link className="p-5 flex items-center justify-between hover:bg-orange-50/40 transition group" to="/tuyensinh">
                <div className="flex items-center space-x-6">
                  <span className="text-xs font-bold text-orange-600 uppercase tracking-wider w-20 shrink-0">TUYỂN SINH</span>
                  <span className="text-sm font-semibold text-gray-900 group-hover:text-[#E85A2A]">
                    Tra cứu đề án và thông báo tuyển sinh hiện hành
                  </span>
                </div>
                <ArrowUpRight className="w-4 h-4 text-gray-400 group-hover:text-[#E85A2A] shrink-0" />
              </Link>

              <Link className="p-5 flex items-center justify-between hover:bg-orange-50/40 transition group" to="/login">
                <div className="flex items-center space-x-6">
                  <span className="text-xs font-bold text-blue-600 uppercase tracking-wider w-20 shrink-0">HỌC VỤ</span>
                  <span className="text-sm font-semibold text-gray-900 group-hover:text-[#E85A2A]">
                    Lịch học, lịch thi và hướng dẫn đăng ký học phần
                  </span>
                </div>
                <ArrowUpRight className="w-4 h-4 text-gray-400 group-hover:text-[#E85A2A] shrink-0" />
              </Link>

              <Link className="p-5 flex items-center justify-between hover:bg-orange-50/40 transition group" to="/login">
                <div className="flex items-center space-x-6">
                  <span className="text-xs font-bold text-emerald-600 uppercase tracking-wider w-20 shrink-0">SINH VIÊN</span>
                  <span className="text-sm font-semibold text-gray-900 group-hover:text-[#E85A2A]">
                    Hướng dẫn thủ tục và các dịch vụ hỗ trợ người học
                  </span>
                </div>
                <ArrowUpRight className="w-4 h-4 text-gray-400 group-hover:text-[#E85A2A] shrink-0" />
              </Link>

              <Link className="p-5 flex items-center justify-between hover:bg-orange-50/40 transition group" to="/login">
                <div className="flex items-center space-x-6">
                  <span className="text-xs font-bold text-purple-600 uppercase tracking-wider w-20 shrink-0">GIẢNG VIÊN</span>
                  <span className="text-sm font-semibold text-gray-900 group-hover:text-[#E85A2A]">
                    Lịch công tác và thông tin điều hành
                  </span>
                </div>
                <ArrowUpRight className="w-4 h-4 text-gray-400 group-hover:text-[#E85A2A] shrink-0" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* =========================================================================
          ACADEMICS SECTION (ĐÀO TẠO TẠI ĐẠI HỌC NGUYỄN TRÃI)
      ========================================================================= */}
      <section id="academics" className="py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
            {/* Left Feature Block with Image and Callout */}
            <div className="lg:col-span-5 relative flex flex-col justify-end overflow-hidden rounded-xl bg-gray-100 min-h-[380px] shadow-sm">
              <img
                alt="Giảng đường Đại học Nguyễn Trãi"
                className="absolute inset-0 w-full h-full object-cover"
                src="https://lh3.googleusercontent.com/aida-public/AB6AXuBd_38stVm9gWfamfbLVjX4usaYJH3zy1XZY9BiIvzDLalAL8b7RTI7_P2Lfp0UQmfPNMUXM-sSNFLSdlJFuhplUFNzS22MFUh9E5LWnXTSKpzSEcl5pkIjcw43YdGKSm1U8NCzNc_uK1S5SrffgesaltoduRZhr7Z1m80O_1G2Ku4VvXrcE6eB2YOShYjddo918bw-KH6NHAa56iZeVgoklowsQImJJoxIgFGIm5JY"
              />
              <div className="relative z-10 bg-[#E85A2A] p-8 text-white">
                <h3 className="text-xl sm:text-2xl font-bold leading-snug mb-3">
                  Học để hiểu sâu. Trải nghiệm để vươn xa.
                </h3>
                <Link className="inline-flex items-center text-sm font-semibold underline underline-offset-4 hover:opacity-90" to="/tuyensinh">
                  <span>Khám phá chương trình đào tạo</span>
                  <ArrowRight className="w-4 h-4 ml-1.5" />
                </Link>
              </div>
            </div>

            {/* Right Educational Programs */}
            <div className="lg:col-span-7 flex flex-col justify-center space-y-6">
              <div>
                <div className="flex items-center space-x-2 text-xs font-semibold uppercase tracking-wider text-[#E85A2A] mb-2">
                  <span className="w-2 h-0.5 bg-[#E85A2A]"></span>
                  <span>ĐÀO TẠO TẠI ĐẠI HỌC NGUYỄN TRÃI</span>
                </div>
                <h2 className="text-3xl sm:text-4xl font-extrabold text-gray-900 tracking-tight leading-tight">
                  Kiến thức vững vàng. Tư duy không giới hạn.
                </h2>
                <p className="text-gray-600 text-sm mt-3 leading-relaxed">
                  Khám phá chương trình học phù hợp với định hướng của bạn, từ nền tảng chuyên môn đến khả năng thích ứng trong một thế giới luôn thay đổi.
                </p>
              </div>

              {/* Academic Level Cards */}
              <div className="space-y-4 pt-4">
                <Link
                  className="group p-5 border border-gray-200 rounded-lg flex items-center justify-between hover:border-[#E85A2A] hover:shadow-md transition"
                  to="/tuyensinh"
                >
                  <div>
                    <h4 className="text-lg font-bold text-gray-900 group-hover:text-[#E85A2A] transition-colors">
                      Đào tạo đại học
                    </h4>
                    <p className="text-xs text-gray-500 mt-1">Khám phá ngành học và chương trình đào tạo</p>
                  </div>
                  <div className="p-2 rounded-full bg-gray-50 text-gray-400 group-hover:text-white group-hover:bg-[#E85A2A] transition">
                    <ArrowUpRight className="w-4 h-4" />
                  </div>
                </Link>

                <a
                  className="group p-5 border border-gray-200 rounded-lg flex items-center justify-between hover:border-[#E85A2A] hover:shadow-md transition"
                  href="#academics"
                >
                  <div>
                    <h4 className="text-lg font-bold text-gray-900 group-hover:text-[#E85A2A] transition-colors">
                      Đào tạo sau đại học
                    </h4>
                    <p className="text-xs text-gray-500 mt-1">Phát triển chuyên môn và năng lực nghiên cứu</p>
                  </div>
                  <div className="p-2 rounded-full bg-gray-50 text-gray-400 group-hover:text-white group-hover:bg-[#E85A2A] transition">
                    <ArrowUpRight className="w-4 h-4" />
                  </div>
                </a>

                <a
                  className="group p-5 border border-gray-200 rounded-lg flex items-center justify-between hover:border-[#E85A2A] hover:shadow-md transition"
                  href="#academics"
                >
                  <div>
                    <h4 className="text-lg font-bold text-gray-900 group-hover:text-[#E85A2A] transition-colors">
                      Học tập và phát triển
                    </h4>
                    <p className="text-xs text-gray-500 mt-1">Tìm hiểu các cơ hội bồi dưỡng kiến thức</p>
                  </div>
                  <div className="p-2 rounded-full bg-gray-50 text-gray-400 group-hover:text-white group-hover:bg-[#E85A2A] transition">
                    <ArrowUpRight className="w-4 h-4" />
                  </div>
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =========================================================================
          RESEARCH & INNOVATION SECTION (NGHIÊN CỨU & ĐỔI MỚI SÁNG TẠO)
      ========================================================================= */}
      <section id="research" className="py-20 bg-[#0b192e] text-white relative">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Top Title and Description */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end mb-12">
            <div className="lg:col-span-7">
              <div className="flex items-center space-x-2 text-xs font-semibold uppercase tracking-wider text-orange-400 mb-2">
                <span className="w-2 h-0.5 bg-orange-400"></span>
                <span>NGHIÊN CỨU & ĐỔI MỚI SÁNG TẠO</span>
              </div>
              <h2 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight leading-tight">
                Từ khám phá tri thức đến giá trị cho cộng đồng.
              </h2>
            </div>
            <div className="lg:col-span-5 space-y-4">
              <p className="text-gray-300 text-sm leading-relaxed">
                Kết nối tư duy khoa học với những vấn đề thực tiễn. Tìm hiểu hoạt động nghiên cứu, công bố khoa học và các cơ hội cùng phát triển tại Đại học Nguyễn Trãi.
              </p>
              <a className="inline-flex items-center px-5 py-2.5 bg-white text-[#0b192e] hover:bg-gray-100 font-semibold text-xs rounded uppercase tracking-wider transition" href="#research">
                <span>Khám phá nghiên cứu</span>
                <ChevronRight className="w-3.5 h-3.5 ml-1.5" />
              </a>
            </div>
          </div>

          {/* Lab Image + Research Pillars Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center pt-4">
            {/* Lab Image */}
            <div className="lg:col-span-6 rounded-xl overflow-hidden shadow-2xl bg-[#142744]">
              <img
                alt="Phòng Lab công nghệ cao Đại học Nguyễn Trãi"
                className="w-full h-80 sm:h-96 object-cover"
                src="https://lh3.googleusercontent.com/aida-public/AB6AXuDwd4AcZYF9sEllxWKdAZ9K_VYLDPUzyMWTgjd3eQd8GFPhxKP1RSzYTb6N1d36CJeE3R2N4DR093PUGnv5Phyvr-qKlZjDP2JKoPprT8z0sfdJYXje3jxVp-b5WEcTPQoiNG0Yw3KjSrmCcKSMFeVDSx0tB-4Val37VGSSPT80p42nyzHKWqT_2TwE6aVsfn72HqdSxh5-5rYMztcV6beBBqluyS6_9fTJ5EV7Wper"
              />
            </div>

            {/* 3 Research Pillars */}
            <div className="lg:col-span-6 space-y-6">
              <a className="group block p-6 rounded-lg bg-[#142744]/70 border border-gray-700/60 hover:border-[#E85A2A] hover:bg-[#142744] transition" href="#research">
                <div className="flex items-start justify-between">
                  <div>
                    <span className="text-xs font-bold text-orange-400">01</span>
                    <h4 className="text-lg font-bold text-white group-hover:text-[#E85A2A] transition-colors mt-1">
                      Nhóm nghiên cứu
                    </h4>
                    <p className="text-xs text-gray-400 mt-1">Con người, lĩnh vực và hướng tiếp cận</p>
                  </div>
                  <ArrowUpRight className="w-4 h-4 text-gray-400 group-hover:text-[#E85A2A]" />
                </div>
              </a>

              <a className="group block p-6 rounded-lg bg-[#142744]/70 border border-gray-700/60 hover:border-[#E85A2A] hover:bg-[#142744] transition" href="#research">
                <div className="flex items-start justify-between">
                  <div>
                    <span className="text-xs font-bold text-orange-400">02</span>
                    <h4 className="text-lg font-bold text-white group-hover:text-[#E85A2A] transition-colors mt-1">
                      Công bố khoa học
                    </h4>
                    <p className="text-xs text-gray-400 mt-1">Kết nối với nguồn tri thức học thuật</p>
                  </div>
                  <ArrowUpRight className="w-4 h-4 text-gray-400 group-hover:text-[#E85A2A]" />
                </div>
              </a>

              <a className="group block p-6 rounded-lg bg-[#142744]/70 border border-gray-700/60 hover:border-[#E85A2A] hover:bg-[#142744] transition" href="#research">
                <div className="flex items-start justify-between">
                  <div>
                    <span className="text-xs font-bold text-orange-400">03</span>
                    <h4 className="text-lg font-bold text-white group-hover:text-[#E85A2A] transition-colors mt-1">
                      Chuyển giao & ứng dụng
                    </h4>
                    <p className="text-xs text-gray-400 mt-1">Từ ý tưởng đến hợp tác thực tiễn</p>
                  </div>
                  <ArrowUpRight className="w-4 h-4 text-gray-400 group-hover:text-[#E85A2A]" />
                </div>
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* =========================================================================
          CAMPUS LIFE SECTION (GẶP GỠ • CHIA SẺ • TRẢI NGHIỆM)
      ========================================================================= */}
      <section id="campus-life" className="py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Section Heading */}
          <div className="flex flex-col sm:flex-row items-start sm:items-end justify-between mb-10 pb-4 border-b border-gray-200">
            <div>
              <div className="flex items-center space-x-2 text-xs font-semibold uppercase tracking-wider text-[#E85A2A] mb-1">
                <span className="w-2 h-0.5 bg-[#E85A2A]"></span>
                <span>GẶP GỠ • CHIA SẺ • TRẢI NGHIỆM</span>
              </div>
              <h2 className="text-3xl font-extrabold text-gray-900 tracking-tight">Cùng hòa vào nhịp sống đại học</h2>
            </div>
            <a className="text-xs font-semibold text-gray-500 hover:text-[#E85A2A] mt-3 sm:mt-0 flex items-center" href="#campus-life">
              Xem lịch sự kiện ↗
            </a>
          </div>

          {/* 3 Campus Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {/* Card 1 */}
            <div className="group cursor-pointer">
              <div className="rounded-lg overflow-hidden mb-4 bg-gray-100 aspect-[4/3]">
                <img
                  alt="Thí sinh tham quan trường"
                  className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                  src="https://lh3.googleusercontent.com/aida-public/AB6AXuD7pQ3kOYjTH0HYT3Dvq6XBp5ZHE-qmyq08zqxTDOZSO9KtGUAfzpjPDugU6kHLKnboqrlZIW-4LTc9Jo1mX9HG9YbHyL8IfX90qe2_RTTvmhWorfuQJAJENFepnamcyCv35T8FkJ-1Hk2ko8kZoskGHVP8NibSClqQzPS2M3LVvb0cRsPQWp1eXqRkraB1gp8jfaOHKXnou2x0gsx2xXR8l0rCdHK4_tzeQRvx01_3"
                />
              </div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#E85A2A]">DÀNH CHO THÍ SINH</span>
              <h3 className="text-lg font-bold text-gray-900 group-hover:text-[#E85A2A] transition-colors mt-1 mb-2">
                Khám phá trường, hiểu thêm về ngành học
              </h3>
              <p className="text-xs text-gray-600 leading-relaxed mb-3">
                Tìm lịch tư vấn và hoạt động trải nghiệm dành cho thí sinh, phụ huynh.
              </p>
              <Link className="text-xs font-semibold text-[#E85A2A] inline-flex items-center group-hover:underline" to="/tuyensinh">
                Tìm hiểu hoạt động ↗
              </Link>
            </div>

            {/* Card 2 */}
            <div className="group cursor-pointer">
              <div className="rounded-lg overflow-hidden mb-4 bg-gray-100 aspect-[4/3]">
                <img
                  alt="Tọa đàm học thuật"
                  className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                  src="https://lh3.googleusercontent.com/aida-public/AB6AXuDs91BPivff6m0hgk16p35GsPKKuZNsrEQ7TEeqA4y73otghwp9UXNtT69cqUkYE6q_QFZb8UscgDkz1JMvFLXiHb-Cq1L27eTKnLjijZE8Hhq4urgQJEALt9vA_lb8s_y2S9uKyZ736LsnOb7el_NQKWOKvh_QeHurrcjwqmUqoAn3qN0gadPWdzll_e-E4aPFfY2tPDoivruh1eXge4o4PxBvCLiPfQU1FAlNKsbX"
                />
              </div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#E85A2A]">HỌC THUẬT & CHUYÊN MÔN</span>
              <h3 className="text-lg font-bold text-gray-900 group-hover:text-[#E85A2A] transition-colors mt-1 mb-2">
                Không gian đối thoại và chia sẻ tri thức
              </h3>
              <p className="text-xs text-gray-600 leading-relaxed mb-3">
                Theo dõi hội thảo, tọa đàm và các buổi trao đổi học thuật.
              </p>
              <a className="text-xs font-semibold text-[#E85A2A] inline-flex items-center group-hover:underline" href="#campus-life">
                Tìm hiểu hoạt động ↗
              </a>
            </div>

            {/* Card 3 */}
            <div className="group cursor-pointer">
              <div className="rounded-lg overflow-hidden mb-4 bg-gray-100 aspect-[4/3]">
                <img
                  alt="Hoạt động ngoại khóa"
                  className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                  src="https://lh3.googleusercontent.com/aida-public/AB6AXuDfo9llM2GvovA0_lzGVZcWUUxR1QQWFOSsOSKk6c3e4tpPiLTnB6hKi7dOMhLzwOarDUZclz8oOlvrOm3wDsikI8t7mNKPI7aLbKnPYJdPJELpufGiUTCtYJyMyQOpKn7aPYGo5WNcaFKgvYQ-ckaEwJXVopk8cM6tPtNhccGG_dg-emDwiD9rUsuXJdMrOHi3mozT9ZKdjqo8pYnDOF0K8fT1BC3hGHTcHAGc9CT_"
                />
              </div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#E85A2A]">CỘNG ĐỒNG SINH VIÊN</span>
              <h3 className="text-lg font-bold text-gray-900 group-hover:text-[#E85A2A] transition-colors mt-1 mb-2">
                Kết nối đam mê qua từng hoạt động
              </h3>
              <p className="text-xs text-gray-600 leading-relaxed mb-3">
                Khám phá hoạt động câu lạc bộ, văn hóa và thể thao trong trường.
              </p>
              <a className="text-xs font-semibold text-[#E85A2A] inline-flex items-center group-hover:underline" href="#campus-life">
                Tìm hiểu hoạt động ↗
              </a>
            </div>
          </div>

          <p className="text-[11px] text-gray-400 text-center mt-8">
            Thời gian và cách tham dự được cập nhật trong thông báo chính thức của từng sự kiện.
          </p>
        </div>
      </section>

      {/* =========================================================================
          GÓC NHÌN NTU (TESTIMONIALS SLIDER SECTION)
      ========================================================================= */}
      <section className="relative py-20 overflow-hidden bg-gradient-to-b from-[#e8f2fc] via-[#dff0fd] to-[#d6ebfc] border-t border-blue-100">
        {/* Background Campus Illustration / Watermark */}
        <div className="absolute inset-0 z-0 opacity-25 pointer-events-none mix-blend-multiply flex items-center justify-center">
          <img
            src="https://lh3.googleusercontent.com/aida-public/AB6AXuBd_38stVm9gWfamfbLVjX4usaYJH3zy1XZY9BiIvzDLalAL8b7RTI7_P2Lfp0UQmfPNMUXM-sSNFLSdlJFuhplUFNzS22MFUh9E5LWnXTSKpzSEcl5pkIjcw43YdGKSm1U8NCzNc_uK1S5SrffgesaltoduRZhr7Z1m80O_1G2Ku4VvXrcE6eB2YOShYjddo918bw-KH6NHAa56iZeVgoklowsQImJJoxIgFGIm5JY"
            alt="Campus background"
            className="w-full h-full object-cover object-center filter blur-[1px]"
          />
        </div>

        {/* Floating Left Navigation Controls (as shown in image) */}
        <div className="hidden md:flex flex-col gap-1.5 absolute left-0 top-1/2 -translate-y-1/2 z-20">
          <button
            type="button"
            onClick={() => scrollGocNhin(-380)}
            className="w-9 h-10 bg-[#38bdf8] hover:bg-[#0284c7] text-white flex items-center justify-center shadow-md transition-colors rounded-r cursor-pointer"
            title="Trước"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path d="M15 19l-7-7 7-7" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5"></path>
            </svg>
          </button>
          <button
            type="button"
            onClick={() => scrollGocNhin(380)}
            className="w-9 h-10 bg-white hover:bg-sky-50 text-[#0284c7] border border-[#38bdf8] flex items-center justify-center shadow-md transition-colors rounded-r cursor-pointer"
            title="Tiếp theo"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path d="M9 5l7 7-7 7" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5"></path>
            </svg>
          </button>
        </div>

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Section Title */}
          <div className="text-center mb-12">
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-wider text-[#1e3a8a] uppercase inline-block relative pb-3">
              GÓC NHÌN NTU
              <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-16 h-1 bg-[#38bdf8] rounded-full"></span>
            </h2>
          </div>

          {/* Testimonials Slider Container */}
          <div
            ref={gocNhinSliderRef}
            className="flex lg:grid lg:grid-cols-3 gap-6 lg:gap-8 items-center overflow-x-auto pb-6 pt-2 snap-x snap-mandatory scroll-smooth px-2"
          >
            {/* Card 1: TS. Nguyễn Viết Hương */}
            <div className="snap-center shrink-0 w-[300px] sm:w-[350px] lg:w-auto bg-white rounded-[2rem] p-7 shadow-xl border border-white/80 flex flex-col items-center text-center transition-transform duration-300 hover:-translate-y-1.5 min-h-[500px]">
              <div className="relative mb-5">
                <div className="w-24 h-24 rounded-full p-1 bg-gradient-to-tr from-sky-300 to-blue-200 shadow-md">
                  <img
                    className="w-full h-full rounded-full object-cover"
                    src="https://lh3.googleusercontent.com/aida-public/AB6AXuDFg0xLlHXRVT4bTHJBnBirmnalgri_Z2rTiRkdYBQ7UkOXoQCGD_EhCCScjfrZq0qEyYqe4eggrWz6m321Uz5GVfXe3NLs-Ene7oUGe2i-uPxpHIk1VrVW4QcbK5114zS4ExqsdFF6mn60op9JHGgfmGaDSpwhYumV_kW251_n-uTmrwHQcFt8zTCKRTcb0G1LldS8Bv6Yd6M-tWF51WvBhUEyKFwrviUlL1zakcc4"
                    alt="TS. Nguyễn Viết Hương"
                  />
                </div>
              </div>
              <h3 className="text-lg font-bold text-[#1e3a8a] mb-1">TS. Nguyễn Viết Hương</h3>
              <p className="text-xs text-gray-500 font-medium leading-relaxed mb-4">
                Phó trưởng Khoa<br />Khoa học và Kỹ thuật vật liệu
              </p>
              <div className="w-full border-t border-dashed border-gray-300 my-2"></div>
              <p className="text-xs sm:text-[13px] text-gray-600 leading-relaxed text-justify mt-3">
                Với vai trò là một nhà nghiên cứu trẻ tại Đại học, tôi cảm nhận rõ ràng sự trân trọng và khích lệ dành cho các ý tưởng khoa học, kể cả những hướng nghiên cứu khó và ít người lựa chọn. Nhà trường không chỉ cung cấp cơ sở vật chất hiện đại, môi trường học thuật cởi mở, mà còn tạo điều kiện để chúng tôi dấn thân, thử nghiệm và kiên trì theo đuổi các mục tiêu dài hạn.
              </p>
            </div>

            {/* Card 2 (Featured / Center Elevated): ThS. Phùng Thị Hà Thuý */}
            <div className="snap-center shrink-0 w-[310px] sm:w-[360px] lg:w-auto bg-white rounded-[2rem] p-8 shadow-2xl border-2 border-sky-100 flex flex-col items-center text-center transition-transform duration-300 lg:-translate-y-4 hover:-translate-y-6 min-h-[540px]">
              <div className="relative mb-5">
                <div className="w-28 h-28 rounded-full p-1.5 bg-gradient-to-tr from-sky-400 via-blue-300 to-indigo-300 shadow-lg">
                  <img
                    className="w-full h-full rounded-full object-cover"
                    src="https://lh3.googleusercontent.com/aida-public/AB6AXuCNi8pHXF4a3rxhynEey5CcPYMmDyZ-FIONtmmn4Vt6Ts88379elLdHITmTYQbAqRklC1EXwSIrQrtDwQFWDGxv2LLMCkIK0zE7R3etXmVzLOq_UEgGVeNr4hS4fs4BVd7hD0ilgZVwX1YtaJiHfIwB_peS2-QkWbjL01AkMtgaNkKclqEJ0swYi_Q8C4AUwU7ZNmV7xXFtNyjIDJ7eIaUSRQVizRRE-cZr6OVkOJr6c2RrxrM4HhIjog"
                    alt="ThS. Phùng Thị Hà Thuý"
                  />
                </div>
              </div>
              <h3 className="text-xl font-bold text-[#1e3a8a] mb-1">ThS. Phùng Thị Hà Thuý</h3>
              <p className="text-xs text-gray-500 font-medium leading-relaxed mb-4">
                Chuyên viên Kế hoạch<br />Ban Đào tạo
              </p>
              <div className="w-full border-t border-dashed border-gray-300 my-2"></div>
              <p className="text-xs sm:text-[13px] text-gray-600 leading-relaxed text-justify mt-3">
                Với tôi, mỗi ngày làm việc tại trường không đơn thuần là hoàn thành nhiệm vụ hay chấm công đúng giờ, mà là cơ hội để phát huy năng lực, hỗ trợ sinh viên, đồng hành cùng đồng nghiệp trong một môi trường tôn trọng, minh bạch và không khoảng cách giữa các cấp bậc. Tại đây, tôi được là chính mình – được lắng nghe, được ghi nhận và được truyền cảm hứng để cống hiến lâu dài. Và tôi tin, bạn cũng sẽ tìm thấy lý tưởng của mình tại nơi đây.
              </p>
            </div>

            {/* Card 3: Khuất Thị Thư */}
            <div className="snap-center shrink-0 w-[300px] sm:w-[350px] lg:w-auto bg-white rounded-[2rem] p-7 shadow-xl border border-white/80 flex flex-col items-center text-center transition-transform duration-300 hover:-translate-y-1.5 min-h-[500px]">
              <div className="relative mb-5">
                <div className="w-24 h-24 rounded-full p-1 bg-gradient-to-tr from-sky-300 to-blue-200 shadow-md">
                  <img
                    className="w-full h-full rounded-full object-cover"
                    src="https://lh3.googleusercontent.com/aida-public/AB6AXuD7pQ3kOYjTH0HYT3Dvq6XBp5ZHE-qmyq08zqxTDOZSO9KtGUAfzpjPDugU6kHLKnboqrlZIW-4LTc9Jo1mX9HG9YbHyL8IfX90qe2_RTTvmhWorfuQJAJENFepnamcyCv35T8FkJ-1Hk2ko8kZoskGHVP8NibSClqQzPS2M3LVvb0cRsPQWp1eXqRkraB1gp8jfaOHKXnou2x0gsx2xXR8l0rCdHK4_tzeQRvx01_3"
                    alt="Khuất Thị Thư"
                  />
                </div>
              </div>
              <h3 className="text-lg font-bold text-[#1e3a8a] mb-1">Khuất Thị Thư</h3>
              <p className="text-xs text-gray-500 font-medium leading-relaxed mb-4">
                Cựu sinh viên K12, ngành Kĩ thuật Vật liệu
              </p>
              <div className="w-full border-t border-dashed border-gray-300 my-2"></div>
              <p className="text-xs sm:text-[13px] text-gray-600 leading-relaxed text-justify mt-3">
                Tôi lựa chọn trường là nơi bắt đầu hành trình đại học của mình và tiếp tục con đường sau đại học tại chính nơi này. Với tôi, đây không chỉ là một ngôi trường, mà là một phần thanh xuân, là nơi chắp cánh cho những ước mơ trở thành sự thật. Tại đây, tôi tìm thấy những người thầy, người cô tận tâm, sẵn sàng đồng hành và truyền cảm hứng; tôi gặp những người bạn cùng chí hướng, cùng nhau vượt qua những thử thách học tập và trưởng thành trong từng trải nghiệm. Môi trường học tập hiện đại, cởi mở và thực tiễn giúp tôi không chỉ học kiến thức mà còn học cách sống, cách làm việc và không ngừng hoàn thiện bản thân mỗi ngày.
              </p>
            </div>
          </div>

          {/* Mobile scroll indicators / buttons */}
          <div className="flex md:hidden justify-center items-center gap-3 mt-4">
            <button
              type="button"
              onClick={() => scrollGocNhin(-320)}
              className="w-9 h-9 rounded-full bg-[#38bdf8] text-white flex items-center justify-center shadow cursor-pointer"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path d="M15 19l-7-7 7-7" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5"></path>
              </svg>
            </button>
            <button
              type="button"
              onClick={() => scrollGocNhin(320)}
              className="w-9 h-9 rounded-full bg-[#38bdf8] text-white flex items-center justify-center shadow cursor-pointer"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path d="M9 5l7 7-7 7" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5"></path>
              </svg>
            </button>
          </div>
        </div>
      </section>

      {/* =========================================================================
          COMMUNITY SECTION (MỘT CỘNG ĐỒNG, NHIỀU KẾT NỐI)
      ========================================================================= */}
      <section id="community" className="py-16 bg-gray-50 border-t border-gray-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            {/* Left Content */}
            <div className="lg:col-span-6 space-y-6">
              <div className="flex items-center space-x-2 text-xs font-semibold uppercase tracking-wider text-[#E85A2A]">
                <span className="w-2 h-0.5 bg-[#E85A2A]"></span>
                <span>MỘT CỘNG ĐỒNG, NHIỀU KẾT NỐI</span>
              </div>
              <h2 className="text-3xl sm:text-4xl font-extrabold text-gray-900 tracking-tight leading-tight">
                Cùng kiến tạo những giá trị bền vững.
              </h2>
              <p className="text-sm text-gray-600 leading-relaxed">
                Dù bạn đang tìm kiếm cơ hội hợp tác, muốn kết nối với nhà trường hay tiếp tục hành trình cùng cộng đồng cựu sinh viên, hãy bắt đầu từ đây.
              </p>
              <div className="flex flex-wrap gap-4 pt-2">
                <a
                  className="inline-flex items-center px-5 py-2.5 bg-[#0b192e] hover:bg-[#071223] text-white text-xs font-semibold rounded uppercase tracking-wider transition"
                  href="#footer"
                >
                  <span>Kết nối với nhà trường</span>
                  <ChevronRight className="w-3.5 h-3.5 ml-1.5" />
                </a>
                <a
                  className="inline-flex items-center px-5 py-2.5 bg-white border border-gray-300 hover:border-gray-400 text-gray-800 text-xs font-semibold rounded uppercase tracking-wider transition"
                  href="#community"
                >
                  Cộng đồng cựu sinh viên ↗
                </a>
              </div>
            </div>

            {/* Right Campus Community Image */}
            <div className="lg:col-span-6">
              <div className="rounded-xl overflow-hidden shadow-lg aspect-[16/10] bg-gray-200">
                <img
                  alt="Cộng đồng sinh viên cựu sinh viên Đại học Nguyễn Trãi"
                  className="w-full h-full object-cover"
                  src="https://lh3.googleusercontent.com/aida-public/AB6AXuDsZtlvEHcZY9HA_gROnbB0w-lOOyjMkOmyuAhXIqMRESGp9xOTLbbXtdm686mEJZM1j3e6YXkHifsAXGDB9fwAveNrnZCdhaDNXOcNt7dPACmAJi1H9rHqSF9udie-FirHCqFfncEmhZhOAljMd7eAIR1-FHbXbglpZFUIHTSDbogf6mJ_smcNhCGZpHf4N1yFKqsqAw6fke2UDpfQPvab-XCtXNOBnOsBLUJJmV2B"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =========================================================================
          MAIN FOOTER
      ========================================================================= */}
      <footer id="footer" className="bg-[#071223] text-gray-400 text-xs pt-16 pb-12 border-t border-gray-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Top Columns Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-8 mb-12">
            {/* Col 1: Identity */}
            <div className="lg:col-span-2 space-y-4">
              <div className="flex items-center gap-3 bg-white/10 p-2.5 rounded-lg w-fit mb-3">
                <div className="w-10 h-10 rounded bg-white p-1 flex items-center justify-center shrink-0">
                  <img
                    src="https://lh3.googleusercontent.com/aida-public/AB6AXuCNi8pHXF4a3rxhynEey5CcPYMmDyZ-FIONtmmn4Vt6Ts88379elLdHITmTYQbAqRklC1EXwSIrQrtDwQFWDGxv2LLMCkIK0zE7R3etXmVzLOq_UEgGVeNr4hS4fs4BVd7hD0ilgZVwX1YtaJiHfIwB_peS2-QkWbjL01AkMtgaNkKclqEJ0swYi_Q8C4AUwU7ZNmV7xXFtNyjIDJ7eIaUSRQVizRRE-cZr6OVkOJr6c2RrxrM4HhIjog"
                    alt="SmartEdu Edu Platform"
                    className="w-full h-full object-contain"
                  />
                </div>
                <div className="border-l border-gray-600 pl-3">
                  <div className="text-sm font-bold tracking-wider text-white">SmartEdu Edu Platform</div>
                  <div className="text-[10px] text-gray-300 font-medium tracking-wider uppercase">Đại học Nguyễn Trãi</div>
                </div>
              </div>
              <p className="text-gray-400 max-w-sm text-xs leading-relaxed">
                Đại học Nguyễn Trãi & SmartEdu: Kết nối tri thức. Khơi mở tiềm năng. Cùng kiến tạo những giá trị mới.
              </p>
              <div className="flex items-center space-x-4 pt-2">
                <a className="text-gray-300 hover:text-white transition" href="#footer">Trang cộng đồng ↗</a>
                <span className="text-gray-600">•</span>
                <a className="text-gray-300 hover:text-white transition" href="#footer">Kênh video ↗</a>
              </div>
            </div>

            {/* Col 2: Khám phá */}
            <div>
              <h4 className="text-white font-bold uppercase tracking-wider text-xs mb-4">Khám phá</h4>
              <ul className="space-y-2.5">
                <li><a className="hover:text-white transition" href="#hero">Về Đại học Nguyễn Trãi</a></li>
                <li><Link className="hover:text-white transition" to="/tuyensinh">Đào tạo và ngành học</Link></li>
                <li><a className="hover:text-white transition" href="#research">Khoa học và công nghệ</a></li>
                <li><a className="hover:text-white transition" href="#campus-life">Đời sống sinh viên</a></li>
              </ul>
            </div>

            {/* Col 3: Truy cập nhanh */}
            <div>
              <h4 className="text-white font-bold uppercase tracking-wider text-xs mb-4">Truy cập nhanh</h4>
              <ul className="space-y-2.5">
                <li><Link className="hover:text-white transition" to="/login">Cổng sinh viên</Link></li>
                <li><a className="hover:text-white transition" href="#essential-info">Thư viện</a></li>
                <li><a className="hover:text-white transition" href="#essential-info">Lịch công tác</a></li>
                <li><a className="hover:text-white transition" href="#essential-info">Thông báo</a></li>
              </ul>
            </div>

            {/* Col 4: Kết nối chính thức */}
            <div>
              <h4 className="text-white font-bold uppercase tracking-wider text-xs mb-4">Kết nối chính thức</h4>
              <ul className="space-y-2.5">
                <li><a className="hover:text-white transition" href="https://ntu-uni.edu.vn" target="_blank" rel="noreferrer">ntu-uni.edu.vn</a></li>
                <li><a className="hover:text-white transition" href="https://tuyensinh.ntu-uni.edu.vn" target="_blank" rel="noreferrer">tuyensinh.ntu-uni.edu.vn</a></li>
                <li><a className="hover:text-white transition" href="#footer">Thông tin liên hệ ↗</a></li>
                <li><a className="hover:text-white transition" href="#footer">Bản đồ đến trường ↗</a></li>
              </ul>
            </div>
          </div>

          {/* Bottom Copyright & Legal Links */}
          <div className="pt-8 border-t border-gray-800/80 flex flex-col sm:flex-row items-center justify-between text-[11px] text-gray-500 gap-4">
            <div>© Đại học Nguyễn Trãi x SmartEdu. Thông tin chi tiết được cập nhật trên website chính thức.</div>
            <div className="flex items-center space-x-6">
              <a className="hover:text-gray-300 transition" href="#footer">Quyền riêng tư</a>
              <span>•</span>
              <a className="hover:text-gray-300 transition" href="#footer">Điều khoản sử dụng</a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
