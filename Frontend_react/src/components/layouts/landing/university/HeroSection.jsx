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
              <Link className="text-gray-300 hover:text-white underline decoration-gray-600 underline-offset-4" to="/tuyensinh">Tuyển sinh 2026</Link>
              <span className="text-gray-600">•</span>
              <Link className="text-gray-300 hover:text-white underline decoration-gray-600 underline-offset-4" to="/dao-tao">Ngành học</Link>
              <span className="text-gray-600">•</span>
              <Link className="text-gray-300 hover:text-white underline decoration-gray-600 underline-offset-4" to="/tin-tuc">Tin tức & Sự kiện</Link>
              <span className="text-gray-600">•</span>
              <Link className="text-gray-300 hover:text-white underline decoration-gray-600 underline-offset-4" to="/nghien-cuu">Nghiên cứu</Link>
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
  );
}

