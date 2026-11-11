import React from 'react';
import { Link } from 'react-router-dom';
import NewsSection from '../../../components/layouts/landing/university/NewsSection';
import EssentialInfoSection from '../../../components/layouts/landing/university/EssentialInfoSection';

export default function UniversityNewsPage() {
  return (
    <div className="py-8 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-6">
        <nav className="flex items-center gap-2 text-xs text-gray-500 mb-4">
          <Link to="/" className="hover:text-[#E85A2A]">Trang chủ</Link>
          <span>/</span>
          <span className="text-gray-800 font-semibold">Tin tức & Sự kiện NTU</span>
        </nav>
      </div>

      <NewsSection />
      <EssentialInfoSection />
    </div>
  );
}

