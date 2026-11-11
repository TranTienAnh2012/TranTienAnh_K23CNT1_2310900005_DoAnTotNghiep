import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';

export default function CampusLifeSection() {
  return (
    <section className="py-20 bg-white" data-purpose="campus-life" id="campus-life">
      <div className="max-w-7xl mx-auto px-4 sm:px-8">
        <div className="mb-12">
          <span className="text-[#f05a22] text-xs font-bold uppercase tracking-wider block mb-2">
            — THANH XUÂN CÓ BẠN, CÓ ĐẠI HỌC NGUYỄN TRÃI
          </span>
          <h2 className="text-3xl font-extrabold text-slate-900 tracking-tight">
            Hơn một giảng đường. Một phần tuổi trẻ.
          </h2>
          <p className="text-sm text-slate-600 mt-2 max-w-2xl leading-relaxed">
            Những người bạn cùng chí hướng, một hoạt động mới, một đam mê vừa tìm thấy. Trải nghiệm đại học được viết nên từ cả những điều ngoài trang sách.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Big Left Photo Card */}
          <div className="lg:col-span-7 flex flex-col">
            <div className="relative rounded-2xl overflow-hidden shadow-sm h-72 sm:h-96 w-full">
              <img
                alt="Sinh viên hòa mình trong các hoạt động phong trào"
                className="w-full h-full object-cover"
                src="https://lh3.googleusercontent.com/aida-public/AB6AXuDQaJjALQG2JQJxREf5xG_xQ4G1kkmKjC9RkrcarOeBmFdlXFnVaixTXv6lsLGnFQfeV-gAhFGjAFEukn8U0p9NxqAaAc-t99SKUCqYUCqwHqjN8m-x_JpCB7PuFliXtL601LdqB7TR-Y6Dr1TPhDPXH1UHgNRcSjZ6SUxuxWUkJqkjHBNELyuIRwGy3xeP64XFodP-uvbO_7RYwgpWU5GRF8Iaz3tqlkHIyUzTBV_L"
              />
            </div>
            <div className="p-6 bg-slate-50 rounded-2xl border border-slate-100 mt-4 flex justify-between items-center">
              <div>
                <Link className="text-base font-bold text-slate-900 hover:text-[#f05a22] transition-colors flex items-center gap-1" to="/doi-song-sinh-vien">
                  <span>Tìm thấy cộng đồng của riêng bạn</span>
                  <span className="text-[#f05a22] text-xs font-semibold">— ĐẠI HỌC NGUYỄN TRÃI</span>
                </Link>
                <p className="text-xs text-slate-500 mt-1">
                  Hơn 30 câu lạc bộ học thuật, hoạt động tình nguyện và những kết nối đáng nhớ.
                </p>
              </div>
            </div>
          </div>

          {/* Right Side Photos & Banner */}
          <div className="lg:col-span-5 flex flex-col justify-between space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <div className="rounded-xl overflow-hidden h-40">
                  <img
                    alt="CLB Sinh viên"
                    className="w-full h-full object-cover"
                    src="https://lh3.googleusercontent.com/aida-public/AB6AXuB1uz3al6g0i2Z6YtTv03ustjYewl3Xgu4mGAmygYyCw3nckJ_PL9R0ZdZvoKnDTIlop24z32zfnUTT3d6th9jz-8jeJrD3yQ4IvcJWEzMZ_wSOuyHdUodtA4MStwCObX_t9sN43_2zygZYweb2VtqRwVbRLAlgo_ecobC7DwvCWSxS5JZg9D8Cvn0z095fS_bHtmh7-PE1BakKOfT5yyowR5UzjNaypKbpHwwOm3oe"
                  />
                </div>
                <p className="text-xs font-bold text-slate-800 mt-2">Năng lượng từ đam mê</p>
              </div>
              <div>
                <div className="rounded-xl overflow-hidden h-40">
                  <img
                    alt="Không gian thư viện"
                    className="w-full h-full object-cover"
                    src="https://lh3.googleusercontent.com/aida-public/AB6AXuAobQArH_a4cGPbrqfQzrEP93ttvYdZ-YRu19fLwck1KXV5ZZzmbwAE7CQeudWmB36184uW9LtJefyP8GNRCqufU_xYwdg2GKpvEjK4H_MumvLQZ0IYZi-F1RbA97BNH-sVbHtJtnSj2NnuiRQpYkEHFf87bWb5G9K1NmrTlPa-SIXPmFSzzAbmztNHmv60VotuhNy7EjZMNk5rfTMkX1S35RVZ1IcUUkr94q_3Rhwm"
                  />
                </div>
                <p className="text-xs font-bold text-slate-800 mt-2">Một góc để tập trung</p>
              </div>
            </div>

            <div className="bg-orange-50 border border-orange-200/60 p-6 rounded-2xl flex flex-col justify-between">
              <h4 className="text-base font-bold text-[#0b2046] mb-2">
                Đến để học. Ở lại trong những kỷ niệm.
              </h4>
              <Link className="inline-flex items-center text-xs font-bold text-[#f05a22] hover:underline" to="/doi-song-sinh-vien">
                <span>Khám phá đời sống sinh viên</span>
                <ArrowRight className="w-4 h-4 ml-1" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

