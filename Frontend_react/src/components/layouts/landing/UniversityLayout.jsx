import React from 'react';
import { Outlet } from 'react-router-dom';
import UniversityHeader from './UniversityHeader';
import UniversityFooter from './university/UniversityFooter';

export default function UniversityLayout() {
  return (
    <div className="min-h-screen bg-white text-gray-800 font-sans antialiased selection:bg-[#E85A2A] selection:text-white flex flex-col">
      <UniversityHeader />
      <main className="flex-1">
        <Outlet />
      </main>
      <UniversityFooter />
    </div>
  );
}

