import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

/**
 * Phân trang gọn cho điện thoại: ‹  Trang 2 / 5  ›  (nút chạm 44px).
 */
export default function CompactPagination({ page, totalPages, onChange, summary }) {
  if (!totalPages || totalPages <= 1) {
    return summary ? <p className="text-center text-[13px] text-slate-500 py-1">{summary}</p> : null;
  }

  return (
    <div className="flex flex-col items-center gap-2">
      <div className="flex items-center justify-between w-full gap-2">
        <button
          type="button"
          onClick={() => onChange(Math.max(1, page - 1))}
          disabled={page <= 1}
          className="h-11 px-4 rounded-xl border border-slate-200 bg-white text-slate-700 text-sm font-semibold inline-flex items-center gap-1 disabled:opacity-40 disabled:cursor-not-allowed active:bg-slate-100 cursor-pointer"
        >
          <ChevronLeft size={18} />
          Trước
        </button>
        <span className="text-sm text-slate-600 tabular-nums">
          Trang <b className="text-slate-900">{page}</b> / {totalPages}
        </span>
        <button
          type="button"
          onClick={() => onChange(Math.min(totalPages, page + 1))}
          disabled={page >= totalPages}
          className="h-11 px-4 rounded-xl border border-slate-200 bg-white text-slate-700 text-sm font-semibold inline-flex items-center gap-1 disabled:opacity-40 disabled:cursor-not-allowed active:bg-slate-100 cursor-pointer"
        >
          Sau
          <ChevronRight size={18} />
        </button>
      </div>
      {summary && <p className="text-[13px] text-slate-500">{summary}</p>}
    </div>
  );
}
