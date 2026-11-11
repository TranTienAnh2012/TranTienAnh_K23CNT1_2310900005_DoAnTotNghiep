import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, ArrowRight } from 'lucide-react';

export default function MajorsSection() {
  const majorList = [
    {
      icon: '</>',
      bg: 'bg-orange-50 text-[#f05a22]',
      title: 'Công nghệ & Máy tính',
      desc: 'Trí tuệ nhân tạo (AI), Kỹ thuật phần mềm, An toàn thông tin, Thiết kế vi mạch bán dẫn.',
      majors: ['Công nghệ thông tin', 'Kỹ thuật phần mềm', 'Trí tuệ nhân tạo', 'Khoa học máy tính']
    },
    {
      icon: '⚙',
      bg: 'bg-blue-50 text-[#0b2046]',
      title: 'Kỹ thuật & Công nghệ',
      desc: 'Cơ điện tử, Kỹ thuật ô tô điện, Điều khiển & Tự động hóa, Kỹ thuật xây dựng thông minh.',
      majors: ['Kỹ thuật Cơ điện tử', 'Kỹ thuật Ô tô', 'Tự động hóa', 'Kỹ thuật Xây dựng']
    },
    {
      icon: '✚',
      bg: 'bg-red-50 text-red-500',
      title: 'Khối ngành Sức khỏe',
      desc: 'Dược học, Điều dưỡng, Kỹ thuật xét nghiệm y học, Quản trị bệnh viện.',
      majors: ['Dược học', 'Điều dưỡng', 'Kỹ thuật Xét nghiệm', 'Y tế công cộng']
    },
    {
      icon: '📊',
      bg: 'bg-emerald-50 text-emerald-600',
      title: 'Kinh tế & Kinh doanh',
      desc: 'Quản trị kinh doanh, Marketing số, Logistics & Quản lý chuỗi cung ứng, Tài chính - Fintech.',
      majors: ['Quản trị kinh doanh', 'Marketing số', 'Logistics & Supply Chain', 'Tài chính - Ngân hàng']
    },
    {
      icon: '🗣',
      bg: 'bg-purple-50 text-purple-600',
      title: 'Ngôn ngữ & Xã hội',
      desc: 'Ngôn ngữ Anh, Ngôn ngữ Nhật Bản, Ngôn ngữ Hàn Quốc, Truyền thông đa phương tiện & PR.',
      majors: ['Ngôn ngữ Anh', 'Ngôn ngữ Nhật', 'Ngôn ngữ Hàn', 'Truyền thông đa phương tiện']
    },
    {
      icon: '🏖',
      bg: 'bg-amber-50 text-amber-600',
      title: 'Du lịch & Dịch vụ Quốc tế',
      desc: 'Quản trị khách sạn, Quản trị dịch vụ du lịch & lữ hành, Quản trị sự kiện.',
      majors: ['Quản trị Khách sạn', 'Quản trị Du lịch & Lữ hành', 'Quản trị Sự kiện']
    }
  ];

  return (
    <section className="py-20 bg-slate-50 border-t border-slate-200/60" data-purpose="study-fields" id="nganh-hoc">
      <div className="max-w-7xl mx-auto px-4 sm:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-12">
          <div>
            <span className="text-[#f05a22] text-xs font-bold uppercase tracking-wider block mb-2">
              — BẮT ĐẦU TỪ ĐIỀU BẠN YÊU THÍCH
            </span>
            <h2 className="text-3xl font-extrabold text-slate-900 tracking-tight">
              Bạn muốn tạo dấu ấn trong lĩnh vực nào?
            </h2>
          </div>
          <Link
            className="mt-4 md:mt-0 inline-flex items-center text-sm font-bold text-[#0b2046] hover:text-[#f05a22] transition-colors"
            to="/tuyensinh/xet-tuyen"
          >
            <span>Tra cứu chỉ tiêu & tổ hợp môn</span>
            <ArrowUpRight className="w-4 h-4 ml-1.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Sticky left guidance column */}
          <div className="lg:col-span-4 bg-white p-8 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col justify-between">
            <div>
              <h3 className="text-2xl font-bold text-slate-900 mb-4 leading-snug">
                Đam mê là điểm bắt đầu. Hiểu mình là bước tiếp theo.
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed mb-6">
                Hãy bắt đầu từ sở thích, thế mạnh và điều bạn muốn đóng góp. Đội ngũ tư vấn tuyển sinh NTU sẽ đồng hành cùng bạn tìm ra lộ trình nghề nghiệp chuẩn xác nhất.
              </p>
            </div>
            <div>
              <Link
                className="inline-flex items-center text-sm font-bold text-[#f05a22] hover:underline"
                to="/tuyensinh/dang-ky"
              >
                <span>Tôi cần tư vấn chọn ngành</span>
                <ArrowRight className="w-4 h-4 ml-1" />
              </Link>
              <p className="mt-4 text-xs text-slate-400">
                Chỉ tiêu tuyển sinh năm 2026 được phân bổ linh hoạt theo kết quả học bạ và thi THPT Quốc gia.
              </p>
            </div>
          </div>

          {/* 6 Faculty Cards Grid */}
          <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {majorList.map((m, idx) => (
              <div
                key={idx}
                className="group bg-white p-6 rounded-xl border border-slate-200/80 hover:border-[#f05a22] hover:shadow-md transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <span className={`w-10 h-10 rounded-lg ${m.bg} flex items-center justify-center font-mono font-bold text-lg`}>
                      {m.icon}
                    </span>
                    <Link to="/tuyensinh/nganh-hoc" className="text-slate-400 group-hover:text-[#f05a22] transition-colors">↗</Link>
                  </div>
                  <h4 className="text-lg font-bold text-slate-900 group-hover:text-[#f05a22] transition-colors mb-2">
                    {m.title}
                  </h4>
                  <p className="text-xs text-slate-500 leading-relaxed mb-4">
                    {m.desc}
                  </p>
                </div>
                <div className="pt-3 border-t border-slate-100 flex flex-wrap gap-1.5">
                  {m.majors.map((tag, tIdx) => (
                    <span key={tIdx} className="text-[10px] bg-slate-50 text-slate-600 px-2 py-0.5 rounded font-medium">
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

