import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';

export default function NewsSection() {
  const [activeNewsTab, setActiveNewsTab] = useState('featured');

  return (
    <section id="news" className="py-16 sm:py-20 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header with Category Tabs */}
        <div className="flex flex-col md:flex-row md:items-end justify-between border-b border-gray-200 pb-5 mb-10 gap-4">
          <div>
            <div className="flex items-center space-x-2 text-xs font-semibold uppercase tracking-wider text-[#E85A2A] mb-1">
              <span className="w-2 h-0.5 bg-[#E85A2A]"></span>
              <span>NHỊP SỐNG NGUYỄN TRÃI</span>
            </div>
            <h2 className="text-3xl font-extrabold text-gray-900 tracking-tight">Những câu chuyện đang mở ra</h2>
          </div>
          <div className="flex items-center gap-6">
            <nav className="flex space-x-6 text-sm overflow-x-auto pb-2 md:pb-0">
              <button
                type="button"
                onClick={() => setActiveNewsTab('featured')}
                className={`pb-1 whitespace-nowrap transition cursor-pointer font-bold ${activeNewsTab === 'featured'
                  ? 'text-[#E85A2A] border-b-2 border-[#E85A2A]'
                  : 'text-gray-500 hover:text-gray-900'
                  }`}
              >
                Nổi bật
              </button>
              <button
                type="button"
                onClick={() => setActiveNewsTab('academics')}
                className={`pb-1 whitespace-nowrap transition cursor-pointer font-bold ${activeNewsTab === 'academics'
                  ? 'text-[#E85A2A] border-b-2 border-[#E85A2A]'
                  : 'text-gray-500 hover:text-gray-900'
                  }`}
              >
                Đào tạo
              </button>
              <button
                type="button"
                onClick={() => setActiveNewsTab('research')}
                className={`pb-1 whitespace-nowrap transition cursor-pointer font-bold ${activeNewsTab === 'research'
                  ? 'text-[#E85A2A] border-b-2 border-[#E85A2A]'
                  : 'text-gray-500 hover:text-gray-900'
                  }`}
              >
                Khoa học công nghệ
              </button>
              <button
                type="button"
                onClick={() => setActiveNewsTab('activities')}
                className={`pb-1 whitespace-nowrap transition cursor-pointer font-bold ${activeNewsTab === 'activities'
                  ? 'text-[#E85A2A] border-b-2 border-[#E85A2A]'
                  : 'text-gray-500 hover:text-gray-900'
                  }`}
              >
                Hoạt động sinh viên
              </button>
              <button
                type="button"
                onClick={() => setActiveNewsTab('cooperation')}
                className={`pb-1 whitespace-nowrap transition cursor-pointer font-bold ${activeNewsTab === 'cooperation'
                  ? 'text-[#E85A2A] border-b-2 border-[#E85A2A]'
                  : 'text-gray-500 hover:text-gray-900'
                  }`}
              >
                Hợp tác
              </button>
            </nav>
            <Link className="text-xs font-semibold text-gray-500 hover:text-[#E85A2A] whitespace-nowrap inline-flex items-center" to="/tin-tuc">
              Tất cả tin tức ↗
            </Link>
          </div>
        </div>

        {/* Content Grid: 1 Featured Card (Left) + 3 List Cards (Right) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Main Featured Article */}
          <article className="lg:col-span-6 group cursor-pointer">
            <Link to="/tin-tuc" className="block">
              <div className="overflow-hidden rounded-lg mb-4 bg-gray-100 aspect-video sm:aspect-[16/10]">
                <img
                  alt="Sinh viên Nguyễn Trãi làm việc nhóm"
                  className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                  src="https://lh3.googleusercontent.com/aida-public/AB6AXuDqSghlx9AAKu3AHrXLQA0R9q3obn1PQPf8Ch26U0jeELDxEE7a3QX2Kk0b0gIKGC0eJXRk2LrJCS86pxz_05VNsJ-lDRF9UEMf_8i_4BlSNMUU1DLlvaCm2nLe_9lSPjBmcgV7YkS8nunyesOfHW12AjelqiTCvTjfJpd6VhPLFoDBJPby7Q7hnXAkez3WuDwenOpioeWd9U1_xbO4BqIdGLwWZP3WdNLK1HCUkUu5"
                />
              </div>
              <div className="space-y-2">
                <span className="text-xs font-bold uppercase tracking-wider text-[#E85A2A]">
                  GÓC NHÌN ĐẠI HỌC / HỌC TẬP & SÁNG TẠO
                </span>
                <h3 className="text-2xl font-bold text-gray-900 group-hover:text-[#E85A2A] transition-colors leading-snug">
                  Từ giảng đường đến những ý tưởng giải quyết bài toán thực tiễn
                </h3>
                <p className="text-sm text-gray-600 line-clamp-2 leading-relaxed">
                  Khám phá tinh thần học hỏi, tư duy liên ngành và hành trình biến kiến thức thành trải nghiệm của người học tại Đại học Nguyễn Trãi.
                </p>
                <span className="inline-flex items-center text-sm font-semibold text-[#E85A2A] pt-1 group-hover:underline">
                  Khám phá câu chuyện
                  <ChevronRight className="w-4 h-4 ml-1" />
                </span>
              </div>
            </Link>
          </article>

          {/* Secondary Right List Articles */}
          <div className="lg:col-span-6 space-y-6">
            {/* Secondary Item 1 */}
            <Link to="/tin-tuc" className="flex flex-col sm:flex-row gap-4 p-3 rounded-lg hover:bg-gray-50 transition group cursor-pointer border-b border-gray-100 sm:border-0 pb-6 sm:pb-3">
              <div className="sm:w-44 h-32 rounded-lg overflow-hidden shrink-0 bg-gray-100">
                <img
                  alt="Nghiên cứu khoa học"
                  className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                  src="https://lh3.googleusercontent.com/aida-public/AB6AXuDFg0xLlHXRVT4bTHJBnBirmnalgri_Z2rTiRkdYBQ7UkOXoQCGD_EhCCScjfrZq0qEyYqe4eggrWz6m321Uz5GVfXe3NLs-Ene7oUGe2i-uPxpHIk1VrVW4QcbK5114zS4ExqsdFF6mn60op9JHGgfmGaDSpwhYumV_kW251_n-uTmrwHQcFt8zTCKRTcb0G1LldS8Bv6Yd6M-tWF51WvBhUEyKFwrviUlL1zakcc4"
                />
              </div>
              <div className="flex flex-col justify-center">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#E85A2A]">NGHIÊN CỨU</span>
                <h4 className="text-base font-bold text-gray-900 group-hover:text-[#E85A2A] transition-colors leading-snug mt-1">
                  Khi câu hỏi hôm nay trở thành hướng nghiên cứu ngày mai
                </h4>
                <p className="text-xs text-gray-500 mt-2 line-clamp-2">
                  Tìm hiểu không gian nghiên cứu và tinh thần khám phá.
                </p>
              </div>
            </Link>

            {/* Secondary Item 2 */}
            <Link to="/tin-tuc" className="flex flex-col sm:flex-row gap-4 p-3 rounded-lg hover:bg-gray-50 transition group cursor-pointer border-b border-gray-100 sm:border-0 pb-6 sm:pb-3">
              <div className="sm:w-44 h-32 rounded-lg overflow-hidden shrink-0 bg-gray-100">
                <img
                  alt="Đời sống sinh viên"
                  className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                  src="https://lh3.googleusercontent.com/aida-public/AB6AXuCzeL9kleus8h5LQRHauzP4Lt3JOSkr5vd15YzryJlWxd0aHfCtXcNurjl4V3pBRhD_cBim3N5pED_CQ14HamfYe8EB-SUvTe5O-YPr6YYhcz8FrFjTDCcYHX-YdX2hKNelfVNIqu5fKgI619OoZRGEyG8yVh9ZYPeZfWkm9hEJtuppUiOOBPdITRng0jvA-XnQI2k314kxLPcRqtfXO5zMNghCGsv1EBzPuqJ_07x8"
                />
              </div>
              <div className="flex flex-col justify-center">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#E85A2A]">ĐỜI SỐNG SINH VIÊN</span>
                <h4 className="text-base font-bold text-gray-900 group-hover:text-[#E85A2A] transition-colors leading-snug mt-1">
                  Một ngày ở Đại học Nguyễn Trãi: học hỏi, kết nối và trưởng thành
                </h4>
                <p className="text-xs text-gray-500 mt-2 line-clamp-2">
                  Những góc nhìn gần gũi từ cuộc sống đại học.
                </p>
              </div>
            </Link>

            {/* Secondary Item 3 */}
            <Link to="/tin-tuc" className="flex flex-col sm:flex-row gap-4 p-3 rounded-lg hover:bg-gray-50 transition group cursor-pointer">
              <div className="sm:w-44 h-32 rounded-lg overflow-hidden shrink-0 bg-gray-100">
                <img
                  alt="Hợp tác trao đổi"
                  className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                  src="https://lh3.googleusercontent.com/aida-public/AB6AXuB1XNFOTCateiGDCCI5WdixjwZTCA8KlciQ0SKPDvWQh8asMJ5VauCeiZd9iL8EPY8bBjD3CmiBEglBn4Sx7FoD6GoHGZa5izr2icLQSxb8RBrBgjPDGb2a70N19MYdd_Sg4uvRaRO3VVh7zq4736Syz61HTXjkV_L7aNeLnAKF5BP7-TI6loFUYWxhHBESu0o2Xt68C4bZLiYqZ7z4QlifFyIg8csXhXHNPcH6rJj7"
                />
              </div>
              <div className="flex flex-col justify-center">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#E85A2A]">KẾT NỐI</span>
                <h4 className="text-base font-bold text-gray-900 group-hover:text-[#E85A2A] transition-colors leading-snug mt-1">
                  Mở rộng góc nhìn qua trao đổi học thuật và hợp tác
                </h4>
                <p className="text-xs text-gray-500 mt-2 line-clamp-2">
                  Cùng chia sẻ tri thức và tìm kiếm cơ hội mới.
                </p>
              </div>
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

