import React from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, ArrowUpRight } from 'lucide-react';
import ScrollReveal from '../../../common/ScrollReveal';

export default function CommunitySection() {
  return (
    <section id="community" className="py-12 md:py-20 bg-slate-50 border-t border-slate-200/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          {/* Left Content */}
          <div className="lg:col-span-6 space-y-5 sm:space-y-6">
            <ScrollReveal animation="fade-up" delay={60}>
              <div className="flex items-center space-x-2 text-xs font-semibold uppercase tracking-wider text-[#1B4498]">
                <span className="w-2.5 h-0.5 bg-[#1B4498]" aria-hidden="true"></span>
                <span>MỘT CỘNG ĐỒNG, NHIỀU KẾT NỐI</span>
              </div>
              <h2 className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-slate-900 tracking-tight leading-tight mt-2">
                Cùng kiến tạo những giá trị bền vững.
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed mt-3">
                Dù bạn đang tìm kiếm cơ hội hợp tác, muốn kết nối với nhà trường hay tiếp tục hành trình cùng cộng đồng cựu sinh viên, hãy bắt đầu từ đây.
              </p>
              <div className="flex flex-col sm:flex-row sm:flex-wrap gap-3 pt-4">
                <Link
                  className="human-interactive w-full sm:w-auto justify-center min-h-[44px] inline-flex items-center px-5 py-3 bg-[#1B4498] hover:bg-[#15367A] text-white text-xs font-bold rounded-xl uppercase tracking-wider transition-all duration-200 shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2"
                  to="/gioi-thieu"
                >
                  <span>Kết nối với nhà trường</span>
                  <ChevronRight className="w-3.5 h-3.5 ml-1.5" />
                </Link>
                <Link
                  className="human-interactive w-full sm:w-auto justify-center min-h-[44px] inline-flex items-center gap-1.5 px-5 py-3 bg-white border border-slate-300 hover:border-[#1B4498] text-slate-800 hover:text-[#1B4498] text-xs font-bold rounded-xl uppercase tracking-wider transition-all duration-200 shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2"
                  to="/doi-song-sinh-vien"
                >
                  <span>Cộng đồng cựu sinh viên</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </ScrollReveal>
          </div>

          {/* Right Campus Community Image */}
          <div className="lg:col-span-6">
            <ScrollReveal animation="fade-up" delay={120}>
              <div className="rounded-2xl overflow-hidden shadow-xl aspect-[16/10] bg-slate-200 border border-slate-200/80 group">
                <img
                  alt="Khuôn viên và cộng đồng Đại học Nguyễn Trãi"
                  loading="lazy"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700 ease-out"
                  src="/images/landing/hero-campus.jpg"
                />
              </div>
            </ScrollReveal>
          </div>
        </div>
      </div>
    </section>
  );
}
