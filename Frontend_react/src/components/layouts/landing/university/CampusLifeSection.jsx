import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import ScrollReveal from '../../../common/ScrollReveal';

const CAMPUS_CARDS = [
  {
    tag: 'DÀNH CHO THÍ SINH',
    title: 'Khám phá trường, hiểu thêm về ngành học',
    desc: 'Tìm lịch tư vấn và hoạt động trải nghiệm thực tế dành cho thí sinh, phụ huynh.',
    cta: 'Tìm hiểu hoạt động',
    link: '/tuyensinh',
    img: '/images/landing/news-admissions.jpg',
    alt: 'Thí sinh và phụ huynh tham quan Đại học Nguyễn Trãi',
  },
  {
    tag: 'HỌC THUẬT & CHUYÊN MÔN',
    title: 'Không gian đối thoại và chia sẻ tri thức',
    desc: 'Hội thảo chuyên đề và các buổi trao đổi mở giúp sinh viên tiếp cận góc nhìn thực tế từ chuyên gia.',
    cta: 'Xem lịch hội thảo',
    link: '/doi-song-sinh-vien',
    img: '/images/landing/news-conference.jpg',
    alt: 'Tọa đàm học thuật cùng chuyên gia tại NTU',
  },
  {
    tag: 'CLB & KẾT NỐI',
    title: 'Học hỏi từ cộng đồng, lớn lên cùng bạn bè',
    desc: 'Hơn 20 câu lạc bộ học thuật, văn hóa, thể thao và kỹ năng mềm đang chờ đón bạn gia nhập.',
    cta: 'Khám phá các CLB',
    link: '/doi-song-sinh-vien',
    img: '/images/landing/campus-life.jpg',
    alt: 'Hoạt động câu lạc bộ và đời sống sinh viên Đại học Nguyễn Trãi',
  },
];

export default function CampusLifeSection() {
  return (
    <section id="campus-life" className="py-12 md:py-20 bg-white overflow-x-clip">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Heading */}
        <ScrollReveal animation="fade-up" delay={50}>
          <div className="flex flex-col sm:flex-row items-start sm:items-end justify-between mb-6 sm:mb-10 pb-4 border-b border-slate-200 gap-3">
            <div>
              <div className="flex items-center space-x-2 text-xs font-semibold uppercase tracking-wider text-[#1B4498] mb-1">
                <span className="w-2.5 h-0.5 bg-[#1B4498]" aria-hidden="true"></span>
                <span>GẶP GỠ • CHIA SẺ • TRẢI NGHIỆM</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                Cùng hòa vào nhịp sống đại học
              </h2>
            </div>
            <div className="flex items-center justify-between w-full sm:w-auto gap-3">
              <Link
                className="inline-flex items-center min-h-[40px] gap-1 text-xs font-semibold text-[#1B4498] hover:text-[#15367A] transition-colors rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                to="/doi-song-sinh-vien"
              >
                <span>Xem tất cả hoạt động</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
              <span className="md:hidden text-[11px] font-semibold text-[#1B4498]">
                Lướt ngang →
              </span>
            </div>
          </div>
        </ScrollReveal>

        {/* 3 Campus Cards: Mobile trượt ngang snap-x, Tablet/Desktop dạng lưới */}
        <div className="flex overflow-x-auto snap-x snap-mandatory gap-4 pb-2 -mx-4 px-4 scroll-px-4 no-scrollbar md:mx-0 md:px-0 md:pb-0 md:overflow-visible md:grid md:grid-cols-2 lg:grid-cols-3 md:gap-6 lg:gap-8">
          {CAMPUS_CARDS.map((card, idx) => (
            <ScrollReveal
              key={card.tag}
              animation="fade-up"
              staggerIndex={idx + 1}
              className={`w-[82vw] max-w-[320px] shrink-0 snap-start md:w-auto md:max-w-none ${idx === 2 ? 'md:col-span-2 lg:col-span-1' : ''}`}
            >
              <div className="group human-card p-3.5 rounded-2xl border border-slate-200/80 hover:border-blue-300 bg-white h-full shadow-sm md:shadow-none transition-all duration-200">
                <Link
                  to={card.link}
                  className="flex flex-col h-full rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                >
                  <div className="rounded-xl overflow-hidden mb-3.5 sm:mb-4 bg-slate-100 aspect-[4/3]">
                    <img
                      alt={card.alt}
                      loading="lazy"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      src={card.img}
                    />
                  </div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#1B4498]">
                    {card.tag}
                  </span>
                  <h3 className="text-base sm:text-lg font-bold text-slate-900 group-hover:text-[#1B4498] transition-colors mt-1 mb-2 leading-snug">
                    {card.title}
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed mb-4 flex-1">
                    {card.desc}
                  </p>
                  <span className="text-xs font-semibold text-[#1B4498] inline-flex items-center gap-1 group-hover:underline">
                    <span>{card.cta}</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </span>
                </Link>
              </div>
            </ScrollReveal>
          ))}
        </div>
      </div>
    </section>
  );
}
