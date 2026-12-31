import React, { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

let openSheetCount = 0;

/**
 * Bottom sheet dùng trên điện thoại (bộ lọc, danh sách thao tác...).
 * - Trượt lên từ cạnh dưới, chừa vùng an toàn (safe-area) của iPhone.
 * - Khóa cuộn nền và ẩn nút Trợ lý AI khi đang mở (class `sheet-open` trên body).
 */
export default function BottomSheet({ isOpen, onClose, title, children, footer }) {
  const titleId = useId();
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!isOpen) return undefined;
    openSheetCount += 1;
    document.body.classList.add('sheet-open');
    const onKey = (e) => {
      if (e.key === 'Escape') onCloseRef.current?.();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      openSheetCount = Math.max(0, openSheetCount - 1);
      if (openSheetCount === 0) document.body.classList.remove('sheet-open');
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return createPortal(
    <div className="fixed inset-0 z-[9998] flex items-end justify-center" role="presentation">
      <div
        aria-hidden="true"
        onClick={() => onCloseRef.current?.()}
        className="absolute inset-0 z-0 bg-slate-900/45 animate-fade-in"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        className="sheet-panel relative z-10 w-full max-w-lg bg-white rounded-t-2xl flex flex-col max-h-[85dvh]"
      >
        <div className="flex justify-center pt-2.5 pb-1 shrink-0" aria-hidden="true">
          <span className="w-10 h-1 rounded-full bg-slate-300" />
        </div>
        {title && (
          <div className="flex items-center justify-between gap-3 px-4 pb-2 shrink-0">
            <h3 id={titleId} className="text-base font-bold text-slate-900">
              {title}
            </h3>
            <button
              type="button"
              onClick={() => onCloseRef.current?.()}
              aria-label="Đóng"
              className="w-11 h-11 -mr-2 rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 cursor-pointer"
            >
              <X size={20} />
            </button>
          </div>
        )}
        <div className="px-4 pb-4 overflow-y-auto flex-1">{children}</div>
        {footer && (
          <div className="px-4 pt-3 border-t border-slate-100 shrink-0 pb-[max(1rem,env(safe-area-inset-bottom))]">
            {footer}
          </div>
        )}
        {!footer && <div className="shrink-0 h-[env(safe-area-inset-bottom)]" />}
      </div>
    </div>,
    document.body
  );
}
