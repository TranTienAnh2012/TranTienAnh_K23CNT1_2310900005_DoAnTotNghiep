import React, { useRef } from 'react';

export default function TestimonialsSection() {
  const gocNhinSliderRef = useRef(null);

  const scrollGocNhin = (offset) => {
    if (gocNhinSliderRef.current) {
      gocNhinSliderRef.current.scrollBy({ left: offset, behavior: 'smooth' });
    }
  };

  return (
    <section className="relative py-20 overflow-hidden bg-gradient-to-b from-[#e8f2fc] via-[#dff0fd] to-[#d6ebfc] border-t border-blue-100">
      {/* Background Campus Illustration / Watermark */}
      <div className="absolute inset-0 z-0 opacity-25 pointer-events-none mix-blend-multiply flex items-center justify-center">
        <img
          src="https://lh3.googleusercontent.com/aida-public/AB6AXuBd_38stVm9gWfamfbLVjX4usaYJH3zy1XZY9BiIvzDLalAL8b7RTI7_P2Lfp0UQmfPNMUXM-sSNFLSdlJFuhplUFNzS22MFUh9E5LWnXTSKpzSEcl5pkIjcw43YdGKSm1U8NCzNc_uK1S5SrffgesaltoduRZhr7Z1m80O_1G2Ku4VvXrcE6eB2YOShYjddo918bw-KH6NHAa56iZeVgoklowsQImJJoxIgFGIm5JY"
          alt="Campus background"
          className="w-full h-full object-cover object-center filter blur-[1px]"
        />
      </div>

      {/* Floating Left Navigation Controls */}
      <div className="hidden md:flex flex-col gap-1.5 absolute left-0 top-1/2 -translate-y-1/2 z-20">
        <button
          type="button"
          onClick={() => scrollGocNhin(-380)}
          className="w-9 h-10 bg-[#38bdf8] hover:bg-[#0284c7] text-white flex items-center justify-center shadow-md transition-colors rounded-r cursor-pointer"
          title="Trước"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path d="M15 19l-7-7 7-7" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5"></path>
          </svg>
        </button>
        <button
          type="button"
          onClick={() => scrollGocNhin(380)}
          className="w-9 h-10 bg-white hover:bg-sky-50 text-[#0284c7] border border-[#38bdf8] flex items-center justify-center shadow-md transition-colors rounded-r cursor-pointer"
          title="Tiếp theo"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path d="M9 5l7 7-7 7" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5"></path>
          </svg>
        </button>
      </div>

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Title */}
        <div className="text-center mb-12">
          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-wider text-[#1e3a8a] uppercase inline-block relative pb-3">
            GÓC NHÌN NTU
            <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-16 h-1 bg-[#38bdf8] rounded-full"></span>
          </h2>
        </div>

        {/* Testimonials Slider Container */}
        <div
          ref={gocNhinSliderRef}
          className="flex lg:grid lg:grid-cols-3 gap-6 lg:gap-8 items-center overflow-x-auto pb-6 pt-2 snap-x snap-mandatory scroll-smooth px-2"
        >
          {/* Card 1 */}
          <div className="snap-center shrink-0 w-[300px] sm:w-[350px] lg:w-auto bg-white rounded-[2rem] p-7 shadow-xl border border-white/80 flex flex-col items-center text-center transition-transform duration-300 hover:-translate-y-1.5 min-h-[500px]">
            <div className="relative mb-5">
              <div className="w-24 h-24 rounded-full p-1 bg-gradient-to-tr from-sky-300 to-blue-200 shadow-md">
                <img
                  className="w-full h-full rounded-full object-cover"
                  src="https://lh3.googleusercontent.com/aida-public/AB6AXuDFg0xLlHXRVT4bTHJBnBirmnalgri_Z2rTiRkdYBQ7UkOXoQCGD_EhCCScjfrZq0qEyYqe4eggrWz6m321Uz5GVfXe3NLs-Ene7oUGe2i-uPxpHIk1VrVW4QcbK5114zS4ExqsdFF6mn60op9JHGgfmGaDSpwhYumV_kW251_n-uTmrwHQcFt8zTCKRTcb0G1LldS8Bv6Yd6M-tWF51WvBhUEyKFwrviUlL1zakcc4"
                  alt="TS. Nguyễn Viết Hương"
                />
              </div>
            </div>
            <h3 className="text-lg font-bold text-[#1e3a8a] mb-1">TS. Nguyễn Viết Hương</h3>
            <p className="text-xs text-gray-500 font-medium leading-relaxed mb-4">
              Phó trưởng Khoa<br />Khoa học và Kỹ thuật vật liệu
            </p>
            <div className="w-full border-t border-dashed border-gray-300 my-2"></div>
            <p className="text-xs sm:text-[13px] text-gray-600 leading-relaxed text-justify mt-3">
              Với vai trò là một nhà nghiên cứu trẻ tại Đại học, tôi cảm nhận rõ ràng sự trân trọng và khích lệ dành cho các ý tưởng khoa học, kể cả những hướng nghiên cứu khó và ít người lựa chọn. Nhà trường không chỉ cung cấp cơ sở vật chất hiện đại, môi trường học thuật cởi mở, mà còn tạo điều kiện để chúng tôi dấn thân, thử nghiệm và kiên trì theo đuổi các mục tiêu dài hạn.
            </p>
          </div>

          {/* Card 2 (Featured / Center Elevated) */}
          <div className="snap-center shrink-0 w-[310px] sm:w-[360px] lg:w-auto bg-white rounded-[2rem] p-8 shadow-2xl border-2 border-sky-100 flex flex-col items-center text-center transition-transform duration-300 lg:-translate-y-4 hover:-translate-y-6 min-h-[540px]">
            <div className="relative mb-5">
              <div className="w-28 h-28 rounded-full p-1.5 bg-gradient-to-tr from-sky-400 via-blue-300 to-indigo-300 shadow-lg">
                <img
                  className="w-full h-full rounded-full object-cover"
                  src="https://lh3.googleusercontent.com/aida-public/AB6AXuCNi8pHXF4a3rxhynEey5CcPYMmDyZ-FIONtmmn4Vt6Ts88379elLdHITmTYQbAqRklC1EXwSIrQrtDwQFWDGxv2LLMCkIK0zE7R3etXmVzLOq_UEgGVeNr4hS4fs4BVd7hD0ilgZVwX1YtaJiHfIwB_peS2-QkWbjL01AkMtgaNkKclqEJ0swYi_Q8C4AUwU7ZNmV7xXFtNyjIDJ7eIaUSRQVizRRE-cZr6OVkOJr6c2RrxrM4HhIjog"
                  alt="ThS. Phùng Thị Hà Thuý"
                />
              </div>
            </div>
            <h3 className="text-xl font-bold text-[#1e3a8a] mb-1">ThS. Phùng Thị Hà Thuý</h3>
            <p className="text-xs text-gray-500 font-medium leading-relaxed mb-4">
              Chuyên viên Kế hoạch<br />Ban Đào tạo
            </p>
            <div className="w-full border-t border-dashed border-gray-300 my-2"></div>
            <p className="text-xs sm:text-[13px] text-gray-600 leading-relaxed text-justify mt-3">
              Với tôi, mỗi ngày làm việc tại trường không đơn thuần là hoàn thành nhiệm vụ hay chấm công đúng giờ, mà là cơ hội để phát huy năng lực, hỗ trợ sinh viên, đồng hành cùng đồng nghiệp trong một môi trường tôn trọng, minh bạch và không khoảng cách giữa các cấp bậc. Tại đây, tôi được là chính mình – được lắng nghe, được ghi nhận và được truyền cảm hứng để cống hiến lâu dài.
            </p>
          </div>

          {/* Card 3 */}
          <div className="snap-center shrink-0 w-[300px] sm:w-[350px] lg:w-auto bg-white rounded-[2rem] p-7 shadow-xl border border-white/80 flex flex-col items-center text-center transition-transform duration-300 hover:-translate-y-1.5 min-h-[500px]">
            <div className="relative mb-5">
              <div className="w-24 h-24 rounded-full p-1 bg-gradient-to-tr from-sky-300 to-blue-200 shadow-md">
                <img
                  className="w-full h-full rounded-full object-cover"
                  src="https://lh3.googleusercontent.com/aida-public/AB6AXuD7pQ3kOYjTH0HYT3Dvq6XBp5ZHE-qmyq08zqxTDOZSO9KtGUAfzpjPDugU6kHLKnboqrlZIW-4LTc9Jo1mX9HG9YbHyL8IfX90qe2_RTTvmhWorfuQJAJENFepnamcyCv35T8FkJ-1Hk2ko8kZoskGHVP8NibSClqQzPS2M3LVvb0cRsPQWp1eXqRkraB1gp8jfaOHKXnou2x0gsx2xXR8l0rCdHK4_tzeQRvx01_3"
                  alt="Khuất Thị Thư"
                />
              </div>
            </div>
            <h3 className="text-lg font-bold text-[#1e3a8a] mb-1">Khuất Thị Thư</h3>
            <p className="text-xs text-gray-500 font-medium leading-relaxed mb-4">
              Cựu sinh viên K12, ngành Kĩ thuật Vật liệu
            </p>
            <div className="w-full border-t border-dashed border-gray-300 my-2"></div>
            <p className="text-xs sm:text-[13px] text-gray-600 leading-relaxed text-justify mt-3">
              Tôi lựa chọn trường là nơi bắt đầu hành trình đại học của mình và tiếp tục con đường sau đại học tại chính nơi này. Với tôi, đây không chỉ là một ngôi trường, mà là một phần thanh xuân, là nơi chắp cánh cho những ước mơ trở thành sự thật. Tại đây, tôi tìm thấy những người thầy, người cô tận tâm, sẵn sàng đồng hành và truyền cảm hứng.
            </p>
          </div>
        </div>

        {/* Mobile scroll buttons */}
        <div className="flex md:hidden justify-center items-center gap-3 mt-4">
          <button
            type="button"
            onClick={() => scrollGocNhin(-320)}
            className="w-9 h-9 rounded-full bg-[#38bdf8] text-white flex items-center justify-center shadow cursor-pointer"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path d="M15 19l-7-7 7-7" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5"></path>
            </svg>
          </button>
          <button
            type="button"
            onClick={() => scrollGocNhin(320)}
            className="w-9 h-9 rounded-full bg-[#38bdf8] text-white flex items-center justify-center shadow cursor-pointer"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path d="M9 5l7 7-7 7" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5"></path>
            </svg>
          </button>
        </div>
      </div>
    </section>
  );
}

