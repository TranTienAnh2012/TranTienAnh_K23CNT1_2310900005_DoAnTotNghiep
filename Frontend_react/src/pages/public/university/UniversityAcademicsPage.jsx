import React from 'react';
import { Link } from 'react-router-dom';
import AcademicsSection from '../../../components/layouts/landing/university/AcademicsSection';
import AudienceBar from '../../../components/layouts/landing/university/AudienceBar';

export default function UniversityAcademicsPage() {
  const schools = [
    {
      name: 'Trường Công nghệ Thông tin & Trí tuệ Nhân tạo',
      desc: 'Đào tạo kỹ sư CNTT, Trí tuệ nhân tạo (AI), Kỹ thuật phần mềm, An toàn thông tin, Thiết kế vi mạch.',
      majorsCount: '6 ngành đào tạo',
      color: 'from-blue-600 to-indigo-700'
    },
    {
      name: 'Trường Kỹ thuật & Công nghệ',
      desc: 'Cơ điện tử, Tự động hóa, Kỹ thuật ô tô điện, Kỹ thuật xây dựng, Kiến trúc công trình.',
      majorsCount: '5 ngành đào tạo',
      color: 'from-orange-500 to-amber-600'
    },
    {
      name: 'Trường Kinh tế & Quản trị Kinh doanh',
      desc: 'Quản trị kinh doanh, Marketing số, Logistics & Quản lý chuỗi cung ứng, Tài chính - Ngân hàng, Kế toán.',
      majorsCount: '5 ngành đào tạo',
      color: 'from-emerald-600 to-teal-700'
    },
    {
      name: 'Trường Ngôn ngữ & Khoa học Xã hội',
      desc: 'Ngôn ngữ Anh, Ngôn ngữ Nhật Bản, Ngôn ngữ Hàn Quốc, Quan hệ công chúng & Truyền thông đa phương tiện.',
      majorsCount: '4 ngành đào tạo',
      color: 'from-purple-600 to-pink-600'
    },
    {
      name: 'Trường Du lịch & Khách sạn Quốc tế',
      desc: 'Quản trị dịch vụ du lịch & lữ hành, Quản trị khách sạn, Quản trị nhà hàng & ẩm thực cao cấp.',
      majorsCount: '3 ngành đào tạo',
      color: 'from-rose-500 to-red-600'
    },
    {
      name: 'Viện Đào tạo Sau Đại học & Hợp tác Quốc tế',
      desc: 'Chương trình Thạc sĩ QTKD, CNTT, đào tạo liên kết 2+2, 3+1 với các trường đối tác Nhật Bản, Hàn Quốc.',
      majorsCount: 'Chương trình sau ĐH',
      color: 'from-cyan-600 to-blue-700'
    }
  ];

  return (
    <div className="py-8 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-6">
        <nav className="flex items-center gap-2 text-xs text-gray-500 mb-6">
          <Link to="/" className="hover:text-[#E85A2A]">Trang chủ</Link>
          <span>/</span>
          <span className="text-gray-800 font-semibold">Khối ngành & Đào tạo</span>
        </nav>

        <div className="text-center max-w-3xl mx-auto mb-14">
          <span className="text-xs font-bold uppercase tracking-wider text-[#E85A2A] block mb-2">
            HỆ THỐNG TRƯỜNG THÀNH VIÊN & KHOA ĐÀO TẠO
          </span>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-gray-900 tracking-tight">
            Chương trình đào tạo gắn liền với thực tiễn
          </h1>
          <p className="text-sm text-gray-600 mt-3 leading-relaxed">
            Học tập trong môi trường hiện đại với 70% thời lượng thực hành, trải nghiệm dự án thực tế cùng các doanh nghiệp đầu ngành.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 mb-16">
          {schools.map((school, idx) => (
            <div key={idx} className="rounded-2xl border border-gray-200 overflow-hidden shadow-sm hover:shadow-xl transition-all duration-300 flex flex-col justify-between group">
              <div className={`p-6 bg-gradient-to-r ${school.color} text-white`}>
                <span className="text-[11px] font-bold uppercase tracking-wider bg-white/20 px-2.5 py-1 rounded-full inline-block mb-3">
                  {school.majorsCount}
                </span>
                <h3 className="text-lg font-bold leading-snug group-hover:underline">
                  {school.name}
                </h3>
              </div>
              <div className="p-6 flex-1 flex flex-col justify-between bg-white">
                <p className="text-xs text-gray-600 leading-relaxed mb-6">
                  {school.desc}
                </p>
                <Link
                  to="/tuyensinh/nganh-hoc"
                  className="text-xs font-bold text-[#E85A2A] group-hover:text-[#d44e20] inline-flex items-center gap-1"
                >
                  <span>Chi tiết chỉ tiêu & xét tuyển</span>
                  <span>→</span>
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

