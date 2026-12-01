import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTeacherTheme } from '../../hooks/useTeacherTheme';
import { createThemeSwitch } from './theme-switch-engine';
import { ChevronDown, CloudRain, Droplet, Sparkles, Moon, Sun, Volume2, VolumeX } from 'lucide-react';
import './theme-switch.css';

/**
 * HeaderThemeSwitch — Nút chuyển đổi giao diện Sáng / Tối trên Header dành cho Giảng viên.
 * Nhỏ gọn trên thanh Header, khi click sẽ kích hoạt hiệu ứng chuyển nền vật lý toàn màn hình.
 */
export default function HeaderThemeSwitch() {
  const { theme = 'light', setTheme } = useTeacherTheme() || {};
  const [effect, setEffect] = useState(() => {
    try {
      return localStorage.getItem('smartedu_theme_effect') || 'rain';
    } catch {
      return 'rain';
    }
  });
  const [sound, setSound] = useState(true);
  const [showMenu, setShowMenu] = useState(false);
  const [mounted, setMounted] = useState(false);

  const rootRef = useRef(null);
  const buttonRef = useRef(null);
  const fxRef = useRef(null);
  const engineRef = useRef(null);
  const menuRef = useRef(null);

  const effectRef = useRef(effect);
  const soundRef = useRef(sound);
  const themeRef = useRef(theme);
  const onThemeChangeRef = useRef(setTheme);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    effectRef.current = effect;
    soundRef.current = sound;
    themeRef.current = theme;
    onThemeChangeRef.current = setTheme;
    try {
      localStorage.setItem('smartedu_theme_effect', effect);
    } catch {}
  }, [effect, sound, theme, setTheme]);

  // Khởi tạo Engine chạy animation trên toàn màn hình
  useEffect(() => {
    const root = rootRef.current;
    const button = buttonRef.current;
    const fx = fxRef.current;
    if (!root || !button || !fx) return;

    try {
      const engine = createThemeSwitch({
        root,
        button,
        fx,
        effect: () => effectRef.current,
        sound: () => soundRef.current,
        onCommit: (next) => {
          if (onThemeChangeRef.current) {
            onThemeChangeRef.current(next);
          }
        },
      });

      engineRef.current = engine;
      return () => {
        engine.destroy();
        engineRef.current = null;
      };
    } catch (err) {
      console.warn('[HeaderThemeSwitch] Init engine fallback:', err);
    }
  }, [mounted]);

  // Đồng bộ theme vào root dataset
  useEffect(() => {
    if (rootRef.current) {
      rootRef.current.dataset.theme = theme;
    }
  }, [theme]);

  // Đóng menu khi click ra ngoài
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setShowMenu(false);
      }
    };
    if (showMenu) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showMenu]);

  // Fallback click nếu engine chưa sẵn sàng
  const handleButtonClick = () => {
    if (!engineRef.current) {
      const next = theme === 'dark' ? 'light' : 'dark';
      if (setTheme) setTheme(next);
    }
  };

  const selectEffect = (val) => {
    setEffect(val);
    setShowMenu(false);
    if (val === 'diwali') {
      try {
        engineRef.current?.prepare?.();
      } catch {}
    }
  };

  const getEffectIcon = (ef) => {
    switch (ef) {
      case 'droplet':
        return <Droplet size={13} className="text-cyan-500" />;
      case 'diwali':
        return <Sparkles size={13} className="text-amber-500" />;
      case 'rain':
      default:
        return <CloudRain size={13} className="text-blue-500" />;
    }
  };

  return (
    <div className="relative inline-flex items-center" ref={menuRef}>
      {/* Container Fullscreen cố định để chạy animation mưa/giọt nước/pháo hoa toàn màn hình */}
      {mounted &&
        createPortal(
          <div
            ref={rootRef}
            className="pts fixed inset-0 pointer-events-none z-[9999]"
            data-theme={theme}
            data-effect={effect}
            style={{
              position: 'fixed',
              top: 0,
              left: 0,
              width: '100vw',
              height: '100vh',
              borderRadius: 0,
              background: 'transparent',
              pointerEvents: 'none',
              overflow: 'hidden',
            }}
          >
            <div
              ref={fxRef}
              className="pts__fx fixed inset-0 pointer-events-none z-[10000]"
              aria-hidden="true"
              style={{ position: 'fixed', inset: 0, pointerEvents: 'none' }}
            />
          </div>,
          document.body
        )}

      {/* Cụm icon và menu trên thanh Header */}
      <div className="flex items-center bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-0.5 shadow-sm transition-colors">
        {/* Nút bấm chuyển đổi nền (Moon / Sun) */}
        <button
          ref={buttonRef}
          type="button"
          onClick={handleButtonClick}
          className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-700 dark:text-amber-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition-all cursor-pointer relative z-10"
          title={`Bấm đổi giao diện ${theme === 'dark' ? 'Sáng' : 'Tối'} (Hiệu ứng: ${effect.toUpperCase()})`}
          aria-label="Đổi giao diện Sáng / Tối"
        >
          {theme === 'dark' ? (
            <Sun size={17} className="text-amber-400 transition-transform duration-300" />
          ) : (
            <Moon size={17} className="text-slate-700 transition-transform duration-300" />
          )}
        </button>

        {/* Nút chọn hiệu ứng (Rain / Droplet / Diwali) */}
        <button
          type="button"
          onClick={() => setShowMenu(!showMenu)}
          className="h-8 px-1.5 flex items-center gap-1 text-[11px] font-semibold text-slate-500 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white rounded-md hover:bg-slate-100 dark:hover:bg-slate-700 transition cursor-pointer"
          title="Chọn kiểu hiệu ứng: Mưa rơi (Rain), Giọt nước (Droplet), Pháo hoa (Diwali)"
        >
          {getEffectIcon(effect)}
          <ChevronDown size={11} className={`transition-transform duration-200 ${showMenu ? 'rotate-180' : ''}`} />
        </button>
      </div>

      {/* Menu Dropdown tùy chọn hiệu ứng */}
      {showMenu && (
        <div className="absolute right-0 top-full mt-2 w-56 max-w-[calc(100vw-24px)] rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl p-2 z-50 animate-dropdown-in">
          <div className="px-2.5 py-1.5 text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
            Hiệu Ứng Đổi Nền
          </div>

          <div className="space-y-1">
            <button
              onClick={() => selectEffect('rain')}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition cursor-pointer ${
                effect === 'rain'
                  ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 font-bold'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <div className="flex items-center gap-2">
                <CloudRain size={16} className="text-blue-500" />
                <span>Mưa rơi (Rain)</span>
              </div>
              {effect === 'rain' && <span className="w-1.5 h-1.5 rounded-full bg-blue-600" />}
            </button>

            <button
              onClick={() => selectEffect('droplet')}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition cursor-pointer ${
                effect === 'droplet'
                  ? 'bg-cyan-50 dark:bg-cyan-950/60 text-cyan-700 dark:text-cyan-300 font-bold'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <div className="flex items-center gap-2">
                <Droplet size={16} className="text-cyan-500" />
                <span>Giọt nước (Droplet)</span>
              </div>
              {effect === 'droplet' && <span className="w-1.5 h-1.5 rounded-full bg-cyan-600" />}
            </button>

            <button
              onClick={() => selectEffect('diwali')}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition cursor-pointer ${
                effect === 'diwali'
                  ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 font-bold'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <div className="flex items-center gap-2">
                <Sparkles size={16} className="text-amber-500" />
                <span>Pháo hoa (Diwali)</span>
              </div>
              {effect === 'diwali' && <span className="w-1.5 h-1.5 rounded-full bg-amber-600" />}
            </button>
          </div>

          <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between px-2.5 py-1">
            <span className="text-[11px] text-slate-500 dark:text-slate-400">Âm thanh pháo hoa</span>
            <button
              onClick={() => setSound(!sound)}
              className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400 cursor-pointer"
              title={sound ? 'Tắt âm thanh' : 'Bật âm thanh'}
            >
              {sound ? <Volume2 size={14} className="text-emerald-500" /> : <VolumeX size={14} className="text-slate-400" />}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
