import React from 'react';
import { Link } from 'react-router-dom';
import ExperienceSection from '../../../components/layouts/landing/admissions/ExperienceSection';
import CampusLifeSection from '../../../components/layouts/landing/admissions/CampusLifeSection';
import WhyNtuSection from '../../../components/layouts/landing/admissions/WhyNtuSection';

export default function AdmissionsExperiencePage() {
  return (
    <div className="bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5">
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
          <Link to="/" className="hover:text-[#1B4498] transition-colors">Trang chủ</Link>
          <span aria-hidden="true">/</span>
          <Link to="/tuyensinh" className="hover:text-[#1B4498] transition-colors">Tuyển sinh 2026</Link>
          <span aria-hidden="true">/</span>
          <span className="text-slate-900 font-semibold">Trải nghiệm học tập &amp; Thực chiến</span>
        </nav>
      </div>

      <ExperienceSection />
      <CampusLifeSection />
      <WhyNtuSection />
    </div>
  );
}

