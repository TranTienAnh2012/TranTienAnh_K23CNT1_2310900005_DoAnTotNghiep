import React from 'react';
import { X, Sparkles, Moon, Sun } from 'lucide-react';
import ThemeSwitch from './ThemeSwitch';
import { useTeacherTheme } from '../../hooks/useTeacherTheme';

export default function TeacherThemeModal({ isOpen, onClose }) {
  const { theme, setTheme } = useTeacherTheme();

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-lg rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden p-6 space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-blue-500 to-indigo-600 text-white flex items-center justify-center shadow-md shadow-blue-500/20">
              <Sparkles size={18} />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-800 dark:text-slate-100">
                Studio Giao Diện Giảng Viên
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Trải nghiệm 3 hiệu ứng chuyển đổi nền: Droplet • Rain • Diwali
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-400 flex items-center justify-center transition cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        {/* Theme Switch Component Box */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 p-2 bg-slate-50 dark:bg-slate-950 flex flex-col items-center justify-center">
          <ThemeSwitch theme={theme} onThemeChange={setTheme} defaultEffect="rain" />
        </div>

        {/* Footer info */}
        <div className="text-[12px] text-slate-500 dark:text-slate-400 leading-relaxed text-center px-2">
          💡 <strong>Mẹo:</strong> Nhấn nút Mặt Trăng/Mặt Trời ở giữa để chuyển đổi sáng/tối. Bạn có thể chọn hiệu ứng <strong>Rain</strong> (mưa rơi loang màu), <strong>Droplet</strong> (giọt nước bung tỏa) hoặc <strong>Diwali</strong> (pháo hoa kèm âm thanh sống động).
        </div>
      </div>
    </div>
  );
}
