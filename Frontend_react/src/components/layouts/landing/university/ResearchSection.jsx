import React from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, ArrowUpRight } from 'lucide-react';

export default function ResearchSection() {
  return (
    <section id="research" className="py-20 bg-[#0b192e] text-white relative">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Top Title and Description */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end mb-12">
          <div className="lg:col-span-7">
            <div className="flex items-center space-x-2 text-xs font-semibold uppercase tracking-wider text-orange-400 mb-2">
              <span className="w-2 h-0.5 bg-orange-400"></span>
              <span>NGHIÊN CỨU & ĐỔI MỚI SÁNG TẠO</span>
            </div>
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight leading-tight">
              Từ khám phá tri thức đến giá trị cho cộng đồng.
            </h2>
          </div>
          <div className="lg:col-span-5 space-y-4">
            <p className="text-gray-300 text-sm leading-relaxed">
              Kết nối tư duy khoa học với những vấn đề thực tiễn. Tìm hiểu hoạt động nghiên cứu, công bố khoa học và các cơ hội cùng phát triển tại Đại học Nguyễn Trãi.
            </p>
            <Link className="inline-flex items-center px-5 py-2.5 bg-white text-[#0b192e] hover:bg-gray-100 font-semibold text-xs rounded uppercase tracking-wider transition" to="/nghien-cuu">
              <span>Khám phá nghiên cứu</span>
              <ChevronRight className="w-3.5 h-3.5 ml-1.5" />
            </Link>
          </div>
        </div>

        {/* Lab Image + Research Pillars Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center pt-4">
          {/* Lab Image */}
          <div className="lg:col-span-6 rounded-xl overflow-hidden shadow-2xl bg-[#142744]">
            <img
              alt="Phòng Lab công nghệ cao Đại học Nguyễn Trãi"
              className="w-full h-80 sm:h-96 object-cover"
              src="https://lh3.googleusercontent.com/aida-public/AB6AXuDwd4AcZYF9sEllxWKdAZ9K_VYLDPUzyMWTgjd3eQd8GFPhxKP1RSzYTb6N1d36CJeE3R2N4DR093PUGnv5Phyvr-qKlZjDP2JKoPprT8z0sfdJYXje3jxVp-b5WEcTPQoiNG0Yw3KjSrmCcKSMFeVDSx0tB-4Val37VGSSPT80p42nyzHKWqT_2TwE6aVsfn72HqdSxh5-5rYMztcV6beBBqluyS6_9fTJ5EV7Wper"
            />
          </div>

          {/* 3 Research Pillars */}
          <div className="lg:col-span-6 space-y-6">
            <Link className="group block p-6 rounded-lg bg-[#142744]/70 border border-gray-700/60 hover:border-[#E85A2A] hover:bg-[#142744] transition" to="/nghien-cuu">
              <div className="flex items-start justify-between">
                <div>
                  <span className="text-xs font-bold text-orange-400">01</span>
                  <h4 className="text-lg font-bold text-white group-hover:text-[#E85A2A] transition-colors mt-1">
                    Nhóm nghiên cứu mạnh & Trọng điểm
                  </h4>
                  <p className="text-xs text-gray-400 mt-1">Con người, lĩnh vực và các hướng tiếp cận khoa học liên ngành</p>
                </div>
                <ArrowUpRight className="w-4 h-4 text-gray-400 group-hover:text-[#E85A2A]" />
              </div>
            </Link>

            <Link className="group block p-6 rounded-lg bg-[#142744]/70 border border-gray-700/60 hover:border-[#E85A2A] hover:bg-[#142744] transition" to="/nghien-cuu">
              <div className="flex items-start justify-between">
                <div>
                  <span className="text-xs font-bold text-orange-400">02</span>
                  <h4 className="text-lg font-bold text-white group-hover:text-[#E85A2A] transition-colors mt-1">
                    Công bố khoa học & Tạp chí Quốc tế
                  </h4>
                  <p className="text-xs text-gray-400 mt-1">Kết nối với nguồn tri thức học thuật uy tín trên thế giới (Scopus, WoS)</p>
                </div>
                <ArrowUpRight className="w-4 h-4 text-gray-400 group-hover:text-[#E85A2A]" />
              </div>
            </Link>

            <Link className="group block p-6 rounded-lg bg-[#142744]/70 border border-gray-700/60 hover:border-[#E85A2A] hover:bg-[#142744] transition" to="/nghien-cuu">
              <div className="flex items-start justify-between">
                <div>
                  <span className="text-xs font-bold text-orange-400">03</span>
                  <h4 className="text-lg font-bold text-white group-hover:text-[#E85A2A] transition-colors mt-1">
                    Chuyển giao công nghệ & Khởi nghiệp sáng tạo
                  </h4>
                  <p className="text-xs text-gray-400 mt-1">Từ ý tưởng tại giảng đường đến giải pháp thương mại hóa thực tế</p>
                </div>
                <ArrowUpRight className="w-4 h-4 text-gray-400 group-hover:text-[#E85A2A]" />
              </div>
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

