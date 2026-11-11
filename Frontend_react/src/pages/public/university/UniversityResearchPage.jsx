import React from 'react';
import { Link } from 'react-router-dom';
import ResearchSection from '../../../components/layouts/landing/university/ResearchSection';
import CommunitySection from '../../../components/layouts/landing/university/CommunitySection';

export default function UniversityResearchPage() {
  return (
    <div className="py-8 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-6">
        <nav className="flex items-center gap-2 text-xs text-gray-500 mb-4">
          <Link to="/" className="hover:text-[#E85A2A]">Trang chủ</Link>
          <span>/</span>
          <span className="text-gray-800 font-semibold">Khoa học công nghệ & Đổi mới sáng tạo</span>
        </nav>
      </div>

      <ResearchSection />
      <CommunitySection />
    </div>
  );
}

