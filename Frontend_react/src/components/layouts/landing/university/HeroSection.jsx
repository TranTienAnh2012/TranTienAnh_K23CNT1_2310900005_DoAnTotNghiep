import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Search, ArrowRight } from 'lucide-react';

export default function HeroSection() {
  const navigate = useNavigate();
  const [searchKeyword, setSearchKeyword] = useState('');

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (searchKeyword.trim()) {
      navigate(`/tuyensinh?q=${encodeURIComponent(searchKeyword.trim())}`);
    }
  };

  return (
    <section id="hero" className="relative bg-[#0b192e] min-h-[430px] sm:min-h-[540px] lg:min-h-[620px] flex items-center overflow-hidden">
      {/* Hero Background Image (Local asset, zero external CDN risk) */}
      <div className="absolute inset-0 z-0">
        <img
          alt="Khuôn viên Đại học Nguyễn Trãi"
          className="w-full h-full object-cover object-center opacity-35"
          src="/images/landing/hero-campus.jpg"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0b192e]/95 via-[#0f2952]/85 to-[#1b4498]/50"></div>
      </div>

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-9 sm:py-16 w-full">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-10 lg:gap-12 items-center">
          {/* Main Hero Pitch (Hiển thị tức thì không ẩn opacity-0 để tối ưu LCP) */}
          <div className="lg:col-span-8">
            <div className="inline-flex items-center gap-2 mb-4 px-3 py-1 rounded-full bg-blue-500/15 border border-blue-400/30 backdrop-blur-sm">
              <span className="w-2 h-2 rounded-full bg-[#E85A2A]" aria-hidden="true"></span>
              <span className="text-[11px] sm:text-xs font-bold tracking-widest text-sky-200 uppercase">
                SMARTEDU X ĐẠI HỌC NGUYỄN TRÃI
              </span>
            </div>

            <h1 className="text-3xl sm:text-5xl lg:text-6xl font-extrabold text-white tracking-tight leading-tight mb-4 sm:mb-6">
              Tri thức khai mở.<br />
              Tương lai rộng mở.
            </h1>

            <p className="text-slate-200 text-sm sm:text-lg max-w-2xl leading-relaxed mb-6 sm:mb-8">
              Một môi trường học tập, nghiên cứu và sáng tạo. Nơi mỗi ý tưởng được kết nối với những khả năng mới và công nghệ đào tạo thế hệ mới.
            </p>

            {/* Search Widget (Stack dọc ở mobile < sm, hàng ngang ở sm+, chống iOS auto-zoom) */}
            <form
              onSubmit={handleSearchSubmit}
              className="max-w-xl bg-white p-2 rounded-xl shadow-2xl flex flex-col sm:flex-row sm:items-center gap-2 transition-all duration-300 focus-within:ring-2 focus-within:ring-blue-400"
            >
              <label htmlFor="hero-search-input" className="sr-only">
                Tìm kiếm ngành học, tuyển sinh, tin tức
              </label>
              <div className="flex items-center flex-1 min-w-0">
                <div className="pl-2.5 sm:pl-3 pr-2 text-slate-400 shrink-0">
                  <Search className="w-5 h-5" />
                </div>
                <input
                  id="hero-search-input"
                  className="w-full min-h-[44px] border-none focus:outline-none focus:ring-0 text-base sm:text-sm text-slate-800 placeholder-slate-400 bg-transparent"
                  placeholder="Bạn đang tìm kiếm ngành học, tuyển sinh..."
                  type="text"
                  value={searchKeyword}
                  onChange={(e) => setSearchKeyword(e.target.value)}
                />
              </div>
              <button
                type="submit"
                className="human-interactive w-full sm:w-auto min-h-[44px] bg-[#1B4498] hover:bg-[#15367A] text-white px-5 sm:px-6 py-2.5 rounded-lg text-sm font-semibold shrink-0 cursor-pointer shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
              >
                Tìm kiếm
              </button>
            </form>

            {/* Quick Search Tags: Cuộn ngang 1 dòng gọn gàng trên mobile, dàn hàng trên desktop */}
            <div className="mt-4 flex items-center gap-2 overflow-x-auto no-scrollbar whitespace-nowrap -mx-4 px-4 sm:mx-0 sm:px-0 sm:flex-wrap text-xs text-slate-300">
              <span className="text-sky-200 font-semibold shrink-0">Gợi ý:</span>
              <Link className="shrink-0 py-1.5 px-3 sm:py-1 sm:px-1.5 rounded-full sm:rounded bg-white/10 sm:bg-transparent border border-white/15 sm:border-0 text-slate-100 sm:text-slate-200 hover:text-white sm:underline decoration-blue-400/60 underline-offset-4 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80" to="/tuyensinh">
                Tuyển sinh 2026
              </Link>
              <span className="text-slate-500 hidden sm:inline" aria-hidden="true">•</span>
              <Link className="shrink-0 py-1.5 px-3 sm:py-1 sm:px-1.5 rounded-full sm:rounded bg-white/10 sm:bg-transparent border border-white/15 sm:border-0 text-slate-100 sm:text-slate-200 hover:text-white sm:underline decoration-blue-400/60 underline-offset-4 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80" to="/dao-tao">
                Ngành học
              </Link>
              <span className="text-slate-500 hidden sm:inline" aria-hidden="true">•</span>
              <Link className="shrink-0 py-1.5 px-3 sm:py-1 sm:px-1.5 rounded-full sm:rounded bg-white/10 sm:bg-transparent border border-white/15 sm:border-0 text-slate-100 sm:text-slate-200 hover:text-white sm:underline decoration-blue-400/60 underline-offset-4 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80" to="/tin-tuc">
                Tin tức &amp; Sự kiện
              </Link>
              <span className="text-slate-500 hidden sm:inline" aria-hidden="true">•</span>
              <Link className="shrink-0 py-1.5 px-3 sm:py-1 sm:px-1.5 rounded-full sm:rounded bg-white/10 sm:bg-transparent border border-white/15 sm:border-0 text-slate-100 sm:text-slate-200 hover:text-white sm:underline decoration-blue-400/60 underline-offset-4 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80" to="/nghien-cuu">
                Nghiên cứu
              </Link>
            </div>
          </div>

          {/* Right Side Opportunity Teaser (Viền nhấn cam mảnh tinh tế, không xung đột border) */}
          <div className="lg:col-span-4 flex lg:justify-end">
            <div className="human-interactive w-full max-w-xl lg:max-w-none border border-white/10 border-l-2 border-l-[#E85A2A] pl-5 sm:pl-6 pr-4 py-4 bg-white/[0.06] rounded-r-xl backdrop-blur-sm">
              <span className="text-xs font-semibold uppercase tracking-widest text-sky-300 block mb-1.5">
                MỘT KẾT NỐI NHIỀU CƠ HỘI
              </span>
              <Link
                className="group text-base sm:text-xl font-bold text-white hover:text-sky-200 transition-colors flex items-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 rounded"
                to="/tuyensinh"
              >
                <span>Bắt đầu hành trình của bạn tại Đại học Nguyễn Trãi</span>
                <ArrowRight className="w-5 h-5 ml-2 transform group-hover:translate-x-1.5 transition-transform text-sky-300 shrink-0" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
