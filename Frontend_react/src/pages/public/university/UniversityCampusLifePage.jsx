import React from 'react';
import { Link } from 'react-router-dom';
import CampusLifeSection from '../../../components/layouts/landing/university/CampusLifeSection';
import TestimonialsSection from '../../../components/layouts/landing/university/TestimonialsSection';
import AudienceBar from '../../../components/layouts/landing/university/AudienceBar';

export default function UniversityCampusLifePage() {
  return (
    <div className="py-8 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-6">
        <nav className="flex items-center gap-2 text-xs text-gray-500 mb-4">
          <Link to="/" className="hover:text-[#E85A2A]">Trang chủ</Link>
          <span>/</span>
          <span className="text-gray-800 font-semibold">Đời sống sinh viên & Cơ sở vật chất</span>
        </nav>
      </div>

      <CampusLifeSection />
      <TestimonialsSection />
      <AudienceBar />
    </div>
  );
}

