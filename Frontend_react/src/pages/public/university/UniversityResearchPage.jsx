import React from 'react';
import { Link } from 'react-router-dom';
import ResearchSection from '../../../components/layouts/landing/university/ResearchSection';
import CommunitySection from '../../../components/layouts/landing/university/CommunitySection';

export default function UniversityResearchPage() {
  return (
    <div className="bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5">
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
          <Link to="/" className="hover:text-[#1B4498] transition-colors">Trang chủ</Link>
          <span aria-hidden="true">/</span>
          <span className="text-slate-900 font-semibold">Khoa học công nghệ &amp; Đổi mới sáng tạo</span>
        </nav>
      </div>

      <ResearchSection />
      <CommunitySection />
    </div>
  );
}

