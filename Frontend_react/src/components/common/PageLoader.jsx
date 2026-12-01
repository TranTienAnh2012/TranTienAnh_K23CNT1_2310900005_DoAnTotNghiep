import React from 'react';

export default function PageLoader({ text = 'Đang tải trang...' }) {
  return (
    <div className="min-h-[50vh] flex flex-col items-center justify-center p-8 select-none">
      <div className="relative flex items-center justify-center">
        {/* Outer pulsating ring */}
        <div className="w-16 h-16 rounded-full border-4 border-blue-100 border-t-[#1B4498] animate-spin"></div>
        {/* Inner logo or dot */}
        <div className="absolute w-7 h-7 rounded-full bg-white shadow-sm flex items-center justify-center">
          <div className="w-3 h-3 rounded-full bg-[#1B4498] animate-pulse"></div>
        </div>
      </div>
      <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-slate-500 animate-pulse">
        {text}
      </p>
    </div>
  );
}

