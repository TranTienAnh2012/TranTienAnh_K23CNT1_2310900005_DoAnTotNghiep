import React from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, ArrowUpRight } from 'lucide-react';
import ScrollReveal from '../../../common/ScrollReveal';

export default function EssentialInfoSection() {
  const quickLinks = [
    {
      tag: 'TUYỂN SINH',
      tagStyle: 'bg-blue-50 text-[#1B4498] border-blue-200',
      title: 'Tra cứu đề án và thông báo tuyển sinh hiện hành',
      link: '/tuyensinh',
    },
    {
      tag: 'HỌC VỤ',
      tagStyle: 'bg-sky-50 text-sky-800 border-sky-200',
      title: 'Chương trình đào tạo, lịch học và hướng dẫn đăng ký học phần',
      link: '/dao-tao',
    },
    {
      tag: 'SINH VIÊN',
      tagStyle: 'bg-blue-50 text-blue-700 border-blue-200',
      title: 'Cổng Sinh viên SmartEdu: điểm danh Face AI, xem điểm & học phí',
      link: '/login/student',
    },
    {
      tag: 'GIẢNG VIÊN',
      tagStyle: 'bg-slate-100 text-slate-700 border-slate-200',
      title: 'Cổng Giảng viên: lịch giảng dạy, duyệt điểm danh & nhập điểm',
      link: '/login/teacher',
    },
  ];

  return (
    <section id="essential-info" className="py-12 md:py-16 bg-slate-50 border-y border-slate-200/80 overflow-x-clip">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-center">
          {/* Left Heading */}
          <div className="lg:col-span-5 space-y-4">
            <ScrollReveal animation="fade-up" delay={50}>
              <div className="flex items-center space-x-2 text-xs font-bold uppercase tracking-wider text-[#1B4498]">
                <span className="w-2.5 h-0.5 bg-[#1B4498]" aria-hidden="true"></span>
                <span>THÔNG TIN CẦN BIẾT</span>
              </div>
              <h2 className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-slate-900 tracking-tight leading-tight mt-2">
                Đúng thông tin.<br />
                Đúng thời điểm.
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed max-w-sm mt-3">
                Lối vào các thông báo chính thức, giúp bạn chủ động trong học tập và công việc.
              </p>
              <div className="flex items-center justify-between pt-2">
                <Link
                  className="inline-flex items-center min-h-[44px] text-sm font-semibold text-[#1B4498] hover:text-[#15367A] hover:underline group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded"
                  to="/tin-tuc"
                >
                  <span>Xem tất cả thông báo</span>
                  <ChevronRight className="w-4 h-4 ml-1 group-hover:translate-x-1 transition-transform" />
                </Link>
                <span className="sm:hidden text-[11px] font-semibold text-[#1B4498]">
                  Lướt ngang →
                </span>
              </div>
            </ScrollReveal>
          </div>

          {/* Right Quick Portal Links: Mobile thẻ trượt ngang snap-x, sm+/Desktop danh sách ngăn dòng */}
          <div className="lg:col-span-7">
            <ScrollReveal animation="fade-up" delay={150}>
              <div className="flex overflow-x-auto snap-x snap-mandatory gap-3 pb-2 -mx-4 px-4 scroll-px-4 no-scrollbar sm:mx-0 sm:px-0 sm:pb-0 sm:overflow-hidden sm:block sm:bg-white sm:rounded-2xl sm:shadow-sm sm:border sm:border-slate-200/90 sm:divide-y sm:divide-slate-100">
                {quickLinks.map((item, idx) => (
                  <Link
                    key={idx}
                    className="w-[78vw] max-w-[285px] shrink-0 snap-start sm:w-auto sm:max-w-none bg-white sm:bg-transparent rounded-2xl sm:rounded-none border border-slate-200/90 sm:border-0 shadow-sm sm:shadow-none p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-blue-50/50 transition-all duration-200 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-500"
                    to={item.link}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-5 min-w-0">
                      <span className={`inline-flex items-center justify-center text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-md border w-fit sm:w-24 shrink-0 ${item.tagStyle}`}>
                        {item.tag}
                      </span>
                      <span className="text-sm font-semibold text-slate-900 group-hover:text-[#1B4498] transition-colors leading-snug">
                        {item.title}
                      </span>
                    </div>
                    <div className="flex items-center justify-end sm:justify-center text-xs font-semibold text-[#1B4498] sm:text-slate-400">
                      <span className="sm:hidden mr-1">Truy cập</span>
                      <ArrowUpRight className="w-4 h-4 group-hover:text-[#1B4498] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform shrink-0" />
                    </div>
                  </Link>
                ))}
              </div>
            </ScrollReveal>
          </div>
        </div>
      </div>
    </section>
  );
}
