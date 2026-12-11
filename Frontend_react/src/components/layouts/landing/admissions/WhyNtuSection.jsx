import React from 'react';
import { BookOpen, Sparkles, Award } from 'lucide-react';
import ScrollReveal from '../../../common/ScrollReveal';

export default function WhyNtuSection() {
  const cards = [
    {
      icon: BookOpen,
      iconColor: 'bg-blue-100 text-[#1B4498]',
      title: 'Học bằng khám phá',
      desc: 'Đặt câu hỏi, kết nối kiến thức và phát triển tư duy độc lập thông qua mô hình ứng dụng thực hành 70%.'
    },
    {
      icon: Sparkles,
      iconColor: 'bg-sky-100 text-sky-700',
      title: 'Hiểu từ trải nghiệm',
      desc: 'Tham gia trực tiếp các dự án công nghệ, chuyển đổi số SmartEdu và làm việc cùng chuyên gia ngay từ năm 2.'
    },
    {
      icon: Award,
      iconColor: 'bg-orange-50 text-[#E85A2A]',
      title: 'Lớn lên cùng cộng đồng',
      desc: 'Mạng lưới hơn 500+ doanh nghiệp liên kết tại Việt Nam, Nhật Bản, Hàn Quốc bảo đảm cơ hội việc làm sau tốt nghiệp.'
    }
  ];

  return (
    <section className="py-12 md:py-20 bg-white overflow-x-clip" data-purpose="values-section" id="vi-sao-ntu">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-start mb-4 md:mb-8">
          <div className="lg:col-span-4">
            <ScrollReveal animation="fade-up" delay={50}>
              <span className="text-[#1B4498] text-xs font-bold uppercase tracking-wider block mb-2">
                — VÌ SAO CHỌN ĐẠI HỌC NGUYỄN TRÃI?
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight leading-snug">
                Không chỉ chọn trường.<br />Chọn cách bạn trưởng thành.
              </h2>
              <div className="flex md:hidden items-center justify-between mt-4">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  3 Giá trị cốt lõi
                </span>
                <span className="text-[11px] font-semibold text-[#1B4498]">
                  Lướt ngang →
                </span>
              </div>
            </ScrollReveal>
          </div>

          <div className="lg:col-span-8 flex overflow-x-auto snap-x snap-mandatory gap-4 pb-2 -mx-4 px-4 scroll-px-4 no-scrollbar md:mx-0 md:px-0 md:pb-0 md:overflow-visible md:grid md:grid-cols-2 lg:grid-cols-3 md:gap-5 lg:gap-6 md:pt-2">
            {cards.map((item, idx) => {
              const Icon = item.icon;
              return (
                <ScrollReveal
                  key={idx}
                  animation="fade-up"
                  staggerIndex={idx + 1}
                  className={`w-[80vw] max-w-[300px] shrink-0 snap-start md:w-auto md:max-w-none ${idx === 2 ? 'md:col-span-2 lg:col-span-1' : ''}`}
                >
                  <div className="group human-card p-5 sm:p-6 rounded-2xl bg-slate-50 border border-slate-200/80 hover:border-[#1B4498]/50 hover:bg-white transition-all h-full shadow-sm md:shadow-none">
                    <div className={`w-11 h-11 sm:w-12 sm:h-12 rounded-xl ${item.iconColor} flex items-center justify-center mb-4 sm:mb-5 group-hover:scale-110 transition-transform shadow-sm`}>
                      <Icon className="w-5 h-5 sm:w-6 sm:h-6" />
                    </div>
                    <h3 className="text-base sm:text-lg font-bold text-slate-900 mb-2">{item.title}</h3>
                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                      {item.desc}
                    </p>
                  </div>
                </ScrollReveal>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
