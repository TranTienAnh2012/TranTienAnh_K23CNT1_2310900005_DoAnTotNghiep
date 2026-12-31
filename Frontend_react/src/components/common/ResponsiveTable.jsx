import React from 'react';
import { useIsMobile } from '../../hooks/useMediaQuery';
import { MobileCardList } from './MobileRecordCard';

/**
 * Bảng đáp ứng: ≥768px hiển thị <table>, <768px tự chuyển sang danh sách thẻ.
 *
 * Props:
 *   columns: [{ header, accessor, render, width, headerClassName, cellClassName, nowrap,
 *               mobile, mobileLabel, mobileRender, mobileActions }]
 *   data, keyField, emptyMessage
 *   renderMobileCard(row, idx): tùy biến hoàn toàn thẻ trên điện thoại
 *   rowClassName(row): class bổ sung cho từng <tr>
 *   stickyActions: cố định cột thao tác bên phải trên desktop (mặc định true)
 *   className: class cho khung bảng
 *   dense: giảm padding ô
 */
export default function ResponsiveTable({
  columns = [],
  data = [],
  keyField = 'id',
  emptyMessage = 'Chưa có dữ liệu.',
  renderMobileCard,
  rowClassName,
  onRowClick,
  stickyActions = true,
  className = '',
  dense = false,
  forceMobile = false
}) {
  const isMobile = useIsMobile();

  if (!data || data.length === 0) {
    return (
      <div className="bg-white rounded-xl border border-dashed border-slate-200 py-10 px-4 text-center text-sm text-slate-500">
        {emptyMessage}
      </div>
    );
  }

  if (isMobile || forceMobile) {
    return (
      <MobileCardList
        columns={columns}
        data={data}
        keyField={keyField}
        renderMobileCard={renderMobileCard}
      />
    );
  }

  const isAction = (col, idx) =>
    stickyActions &&
    (col.isAction || col.mobile === 'actions' || /thao\s*t[áa]c/i.test(String(col.header || '')));

  const cellPad = dense ? 'px-3 py-2' : 'px-3.5 py-2.5';

  return (
    <div className={`bg-white rounded-xl border border-slate-200/90 overflow-hidden ${className}`}>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="bg-slate-50/90 border-b border-slate-200 text-slate-600 uppercase tracking-wider text-[11px]">
              {columns.map((col, idx) => (
                <th
                  key={idx}
                  style={{ width: col.width || 'auto' }}
                  className={`${cellPad} font-bold whitespace-nowrap ${
                    isAction(col, idx)
                      ? 'sticky right-0 bg-slate-50/95 shadow-[-4px_0_6px_-2px_rgba(0,0,0,0.06)] text-center z-10'
                      : ''
                  } ${col.headerClassName || ''}`}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {data.map((row, rIdx) => (
              <tr
                key={row?.[keyField] ?? rIdx}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                className={`group hover:bg-slate-50/80 transition-colors ${onRowClick ? 'cursor-pointer' : ''} ${
                  rowClassName ? rowClassName(row) || '' : ''
                }`}
              >
                {columns.map((col, cIdx) => (
                  <td
                    key={cIdx}
                    className={`${cellPad} align-middle text-slate-700 ${
                      isAction(col, cIdx)
                        ? 'sticky right-0 bg-white group-hover:bg-slate-50 shadow-[-4px_0_6px_-2px_rgba(0,0,0,0.06)] text-center whitespace-nowrap z-10'
                        : col.nowrap === false
                          ? ''
                          : 'whitespace-nowrap'
                    } ${col.cellClassName || ''}`}
                  >
                    {col.render ? col.render(row, rIdx) : row?.[col.accessor]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
