import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, MoreHorizontal } from 'lucide-react';
import BottomSheet from './BottomSheet';

/**
 * Hệ thống hiển thị bản ghi dạng thẻ trên điện thoại, dựng tự động từ cấu hình `columns`
 * dùng chung với bảng desktop.
 *
 * Thuộc tính tùy chọn trên mỗi cột:
 *   mobile: 'title' | 'subtitle' | 'badge' | 'meta' | 'hidden' | 'actions'
 *   mobileLabel: nhãn hiển thị trên thẻ (mặc định = header)
 *   mobileRender: (row) => node  — cách hiển thị riêng trên thẻ
 *   mobileActions: (row) => [{ label, icon: Icon, onClick, tone: 'default'|'primary'|'danger', disabled }]
 *     → nếu khai báo, thao tác được gom vào nút "⋯" mở bottom sheet.
 */

const ACTION_HEADER_RE = /thao\s*t[áa]c|h[àa]nh\s*đ[ộo]ng|actions?/i;
const STATUS_HEADER_RE = /tr[ạa]ng\s*th[áa]i|status|c[ổo]ng/i;
const TITLE_ACCESSOR_RE = /(^ho_ten$|^ten_|_name$|^name$|^title$|^tieu_de|^ten$)/i;
const SUBTITLE_ACCESSOR_RE = /(^ma_|^ma$|code|username|^so_bao_danh)/i;
const MAX_VISIBLE_META = 4;

const isActionColumn = (col, idx, total) =>
  col.mobile === 'actions' ||
  col.isAction === true ||
  ACTION_HEADER_RE.test(String(col.header || '')) ||
  (idx === total - 1 && !col.accessor && typeof col.render === 'function' && !col.mobile);

export function buildMobileSchema(columns = []) {
  const total = columns.length;
  const entries = columns.map((col, idx) => ({ col, idx }));

  const explicit = (role) => entries.filter(({ col }) => col.mobile === role);

  const actions = entries.filter(({ col, idx }) => isActionColumn(col, idx, total));
  const actionIdx = new Set(actions.map((e) => e.idx));
  const usable = entries.filter(({ col, idx }) => !actionIdx.has(idx) && col.mobile !== 'hidden');

  let title = explicit('title')[0];
  if (!title) {
    title =
      usable.find(({ col }) => !col.mobile && TITLE_ACCESSOR_RE.test(String(col.accessor || ''))) ||
      usable.find(({ col }) => !col.mobile && col.accessor !== 'id') ||
      usable[0];
  }

  let subtitle = explicit('subtitle')[0];
  if (!subtitle) {
    subtitle = usable.find(
      ({ col, idx }) =>
        !col.mobile && idx !== title?.idx && SUBTITLE_ACCESSOR_RE.test(String(col.accessor || ''))
    );
  }

  const taken = new Set([title?.idx, subtitle?.idx].filter((v) => v !== undefined));

  const badges = usable.filter(
    ({ col, idx }) =>
      !taken.has(idx) &&
      (col.mobile === 'badge' || (!col.mobile && STATUS_HEADER_RE.test(String(col.header || ''))))
  );
  badges.forEach(({ idx }) => taken.add(idx));

  // Cột ID kỹ thuật chỉ hiển thị khi không có phụ đề nào khác
  const meta = usable.filter(({ col, idx }) => {
    if (taken.has(idx)) return false;
    if (!col.mobile && col.accessor === 'id' && subtitle) return false;
    return !col.mobile || col.mobile === 'meta';
  });

  return {
    title: title?.col || null,
    subtitle: subtitle?.col || null,
    badges: badges.map((e) => e.col),
    meta: meta.map((e) => e.col),
    actions: actions.map((e) => e.col)
  };
}

const renderCell = (col, row) => {
  if (!col) return null;
  if (typeof col.mobileRender === 'function') return col.mobileRender(row);
  if (typeof col.render === 'function') return col.render(row);
  const value = row?.[col.accessor];
  return value === null || value === undefined || value === '' ? '—' : value;
};

const TONE_CLASS = {
  default: 'text-slate-800',
  primary: 'text-[#1B4498]',
  danger: 'text-rose-600'
};

