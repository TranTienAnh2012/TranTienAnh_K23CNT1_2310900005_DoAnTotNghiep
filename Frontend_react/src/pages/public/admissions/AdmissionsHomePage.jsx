import React, { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search, X, ArrowRight } from 'lucide-react';
import AdmissionsHero from '../../../components/layouts/landing/admissions/AdmissionsHero';
import WhyNtuSection from '../../../components/layouts/landing/admissions/WhyNtuSection';
import AdmissionMethodsSection from '../../../components/layouts/landing/admissions/AdmissionMethodsSection';
import MajorsSection from '../../../components/layouts/landing/admissions/MajorsSection';
import ExperienceSection from '../../../components/layouts/landing/admissions/ExperienceSection';
import CampusLifeSection from '../../../components/layouts/landing/admissions/CampusLifeSection';
import AdmissionFaqSection from '../../../components/layouts/landing/admissions/AdmissionFaqSection';
import ConsultationFormSection from '../../../components/layouts/landing/admissions/ConsultationFormSection';

const ADMISSIONS_SEARCH_INDEX = [
  { title: 'Công nghệ Thông tin & Trí tuệ nhân tạo (AI)', category: 'Ngành đào tạo', desc: 'Đào tạo kỹ sư phần mềm, AI, Thị giác máy tính và chuyển đổi số.', link: '/tuyensinh/nganh-hoc' },
  { title: 'Quản trị Kinh doanh & Kinh doanh số', category: 'Ngành đào tạo', desc: 'Quản trị doanh nghiệp hiện đại, thương mại điện tử và khởi nghiệp.', link: '/tuyensinh/nganh-hoc' },
  { title: 'Tài chính - Ngân hàng & Kế toán', category: 'Ngành đào tạo', desc: 'Phân tích tài chính, kiểm toán và quản trị rủi ro doanh nghiệp.', link: '/tuyensinh/nganh-hoc' },
  { title: 'Kiến trúc & Thiết kế Đồ họa / Nội thất', category: 'Ngành đào tạo', desc: 'Đào tạo ứng dụng 70% thực hành theo chuẩn doanh nghiệp sáng tạo.', link: '/tuyensinh/nganh-hoc' },
  { title: 'Truyền thông đa phương tiện & Quan hệ công chúng', category: 'Ngành đào tạo', desc: 'Sản xuất nội dung số, chiến lược thương hiệu và báo chí hiện đại.', link: '/tuyensinh/nganh-hoc' },
  { title: 'Ngôn ngữ Nhật - Hàn - Trung - Anh', category: 'Ngành đào tạo', desc: 'Chương trình thực tập quốc tế và cam kết chuẩn đầu ra ngoại ngữ.', link: '/tuyensinh/nganh-hoc' },
  { title: 'Phương thức xét tuyển 2026 (Học bạ, THPT, ĐGNL)', category: 'Xét tuyển', desc: 'Xét tuyển học bạ THPT, điểm thi tốt nghiệp THPT và đánh giá năng lực.', link: '/tuyensinh/xet-tuyen' },
  { title: 'Học phí & Học bổng Đại học Nguyễn Trãi', category: 'Học phí & Học bổng', desc: 'Chính sách học bổng tài năng lên đến 100% học phí cho tân sinh viên.', link: '/tuyensinh/hoc-phi' },
  { title: 'Hỏi đáp Tuyển sinh (FAQ)', category: 'Hỏi đáp', desc: 'Giải đáp quy trình nộp hồ sơ, ký túc xá và cam kết việc làm.', link: '/tuyensinh/faq' },
  { title: 'Tin tức & Sự kiện Đại học Nguyễn Trãi', category: 'Tin tức', desc: 'Cập nhật thông báo mới nhất từ nhà trường và SmartEdu.', link: '/tin-tuc' },
  { title: 'Nghiên cứu Khoa học & Công nghệ Face AI', category: 'Nghiên cứu', desc: 'Các phòng thí nghiệm AI, IoT và đề tài nghiên cứu sinh viên.', link: '/nghien-cuu' },
];

export default function AdmissionsHomePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const query = (searchParams.get('q') || '').trim();

  const searchResults = useMemo(() => {
    if (!query) return [];
    const normalized = query.toLowerCase();
    return ADMISSIONS_SEARCH_INDEX.filter(
      (item) =>
        item.title.toLowerCase().includes(normalized) ||
        item.category.toLowerCase().includes(normalized) ||
        item.desc.toLowerCase().includes(normalized)
    );
  }, [query]);

  return (
    <>
      {query && (
        <section className="bg-blue-50/70 border-b border-blue-200/80 py-6">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div className="flex items-center gap-2 text-sm text-slate-800">
                <Search className="w-4 h-4 text-[#1B4498]" />
                <span>
                  Kết quả tìm kiếm cho từ khóa{' '}
                  <strong className="text-[#1B4498]">"{query}"</strong> ({searchResults.length} mục phù hợp)
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSearchParams({})}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-50 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                Xóa tìm kiếm
              </button>
            </div>

            {searchResults.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {searchResults.map((item, idx) => (
                  <Link
                    key={idx}
                    to={item.link}
                    className="group bg-white rounded-xl p-4 border border-slate-200 hover:border-blue-400 shadow-sm transition-all flex flex-col justify-between"
                  >
                    <div>
                      <span className="inline-block px-2 py-0.5 rounded bg-blue-50 text-blue-700 text-[10px] font-bold uppercase tracking-wider mb-1.5">
                        {item.category}
                      </span>
                      <h2 className="text-sm font-bold text-slate-900 group-hover:text-[#1B4498] transition-colors">
                        {item.title}
                      </h2>
                      <p className="text-xs text-slate-500 mt-1 leading-relaxed">{item.desc}</p>
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 mt-3">
                      Xem chi tiết <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                    </span>
                  </Link>
                ))}
              </div>
            ) : (
              <div className="bg-white rounded-xl p-5 border border-slate-200 text-xs text-slate-600 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <span>
                  Không tìm thấy nội dung khớp trực tiếp với <strong>"{query}"</strong>. Bạn có thể tham khảo các ngành đào tạo hoặc đăng ký tư vấn tuyển sinh bên dưới.
                </span>
                <Link
                  to="/tuyensinh/nganh-hoc"
                  className="inline-flex items-center gap-1 text-blue-600 font-bold hover:underline shrink-0"
                >
                  Xem toàn bộ ngành học <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            )}
          </div>
        </section>
      )}
      <AdmissionsHero />
      <WhyNtuSection />
      <AdmissionMethodsSection />
      <MajorsSection />
      <ExperienceSection />
      <CampusLifeSection />
      <AdmissionFaqSection />
      <ConsultationFormSection />
    </>
  );
}
