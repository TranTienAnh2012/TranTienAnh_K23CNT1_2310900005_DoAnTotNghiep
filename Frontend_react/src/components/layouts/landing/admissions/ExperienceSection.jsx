import React from 'react';
import { Link } from 'react-router-dom';
import ScrollReveal from '../../../common/ScrollReveal';

export default function ExperienceSection() {
  const experiences = [
    {
      num: '01',
      title: 'Kết nối kiến thức với thực hành',
      desc: 'Hệ thống phòng lab thông minh, trung tâm đổi mới sáng tạo và xưởng thực hành công nghệ hiện đại.'
    },
    {
      num: '02',
      title: 'Nuôi dưỡng tinh thần nghiên cứu & Khởi nghiệp',
      desc: 'Khám phá cách đặt câu hỏi, giải quyết bài toán của doanh nghiệp và tham gia các cuộc thi khởi nghiệp sinh viên toàn quốc.'
    },
    {
      num: '03',
      title: 'Chuẩn bị cho hành trình nghề nghiệp toàn cầu',
      desc: 'Chương trình thực tập có lương (Co-op/Internship) tại các tập đoàn đối tác Nhật Bản, Hàn Quốc và doanh nghiệp công nghệ cao.'
    }
  ];

  return (
    <section className="py-12 md:py-20 bg-[#0b192e] text-white relative overflow-hidden" data-purpose="learning-experience" id="trai-nghiem">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          {/* Visual Column */}
          <div className="lg:col-span-6 relative">
            <ScrollReveal animation="fade-up" delay={80}>
              <div className="rounded-2xl overflow-hidden shadow-2xl border border-white/10 relative group">
                <img
                  alt="Sinh viên làm việc nhóm trong phòng thí nghiệm Đại học Nguyễn Trãi"
                  loading="lazy"
                  className="w-full h-[280px] sm:h-[360px] lg:h-[400px] object-cover group-hover:scale-105 transition-transform duration-700 ease-out"
                  src="/images/landing/research-lab.jpg"
                />
                <div className="absolute bottom-3 left-3 right-3 sm:right-auto sm:max-w-[260px] bg-white/95 backdrop-blur-sm px-4 py-3.5 rounded-xl shadow-xl text-slate-800 border border-slate-200/80">
                  <span className="text-[10px] uppercase font-bold text-[#1B4498] tracking-wider block">
                    HỌC TỪ NHỮNG ĐIỀU THẬT
                  </span>
                  <p className="text-xs sm:text-sm font-bold mt-0.5 text-slate-900">
                    Ý tưởng bắt đầu từ một câu hỏi.
                  </p>
                </div>
              </div>
            </ScrollReveal>
          </div>

          {/* Content Column */}
          <div className="lg:col-span-6">
            <ScrollReveal animation="fade-up" delay={120}>
              <span className="text-sky-300 text-xs font-bold uppercase tracking-wider block mb-2">
                — TRẢI NGHIỆM HỌC TẬP
              </span>
              <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight mb-4 leading-tight">
                Không chỉ nghe giảng.<br />Hãy thử, làm và khám phá.
              </h2>
              <p className="text-slate-300 text-sm leading-relaxed mb-6 sm:mb-8">
                Đại học là nơi bạn rèn cách suy nghĩ, đặt vấn đề và cùng tác chiến. Khám phá các hình thức học tập và trải nghiệm phong phú của sinh viên Đại học Nguyễn Trãi.
              </p>
            </ScrollReveal>

            <div className="space-y-4 sm:space-y-6">
              {experiences.map((item, idx) => (
                <ScrollReveal key={idx} animation="fade-up" staggerIndex={idx + 1}>
                  <div className="flex items-start gap-4 p-3 rounded-xl hover:bg-white/[0.04] transition-colors">
                    <span className="text-sky-300 font-mono font-bold text-lg pt-0.5 shrink-0">{item.num}</span>
                    <div>
                      <h4 className="text-base font-bold text-white mb-1">{item.title}</h4>
                      <p className="text-xs text-slate-300 leading-relaxed">{item.desc}</p>
                    </div>
                  </div>
                </ScrollReveal>
              ))}
            </div>

            <ScrollReveal animation="fade-up" delay={250}>
              <div className="mt-6 sm:mt-8 pt-5 sm:pt-6 border-t border-white/15">
                <Link
                  to="/tuyensinh/trai-nghiem"
                  className="human-interactive inline-flex items-center min-h-[44px] gap-2 text-sm font-bold text-sky-300 hover:text-white transition-colors"
                >
                  <span>Xem chi tiết môi trường học tập</span>
                  <span>→</span>
                </Link>
              </div>
            </ScrollReveal>
          </div>
        </div>
      </div>
    </section>
  );
}
