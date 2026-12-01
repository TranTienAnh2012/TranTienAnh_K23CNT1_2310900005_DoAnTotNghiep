import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, GraduationCap } from 'lucide-react';
import AcademicsSection from '../../../components/layouts/landing/university/AcademicsSection';
import AudienceBar from '../../../components/layouts/landing/university/AudienceBar';

export default function UniversityAcademicsPage() {
  const schools = [
    {
      name: 'Khoa Công nghệ Thông tin & AI',
      desc: 'Đào tạo kỹ sư Công nghệ thông tin, Trí tuệ nhân tạo (AI), Kỹ thuật phần mềm, An toàn thông tin và Hệ thống thông minh.',
      majorsCount: '5 ngành đào tạo',
    },
    {
      name: 'Khoa Kinh tế',
      desc: 'Quản trị kinh doanh, Tài chính – Ngân hàng, Kế toán, Marketing số và Logistics & Quản lý chuỗi cung ứng.',
      majorsCount: '5 ngành đào tạo',
    },
    {
      name: 'Khoa Kiến trúc & Mỹ thuật',
      desc: 'Kiến trúc công trình, Thiết kế nội thất, Thiết kế đồ họa và Mỹ thuật ứng dụng gắn liền thực tế doanh nghiệp.',
      majorsCount: '4 ngành đào tạo',
    },
    {
      name: 'Khoa Ngoại ngữ',
      desc: 'Ngôn ngữ Anh, Ngôn ngữ Nhật Bản và Ngôn ngữ Hàn Quốc với định hướng ứng dụng, biên – phiên dịch và thương mại quốc tế.',
      majorsCount: '3 ngành đào tạo',
    },
    {
      name: 'Khoa Truyền thông & Quan hệ công chúng',
      desc: 'Quan hệ công chúng (PR), Truyền thông đa phương tiện, Tổ chức sự kiện và sản xuất nội dung số hiện đại.',
      majorsCount: '3 ngành đào tạo',
    },
    {
      name: 'Khoa Quản trị Kinh doanh, Du lịch & Viện ĐMST',
      desc: 'Quản trị dịch vụ du lịch & lữ hành, Quản trị khách sạn cùng các chương trình Thạc sĩ, liên kết quốc tế 2+2, 3+1.',
      majorsCount: 'ĐH & Sau Đại học',
    },
  ];

  return (
    <div className="pt-6 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-4">
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mb-6">
          <Link to="/" className="hover:text-[#1B4498] transition-colors">
            Trang chủ
          </Link>
          <span aria-hidden="true">/</span>
          <span className="text-slate-900 font-semibold">Đơn vị đào tạo &amp; Ngành học</span>
        </nav>

        <div className="text-center max-w-3xl mx-auto mb-10 sm:mb-14">
          <span className="text-xs font-bold uppercase tracking-wider text-[#1B4498] block mb-2">
            HỆ THỐNG KHOA &amp; VIỆN TRỰC THUỘC ĐẠI HỌC NGUYỄN TRÃI
          </span>
          <h1 className="text-2xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
            Chương trình đào tạo gắn liền với thực tiễn
          </h1>
          <p className="text-sm text-slate-600 mt-3 leading-relaxed">
            Học tập trong môi trường hiện đại với 70% thời lượng thực hành, trải nghiệm dự án thực tế cùng các doanh nghiệp đầu ngành.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6 mb-10 md:mb-14">
          {schools.map((school, idx) => (
            <div
              key={idx}
              className="rounded-2xl border border-slate-200 overflow-hidden shadow-sm hover:border-blue-400 hover:shadow-lg transition-all duration-300 flex flex-col justify-between group bg-white"
            >
              <div className="p-6 bg-gradient-to-br from-[#1B4498] to-blue-800 text-white">
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className="text-[11px] font-bold uppercase tracking-wider bg-white/15 border border-white/20 px-2.5 py-1 rounded-full inline-block">
                    {school.majorsCount}
                  </span>
                  <GraduationCap className="w-4 h-4 text-sky-200 shrink-0" />
                </div>
                <h2 className="text-lg font-bold leading-snug">
                  {school.name}
                </h2>
              </div>
              <div className="p-6 flex-1 flex flex-col justify-between bg-white">
                <p className="text-xs text-slate-600 leading-relaxed mb-6">
                  {school.desc}
                </p>
                <Link
                  to="/tuyensinh/nganh-hoc"
                  className="text-xs font-bold text-[#1B4498] group-hover:text-blue-700 inline-flex items-center gap-1.5 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                >
                  <span>Chi tiết chỉ tiêu &amp; xét tuyển</span>
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      </div>

      <AcademicsSection />
      <AudienceBar />
    </div>
  );
}
