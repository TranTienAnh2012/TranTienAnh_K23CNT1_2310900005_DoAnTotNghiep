import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight } from 'lucide-react';

export default function AcademicsSection() {
  return (
    <section id="academics" className="py-20 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          {/* Left Feature Block with Image and Callout */}
          <div className="lg:col-span-5 relative flex flex-col justify-end overflow-hidden rounded-xl bg-gray-100 min-h-[380px] shadow-sm">
            <img
              alt="Giảng đường Đại học Nguyễn Trãi"
              className="absolute inset-0 w-full h-full object-cover"
              src="https://lh3.googleusercontent.com/aida-public/AB6AXuBd_38stVm9gWfamfbLVjX4usaYJH3zy1XZY9BiIvzDLalAL8b7RTI7_P2Lfp0UQmfPNMUXM-sSNFLSdlJFuhplUFNzS22MFUh9E5LWnXTSKpzSEcl5pkIjcw43YdGKSm1U8NCzNc_uK1S5SrffgesaltoduRZhr7Z1m80O_1G2Ku4VvXrcE6eB2YOShYjddo918bw-KH6NHAa56iZeVgoklowsQImJJoxIgFGIm5JY"
            />
            <div className="relative z-10 bg-[#E85A2A] p-8 text-white">
              <h3 className="text-xl sm:text-2xl font-bold leading-snug mb-3">
                Học để hiểu sâu. Trải nghiệm để vươn xa.
              </h3>
              <Link className="inline-flex items-center text-sm font-semibold underline underline-offset-4 hover:opacity-90" to="/dao-tao">
                <span>Khám phá chương trình đào tạo</span>
                <ArrowRight className="w-4 h-4 ml-1.5" />
              </Link>
            </div>
          </div>

          {/* Right Educational Programs */}
          <div className="lg:col-span-7 flex flex-col justify-center space-y-6">
            <div>
              <div className="flex items-center space-x-2 text-xs font-semibold uppercase tracking-wider text-[#E85A2A] mb-2">
                <span className="w-2 h-0.5 bg-[#E85A2A]"></span>
                <span>ĐÀO TẠO TẠI ĐẠI HỌC NGUYỄN TRÃI</span>
              </div>
              <h2 className="text-3xl sm:text-4xl font-extrabold text-gray-900 tracking-tight leading-tight">
                Kiến thức vững vàng. Tư duy không giới hạn.
              </h2>
              <p className="text-gray-600 text-sm mt-3 leading-relaxed">
                Khám phá chương trình học phù hợp với định hướng của bạn, từ nền tảng chuyên môn đến khả năng thích ứng trong một thế giới luôn thay đổi.
              </p>
            </div>

            {/* Academic Level Cards */}
            <div className="space-y-4 pt-4">
              <Link
                className="group p-5 border border-gray-200 rounded-lg flex items-center justify-between hover:border-[#E85A2A] hover:shadow-md transition"
                to="/dao-tao"
              >
                <div>
                  <h4 className="text-lg font-bold text-gray-900 group-hover:text-[#E85A2A] transition-colors">
                    Đào tạo đại học chính quy
                  </h4>
                  <p className="text-xs text-gray-500 mt-1">Khám phá các khối ngành Kỹ thuật, CNTT, Kinh tế, Ngôn ngữ, Du lịch</p>
                </div>
                <div className="p-2 rounded-full bg-gray-50 text-gray-400 group-hover:text-white group-hover:bg-[#E85A2A] transition">
                  <ArrowUpRight className="w-4 h-4" />
                </div>
              </Link>

              <Link
                className="group p-5 border border-gray-200 rounded-lg flex items-center justify-between hover:border-[#E85A2A] hover:shadow-md transition"
                to="/dao-tao"
              >
                <div>
                  <h4 className="text-lg font-bold text-gray-900 group-hover:text-[#E85A2A] transition-colors">
                    Đào tạo sau đại học & Thạc sĩ
                  </h4>
                  <p className="text-xs text-gray-500 mt-1">Phát triển chuyên môn sâu và năng lực nghiên cứu độc lập</p>
                </div>
                <div className="p-2 rounded-full bg-gray-50 text-gray-400 group-hover:text-white group-hover:bg-[#E85A2A] transition">
                  <ArrowUpRight className="w-4 h-4" />
                </div>
              </Link>

              <Link
                className="group p-5 border border-gray-200 rounded-lg flex items-center justify-between hover:border-[#E85A2A] hover:shadow-md transition"
                to="/dao-tao"
              >
                <div>
                  <h4 className="text-lg font-bold text-gray-900 group-hover:text-[#E85A2A] transition-colors">
                    Chương trình Quốc tế & Liên kết
                  </h4>
                  <p className="text-xs text-gray-500 mt-1">Trao đổi sinh viên, song bằng và các cơ hội bồi dưỡng kiến thức toàn cầu</p>
                </div>
                <div className="p-2 rounded-full bg-gray-50 text-gray-400 group-hover:text-white group-hover:bg-[#E85A2A] transition">
                  <ArrowUpRight className="w-4 h-4" />
                </div>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

