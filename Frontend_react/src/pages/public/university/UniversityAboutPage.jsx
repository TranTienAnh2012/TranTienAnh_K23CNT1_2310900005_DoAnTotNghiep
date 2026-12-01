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
    <div className="pt-6 md:pt-10 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mb-6 sm:mb-8">
          <Link to="/" className="hover:text-[#1B4498] transition-colors">Trang chủ</Link>
          <span aria-hidden="true">/</span>
          <span className="text-slate-800 font-semibold">Giới thiệu Đại học Nguyễn Trãi</span>
        </nav>

        {/* Hero Banner */}
        <div className="relative rounded-2xl sm:rounded-3xl overflow-hidden bg-gradient-to-br from-[#0b192e] via-[#132f66] to-[#1B4498] text-white p-6 sm:p-12 lg:p-14 mb-12 md:mb-16 shadow-xl">
          <div className="relative z-10 max-w-3xl">
            <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-sky-200 mb-3">
              <span className="w-2 h-2 rounded-full bg-[#E85A2A]" aria-hidden="true" />
              VỀ CHÚNG TÔI • ĐẠI HỌC NGUYỄN TRÃI
            </span>
            <h1 className="text-2xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight leading-tight mb-4 sm:mb-6">
              Nơi khởi đầu của những khát vọng và tài năng thực chiến
            </h1>
            <p className="text-slate-200 text-sm sm:text-base leading-relaxed mb-6 sm:mb-8">
              Trường Đại học Nguyễn Trãi là trường đại học định hướng ứng dụng hàng đầu, đào tạo gắn liền với nhu cầu thực tiễn của doanh nghiệp và hội nhập quốc tế.
            </p>
            <div className="flex flex-col sm:flex-row sm:flex-wrap gap-3 sm:gap-4">
              <Link
                to="/tuyensinh"
                className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center px-6 py-3 rounded-full bg-[#C84316] hover:bg-[#B03912] text-white font-bold text-xs uppercase tracking-wider transition shadow-md"
              >
                Khám phá ngành học 2026
              </Link>
              <Link
                to="/dao-tao"
                className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center px-6 py-3 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 text-white font-bold text-xs uppercase tracking-wider transition"
              >
                Chương trình đào tạo
              </Link>
            </div>
          </div>
        </div>

        {/* Core Values */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8 mb-12 md:mb-16">
          <div className="p-6 sm:p-8 rounded-2xl bg-blue-50/60 border border-blue-100">
            <div className="w-12 h-12 rounded-xl bg-[#1B4498] text-white flex items-center justify-center mb-5 shadow-sm">
              <Compass className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-slate-900 mb-2">Sứ mệnh</h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Đào tạo nguồn nhân lực chất lượng cao, phát triển toàn diện cả tư duy, kiến thức chuyên môn và kỹ năng thực chiến đáp ứng nền kinh tế số.
            </p>
          </div>

          <div className="p-6 sm:p-8 rounded-2xl bg-sky-50/60 border border-sky-100">
            <div className="w-12 h-12 rounded-xl bg-sky-700 text-white flex items-center justify-center mb-5 shadow-sm">
              <Award className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-slate-900 mb-2">Tầm nhìn 2035</h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Trở thành đại học định hướng ứng dụng và chuyển đổi số thuộc nhóm dẫn đầu tại Việt Nam, hội nhập sâu rộng với mạng lưới giáo dục quốc tế.
            </p>
          </div>

          <div className="p-6 sm:p-8 rounded-2xl bg-slate-50 border border-slate-200/80 md:col-span-2 lg:col-span-1">
            <div className="w-12 h-12 rounded-xl bg-[#15367A] text-white flex items-center justify-center mb-5 shadow-sm">
              <Users className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-slate-900 mb-2">Giá trị cốt lõi</h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Khát vọng - Sáng tạo - Thực tiễn - Trách nhiệm. Lấy sinh viên làm trung tâm của mọi hoạt động giáo dục và phát triển nhân cách.
            </p>
          </div>
        </div>

        {/* Milestones */}
        <div className="mb-14 md:mb-20">
          <div className="text-center max-w-2xl mx-auto mb-8 sm:mb-12">
            <span className="text-xs font-bold uppercase tracking-wider text-[#1B4498] block mb-2">HÀNH TRÌNH PHÁT TRIỂN</span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900">Các cột mốc đáng nhớ</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-6">
            {milestones.map((m, idx) => (
              <div key={idx} className="p-6 rounded-2xl bg-slate-50 border border-slate-200/80 relative group hover:border-[#1B4498] hover:bg-white hover:shadow-md transition">
                <span className="text-3xl font-black text-[#1B4498] group-hover:text-[#E85A2A] transition-colors mb-3 block">{m.year}</span>
                <h4 className="text-base font-bold text-slate-900 mb-2">{m.title}</h4>
                <p className="text-xs text-slate-600 leading-relaxed">{m.desc}</p>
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

