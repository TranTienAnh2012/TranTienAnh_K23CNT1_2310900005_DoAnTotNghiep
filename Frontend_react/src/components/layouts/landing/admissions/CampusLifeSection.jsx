import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import ScrollReveal from '../../../common/ScrollReveal';

export default function CampusLifeSection() {
  return (
    <section className="py-12 md:py-20 bg-white" data-purpose="campus-life" id="campus-life">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <ScrollReveal animation="fade-up" delay={50}>
          <div className="mb-8 sm:mb-12">
            <span className="text-[#1B4498] text-xs font-bold uppercase tracking-wider block mb-2">
              — THANH XUÂN CÓ BẠN, CÓ ĐẠI HỌC NGUYỄN TRÃI
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              Hơn một giảng đường. Một phần tuổi trẻ.
            </h2>
            <p className="text-sm text-slate-600 mt-2 max-w-2xl leading-relaxed">
              Những người bạn cùng chí hướng, một hoạt động mới, một đam mê vừa tìm thấy. Trải nghiệm đại học được viết nên từ cả những điều ngoài trang sách.
            </p>
          </div>
        </ScrollReveal>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
          {/* Big Left Photo Card */}
          <ScrollReveal animation="fade-up" delay={80} className="lg:col-span-7 flex flex-col">
            <div className="group h-full flex flex-col">
              <div className="relative rounded-2xl overflow-hidden shadow-sm h-60 sm:h-80 lg:h-96 w-full bg-slate-100">
                <img
                  alt="Sinh viên hòa mình trong các hoạt động phong trào"
                  loading="lazy"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700 ease-out"
                  src="/images/landing/campus-life.jpg"
                />
              </div>
              <div className="human-card p-5 sm:p-6 bg-slate-50 rounded-2xl border border-slate-200/80 mt-4 flex justify-between items-center shadow-sm">
                <div>
                  <Link className="text-base font-bold text-slate-900 hover:text-[#1B4498] transition-colors flex flex-wrap items-center gap-x-1.5 gap-y-0.5" to="/doi-song-sinh-vien">
                    <span>Tìm thấy cộng đồng của riêng bạn</span>
                    <span className="text-[#1B4498] text-xs font-semibold">— ĐẠI HỌC NGUYỄN TRÃI</span>
                  </Link>
                  <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                    Hơn 30 câu lạc bộ học thuật, hoạt động tình nguyện và những kết nối đáng nhớ.
                  </p>
                </div>
              </div>
            </div>
          </ScrollReveal>

          {/* Right Side Photos & Banner (Mobile đặt 2 ảnh song song gọn đẹp) */}
          <div className="lg:col-span-5 flex flex-col justify-between space-y-4">
            <div className="grid grid-cols-2 gap-3 sm:gap-4">
              <ScrollReveal animation="fade-up" staggerIndex={1}>
                <div className="group">
                  <div className="rounded-2xl overflow-hidden h-36 sm:h-40 shadow-sm bg-slate-100">
                    <img
                      alt="CLB Sinh viên Đại học Nguyễn Trãi"
                      loading="lazy"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      src="/images/landing/news-admissions.jpg"
                    />
                  </div>
                  <p className="text-xs font-bold text-slate-800 mt-2">Năng lượng từ đam mê</p>
                </div>
              </ScrollReveal>

              <ScrollReveal animation="fade-up" staggerIndex={2}>
                <div className="group">
                  <div className="rounded-2xl overflow-hidden h-36 sm:h-40 shadow-sm bg-slate-100">
                    <img
                      alt="Không gian học thuật và thư viện Đại học Nguyễn Trãi"
                      loading="lazy"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      src="/images/landing/news-conference.jpg"
                    />
                  </div>
                  <p className="text-xs font-bold text-slate-800 mt-2">Một góc để tập trung</p>
                </div>
              </ScrollReveal>
            </div>

            <ScrollReveal animation="fade-up" delay={180}>
              <div className="human-card bg-blue-50/70 border border-blue-200/70 p-5 sm:p-6 rounded-2xl flex flex-col justify-between shadow-sm">
                <h4 className="text-base font-bold text-[#0b192e] mb-2">
                  Đến để học. Ở lại trong những kỷ niệm.
                </h4>
                <Link className="human-interactive inline-flex items-center min-h-[40px] text-xs font-bold text-[#1B4498] hover:underline" to="/doi-song-sinh-vien">
                  <span>Khám phá đời sống sinh viên</span>
                  <ArrowRight className="w-4 h-4 ml-1" />
                </Link>
              </div>
            </ScrollReveal>
          </div>
        </div>
      </div>
    </section>
  );
}
