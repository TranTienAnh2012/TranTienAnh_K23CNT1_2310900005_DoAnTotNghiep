import React from 'react';
import { Outlet } from 'react-router-dom';
import AdmissionsHeader from './admissions/AdmissionsHeader';
import AdmissionsFooter from './admissions/AdmissionsFooter';

export default function AdmissionsLayout() {
  return (
    <div className="min-h-screen bg-white text-slate-800 font-sans antialiased selection:bg-[#f05a22] selection:text-white flex flex-col">
      <AdmissionsHeader />
      <main className="flex-1">
        <Outlet />
      </main>
      <AdmissionsFooter />
    </div>
  );
}

