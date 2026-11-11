import React from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Award, Users, BookOpen, Compass, ChevronRight } from 'lucide-react';
import EssentialInfoSection from '../../../components/layouts/landing/university/EssentialInfoSection';
import TestimonialsSection from '../../../components/layouts/landing/university/TestimonialsSection';

export default function UniversityAboutPage() {
  const milestones = [
    { year: '2008', title: 'Thành lập trường', desc: 'Thành lập theo quyết định của Thủ tướng Chính phủ, khởi đầu hành trình đào tạo ứng dụng.' },
    { year: '2015', title: 'Mô hình Đại học Ứng dụng', desc: 'Tiên phong chuyển đổi sang mô hình đào tạo thực chiến 30% lý thuyết - 70% thực hành.' },
    { year: '2020', title: 'Chuyển đổi số & SmartEdu', desc: 'Triển khai toàn diện nền tảng số hóa giáo dục, quản lý đào tạo và nhận diện AI.' },
    { year: '2026', title: 'Vươn tầm quốc tế', desc: 'Hợp tác với các đối tác Nhật Bản, Hàn Quốc, Đức và đào tạo nguồn nhân lực chất lượng cao.' },
  ];

  return (
    <div className="py-12 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Breadcrumb */}
        <nav className="flex items-center gap-2 text-xs text-gray-500 mb-8">
          <Link to="/" className="hover:text-[#E85A2A]">Trang chủ</Link>
          <span>/</span>
          <span className="text-gray-800 font-semibold">Giới thiệu Đại học Nguyễn Trãi</span>
        </nav>

        {/* Hero Banner */}
        <div className="relative rounded-3xl overflow-hidden bg-[#0b192e] text-white p-8 sm:p-14 mb-16 shadow-xl">
          <div className="relative z-10 max-w-3xl">
            <span className="text-xs font-bold uppercase tracking-widest text-orange-400 block mb-3">
              VỀ CHÚNG TÔI • ĐẠI HỌC NGUYỄN TRÃI
            </span>
            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-tight mb-6">
              Nơi khởi đầu của những khát vọng và tài năng thực chiến
            </h1>
            <p className="text-gray-300 text-sm sm:text-base leading-relaxed mb-8">
              Trường Đại học Nguyễn Trãi là trường đại học định hướng ứng dụng hàng đầu, đào tạo gắn liền với nhu cầu thực tiễn của doanh nghiệp và hội nhập quốc tế.
            </p>
            <div className="flex flex-wrap gap-4">
              <Link
                to="/tuyensinh"
                className="px-6 py-3 rounded-full bg-[#E85A2A] hover:bg-[#d44e20] text-white font-bold text-xs uppercase tracking-wider transition"
              >
                Khám phá ngành học 2026
              </Link>
              <Link
                to="/dao-tao"
                className="px-6 py-3 rounded-full bg-white/10 hover:bg-white/20 text-white font-bold text-xs uppercase tracking-wider transition"
              >
                Chương trình đào tạo
              </Link>
            </div>
          </div>
        </div>

        {/* Core Values */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-16">
          <div className="p-8 rounded-2xl bg-orange-50/60 border border-orange-100">
            <div className="w-12 h-12 rounded-xl bg-[#E85A2A] text-white flex items-center justify-center mb-5">
              <Compass className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-gray-900 mb-2">Sứ mệnh</h3>
            <p className="text-sm text-gray-600 leading-relaxed">
              Đào tạo nguồn nhân lực chất lượng cao, phát triển toàn diện cả tư duy, kiến thức chuyên môn và kỹ năng thực chiến đáp ứng nền kinh tế số.
            </p>
          </div>

          <div className="p-8 rounded-2xl bg-blue-50/60 border border-blue-100">
            <div className="w-12 h-12 rounded-xl bg-blue-600 text-white flex items-center justify-center mb-5">
              <Award className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-gray-900 mb-2">Tầm nhìn 2035</h3>
            <p className="text-sm text-gray-600 leading-relaxed">
              Trở thành đại học định hướng ứng dụng và chuyển đổi số thuộc nhóm dẫn đầu tại Việt Nam, hội nhập sâu rộng với mạng lưới giáo dục quốc tế.
            </p>
          </div>

          <div className="p-8 rounded-2xl bg-emerald-50/60 border border-emerald-100">
            <div className="w-12 h-12 rounded-xl bg-emerald-600 text-white flex items-center justify-center mb-5">
              <Users className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-gray-900 mb-2">Giá trị cốt lõi</h3>
            <p className="text-sm text-gray-600 leading-relaxed">
              Khát vọng - Sáng tạo - Thực tiễn - Trách nhiệm. Lấy sinh viên làm trung tâm của mọi hoạt động giáo dục và phát triển nhân cách.
            </p>
          </div>
        </div>

        {/* Milestones */}
        <div className="mb-20">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <span className="text-xs font-bold uppercase tracking-wider text-[#E85A2A] block mb-2">HÀNH TRÌNH PHÁT TRIỂN</span>
            <h2 className="text-3xl font-extrabold text-gray-900">Các cột mốc đáng nhớ</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {milestones.map((m, idx) => (
              <div key={idx} className="p-6 rounded-2xl bg-gray-50 border border-gray-100 relative group hover:border-[#E85A2A] transition">
                <span className="text-3xl font-black text-[#E85A2A] mb-3 block">{m.year}</span>
                <h4 className="text-base font-bold text-gray-900 mb-2">{m.title}</h4>
                <p className="text-xs text-gray-600 leading-relaxed">{m.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      <TestimonialsSection />
      <EssentialInfoSection />
    </div>
  );
}

