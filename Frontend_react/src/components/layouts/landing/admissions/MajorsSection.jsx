import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, ArrowRight } from 'lucide-react';
import ScrollReveal from '../../../common/ScrollReveal';

export default function MajorsSection() {
  const majorList = [
    {
      icon: '</>',
      bg: 'bg-blue-50 text-[#1B4498]',
      title: 'Công nghệ & Máy tính',
      desc: 'Trí tuệ nhân tạo (AI), Kỹ thuật phần mềm, An toàn thông tin, Thiết kế vi mạch bán dẫn.',
      majors: ['Công nghệ thông tin', 'Kỹ thuật phần mềm', 'Trí tuệ nhân tạo', 'Khoa học máy tính']
    },
    {
      icon: '⚙',
      bg: 'bg-sky-50 text-sky-700',
      title: 'Kỹ thuật & Công nghệ',
      desc: 'Cơ điện tử, Kỹ thuật ô tô điện, Điều khiển & Tự động hóa, Kỹ thuật xây dựng thông minh.',
      majors: ['Kỹ thuật Cơ điện tử', 'Kỹ thuật Ô tô', 'Tự động hóa', 'Kỹ thuật Xây dựng']
    },
    {
      icon: '✚',
      bg: 'bg-blue-50 text-blue-700',
      title: 'Khối ngành Sức khỏe',
      desc: 'Dược học, Điều dưỡng, Kỹ thuật xét nghiệm y học, Quản trị bệnh viện.',
      majors: ['Dược học', 'Điều dưỡng', 'Kỹ thuật Xét nghiệm', 'Y tế công cộng']
    },
    {
      icon: '📊',
      bg: 'bg-slate-100 text-slate-700',
      title: 'Kinh tế & Kinh doanh',
      desc: 'Quản trị kinh doanh, Marketing số, Logistics & Quản lý chuỗi cung ứng, Tài chính - Fintech.',
      majors: ['Quản trị kinh doanh', 'Marketing số', 'Logistics & Supply Chain', 'Tài chính - Ngân hàng']
    },
    {
      icon: '🗣',
      bg: 'bg-sky-50 text-[#1B4498]',
      title: 'Ngôn ngữ & Xã hội',
      desc: 'Ngôn ngữ Anh, Ngôn ngữ Nhật Bản, Ngôn ngữ Hàn Quốc, Truyền thông đa phương tiện & PR.',
      majors: ['Ngôn ngữ Anh', 'Ngôn ngữ Nhật', 'Ngôn ngữ Hàn', 'Truyền thông đa phương tiện']
    },
    {
      icon: '🏖',
      bg: 'bg-orange-50 text-[#E85A2A]',
      title: 'Du lịch & Dịch vụ Quốc tế',
      desc: 'Quản trị khách sạn, Quản trị dịch vụ du lịch & lữ hành, Quản trị sự kiện.',
      majors: ['Quản trị Khách sạn', 'Quản trị Du lịch & Lữ hành', 'Quản trị Sự kiện']
    }
  ];

  return (
    <section className="py-12 md:py-20 bg-slate-50 border-t border-slate-200/60 overflow-x-clip" data-purpose="study-fields" id="nganh-hoc">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <ScrollReveal animation="fade-up" delay={50}>
          <div className="flex flex-col md:flex-row md:items-end justify-between mb-8 sm:mb-12 gap-3">
            <div>
              <span className="text-[#1B4498] text-xs font-bold uppercase tracking-wider block mb-2">
                — BẮT ĐẦU TỪ ĐIỀU BẠN YÊU THÍCH
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                Bạn muốn tạo dấu ấn trong lĩnh vực nào?
              </h2>
            </div>
            <Link
              className="inline-flex items-center min-h-[40px] text-sm font-bold text-[#1B4498] hover:text-[#15367A] transition-colors shrink-0"
              to="/tuyensinh/xet-tuyen"
            >
              <span>Tra cứu chỉ tiêu &amp; tổ hợp môn</span>
              <ArrowUpRight className="w-4 h-4 ml-1.5" />
            </Link>
          </div>
        </ScrollReveal>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
          {/* Sticky left guidance column */}
          <ScrollReveal animation="fade-up" delay={80} className="lg:col-span-4 flex">
            <div className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col justify-between w-full">
              <div>
                <h3 className="text-xl sm:text-2xl font-bold text-slate-900 mb-3 sm:mb-4 leading-snug">
                  Đam mê là điểm bắt đầu. Hiểu mình là bước tiếp theo.
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed mb-6">
                  Hãy bắt đầu từ sở thích, thế mạnh và điều bạn muốn đóng góp. Đội ngũ tư vấn tuyển sinh NTU sẽ đồng hành cùng bạn tìm ra lộ trình nghề nghiệp chuẩn xác nhất.
                </p>
              </div>
              <div>
                <Link
                  className="human-interactive inline-flex items-center min-h-[40px] text-sm font-bold text-[#1B4498] hover:underline"
                  to="/tuyensinh/dang-ky"
                >
                  <span>Tôi cần tư vấn chọn ngành</span>
                  <ArrowRight className="w-4 h-4 ml-1" />
                </Link>
                <p className="mt-4 text-xs text-slate-500">
                  Chỉ tiêu tuyển sinh năm 2026 được phân bổ linh hoạt theo kết quả học bạ và thi THPT Quốc gia.
                </p>
              </div>
            </div>
          </ScrollReveal>

          {/* 6 Faculty Cards: Mobile kéo trượt ngang snap-x, sm+/Desktop lưới 2 cột */}
          <div className="lg:col-span-8">
            <div className="flex sm:hidden items-center justify-between mb-2.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                6 Khối ngành đào tạo
              </span>
              <span className="text-[11px] font-semibold text-[#1B4498]">
                Lướt ngang →
              </span>
            </div>
            <div className="flex overflow-x-auto snap-x snap-mandatory gap-3.5 pb-2 -mx-4 px-4 scroll-px-4 no-scrollbar sm:mx-0 sm:px-0 sm:pb-0 sm:overflow-visible sm:grid sm:grid-cols-2 sm:gap-4">
              {majorList.map((m, idx) => (
                <ScrollReveal
                  key={idx}
                  animation="fade-up"
                  staggerIndex={(idx % 4) + 1}
                  className="w-[82vw] max-w-[310px] shrink-0 snap-start sm:w-auto sm:max-w-none"
                >
                  <div
                    className="human-card group bg-white p-5 sm:p-6 rounded-2xl border border-slate-200/80 hover:border-[#1B4498]/50 transition-all flex flex-col justify-between h-full shadow-sm"
                  >
                    <div>
                      <div className="flex items-center justify-between mb-4">
                        <span className={`w-10 h-10 rounded-xl ${m.bg} flex items-center justify-center font-mono font-bold text-lg shadow-sm`}>
                          {m.icon}
                        </span>
                        <Link
                          to="/tuyensinh/nganh-hoc"
                          aria-label={`Xem chi tiết ${m.title}`}
                          className="w-9 h-9 inline-flex items-center justify-center rounded-lg text-slate-400 group-hover:text-[#1B4498] hover:bg-blue-50 transition-all"
                        >
                          ↗
                        </Link>
                      </div>
                      <h4 className="text-base sm:text-lg font-bold text-slate-900 group-hover:text-[#1B4498] transition-colors mb-2">
                        {m.title}
                      </h4>
                      <p className="text-xs text-slate-600 leading-relaxed mb-4">
                        {m.desc}
                      </p>
                    </div>
                    <div className="pt-3 border-t border-slate-100 flex flex-wrap gap-1.5">
                      {m.majors.map((tag, tIdx) => (
                        <span key={tIdx} className="text-[10px] bg-slate-50 text-slate-600 px-2.5 py-1 rounded-md font-medium border border-slate-100">
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>
                </ScrollReveal>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
