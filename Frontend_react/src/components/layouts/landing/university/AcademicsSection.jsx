import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import ScrollReveal from '../../../common/ScrollReveal';

export default function AcademicsSection() {
  const programs = [
    {
      title: 'Đào tạo đại học chính quy',
      desc: 'Khám phá các khối ngành CNTT & AI, Kinh tế, Kiến trúc – Mỹ thuật, Ngoại ngữ, Truyền thông và Du lịch',
      link: '/dao-tao',
    },
    {
      title: 'Đào tạo sau đại học & Thạc sĩ',
      desc: 'Phát triển chuyên môn sâu, tư duy quản trị hiện đại và năng lực nghiên cứu độc lập',
      link: '/dao-tao',
    },
    {
      title: 'Chương trình Quốc tế & Liên kết',
      desc: 'Trao đổi sinh viên, song bằng cùng các đối tác Nhật Bản, Hàn Quốc và cơ hội hội nhập toàn cầu',
      link: '/dao-tao',
    },
  ];

  return (
    <section id="academics" className="py-12 md:py-20 bg-white overflow-x-clip">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 lg:gap-10 items-stretch">
          {/* Left Feature Block with Image and Callout */}
          <ScrollReveal animation="fade-up" delay={80} className="lg:col-span-5 flex">
            <div className="relative flex flex-col justify-end overflow-hidden rounded-2xl bg-slate-100 min-h-[240px] sm:min-h-[340px] lg:min-h-[380px] shadow-sm border border-slate-200/80 w-full group">
              <img
                alt="Giảng đường Đại học Nguyễn Trãi"
                loading="lazy"
                className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-700 ease-out"
                src="/images/landing/academics-lecture.jpg"
              />
              <div className="relative z-10 bg-gradient-to-t from-[#0b192e]/95 via-[#1B4498]/90 to-[#1B4498]/70 p-5 sm:p-8 text-white backdrop-blur-sm">
                <h3 className="text-lg sm:text-2xl font-bold leading-snug mb-2.5 sm:mb-3">
                  Học để hiểu sâu. Trải nghiệm để vươn xa.
                </h3>
                <Link
                  className="inline-flex items-center min-h-[40px] text-sm font-semibold text-sky-100 underline underline-offset-4 hover:text-white group-hover:translate-x-1 transition-all rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
                  to="/dao-tao"
                >
                  <span>Khám phá chương trình đào tạo</span>
                  <ArrowRight className="w-4 h-4 ml-1.5" />
                </Link>
              </div>
            </div>
          </ScrollReveal>

          {/* Right Educational Programs */}
          <div className="lg:col-span-7 flex flex-col justify-center space-y-4 sm:space-y-6">
            <ScrollReveal animation="fade-up" delay={120}>
              <div className="flex items-center space-x-2 text-xs font-semibold uppercase tracking-wider text-[#1B4498] mb-2">
                <span className="w-2.5 h-0.5 bg-[#1B4498]" aria-hidden="true"></span>
                <span>ĐÀO TẠO TẠI ĐẠI HỌC NGUYỄN TRÃI</span>
              </div>
              <h2 className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-slate-900 tracking-tight leading-tight">
                Kiến thức vững vàng. Tư duy không giới hạn.
              </h2>
              <p className="text-slate-600 text-sm mt-3 leading-relaxed">
                Khám phá chương trình học phù hợp với định hướng của bạn, từ nền tảng chuyên môn đến khả năng thích ứng trong một thế giới luôn thay đổi.
              </p>
            </ScrollReveal>

            {/* Mobile swipe hint */}
            <div className="flex md:hidden items-center justify-between pt-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                3 Bậc chương trình
              </span>
              <span className="text-[11px] font-semibold text-[#1B4498]">
                Lướt ngang →
              </span>
            </div>

            {/* Academic Level Cards: Mobile trượt ngang snap-x, Tablet/Desktop lưới chuẩn */}
            <div className="flex overflow-x-auto snap-x snap-mandatory gap-3.5 pb-2 -mx-4 px-4 scroll-px-4 no-scrollbar md:mx-0 md:px-0 md:pb-0 md:overflow-visible md:grid md:grid-cols-2 lg:grid-cols-1 md:gap-4 md:pt-2">
              {programs.map((item, idx) => (
                <ScrollReveal
                  key={idx}
                  animation="fade-up"
                  staggerIndex={idx + 1}
                  className={`w-[80vw] max-w-[310px] shrink-0 snap-start md:w-auto md:max-w-none ${idx === 2 ? 'md:col-span-2 lg:col-span-1' : ''}`}
                >
                  <Link
                    className="human-interactive group p-4 sm:p-5 border border-slate-200 rounded-2xl md:rounded-xl flex items-start md:items-center justify-between gap-3 hover:border-blue-400 hover:bg-blue-50/30 hover:shadow-md transition-all duration-200 bg-white h-full shadow-sm md:shadow-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                    to={item.link}
                  >
                    <div className="min-w-0">
                      <h3 className="text-base sm:text-lg font-bold text-slate-900 group-hover:text-[#1B4498] transition-colors leading-snug">
                        {item.title}
                      </h3>
                      <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">{item.desc}</p>
                    </div>
                    <div className="p-2.5 rounded-full bg-blue-50 text-[#1B4498] group-hover:text-white group-hover:bg-[#1B4498] transition-all duration-200 shrink-0">
                      <ArrowUpRight className="w-4 h-4" />
                    </div>
                  </Link>
                </ScrollReveal>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
