import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, CheckCircle2 } from 'lucide-react';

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
    <section className="py-20 bg-slate-50 border-t border-slate-200/70" data-purpose="admission-process" id="xet-tuyen">
      <div className="max-w-7xl mx-auto px-4 sm:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-12">
          <div>
            <span className="text-[#f05a22] text-xs font-bold uppercase tracking-wider block mb-2">
              — PHƯƠNG THỨC XÉT TUYỂN 2026
            </span>
            <h2 className="text-3xl font-extrabold text-slate-900 tracking-tight">
              4 Phương thức xét tuyển linh hoạt, cơ hội đỗ cao
            </h2>
          </div>
          <Link
            className="mt-4 md:mt-0 inline-flex items-center text-xs font-bold text-[#0b2046] hover:text-[#f05a22] transition-colors"
            to="/tuyensinh/dang-ky"
          >
            <span>Nộp hồ sơ xét tuyển online</span>
            <ArrowUpRight className="w-3.5 h-3.5 ml-1" />
          </Link>
        </div>

        {/* 4 Methods Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-16">
          {methods.map((m, idx) => (
            <div key={idx} className="p-6 rounded-2xl bg-white border border-slate-200/80 shadow-sm hover:border-[#f05a22] transition">
              <span className="inline-block px-2.5 py-1 rounded bg-orange-100 text-[#f05a22] font-mono font-bold text-xs mb-3">
                {m.code}
              </span>
              <h3 className="text-lg font-bold text-slate-900 mb-2">{m.title}</h3>
              <p className="text-xs text-slate-600 leading-relaxed">{m.desc}</p>
            </div>
          ))}
        </div>

        {/* 4 Steps Flow */}
        <div className="mb-8">
          <h3 className="text-xl font-bold text-slate-900 mb-6">Hành trình 4 bước đơn giản để trở thành tân sinh viên NTU</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {steps.map((st, idx) => (
              <div key={idx} className="bg-white p-6 rounded-xl border border-slate-200/80 shadow-sm hover:border-[#f05a22]/50 hover:shadow-md transition-all">
                <span className="inline-block px-2 py-1 rounded bg-orange-100 text-[#f05a22] font-mono font-bold text-xs mb-4">
                  {st.num}
                </span>
                <h4 className="text-base font-bold text-slate-900 mb-2">{st.title}</h4>
                <p className="text-xs text-slate-600 leading-relaxed">{st.desc}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Notification Box */}
        <div className="bg-orange-50/60 border border-orange-200 rounded-lg p-4 flex items-center gap-3 text-xs text-slate-700">
          <CheckCircle2 className="w-4 h-4 text-[#f05a22] shrink-0" />
          <span>
            Đợt xét tuyển sớm học bạ đợt 1 đang mở. Thí sinh đăng ký sớm để giữ chỉ tiêu ngành học yêu thích và cơ hội nhận học bổng 50-100% học phí.
          </span>
        </div>
      </div>
    </section>
  );
}

