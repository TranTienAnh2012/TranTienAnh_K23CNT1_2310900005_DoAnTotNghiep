import React from 'react';
import { Link } from 'react-router-dom';
import CampusLifeSection from '../../../components/layouts/landing/university/CampusLifeSection';
import TestimonialsSection from '../../../components/layouts/landing/university/TestimonialsSection';
import AudienceBar from '../../../components/layouts/landing/university/AudienceBar';

export default function UniversityCampusLifePage() {
  return (
    <div className="bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6">
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
          <Link to="/" className="hover:text-[#1B4498] transition-colors">Trang chủ</Link>
          <span aria-hidden="true">/</span>
          <span className="text-slate-900 font-semibold">Đời sống sinh viên &amp; Cơ sở vật chất</span>
        </nav>
      </div>

      <CampusLifeSection />
      <TestimonialsSection />
      <AudienceBar />
    </div>
  );
}

