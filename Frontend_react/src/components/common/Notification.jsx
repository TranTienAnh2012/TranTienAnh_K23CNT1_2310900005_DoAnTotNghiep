import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Check, X, AlertCircle, Info } from 'lucide-react';

/**
 * SmartEdu Unified White Pill Notification (Top-Right Floating Toast)
 * Đồng bộ 100% với notify.js: nền trắng tinh, viền nhẹ, đổ bóng mềm & icon tròn nổi bật.
 * Tự động render qua Portal ở góc trên bên phải để không đẩy/che giao diện trang.
 */
export default function Notification({ type = 'info', message, onClose, duration = 4000 }) {
  const timerRef = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!message || !duration || duration <= 0) return undefined;
    timerRef.current = setTimeout(() => {
      onCloseRef.current?.();
    }, duration);
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [message, type, duration]);

  if (!message) return null;

  const text = String(message).trim();
  const isLong = text.length > 72;

  const badgeMap = {
    success: { bg: '#22c55e', Icon: Check },
    error: { bg: '#ef4444', Icon: X },
    warning: { bg: '#f59e0b', Icon: AlertCircle },
    info: { bg: '#1B4498', Icon: Info }
  };
  const { bg, Icon } = badgeMap[type] || badgeMap.info;

  const content = (
    <div
      role="status"
      aria-live="polite"
      onMouseEnter={() => {
        if (timerRef.current) clearTimeout(timerRef.current);
      }}
      onMouseLeave={() => {
        if (duration > 0) {
          timerRef.current = setTimeout(() => onCloseRef.current?.(), 1800);
        }
      }}
      onClick={() => onClose?.()}
      style={{
        position: 'fixed',
        top: '20px',
        right: '20px',
        zIndex: 99998,
        maxWidth: 'min(520px, calc(100vw - 28px))',
        borderRadius: isLong ? '20px' : '9999px',
        boxShadow: '0 12px 30px -6px rgba(15,23,42,0.12), 0 4px 10px -2px rgba(15,23,42,0.06)'
      }}
      className="inline-flex items-center gap-2.5 bg-white text-slate-900 border border-slate-200/95 pl-3 pr-4 py-2.5 text-sm font-medium leading-snug cursor-pointer animate-fade-in select-none"
    >
      <span
        style={{ backgroundColor: bg }}
        className="w-[22px] h-[22px] min-w-[22px] rounded-full inline-flex items-center justify-center shrink-0 shadow-xs text-white"
      >
        <Icon size={13} strokeWidth={3.2} />
      </span>
      <span className="break-words">{text}</span>
      {onClose && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onClose();
          }}
          aria-label="Đóng thông báo"
          className="ml-1 p-1 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors shrink-0 cursor-pointer"
        >
          <X size={13} />
        </button>
      )}
    </div>
  );

  if (typeof document !== 'undefined') {
    return createPortal(content, document.body);
  }
  return content;
}
