import React, { useState } from 'react';
import { Outlet } from 'react-router-dom';
import Sidebar from '../common/Sidebar';
import Navbar from '../common/Navbar';
import RagChatWidget from '../rag/RagChatWidget';
import { TeacherThemeProvider, useTeacherTheme } from '../../hooks/useTeacherTheme';
import '../library/teacher-dark-mode.css';

function TeacherLayoutContent() {
  const { theme } = useTeacherTheme();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div
      className={`teacher-layout-wrapper flex h-screen h-[100dvh] bg-slate-50 w-full overflow-hidden transition-colors duration-300 ${
        theme === 'dark' ? 'dark' : ''
      }`}
      data-theme={theme}
    >
      <Sidebar
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        <Navbar onToggleMobileMenu={() => setMobileMenuOpen((prev) => !prev)} />
        <main className="flex-1 p-3 sm:p-4 md:p-6 pb-24 md:pb-6 overflow-y-auto overflow-x-hidden">
          <Outlet />
        </main>
      </div>
      <RagChatWidget />
    </div>
  );
}

export default function TeacherLayout() {
  return (
    <TeacherThemeProvider>
      <TeacherLayoutContent />
    </TeacherThemeProvider>
  );
}
