import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, CheckCircle2, ChevronDown } from 'lucide-react';
import ScrollReveal from '../../../common/ScrollReveal';

export default function AdmissionsHero() {
  return (
    <section className="relative bg-gradient-to-br from-[#0b192e] via-[#132f66] to-[#1B4498] text-white overflow-hidden" data-purpose="hero-section">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[500px] lg:min-h-[580px] lg:items-center py-10 sm:py-12 lg:py-14 gap-8 lg:gap-6">
          {/* Hero Text Column */}
          <div className="lg:col-span-7 z-10 pr-0 lg:pr-8 flex flex-col justify-center">
            <ScrollReveal animation="fade-up" delay={60}>
              <div className="inline-flex items-center gap-2 text-sky-200 text-[11px] sm:text-xs font-bold uppercase tracking-wider mb-4 px-3 py-1 rounded-full bg-blue-500/15 border border-sky-300/30 backdrop-blur-sm">
                <span className="w-2 h-2 rounded-full bg-[#E85A2A] animate-pulse shrink-0"></span>
                <span>TUYỂN SINH ĐẠI HỌC • SMARTEDU x ĐẠI HỌC NGUYỄN TRÃI 2026</span>
              </div>
              <h1 className="text-3xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.15] mb-5 sm:mb-6">
                Tương lai của bạn.<br />
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-sky-200 via-white to-blue-200">
                  Bắt đầu từ điều bạn chọn.
                </span>
              </h1>
            </ScrollReveal>

            <ScrollReveal animation="fade-up" delay={140}>
              <p className="text-slate-200 text-sm sm:text-lg leading-relaxed max-w-xl mb-6 sm:mb-8">
                Chọn một ngành học. Mở ra nhiều khả năng. Khám phá hành trình học tập và trưởng thành của riêng bạn tại SmartEdu x Đại học Nguyễn Trãi.
              </p>
            </ScrollReveal>
            
            <ScrollReveal animation="fade-up" delay={220}>
              <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-3 sm:gap-4 mb-6 sm:mb-8">
                <Link
                  className="human-interactive w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-[#C84316] hover:bg-[#B03912] text-white text-sm font-bold shadow-lg shadow-slate-950/25 transition-all cursor-pointer"
                  to="/tuyensinh/dang-ky"
                >
                  <span>Đăng ký tư vấn</span>
                  <ArrowUpRight className="w-4 h-4" />
                </Link>
                <Link
                  className="human-interactive w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/25 text-white text-sm font-semibold backdrop-blur-sm transition-all cursor-pointer"
                  to="/tuyensinh/nganh-hoc"
                >
                  <span>Khám phá ngành học</span>
                  <ArrowUpRight className="w-4 h-4" />
                </Link>
              </div>

              <div className="flex items-center gap-3 pt-4 border-t border-white/15 text-xs text-slate-200 max-w-lg">
                <CheckCircle2 className="w-4 h-4 text-sky-300 shrink-0" />
                <span>Dành cho thí sinh và phụ huynh đang tìm kiếm một lựa chọn đại học phù hợp.</span>
              </div>
            </ScrollReveal>
          </div>

          {/* Hero Media Column */}
          <div className="lg:col-span-5 relative flex justify-center items-end">
            <ScrollReveal animation="fade-up" delay={180} className="w-full">
              <div className="relative w-full max-w-md mx-auto lg:mx-0 lg:max-w-none h-[340px] sm:h-[420px] lg:h-[520px] rounded-3xl overflow-hidden shadow-2xl border-4 border-white/15 group">
                <img
                  alt="Sinh viên năng động trong khuôn viên Đại học Nguyễn Trãi"
                  className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-700 ease-out"
                  src="/images/landing/hero-campus.jpg"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0b192e] via-[#0b192e]/20 to-transparent opacity-85"></div>
                
                {/* Floating Tag on Image Bottom */}
                <div className="absolute bottom-4 left-4 right-4 sm:bottom-6 sm:left-6 sm:right-6 p-3.5 sm:p-4 rounded-2xl bg-[#0b192e]/90 backdrop-blur-md border border-white/15 flex items-center justify-between shadow-lg">
                  <div className="min-w-0">
                    <span className="block text-[10px] sm:text-[11px] uppercase tracking-wider text-sky-300 font-bold">
                      CÙNG BẠN KHÁM PHÁ TIỀM NĂNG
                    </span>
                    <p className="text-xs sm:text-sm font-semibold text-white mt-0.5">Mở khởi đầu mới. Một phiên bản mới của bạn.</p>
                  </div>
                  <Link
                    className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-full bg-[#1B4498] hover:bg-[#15367A] border border-white/20 flex items-center justify-center text-white shrink-0 hover:scale-105 active:scale-95 transition-transform cursor-pointer ml-3 shadow-md"
                    to="/tuyensinh/xet-tuyen"
                    aria-label="Khám phá phương thức xét tuyển"
                  >
                    <ChevronDown className="w-4 h-4" />
                  </Link>
                </div>
              </div>
            </ScrollReveal>
          </div>

        </div>
      </div>
    </section>
  );
}
