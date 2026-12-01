import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import ScrollReveal from '../../../common/ScrollReveal';

export default function AdmissionFaqSection() {
  const [openFaqIndex, setOpenFaqIndex] = useState(0);

  const faqList = [
    {
      q: 'Đại học Nguyễn Trãi có những phương thức xét tuyển nào?',
      a: 'Năm 2026, Trường Đại học Nguyễn Trãi áp dụng các phương thức xét tuyển linh hoạt: Xét kết quả học bạ THPT (điểm tổng kết cả năm lớp 12 hoặc điểm trung bình 3 học kỳ từ 18.0 điểm trở lên); Xét kết quả thi tốt nghiệp THPT năm 2026; Xét tuyển thẳng và ưu tiên xét tuyển theo quy chế của Bộ GD&ĐT và Đề án riêng của Nhà trường.'
    },
    {
      q: 'Làm sao để chọn ngành phù hợp với bản thân?',
      a: 'Bạn hãy bắt đầu từ sở thích, tính cách và năng khiếu của mình kết hợp với xu hướng phát triển nghề nghiệp trong 4-5 năm tới. Đội ngũ chuyên gia tư vấn hướng nghiệp của NTU luôn sẵn sàng làm bài test trắc nghiệm tính cách (Holland/MBTI) và trao đổi trực tiếp 1-1 để định hướng cho bạn.'
    },
    {
      q: 'Tôi có thể tìm thông tin học phí ở đâu?',
      a: 'Thông tin học phí được công khai minh bạch trong Đề án tuyển sinh chính thức. Nhà trường cam kết lộ trình học phí ổn định, không phát sinh chi phí ẩn trong suốt khóa đào tạo.'
    },
    {
      q: 'Học bổng và hỗ trợ tài chính được công bố khi nào?',
      a: 'Quỹ học bổng "Khát vọng Thủ khoa" và các gói học bổng Tài năng, Doanh nghiệp (từ 50% đến 100% học phí toàn khóa) được công bố cùng đợt xét tuyển sớm và xét tuyển chính thức. Thí sinh có thể nộp hồ sơ xin học bổng ngay khi đăng ký xét tuyển.'
    },
    {
      q: 'Phụ huynh có thể đồng hành cùng con như thế nào?',
      a: 'Nhà trường luôn tổ chức các buổi "Open Day - Ngày hội trải nghiệm" dành riêng cho phụ huynh và học sinh tham quan giảng đường, phòng lab, ký túc xá và trực tiếp trò chuyện với Ban Giám hiệu, Trưởng khoa để hiểu rõ môi trường đào tạo.'
    },
    {
      q: 'Tôi muốn tìm hiểu trường trực tiếp thì làm thế nào?',
      a: 'Bạn và gia đình có thể đến trực tiếp Trung tâm Tuyển sinh & Truyền thông tại Cơ sở đào tạo của Trường Đại học Nguyễn Trãi (từ 8h00 - 17h30 các ngày trong tuần) hoặc đăng ký tour tham quan trường qua form đăng ký tư vấn.'
    }
  ];

  return (
    <section className="py-12 md:py-20 bg-white" data-purpose="faq-section" id="faq">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10">
          {/* Left Side */}
          <div className="lg:col-span-4">
            <ScrollReveal animation="fade-up" delay={50}>
              <span className="text-[#1B4498] text-xs font-bold uppercase tracking-wider block mb-2">
                — BẠN HỎI, ĐẠI HỌC NGUYỄN TRÃI ĐỒNG HÀNH
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight leading-snug mb-4">
                Những điều bạn đang băn khoăn.
              </h2>
              <p className="text-sm text-slate-600 mb-6 sm:mb-8 leading-relaxed">
                Chọn trường là một quyết định quan trọng. Hãy tìm hiểu kỹ và trao đổi cùng gia đình trước khi bắt đầu.
              </p>
              
              <div className="human-card p-5 sm:p-6 bg-blue-50/50 border border-blue-100 rounded-2xl shadow-sm">
                <h4 className="text-sm font-bold text-slate-900 mb-1">Chủ động kế hoạch tài chính</h4>
                <p className="text-xs text-slate-600 mb-3 leading-relaxed">
                  Tìm hiểu học phí, học bổng và chính sách hỗ trợ theo thông báo áp dụng cho khóa tuyển sinh 2026.
                </p>
                <Link className="human-interactive inline-flex items-center min-h-[40px] text-xs font-bold text-[#1B4498] hover:underline" to="/tuyensinh/hoc-phi">
                  <span>Xem chính sách học phí &amp; học bổng</span>
                  <ArrowUpRight className="w-3.5 h-3.5 ml-1" />
                </Link>
              </div>
            </ScrollReveal>
          </div>

          {/* Right Accordion List */}
          <div className="lg:col-span-8 space-y-3.5">
            {faqList.map((faq, index) => {
              const isOpen = openFaqIndex === index;
              return (
                <ScrollReveal key={index} animation="fade-up" staggerIndex={(index % 4) + 1}>
                  <div
                    className={`border rounded-2xl bg-white transition-all duration-200 ${
                      isOpen ? 'border-[#1B4498]/60 shadow-md ring-2 ring-[#1B4498]/10' : 'border-slate-200 hover:border-blue-300 shadow-sm'
                    }`}
                  >
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => setOpenFaqIndex(isOpen ? -1 : index)}
                      className="w-full text-left flex justify-between items-center gap-4 p-4 sm:p-5 min-h-[56px] cursor-pointer rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B4498]"
                    >
                      <span className={`text-sm sm:text-base font-bold ${isOpen ? 'text-[#1B4498]' : 'text-slate-900'}`}>
                        {faq.q}
                      </span>
                      <span
                        aria-hidden="true"
                        className={`w-7 h-7 rounded-full flex items-center justify-center text-base font-bold leading-none shrink-0 transition-all duration-200 ${
                          isOpen ? 'bg-blue-50 text-[#1B4498]' : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {isOpen ? '−' : '+'}
                      </span>
                    </button>

                    {isOpen && (
                      <div className="px-4 sm:px-5 pb-5 text-xs sm:text-sm text-slate-600 leading-relaxed animate-fade-in">
                        <div className="border-t border-slate-100 pt-3">
                          <p>{faq.a}</p>
                          <Link
                            to="/tuyensinh/dang-ky"
                            className="human-interactive inline-flex items-center min-h-[40px] text-xs font-bold text-[#1B4498] mt-2 hover:underline"
                          >
                            <span>Đặt câu hỏi trực tiếp cho ban tuyển sinh</span>
                            <ArrowUpRight className="w-3.5 h-3.5 ml-1" />
                          </Link>
                        </div>
                      </div>
                    )}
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
