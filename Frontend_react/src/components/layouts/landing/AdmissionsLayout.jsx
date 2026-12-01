import React from 'react';
import { Outlet } from 'react-router-dom';
import AdmissionsHeader from './admissions/AdmissionsHeader';
import AdmissionsFooter from './admissions/AdmissionsFooter';
import RagChatWidget from '../../rag/RagChatWidget';

export default function AdmissionsLayout() {
  return (
    <div className="min-h-screen bg-white text-slate-800 font-sans antialiased selection:bg-[#1B4498] selection:text-white flex flex-col overflow-x-clip">
      <AdmissionsHeader />
      <main className="flex-1 animate-fade-in">
        <Outlet />
      </main>
      <AdmissionsFooter />
      <RagChatWidget />
    </div>
  );
}

