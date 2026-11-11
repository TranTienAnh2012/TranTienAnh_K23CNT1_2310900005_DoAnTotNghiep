import React from 'react';
import { Link } from 'react-router-dom';

export default function CampusLifeSection() {
  return (
    <section id="campus-life" className="py-20 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Heading */}
        <div className="flex flex-col sm:flex-row items-start sm:items-end justify-between mb-10 pb-4 border-b border-gray-200">
          <div>
            <div className="flex items-center space-x-2 text-xs font-semibold uppercase tracking-wider text-[#E85A2A] mb-1">
              <span className="w-2 h-0.5 bg-[#E85A2A]"></span>
              <span>GẶP GỠ • CHIA SẺ • TRẢI NGHIỆM</span>
            </div>
            <h2 className="text-3xl font-extrabold text-gray-900 tracking-tight">Cùng hòa vào nhịp sống đại học</h2>
          </div>
          <Link className="text-xs font-semibold text-gray-500 hover:text-[#E85A2A] mt-3 sm:mt-0 flex items-center" to="/doi-song-sinh-vien">
            Xem tất cả hoạt động ↗
          </Link>
        </div>

        {/* 3 Campus Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {/* Card 1 */}
          <div className="group cursor-pointer">
            <Link to="/tuyensinh" className="block">
              <div className="rounded-lg overflow-hidden mb-4 bg-gray-100 aspect-[4/3]">
                <img
                  alt="Thí sinh tham quan trường"
                  className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                  src="https://lh3.googleusercontent.com/aida-public/AB6AXuD7pQ3kOYjTH0HYT3Dvq6XBp5ZHE-qmyq08zqxTDOZSO9KtGUAfzpjPDugU6kHLKnboqrlZIW-4LTc9Jo1mX9HG9YbHyL8IfX90qe2_RTTvmhWorfuQJAJENFepnamcyCv35T8FkJ-1Hk2ko8kZoskGHVP8NibSClqQzPS2M3LVvb0cRsPQWp1eXqRkraB1gp8jfaOHKXnou2x0gsx2xXR8l0rCdHK4_tzeQRvx01_3"
                />
              </div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#E85A2A]">DÀNH CHO THÍ SINH</span>
              <h3 className="text-lg font-bold text-gray-900 group-hover:text-[#E85A2A] transition-colors mt-1 mb-2">
                Khám phá trường, hiểu thêm về ngành học
              </h3>
              <p className="text-xs text-gray-600 leading-relaxed mb-3">
                Tìm lịch tư vấn và hoạt động trải nghiệm thực tế dành cho thí sinh, phụ huynh.
              </p>
              <span className="text-xs font-semibold text-[#E85A2A] inline-flex items-center group-hover:underline">
                Tìm hiểu hoạt động ↗
              </span>
            </Link>
          </div>

          {/* Card 2 */}
          <div className="group cursor-pointer">
            <Link to="/doi-song-sinh-vien" className="block">
              <div className="rounded-lg overflow-hidden mb-4 bg-gray-100 aspect-[4/3]">
                <img
                  alt="Tọa đàm học thuật"
                  className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                  src="https://lh3.googleusercontent.com/aida-public/AB6AXuDs91BPivff6m0hgk16p35GsPKKuZNsrEQ7TEeqA4y73otghwp9UXNtT69cqUkYE6q_QFZb8UscgDkz1JMvFLXiHb-Cq1L27eTKnLjijZE8Hhq4urgQJEALt9vA_lb8s_y2S9uKyZ736LsnOb7el_NQKWOKvh_QeHurrcjwqmUqoAn3qN0gadPWdzll_e-E4aPFfY2tPDoivruh1eXge4o4PxBvCLiPfQU1FAlNKsbX"
                />
              </div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#E85A2A]">HỌC THUẬT & CHUYÊN MÔN</span>
              <h3 className="text-lg font-bold text-gray-900 group-hover:text-[#E85A2A] transition-colors mt-1 mb-2">
                Không gian đối thoại và chia sẻ tri thức
              </h3>
              <p className="text-xs text-gray-600 leading-relaxed mb-3">
                Theo dõi các buổi hội thảo quốc tế, tọa đàm chuyên gia và diễn đàn khởi nghiệp.
              </p>
              <span className="text-xs font-semibold text-[#E85A2A] inline-flex items-center group-hover:underline">
                Tìm hiểu hoạt động ↗
              </span>
            </Link>
          </div>

          {/* Card 3 */}
          <div className="group cursor-pointer">
            <Link to="/doi-song-sinh-vien" className="block">
              <div className="rounded-lg overflow-hidden mb-4 bg-gray-100 aspect-[4/3]">
                <img
                  alt="Hoạt động ngoại khóa"
                  className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                  src="https://lh3.googleusercontent.com/aida-public/AB6AXuDfo9llM2GvovA0_lzGVZcWUUxR1QQWFOSsOSKk6c3e4tpPiLTnB6hKi7dOMhLzwOarDUZclz8oOlvrOm3wDsikI8t7mNKPI7aLbKnPYJdPJELpufGiUTCtYJyMyQOpKn7aPYGo5WNcaFKgvYQ-ckaEwJXVopk8cM6tPtNhccGG_dg-emDwiD9rUsuXJdMrOHi3mozT9ZKdjqo8pYnDOF0K8fT1BC3hGHTcHAGc9CT_"
                />
              </div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#E85A2A]">CỘNG ĐỒNG SINH VIÊN</span>
              <h3 className="text-lg font-bold text-gray-900 group-hover:text-[#E85A2A] transition-colors mt-1 mb-2">
                Kết nối đam mê qua từng hoạt động
              </h3>
              <p className="text-xs text-gray-600 leading-relaxed mb-3">
                Khám phá 30+ câu lạc bộ học thuật, tình nguyện, văn hóa - nghệ thuật và thể thao.
              </p>
              <span className="text-xs font-semibold text-[#E85A2A] inline-flex items-center group-hover:underline">
                Tìm hiểu hoạt động ↗
              </span>
            </Link>
          </div>
        </div>

        <p className="text-[11px] text-gray-400 text-center mt-8">
          Thời gian và cách tham dự được cập nhật trong thông báo chính thức của từng sự kiện.
        </p>
      </div>
    </section>
  );
}

