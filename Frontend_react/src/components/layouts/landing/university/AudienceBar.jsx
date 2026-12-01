import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, GraduationCap, BookOpen, School, Briefcase } from 'lucide-react';
import ScrollReveal from '../../../common/ScrollReveal';

export default function AudienceBar() {
  const audiences = [
    {
      title: 'Tôi là thí sinh',
      desc: 'Ngành học & tuyển sinh 2026',
      link: '/tuyensinh',
      bgIcon: 'bg-blue-50 text-[#1B4498] border border-blue-100',
      icon: GraduationCap,
    },
    {
      title: 'Tôi là sinh viên',
      desc: 'Cổng dịch vụ & điểm danh Face AI',
      link: '/login/student',
      bgIcon: 'bg-sky-50 text-sky-700 border border-sky-100',
      icon: BookOpen,
    },
    {
      title: 'Tôi là giảng viên',
      desc: 'Lịch giảng dạy & nhập điểm học phần',
      link: '/login/teacher',
      bgIcon: 'bg-blue-50 text-blue-700 border border-blue-100',
      icon: School,
    },
    {
      title: 'Tôi là đối tác',
      desc: 'Hợp tác & kết nối doanh nghiệp',
      link: '/gioi-thieu',
      bgIcon: 'bg-slate-100 text-slate-700 border border-slate-200',
      icon: Briefcase,
    },
  ];

  return (
    <section className="border-b border-slate-200 bg-white shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
          {audiences.map((item, idx) => {
            const Icon = item.icon;
            const dividerClass = [
              'border-b border-slate-100 last:border-b-0',
              idx < 2 ? 'sm:border-b' : 'sm:border-b-0',
              idx % 2 === 0 ? 'sm:border-r sm:border-slate-100' : 'sm:border-r-0',
              'lg:border-b-0 lg:border-r lg:border-slate-100 lg:last:border-r-0',
            ].join(' ');
            return (
              <ScrollReveal
                key={idx}
                animation="fade-up"
                staggerIndex={idx + 1}
                className={`w-full ${dividerClass}`}
              >
                <Link
                  className="group py-5 sm:py-6 px-2 sm:px-5 flex items-start space-x-3.5 sm:space-x-4 hover:bg-blue-50/40 transition-all duration-200 h-full rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                  to={item.link}
                >
                  <div className={`p-2.5 rounded-xl ${item.bgIcon} group-hover:bg-[#1B4498] group-hover:text-white group-hover:border-[#1B4498] transition-colors duration-200 shrink-0`}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center text-sm font-bold text-slate-900 group-hover:text-[#1B4498] transition-colors">
                      <span>{item.title}</span>
                      <ArrowUpRight className="w-3.5 h-3.5 ml-1 text-slate-400 group-hover:text-[#1B4498] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                    </div>
                    <p className="text-xs text-slate-500 mt-1 leading-snug">{item.desc}</p>
                  </div>
                </Link>
              </ScrollReveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}
