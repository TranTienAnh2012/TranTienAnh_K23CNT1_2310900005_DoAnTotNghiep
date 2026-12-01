import React from 'react';
import { Link } from 'react-router-dom';
import MajorsSection from '../../../components/layouts/landing/admissions/MajorsSection';
import ConsultationFormSection from '../../../components/layouts/landing/admissions/ConsultationFormSection';

export default function AdmissionsMajorsPage() {
  return (
    <div className="bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5">
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
          <Link to="/" className="hover:text-[#1B4498] transition-colors">Trang chủ</Link>
          <span aria-hidden="true">/</span>
          <Link to="/tuyensinh" className="hover:text-[#1B4498] transition-colors">Tuyển sinh 2026</Link>
          <span aria-hidden="true">/</span>
          <span className="text-slate-900 font-semibold">Khối ngành &amp; Chỉ tiêu đào tạo</span>
        </nav>
      </div>

      <MajorsSection />
      <ConsultationFormSection />
    </div>
  );
}

