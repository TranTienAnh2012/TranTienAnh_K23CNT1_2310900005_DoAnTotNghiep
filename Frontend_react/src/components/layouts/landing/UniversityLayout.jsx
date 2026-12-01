import React from 'react';
import { Outlet } from 'react-router-dom';
import UniversityHeader from './UniversityHeader';
import UniversityFooter from './university/UniversityFooter';
import RagChatWidget from '../../rag/RagChatWidget';

export default function UniversityLayout() {
  return (
    <div className="min-h-screen bg-white text-slate-800 font-sans antialiased selection:bg-[#1B4498] selection:text-white flex flex-col overflow-x-clip">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:px-4 focus:py-2 focus:rounded-lg focus:bg-[#1B4498] focus:text-white focus:text-sm focus:font-semibold focus:shadow-lg"
      >
        Chuyển tới nội dung chính
      </a>
      <UniversityHeader />
      <main id="main-content" tabIndex={-1} className="flex-1 animate-fade-in focus:outline-none">
        <Outlet />
      </main>
      <UniversityFooter />
      <RagChatWidget />
    </div>
  );
}