function ActionSheetButton({ row, items }) {
  const [open, setOpen] = useState(false);
  if (items.length === 0) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Thêm thao tác"
        className="w-11 h-11 rounded-xl border border-slate-200 text-slate-600 flex items-center justify-center hover:bg-slate-50 active:bg-slate-100 cursor-pointer shrink-0"
      >
        <MoreHorizontal size={20} />
      </button>
      <BottomSheet isOpen={open} onClose={() => setOpen(false)} title="Thao tác">
        <ul className="divide-y divide-slate-100 -mx-1">
          {items.map((item, i) => {
            const Icon = item.icon;
            return (
              <li key={`${item.label}-${i}`}>
                <button
                  type="button"
                  disabled={item.disabled}
                  onClick={() => {
                    setOpen(false);
                    item.onClick?.(row);
                  }}
                  className={`w-full min-h-[52px] px-2 flex items-center gap-3 text-[15px] font-semibold rounded-lg hover:bg-slate-50 active:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer ${
                    TONE_CLASS[item.tone || 'default']
                  }`}
                >
                  {Icon && <Icon size={19} className="shrink-0" />}
                  <span className="text-left">{item.label}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </BottomSheet>
    </>
  );
}

export function MobileRecordCard({ row, schema }) {
  const [showAll, setShowAll] = useState(false);
  const visibleMeta = showAll ? schema.meta : schema.meta.slice(0, MAX_VISIBLE_META);
  const hiddenCount = schema.meta.length - MAX_VISIBLE_META;

  const sheetActionCols = schema.actions.filter((c) => typeof c.mobileActions === 'function');
  const inlineActionCols = schema.actions.filter((c) => typeof c.mobileActions !== 'function');

  // Thao tác có cấu trúc: 1 thao tác chính hiển thị thành nút rõ ràng, phần còn lại gom vào "⋯"
  const actionItems = sheetActionCols
    .flatMap((col) => col.mobileActions(row) || [])
    .filter(Boolean);
  const primaryItem = actionItems.find((it) => it.primary) || actionItems[0];
  const sheetItems = actionItems.filter((it) => it !== primaryItem);
  const PrimaryIcon = primaryItem?.icon;

  const hasFooter = inlineActionCols.length > 0 || actionItems.length > 0;

  return (
    <article className="m-card bg-white rounded-xl border border-slate-200 p-4">
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1 basis-[170px] space-y-1">
          {schema.title && (
            <div className="text-[15px] font-bold text-slate-900 leading-snug break-words">
              {renderCell(schema.title, row)}
            </div>
          )}
          {schema.subtitle && (
            <div className="text-[13px] text-slate-500 break-words">{renderCell(schema.subtitle, row)}</div>
          )}
        </div>
        {schema.badges.length > 0 && (
          <div className="flex flex-wrap items-center justify-end gap-1.5 shrink-0 max-w-full">
            {schema.badges.map((col, i) => (
              <div key={i}>{renderCell(col, row)}</div>
            ))}
          </div>
        )}
      </header>

      {visibleMeta.length > 0 && (
        <dl className="mt-3 pt-3 border-t border-slate-100 grid grid-cols-[minmax(72px,30%)_1fr] gap-x-3 gap-y-2.5 text-[13px]">
          {visibleMeta.map((col, i) => (
            <React.Fragment key={i}>
              <dt className="text-slate-500 leading-5">{col.mobileLabel || col.header}</dt>
              <dd className="m-card-value text-slate-800 min-w-0 break-words leading-5">{renderCell(col, row)}</dd>
            </React.Fragment>
          ))}
        </dl>
      )}

      {hiddenCount > 0 && (
        <button
          type="button"
          onClick={() => setShowAll((v) => !v)}
          className="mt-2 min-h-[40px] inline-flex items-center gap-1 text-[13px] font-semibold text-[#1B4498] cursor-pointer"
        >
          {showAll ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
          {showAll ? 'Thu gọn' : `Xem thêm ${hiddenCount} thông tin`}
        </button>
      )}

      {hasFooter && (
        <footer className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
          {inlineActionCols.map((col, i) => (
            <div key={i} className="m-touch flex-1 min-w-0 flex items-center justify-end flex-wrap gap-2">
              {renderCell(col, row)}
            </div>
          ))}
          {primaryItem && (
            <button
              type="button"
              disabled={primaryItem.disabled}
              onClick={() => primaryItem.onClick?.(row)}
              className={`flex-1 min-w-0 h-11 px-4 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer ${
                primaryItem.tone === 'danger'
                  ? 'bg-rose-50 text-rose-700 active:bg-rose-100'
                  : 'bg-blue-50 text-[#1B4498] active:bg-blue-100'
              }`}
            >
              {PrimaryIcon && <PrimaryIcon size={18} className="shrink-0" />}
              <span className="truncate">{primaryItem.label}</span>
            </button>
          )}
          <ActionSheetButton row={row} items={sheetItems} />
        </footer>
      )}
    </article>
  );
}

/**
 * Danh sách thẻ cho điện thoại.
 */
export function MobileCardList({
  columns = [],
  data = [],
  keyField = 'id',
  renderMobileCard,
  emptyMessage,
  className = 'flex flex-col gap-3'
}) {
  const schema = useMemo(
    () => (renderMobileCard ? null : buildMobileSchema(columns)),
    [columns, renderMobileCard]
  );

  if ((!data || data.length === 0) && emptyMessage) {
    return (
      <div className="bg-white rounded-xl border border-dashed border-slate-200 py-10 px-4 text-center text-sm text-slate-500">
        {emptyMessage}
      </div>
    );
  }

  return (
    <div className={className}>
      {data.map((row, idx) => (
        <React.Fragment key={row?.[keyField] ?? idx}>
          {renderMobileCard ? renderMobileCard(row, idx) : <MobileRecordCard row={row} schema={schema} />}
        </React.Fragment>
      ))}
    </div>
  );
}

/**
 * Chân thẻ thao tác chuẩn cho thẻ tự viết: 1 nút chính rõ chữ + nút "⋯" chứa phần còn lại.
 * items: [{ label, icon, onClick, tone, disabled, primary }]
 */
export function MobileActionFooter({ row, items = [], className = '' }) {
  const list = items.filter(Boolean);
  if (list.length === 0) return null;
  const primaryItem = list.find((it) => it.primary) || list[0];
  const rest = list.filter((it) => it !== primaryItem);
  const PrimaryIcon = primaryItem.icon;

  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <button
        type="button"
        disabled={primaryItem.disabled}
        onClick={() => primaryItem.onClick?.(row)}
        className={`flex-1 min-w-0 h-11 px-4 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer ${
          primaryItem.tone === 'danger'
            ? 'bg-rose-50 text-rose-700 active:bg-rose-100'
            : 'bg-blue-50 text-[#1B4498] active:bg-blue-100'
        }`}
      >
        {PrimaryIcon && <PrimaryIcon size={18} className="shrink-0" />}
        <span className="truncate">{primaryItem.label}</span>
      </button>
      <ActionSheetButton row={row} items={rest} />
    </div>
  );
}

export default MobileRecordCard;
