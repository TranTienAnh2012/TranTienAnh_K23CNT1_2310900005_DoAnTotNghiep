import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, CheckCircle2, ChevronDown } from 'lucide-react';

export default function AdmissionsHero() {
  return (
    <section className="relative bg-[#0b2046] text-white overflow-hidden" data-purpose="hero-section">
      <div className="max-w-7xl mx-auto px-4 sm:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[580px] lg:items-center py-12 lg:py-0">
          {/* Hero Text Column */}
          <div className="lg:col-span-7 z-10 pr-0 lg:pr-8 flex flex-col justify-center">
            <div className="inline-flex items-center gap-2 text-[#f05a22] text-xs font-bold uppercase tracking-wider mb-4">
              <span className="w-6 h-0.5 bg-[#f05a22]"></span>
              <span>TUYỂN SINH ĐẠI HỌC • SMARTEDU x ĐẠI HỌC NGUYỄN TRÃI 2026</span>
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
              <Link
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-md bg-[#f05a22] hover:bg-[#d94b17] text-white text-sm font-bold shadow-lg transition-all cursor-pointer"
                to="/tuyensinh/dang-ky"
              >
                <span>Đăng ký tư vấn</span>
                <ArrowUpRight className="w-4 h-4" />
              </Link>
              <Link
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-md bg-white/10 hover:bg-white/20 border border-white/20 text-white text-sm font-semibold backdrop-blur-sm transition-all cursor-pointer"
                to="/tuyensinh/nganh-hoc"
              >
                <span>Khám phá ngành học</span>
                <ArrowUpRight className="w-4 h-4" />
              </Link>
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
                <Link
                  className="w-8 h-8 rounded-full bg-[#f05a22] flex items-center justify-center text-white shrink-0 hover:scale-105 transition-transform cursor-pointer"
                  to="/tuyensinh/xet-tuyen"
                  aria-label="Khám phá phương thức xét tuyển"
                >
                  <ChevronDown className="w-4 h-4" />
                </Link>
              </div>
            </div>
          </div>

        </div>
      </div>
    </section>
  );
}

