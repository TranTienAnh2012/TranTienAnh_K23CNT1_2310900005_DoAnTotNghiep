import React from 'react';
import { Link } from 'react-router-dom';
import { Award, CreditCard, CheckCircle2, ShieldCheck } from 'lucide-react';
import ConsultationFormSection from '../../../components/layouts/landing/admissions/ConsultationFormSection';

export default function AdmissionsTuitionPage() {
  const scholarships = [
    {
      name: 'Học bổng Khát vọng Thủ khoa',
      value: '100% Học phí toàn khóa',
      cond: 'Thí sinh đạt giải Nhất, Nhì, Ba trong kỳ thi HSG Quốc gia hoặc có điểm thi tốt nghiệp THPT từ 27.0 điểm trở lên.'
    },
    {
      name: 'Học bổng Tài năng Trẻ NTU',
      value: '50% - 70% Học phí toàn khóa',
      cond: 'Thí sinh có chứng chỉ IELTS từ 6.5 trở lên, hoặc điểm thi tốt nghiệp THPT từ 24.5 - 26.5 điểm.'
    },
    {
      name: 'Học bổng Doanh nghiệp & Vươn lên',
      value: '30% - 50% Học phí năm nhất',
      cond: 'Dành cho thí sinh nộp hồ sơ xét tuyển sớm và cam kết đồng hành thực tập tại các đối tác doanh nghiệp.'
    }
  ];

  return (
    <div className="pt-6 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-6">
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mb-6">
          <Link to="/" className="hover:text-[#1B4498] transition-colors">Trang chủ</Link>
          <span aria-hidden="true">/</span>
          <Link to="/tuyensinh" className="hover:text-[#1B4498] transition-colors">Tuyển sinh 2026</Link>
          <span aria-hidden="true">/</span>
          <span className="text-slate-900 font-semibold">Chính sách Học phí &amp; Học bổng 2026</span>
        </nav>

        <div className="text-center max-w-3xl mx-auto mb-10 sm:mb-14">
          <span className="text-xs font-bold uppercase tracking-wider text-[#1B4498] block mb-2">
            CHÍNH SÁCH TÀI CHÍNH MINH BẠCH &amp; ỔN ĐỊNH
          </span>
          <h1 className="text-2xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
            Đầu tư cho tri thức, an tâm vững bước
          </h1>
          <p className="text-sm text-slate-600 mt-3 leading-relaxed">
            Trường Đại học Nguyễn Trãi cam kết mức học phí ổn định, minh bạch toàn khóa học, không phát sinh chi phí ẩn và chính sách học bổng đa dạng tiếp sức cho tân sinh viên.
          </p>
        </div>

        {/* Scholarships Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6 mb-12 md:mb-16">
          {scholarships.map((s, idx) => (
            <div
              key={idx}
              className={`p-6 sm:p-8 rounded-2xl bg-blue-50/50 border border-blue-100 hover:border-[#1B4498] hover:bg-white hover:shadow-md transition flex flex-col justify-between group ${
                idx === 2 ? 'md:col-span-2 lg:col-span-1' : ''
              }`}
            >
              <div>
                <div className="w-12 h-12 rounded-xl bg-[#1B4498] text-white flex items-center justify-center mb-5 shadow-sm">
                  <Award className="w-6 h-6" />
                </div>
                <h3 className="text-lg font-bold text-slate-900 mb-2">{s.name}</h3>
                <div className="text-xl font-extrabold text-[#1B4498] mb-3">{s.value}</div>
                <p className="text-xs text-slate-600 leading-relaxed">{s.cond}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Tuition Commitment Note */}
        <div className="p-6 sm:p-8 rounded-2xl bg-[#0b192e] text-white mb-12 md:mb-16 shadow-xl border border-slate-800">
          <div className="flex items-center gap-3 mb-4">
            <ShieldCheck className="w-6 h-6 text-sky-300 shrink-0" />
            <h3 className="text-lg sm:text-xl font-bold">Cam kết học phí &amp; Hỗ trợ tín dụng học tập</h3>
          </div>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed max-w-4xl mb-4">
            Mức học phí thu theo số tín chỉ đăng ký từng học kỳ. Nhà trường liên kết với các ngân hàng lớn hỗ trợ sinh viên vay vốn học tập lãi suất 0% trong suốt quá trình theo học tại trường.
          </p>
          <div className="flex flex-wrap gap-4 text-xs font-semibold text-sky-300">
            <span className="flex items-center gap-1.5"><CheckCircle2 className="w-4 h-4 shrink-0" /> Không tăng quá 10%/năm</span>
            <span className="flex items-center gap-1.5"><CheckCircle2 className="w-4 h-4 shrink-0" /> Ký túc xá tiện nghi, giá ưu đãi</span>
            <span className="flex items-center gap-1.5"><CheckCircle2 className="w-4 h-4 shrink-0" /> Hỗ trợ việc làm thêm linh hoạt</span>
          </div>
        </div>
      </div>

      <ConsultationFormSection />
    </div>
  );
}

