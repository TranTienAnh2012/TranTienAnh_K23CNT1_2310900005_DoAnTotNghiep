import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, CheckCircle2 } from 'lucide-react';
import ScrollReveal from '../../../common/ScrollReveal';

export default function AdmissionMethodsSection() {
  const steps = [
    {
      num: '01',
      title: 'Tìm hiểu & Lựa chọn ngành',
      desc: 'Khám phá 25+ ngành đào tạo đại học chính quy, chỉ tiêu và các tổ hợp môn xét tuyển.'
    },
    {
      num: '02',
      title: 'Chuẩn bị hồ sơ xét tuyển',
      desc: 'Bản photo công chứng học bạ THPT, căn cước công dân và các chứng chỉ ưu tiên (IELTS, giải HSG).'
    },
    {
      num: '03',
      title: 'Đăng ký xét tuyển trực tuyến',
      desc: 'Đăng ký xét tuyển sớm qua cổng online hoặc nộp hồ sơ trực tiếp tại Văn phòng tuyển sinh.'
    },
    {
      num: '04',
      title: 'Nhận kết quả & Nhập học',
      desc: 'Tra cứu kết quả xét tuyển, xác nhận nhập học trên cổng Bộ GD&ĐT và làm thủ tục nhập học tại NTU.'
    }
  ];

  const methods = [
    {
      code: 'PT 1',
      title: 'Xét học bạ THPT (Xét tuyển sớm)',
      desc: 'Xét tổng điểm trung bình 3 học kỳ (kỳ 1, kỳ 2 lớp 11 và kỳ 1 lớp 12) hoặc tổng điểm trung bình cả năm lớp 12 từ 18.0 điểm trở lên.'
    },
    {
      code: 'PT 2',
      title: 'Xét kết quả thi tốt nghiệp THPT 2026',
      desc: 'Căn cứ vào tổng điểm 3 môn thi tốt nghiệp theo tổ hợp môn xét tuyển đạt ngưỡng bảo đảm chất lượng đầu vào của Bộ GD&ĐT.'
    },
    {
      code: 'PT 3',
      title: 'Xét tuyển thẳng & Ưu tiên xét tuyển',
      desc: 'Theo quy chế của Bộ GD&ĐT và Đề án riêng của Nhà trường: Thí sinh đạt giải HSG quốc gia, quốc tế hoặc có chứng chỉ IELTS từ 5.5+.'
    },
    {
      code: 'PT 4',
      title: 'Xét kết quả thi ĐGNL & ĐGTD 2026',
      desc: 'Sử dụng điểm thi Đánh giá năng lực của ĐHQGHN, ĐHQG TP.HCM hoặc bài thi Đánh giá tư duy của ĐH Bách Khoa Hà Nội.'
    }
  ];

  return (
    <section className="py-12 md:py-20 bg-slate-50 border-t border-slate-200/70 overflow-x-clip" data-purpose="admission-process" id="xet-tuyen">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <ScrollReveal animation="fade-up" delay={50}>
          <div className="flex flex-col md:flex-row md:items-end justify-between mb-6 sm:mb-12 gap-3">
            <div>
              <span className="text-[#1B4498] text-xs font-bold uppercase tracking-wider block mb-2">
                — PHƯƠNG THỨC XÉT TUYỂN 2026
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                4 Phương thức xét tuyển linh hoạt, cơ hội đỗ cao
              </h2>
            </div>
            <div className="flex items-center justify-between w-full md:w-auto gap-3">
              <Link
                className="inline-flex items-center min-h-[40px] text-xs font-bold text-[#1B4498] hover:text-[#15367A] transition-colors shrink-0"
                to="/tuyensinh/dang-ky"
              >
                <span>Nộp hồ sơ xét tuyển online</span>
                <ArrowUpRight className="w-3.5 h-3.5 ml-1" />
              </Link>
              <span className="md:hidden text-[11px] font-semibold text-[#1B4498]">
                Lướt ngang →
              </span>
            </div>
          </div>
        </ScrollReveal>

        {/* 4 Methods: Mobile trượt ngang snap-x, md+/Desktop lưới 2 cột */}
        <div className="flex overflow-x-auto snap-x snap-mandatory gap-4 pb-2 -mx-4 px-4 scroll-px-4 no-scrollbar md:mx-0 md:px-0 md:pb-0 md:overflow-visible md:grid md:grid-cols-2 md:gap-5 lg:gap-6 mb-10 md:mb-16">
          {methods.map((m, idx) => (
            <ScrollReveal
              key={idx}
              animation="fade-up"
              staggerIndex={idx + 1}
              className="w-[82vw] max-w-[315px] shrink-0 snap-start md:w-auto md:max-w-none"
            >
              <div className="human-card p-5 sm:p-6 rounded-2xl bg-white border border-slate-200/80 shadow-sm hover:border-[#1B4498] transition-all h-full">
                <span className="inline-block px-2.5 py-1 rounded-md bg-blue-50 text-[#1B4498] border border-blue-100 font-mono font-bold text-xs mb-3">
                  {m.code}
                </span>
                <h3 className="text-base sm:text-lg font-bold text-slate-900 mb-2">{m.title}</h3>
                <p className="text-xs text-slate-600 leading-relaxed">{m.desc}</p>
              </div>
            </ScrollReveal>
          ))}
        </div>

        {/* 4 Steps Flow: Mobile trượt ngang theo trình tự bước 01 -> 04 */}
        <div className="mb-8">
          <ScrollReveal animation="fade-up" delay={80}>
            <div className="flex items-end justify-between gap-3 mb-4 sm:mb-6">
              <h3 className="text-lg sm:text-xl font-bold text-slate-900 leading-snug">
                Hành trình 4 bước đơn giản để trở thành tân sinh viên NTU
              </h3>
              <span className="sm:hidden text-[11px] font-semibold text-[#1B4498] whitespace-nowrap shrink-0">
                Lướt ngang →
              </span>
            </div>
          </ScrollReveal>
          <div className="flex overflow-x-auto snap-x snap-mandatory gap-3.5 pb-2 -mx-4 px-4 scroll-px-4 no-scrollbar sm:mx-0 sm:px-0 sm:pb-0 sm:overflow-visible sm:grid sm:grid-cols-2 lg:grid-cols-4 sm:gap-5 lg:gap-6">
            {steps.map((st, idx) => (
              <ScrollReveal
                key={idx}
                animation="fade-up"
                staggerIndex={idx + 1}
                className="w-[76vw] max-w-[275px] shrink-0 snap-start sm:w-auto sm:max-w-none"
              >
                <div className="human-card bg-white p-5 sm:p-6 rounded-2xl border border-slate-200/80 shadow-sm hover:border-[#1B4498]/60 transition-all h-full">
                  <span className="inline-block px-2.5 py-1 rounded-md bg-blue-50 text-[#1B4498] border border-blue-100 font-mono font-bold text-xs mb-3.5 sm:mb-4">
                    {st.num}
                  </span>
                  <h4 className="text-base font-bold text-slate-900 mb-2">{st.title}</h4>
                  <p className="text-xs text-slate-600 leading-relaxed">{st.desc}</p>
                </div>
              </ScrollReveal>
            ))}
          </div>
        </div>

        {/* Notification Box */}
        <ScrollReveal animation="fade-up" delay={120}>
          <div className="bg-blue-50/70 border border-blue-200 rounded-xl p-4 flex items-start sm:items-center gap-3 text-xs text-slate-700 shadow-sm">
            <CheckCircle2 className="w-4 h-4 text-[#1B4498] shrink-0 mt-0.5 sm:mt-0" />
            <span>
              Đợt xét tuyển sớm học bạ đợt 1 đang mở. Thí sinh đăng ký sớm để giữ chỉ tiêu ngành học yêu thích và cơ hội nhận học bổng 50-100% học phí.
            </span>
          </div>
        </ScrollReveal>
      </div>
    </section>
  );
}
