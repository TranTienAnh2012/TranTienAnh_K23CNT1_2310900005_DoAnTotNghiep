import React from 'react';
import { BookOpen, Sparkles, Award } from 'lucide-react';

export default function WhyNtuSection() {
  return (
    <section className="py-20 bg-white" data-purpose="values-section" id="vi-sao-ntu">
      <div className="max-w-7xl mx-auto px-4 sm:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start mb-12">
          <div className="lg:col-span-4">
            <span className="text-[#f05a22] text-xs font-bold uppercase tracking-wider block mb-2">
              — VÌ SAO CHỌN ĐẠI HỌC NGUYỄN TRÃI?
            </span>
            <h2 className="text-3xl font-extrabold text-slate-900 tracking-tight leading-snug">
              Không chỉ chọn trường.<br />Chọn cách bạn trưởng thành.
            </h2>
          </div>

          <div className="lg:col-span-8 grid grid-cols-1 md:grid-cols-3 gap-6 pt-2">
            {/* Card 1 */}
            <div className="p-6 rounded-xl bg-slate-50 border border-slate-100 hover:border-[#f05a22]/40 hover:shadow-lg transition-all group">
              <div className="w-12 h-12 rounded-lg bg-orange-100 text-[#f05a22] flex items-center justify-center mb-5 group-hover:scale-110 transition-transform">
                <BookOpen className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 mb-2">Học bằng khám phá</h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Đặt câu hỏi, kết nối kiến thức và phát triển tư duy độc lập thông qua mô hình ứng dụng thực hành 70%.
              </p>
            </div>

            {/* Card 2 */}
            <div className="p-6 rounded-xl bg-slate-50 border border-slate-100 hover:border-[#f05a22]/40 hover:shadow-lg transition-all group">
              <div className="w-12 h-12 rounded-lg bg-blue-100 text-[#0b2046] flex items-center justify-center mb-5 group-hover:scale-110 transition-transform">
                <Sparkles className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 mb-2">Hiểu từ trải nghiệm</h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Tham gia trực tiếp các dự án công nghệ, chuyển đổi số SmartEdu và làm việc cùng chuyên gia ngay từ năm 2.
              </p>
            </div>

            {/* Card 3 */}
            <div className="p-6 rounded-xl bg-slate-50 border border-slate-100 hover:border-[#f05a22]/40 hover:shadow-lg transition-all group">
              <div className="w-12 h-12 rounded-lg bg-amber-100 text-amber-600 flex items-center justify-center mb-5 group-hover:scale-110 transition-transform">
                <Award className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 mb-2">Lớn lên cùng cộng đồng</h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Mạng lưới hơn 500+ doanh nghiệp liên kết tại Việt Nam, Nhật Bản, Hàn Quốc bảo đảm cơ hội việc làm sau tốt nghiệp.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

