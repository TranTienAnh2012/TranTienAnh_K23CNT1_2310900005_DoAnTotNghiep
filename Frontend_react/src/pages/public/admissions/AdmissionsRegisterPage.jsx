import React from 'react';
import { Link } from 'react-router-dom';
import ConsultationFormSection from '../../../components/layouts/landing/admissions/ConsultationFormSection';
import AdmissionMethodsSection from '../../../components/layouts/landing/admissions/AdmissionMethodsSection';

export default function AdmissionsRegisterPage() {
  return (
    <div className="py-8 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-8 mb-4">
        <nav className="flex items-center gap-2 text-xs text-slate-500 mb-6">
          <Link to="/" className="hover:text-[#f05a22]">Trang chủ</Link>
          <span>/</span>
          <Link to="/tuyensinh" className="hover:text-[#f05a22]">Tuyển sinh 2026</Link>
          <span>/</span>
          <span className="text-slate-800 font-semibold">Đăng ký tư vấn & Nộp hồ sơ xét tuyển</span>
        </nav>
      </div>

      <ConsultationFormSection />
      <AdmissionMethodsSection />
    </div>
  );
}

