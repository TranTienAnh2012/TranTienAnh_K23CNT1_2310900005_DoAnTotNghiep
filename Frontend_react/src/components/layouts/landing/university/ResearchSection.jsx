import React from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, ArrowUpRight } from 'lucide-react';
import ScrollReveal from '../../../common/ScrollReveal';

export default function ResearchSection() {
  const pillars = [
    {
      num: '01',
      title: 'Nhóm nghiên cứu mạnh & Trọng điểm',
      desc: 'Con người, lĩnh vực và các hướng tiếp cận khoa học liên ngành hiện đại',
      link: '/nghien-cuu',
    },
    {
      num: '02',
      title: 'Công bố khoa học & Sở hữu trí tuệ',
      desc: 'Các bài báo ISI/Scopus, giải pháp hữu ích và bằng sáng chế công nghệ',
      link: '/nghien-cuu',
    },
    {
      num: '03',
      title: 'Hợp tác nghiên cứu & Chuyển giao công nghệ',
      desc: 'Đồng hành cùng doanh nghiệp giải quyết các bài toán sản xuất và đời sống',
      link: '/nghien-cuu',
    },
  ];

  return (
    <section id="research" className="py-12 md:py-20 bg-[#0b192e] text-white relative overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Top Title and Description */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-end mb-8 sm:mb-12">
          <div className="lg:col-span-7">
            <ScrollReveal animation="fade-up" delay={60}>
              <div className="flex items-center space-x-2 text-xs font-semibold uppercase tracking-wider text-sky-300 mb-2">
                <span className="w-2.5 h-0.5 bg-sky-400" aria-hidden="true"></span>
                <span>NGHIÊN CỨU &amp; ĐỔI MỚI SÁNG TẠO</span>
              </div>
              <h2 className="text-2xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight leading-tight">
                Từ khám phá tri thức đến giá trị cho cộng đồng.
              </h2>
            </ScrollReveal>
          </div>
          <div className="lg:col-span-5 space-y-4">
            <ScrollReveal animation="fade-up" delay={120}>
              <p className="text-slate-300 text-sm leading-relaxed">
                Kết nối tư duy khoa học với những vấn đề thực tiễn. Tìm hiểu hoạt động nghiên cứu, công bố khoa học và các cơ hội cùng phát triển tại Đại học Nguyễn Trãi.
              </p>
              <div className="pt-2">
                <Link
                  className="human-interactive w-full sm:w-auto justify-center min-h-[44px] inline-flex items-center px-5 py-2.5 bg-white text-[#0b192e] hover:bg-blue-50 font-bold text-xs rounded-lg uppercase tracking-wider transition-all duration-200 shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300"
                  to="/nghien-cuu"
                >
                  <span>Khám phá nghiên cứu</span>
                  <ChevronRight className="w-3.5 h-3.5 ml-1.5" />
                </Link>
              </div>
            </ScrollReveal>
          </div>
        </div>

        {/* Lab Image + Research Pillars Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-center pt-2 sm:pt-4">
          {/* Lab Image */}
          <ScrollReveal animation="fade-up" delay={100} className="lg:col-span-6">
            <div className="rounded-2xl overflow-hidden shadow-2xl bg-[#142744] border border-white/10 group">
              <img
                alt="Phòng Lab công nghệ cao Đại học Nguyễn Trãi"
                loading="lazy"
                className="w-full h-56 sm:h-80 lg:h-96 object-cover group-hover:scale-105 transition-transform duration-700 ease-out"
                src="/images/landing/research-lab.jpg"
              />
            </div>
          </ScrollReveal>

          {/* 3 Research Pillars: Mobile kéo trượt ngang snap-x, Tablet/Desktop lưới chuẩn */}
          <div className="lg:col-span-6">
            <div className="flex md:hidden items-center justify-between mb-2.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                3 Trụ cột nghiên cứu
              </span>
              <span className="text-[11px] font-semibold text-sky-300">
                Lướt ngang →
              </span>
            </div>
            <div className="flex overflow-x-auto snap-x snap-mandatory gap-3.5 pb-2 -mx-4 px-4 scroll-px-4 no-scrollbar md:mx-0 md:px-0 md:pb-0 md:overflow-visible md:grid md:grid-cols-2 lg:grid-cols-1 md:gap-4">
              {pillars.map((item, idx) => (
                <ScrollReveal
                  key={idx}
                  animation="fade-up"
                  staggerIndex={idx + 1}
                  className={`w-[80vw] max-w-[310px] shrink-0 snap-start md:w-auto md:max-w-none ${idx === 2 ? 'md:col-span-2 lg:col-span-1' : ''}`}
                >
                  <Link
                    className="human-interactive group block p-5 sm:p-6 rounded-2xl md:rounded-xl bg-[#142744]/85 border border-slate-700/70 hover:border-sky-400 hover:bg-[#162d4f] transition-all duration-200 backdrop-blur-sm h-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300"
                    to={item.link}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <span className="text-xs font-bold text-sky-300">{item.num}</span>
                        <h3 className="text-base sm:text-lg font-bold text-white group-hover:text-sky-200 transition-colors mt-1 leading-snug">
                          {item.title}
                        </h3>
                        <p className="text-xs text-slate-300/90 mt-1.5 leading-relaxed">{item.desc}</p>
                      </div>
                      <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-sky-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform shrink-0" />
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
