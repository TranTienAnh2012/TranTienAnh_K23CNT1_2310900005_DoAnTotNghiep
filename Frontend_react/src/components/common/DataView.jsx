import React, { useState, useEffect, useMemo } from 'react';
import {
  Search,
  Table as TableIcon,
  List,
  LayoutGrid,
  X,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  ChevronDown,
  ChevronUp,
  SlidersHorizontal
} from 'lucide-react';
import { useIsMobile } from '../../hooks/useMediaQuery';
import { MobileCardList } from './MobileRecordCard';
import CompactPagination from './CompactPagination';
import BottomSheet from './BottomSheet';

/**
 * DataView Component - Hỗ trợ 3 chế độ xem đa năng (Table, List, Box),
 * tính năng Ẩn / Xem thêm (giới hạn 3 dòng ban đầu) và Phân trang chuẩn 10 dòng/trang.
 * Trên điện thoại (< 768px) tự chuyển sang danh sách thẻ dựng từ `columns`,
 * thanh công cụ gọn 2 hàng, bộ lọc trong bottom sheet và phân trang gọn.
 */
export default function DataView({
  columns = [],
  data = [],
  keyField = 'id',
  defaultView = 'table', // 'table' | 'list' | 'box'
  searchPlaceholder = 'Tìm kiếm nhanh...',
  searchKeys = [], // Các trường dùng để tìm kiếm (nếu rỗng thì tìm toàn bộ)
  renderListItem = null, // Custom render function cho chế độ 'list'
  renderBoxItem = null,  // Custom render function cho chế độ 'box'
  renderMobileCard = null, // Custom render thẻ trên điện thoại (mặc định dựng từ columns)
  emptyMessage = 'Không tìm thấy dữ liệu phù hợp.',
  actions = null, // Nút thao tác bổ sung trên thanh toolbar (vd: Nút Thêm mới)
  actionButton = null, // Alias tương thích cho actions
  filters = null, // Dropdown lọc bổ sung
  filterComponent = null, // Alias tương thích cho filters
  activeFilterCount = 0, // Số bộ lọc đang áp dụng (hiển thị trên nút Lọc ở mobile)
  stats = null,   // Thống kê nhanh tóm tắt
  pageSize = 10,  // Số lượng phần tử trên mỗi trang khi đã xem thêm (mặc định 10)
  pageSizeOptions = [10, 20, 50, 100], // Tùy chọn số lượng trên mỗi trang
  enablePagination = true, // Bật / tắt phân trang
  enableExpandCollapse = true, // Bật tính năng Ẩn / Xem thêm (3 dòng ban đầu)
  initialLimit = 3, // Giới hạn hiển thị 3 dữ liệu đầu tiên khi thu gọn
  defaultExpanded = false // Trạng thái mở rộng ban đầu (mặc định false: chỉ hiện 3 dòng)
}) {
  const isMobile = useIsMobile();
  const [viewMode, setViewMode] = useState(defaultView);
  const [searchTerm, setSearchTerm] = useState('');
  const [isExpanded, setIsExpanded] = useState(defaultExpanded);
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(pageSize);
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);

  const filterNode = filters || filterComponent;
  const actionNode = actions || actionButton;

  // 1. Lọc dữ liệu theo từ khóa tìm kiếm
  const filteredData = useMemo(() => {
    if (!searchTerm.trim()) return data;
    const term = searchTerm.toLowerCase();

    if (searchKeys.length > 0) {
      return data.filter((item) =>
        searchKeys.some((k) => item[k] && String(item[k]).toLowerCase().includes(term))
      );
    }

    return data.filter((item) =>
      Object.values(item).some(
        (val) => val && typeof val !== 'object' && String(val).toLowerCase().includes(term)
      )
    );
  }, [data, searchTerm, searchKeys]);

  // Reset trang về 1 khi từ khóa tìm kiếm hoặc tổng số phần tử thay đổi
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, data.length]);

  const totalItems = filteredData.length;
  // Trên điện thoại bỏ bước "chỉ hiện 3 dòng rồi bấm Xem thêm" → hiện ngay trang đầu tiên
  const isCollapsedMode = !isMobile && enableExpandCollapse && !isExpanded && totalItems > initialLimit;

  // 2. Tính toán phân trang
  const totalPages = Math.ceil(totalItems / itemsPerPage) || 1;
  const validPage = Math.min(Math.max(1, currentPage), totalPages);

  const startIndex = (validPage - 1) * itemsPerPage;
  const endIndex = Math.min(startIndex + itemsPerPage, totalItems);

  // Dữ liệu hiển thị: Nếu đang thu gọn -> chỉ lấy 3 dòng đầu; Nếu đã xem thêm -> phân trang 10 dòng
  const displayData = useMemo(() => {
    if (isCollapsedMode) {
      return filteredData.slice(0, initialLimit);
    }
    if (!enablePagination) return filteredData;
    return filteredData.slice(startIndex, endIndex);
  }, [filteredData, isCollapsedMode, initialLimit, enablePagination, startIndex, endIndex]);

  // Tạo danh sách số trang thông minh với dấu ba chấm '...'
  const pageNumbers = useMemo(() => {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }

    if (validPage <= 4) {
      return [1, 2, 3, 4, 5, '...', totalPages];
    }

    if (validPage >= totalPages - 3) {
      return [1, '...', totalPages - 4, totalPages - 3, totalPages - 2, totalPages - 1, totalPages];
    }

    return [1, '...', validPage - 1, validPage, validPage + 1, '...', totalPages];
  }, [totalPages, validPage]);

  return (
    <div className="flex flex-col gap-4">
      {/* 1. Stats Bar (nếu có) */}
      {stats && <div className="mb-1">{stats}</div>}

      {isMobile ? (
        /* 2a. Thanh công cụ gọn trên điện thoại: Tìm kiếm + Lọc | Số bản ghi + Tác vụ chính */
        <div className="bg-white p-3 rounded-xl border border-slate-200/90 space-y-2.5">
          <div className="flex items-center gap-2">
            <div className="relative flex-1 min-w-0">
              <Search
                size={17}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
              />
              <input
                type="search"
                inputMode="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder={searchPlaceholder}
                aria-label={searchPlaceholder}
                className="w-full h-11 pl-10 pr-10 rounded-xl border border-slate-300 bg-slate-50 text-slate-800 text-base placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-[#1B4498] focus:bg-white"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm('')}
                  aria-label="Xóa từ khóa"
                  className="absolute right-1 top-1/2 -translate-y-1/2 w-9 h-9 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X size={16} />
                </button>
              )}
            </div>
            {filterNode && (
              <button
                type="button"
                onClick={() => setFilterSheetOpen(true)}
                className={`relative h-11 px-3.5 rounded-xl border text-sm font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer ${
                  activeFilterCount > 0
                    ? 'border-[#1B4498] bg-blue-50 text-[#1B4498]'
                    : 'border-slate-300 bg-white text-slate-700'
                }`}
              >
                <SlidersHorizontal size={17} />
                Lọc
                {activeFilterCount > 0 && (
                  <span className="min-w-[20px] h-5 px-1 rounded-full bg-[#1B4498] text-white text-[11px] font-bold inline-flex items-center justify-center">
                    {activeFilterCount}
                  </span>
                )}
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 min-h-[36px]">
            <span className="text-[13px] text-slate-500 tabular-nums shrink-0">
              <b className="text-slate-800">{totalItems}</b> bản ghi
              {searchTerm ? ' khớp' : ''}
            </span>
            {actionNode && (
              <div className="m-actions flex items-center gap-2 flex-wrap justify-end min-w-0 max-w-full">{actionNode}</div>
            )}
          </div>

          {filterNode && (
            <BottomSheet
              isOpen={filterSheetOpen}
              onClose={() => setFilterSheetOpen(false)}
              title="Bộ lọc"
              footer={
                <button
                  type="button"
                  onClick={() => setFilterSheetOpen(false)}
                  className="w-full h-12 rounded-xl bg-[#1B4498] hover:bg-[#15367A] text-white text-[15px] font-semibold cursor-pointer"
                >
                  Xem {totalItems} kết quả
                </button>
              }
            >
              <div className="m-filters">{filterNode}</div>
            </BottomSheet>
          )}
        </div>
      ) : (
      /* 2b. Controls Toolbar desktop: Hàng 1 (Search + View Switcher + Actions) & Hàng 2 (Filters) */
      <div className="bg-white p-3.5 sm:px-4 rounded-xl border border-slate-200/90 shadow-sm space-y-3">
        {/* Hàng 1: Search + Record Count (Trái) | View Switcher + Actions (Phải) */}
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          {/* Left: Search input & Quick status */}
          <div className="flex items-center gap-2.5 flex-wrap flex-1 min-w-0">
            <div className="relative w-full sm:w-72 md:w-80">
              <Search
                size={15}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
              />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder={searchPlaceholder}
                className="w-full h-10 pl-9 pr-8 py-2 rounded-lg border border-slate-300 bg-slate-50 text-slate-800 text-base sm:text-sm placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-[#1B4498] focus:bg-white transition-all"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5 rounded transition-colors cursor-pointer"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            {/* Quick status & Toggle button */}
            <div className="flex items-center gap-2 text-xs shrink-0">
              {isCollapsedMode ? (
                <span className="text-slate-500 font-medium whitespace-nowrap">
                  Đang xem <b className="text-slate-800 font-bold">{Math.min(initialLimit, totalItems)}</b> / {totalItems} bản ghi
                </span>
              ) : (
                <span className="text-slate-500 font-medium whitespace-nowrap">
                  Đang xem <b className="text-slate-800 font-bold">{startIndex + 1} - {endIndex}</b> / {totalItems} bản ghi
                </span>
              )}

              {enableExpandCollapse && totalItems > initialLimit && (
                <button
                  type="button"
                  onClick={() => {
                    setIsExpanded(!isExpanded);
                    if (isExpanded) setCurrentPage(1);
                  }}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                    isExpanded
                      ? 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                      : 'bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200/80'
                  }`}
                >
                  {isExpanded ? (
                    <>
                      <ChevronUp size={13} />
                      <span>Ẩn bớt ({initialLimit} dòng)</span>
                    </>
                  ) : (
                    <>
                      <ChevronDown size={13} />
                      <span>Xem thêm</span>
                    </>
                  )}
                </button>
              )}
            </div>
          </div>

          {/* Right: View Switcher (Table / List / Box) + Actions Button */}
          <div className="flex items-center flex-wrap gap-2 w-full xl:w-auto justify-between xl:justify-end shrink-0">
            {/* Segmented View Switcher */}
            <div className="inline-flex bg-slate-100 p-0.5 rounded-lg border border-slate-200 shrink-0">
              <button
                type="button"
                onClick={() => setViewMode('table')}
                title="Chế độ Bảng (Table View)"
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold transition-all duration-150 cursor-pointer ${
                  viewMode === 'table'
                    ? 'bg-white text-blue-600 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <TableIcon size={14} />
                <span className="hidden md:inline">Bảng</span>
              </button>

              <button
                type="button"
                onClick={() => setViewMode('list')}
                title="Chế độ Dòng (Row / List View)"
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold transition-all duration-150 cursor-pointer ${
                  viewMode === 'list'
                    ? 'bg-white text-blue-600 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <List size={14} />
                <span className="hidden md:inline">Dòng</span>
              </button>

              <button
                type="button"
                onClick={() => setViewMode('box')}
                title="Chế độ Hộp (Box / Grid View)"
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold transition-all duration-150 cursor-pointer ${
                  viewMode === 'box'
                    ? 'bg-white text-blue-600 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <LayoutGrid size={14} />
                <span className="hidden md:inline">Hộp</span>
              </button>
            </div>

            {/* Action buttons (Thêm mới, ...) */}
            {(actions || actionButton) && (
              <div className="flex items-center flex-wrap gap-2">
                {actions || actionButton}
              </div>
            )}
          </div>
        </div>

        {/* Hàng 2: Thanh bộ lọc (dàn ngang toàn chiều rộng, tách biệt hoàn toàn với nút hành động) */}
        {filterNode && (
          <div className="pt-2.5 border-t border-slate-100 w-full">
            {filterNode}
          </div>
        )}
      </div>
      )}

      {/* 3. Content Views */}
      {totalItems === 0 ? (
        <div className="bg-white rounded-2xl border-2 border-dashed border-slate-200 py-12 px-6 text-center text-slate-500 flex flex-col items-center gap-2.5">
          <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center text-slate-400 mb-1">
            <Search size={22} />
          </div>
          <div className="text-sm font-semibold text-slate-800">{emptyMessage}</div>
          <div className="text-xs text-slate-400 max-w-sm">
            {searchTerm ? 'Thử tìm kiếm với từ khóa khác hoặc xóa bớt tiêu chí lọc.' : 'Chưa có bản ghi nào trong hệ thống.'}
          </div>
        </div>
      ) : isMobile ? (
        /* MODE MOBILE: Danh sách thẻ dựng từ columns */
        <MobileCardList
          columns={columns}
          data={displayData}
          keyField={keyField}
          renderMobileCard={renderMobileCard}
        />
      ) : viewMode === 'table' ? (
        /* MODE 1: TABLE VIEW */
        <div className="bg-white rounded-xl border border-slate-200/90 overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse table-auto">
              <thead>
                <tr className="bg-slate-50/90 border-b border-slate-200 text-slate-600 font-semibold uppercase tracking-wider text-[11px]">
                  {columns.map((col, idx) => {
                    const isAction = col.header === 'Thao tác' || col.header === 'Thao Tác' || col.isAction || idx === columns.length - 1;
                    return (
                      <th
                        key={idx}
                        className={`px-3 py-2.5 text-[11px] font-bold ${
                          isAction
                            ? 'md:sticky md:right-0 bg-slate-50/95 md:backdrop-blur-sm md:shadow-[-4px_0_6px_-2px_rgba(0,0,0,0.06)] text-center whitespace-nowrap md:z-10'
                            : 'whitespace-nowrap'
                        } ${col.headerClassName || ''}`}
                        style={{ width: col.width || 'auto' }}
                      >
                        {col.header}
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {displayData.map((row, rIdx) => (
                  <tr
                    key={row[keyField] || rIdx}
                    className="hover:bg-slate-50/80 transition-colors duration-150 group"
                  >
                    {columns.map((col, cIdx) => {
                      const isAction = col.header === 'Thao tác' || col.header === 'Thao Tác' || col.isAction || cIdx === columns.length - 1;
                      return (
                        <td
                          key={cIdx}
                          className={`px-3 py-2 align-middle text-slate-700 text-xs ${
                            isAction
                              ? 'md:sticky md:right-0 bg-white group-hover:bg-slate-50/95 md:shadow-[-4px_0_6px_-2px_rgba(0,0,0,0.06)] text-center whitespace-nowrap md:z-10'
                              : col.nowrap !== false
                              ? 'whitespace-nowrap'
                              : ''
                          } ${col.cellClassName || ''}`}
                        >
                          {col.render ? col.render(row) : row[col.accessor]}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Thanh Xem thêm khi đang ở chế độ thu gọn 3 dòng */}
          {isCollapsedMode && (
            <div className="p-3 bg-slate-50/90 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-600">
              <span className="text-slate-500">
                Hiển thị <b className="text-slate-800 font-bold">{Math.min(initialLimit, totalItems)}</b> trong tổng số <b className="text-slate-800 font-bold">{totalItems}</b> bản ghi
              </span>
              <button
                type="button"
                onClick={() => setIsExpanded(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 active:scale-[0.99] text-white font-semibold rounded-lg shadow-sm shadow-blue-500/20 transition-all cursor-pointer"
              >
                <span>Xem thêm danh sách ({totalItems - initialLimit} bản ghi khác)</span>
                <ChevronDown size={15} />
              </button>
            </div>
          )}
        </div>
      ) : viewMode === 'list' ? (
        /* MODE 2: ROW / LIST VIEW */
        <div className="flex flex-col gap-2.5">
          {displayData.map((item, idx) => {
            if (renderListItem) {
              return <React.Fragment key={item[keyField] || idx}>{renderListItem(item)}</React.Fragment>;
            }

            // Fallback generic row renderer
            return (
              <div
                key={item[keyField] || idx}
                className="bg-white rounded-xl border border-slate-200 p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 shadow-sm hover:border-slate-300 hover:shadow-md transition-all duration-150"
              >
                <div className="flex items-center gap-3.5 flex-1 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#1B4498] flex items-center justify-center font-bold text-sm flex-shrink-0 border border-blue-100">
                    {String(item.ten || item.ho_ten || item.ma || item.id || '#').charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-bold text-slate-900 truncate">
                      {item.ho_ten || item.ten_khoa || item.ten_lop || item.ten_mon || item.ten_hoc_ky || item.username}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5 truncate">
                      Mã: <b className="text-slate-700">{item.ma_sv || item.ma_gv || item.ma_khoa || item.ma_lop || item.ma_mon || item.id}</b>
                      {item.email && ` • ${item.email}`}
                      {item.khoa_ten && ` • ${item.khoa_ten}`}
                    </div>
                  </div>
                </div>

                {/* Right side items */}
                <div className="flex items-center flex-wrap gap-2 justify-end flex-shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100">
                  {columns.slice(-2).map((col, cIdx) => (
                    <div key={cIdx}>{col.render ? col.render(item) : item[col.accessor]}</div>
                  ))}
                </div>
              </div>
            );
          })}

          {/* Nút Xem thêm khi List View đang thu gọn */}
          {isCollapsedMode && (
            <div className="p-3 bg-white rounded-xl border border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-600 shadow-sm">
              <span className="text-slate-500">
                Hiển thị <b className="text-slate-800 font-bold">{Math.min(initialLimit, totalItems)}</b> trong tổng số <b className="text-slate-800 font-bold">{totalItems}</b> bản ghi
              </span>
              <button
                type="button"
                onClick={() => setIsExpanded(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 active:scale-[0.99] text-white font-semibold rounded-lg shadow-sm shadow-blue-500/20 transition-all cursor-pointer"
              >
                <span>Xem thêm danh sách ({totalItems - initialLimit} bản ghi khác)</span>
                <ChevronDown size={15} />
              </button>
            </div>
          )}
        </div>
      ) : (
        /* MODE 3: BOX / GRID VIEW */
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {displayData.map((item, idx) => {
              if (renderBoxItem) {
                return <React.Fragment key={item[keyField] || idx}>{renderBoxItem(item)}</React.Fragment>;
              }

              // Fallback generic card box renderer
              return (
                <div
                  key={item[keyField] || idx}
                  className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col justify-between gap-3.5 shadow-sm hover:border-blue-400 hover:-translate-y-0.5 hover:shadow-md transition-all duration-150"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center font-bold text-base flex-shrink-0 border border-blue-100">
                      {String(item.ten || item.ho_ten || item.ma || item.id || '#').charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-bold text-slate-900 truncate">
                        {item.ho_ten || item.ten_khoa || item.ten_lop || item.ten_mon || item.ten_hoc_ky || item.username}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {item.ma_sv || item.ma_gv || item.ma_khoa || item.ma_lop || item.ma_mon || `ID: ${item.id}`}
                      </div>
                    </div>
                  </div>

                  <div className="text-xs text-slate-600 flex flex-col gap-1 border-t border-slate-100 pt-2.5">
                    {item.email && <div className="truncate">Email: <b className="text-slate-800">{item.email}</b></div>}
                    {item.khoa_ten && <div className="truncate">Khoa: <b className="text-slate-800">{item.khoa_ten}</b></div>}
                    {item.lop_ten && <div className="truncate">Lớp: <b className="text-slate-800">{item.lop_ten}</b></div>}
                    {item.so_tin_chi && <div>Số tín chỉ: <b className="text-slate-800">{item.so_tin_chi} TC</b></div>}
                  </div>

                  <div className="flex justify-end gap-2 border-t border-slate-100 pt-2.5">
                    {columns.slice(-1).map((col, cIdx) => (
                      <div key={cIdx}>{col.render ? col.render(item) : item[col.accessor]}</div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Nút Xem thêm khi Box View đang thu gọn */}
          {isCollapsedMode && (
            <div className="p-3 bg-white rounded-xl border border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-600 shadow-sm">
              <span className="text-slate-500">
                Hiển thị <b className="text-slate-800 font-bold">{Math.min(initialLimit, totalItems)}</b> trong tổng số <b className="text-slate-800 font-bold">{totalItems}</b> bản ghi
              </span>
              <button
                type="button"
                onClick={() => setIsExpanded(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 active:scale-[0.99] text-white font-semibold rounded-lg shadow-sm shadow-blue-500/20 transition-all cursor-pointer"
              >
                <span>Xem thêm danh sách ({totalItems - initialLimit} bản ghi khác)</span>
                <ChevronDown size={15} />
              </button>
            </div>
          )}
        </div>
      )}

      {/* 4a. Phân trang gọn trên điện thoại */}
      {isMobile && enablePagination && totalItems > 0 && (
        <CompactPagination
          page={validPage}
          totalPages={totalPages}
          onChange={setCurrentPage}
          summary={`Hiển thị ${startIndex + 1}–${endIndex} / ${totalItems} bản ghi`}
        />
      )}

      {/* 4b. Pagination Footer Bar desktop (Hiển thị khi đã bấm Xem thêm và có phân trang) */}
      {!isMobile && !isCollapsedMode && enablePagination && totalItems > 0 && (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3.5 bg-white p-3.5 sm:px-5 rounded-xl border border-slate-200/90 shadow-sm text-xs text-slate-600">
          {/* Left: Số dòng trên mỗi trang & Thông tin hiển thị */}
          <div className="flex items-center gap-3 flex-wrap">
            <div className="flex items-center gap-1.5">
              <span className="text-slate-500">Hiển thị</span>
              <select
                value={itemsPerPage}
                onChange={(e) => {
                  setItemsPerPage(Number(e.target.value));
                  setCurrentPage(1);
                }}
                className="px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-lg font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 cursor-pointer"
              >
                {pageSizeOptions.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
              <span className="text-slate-500">dòng / trang</span>
            </div>

            <div className="hidden sm:inline-block w-px h-4 bg-slate-200" />

            <span className="text-slate-500 font-medium">
              Đang xem <b className="text-slate-800 font-semibold">{startIndex + 1}</b> -{' '}
              <b className="text-slate-800 font-semibold">{endIndex}</b> /{' '}
              <b className="text-slate-800 font-semibold">{totalItems}</b> bản ghi
            </span>

            {/* Nút Ẩn / Thu gọn về 3 dòng */}
            {enableExpandCollapse && totalItems > initialLimit && (
              <button
                type="button"
                onClick={() => {
                  setIsExpanded(false);
                  setCurrentPage(1);
                }}
                title="Thu gọn lại chỉ hiển thị 3 dữ liệu đầu tiên"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-lg transition-all cursor-pointer ml-1"
              >
                <ChevronUp size={14} />
                <span>Ẩn bớt (3 dòng)</span>
              </button>
            )}
          </div>

          {/* Right: Nút điều hướng số trang */}
          <div className="flex items-center flex-wrap justify-center gap-1">
            <button
              type="button"
              onClick={() => setCurrentPage(1)}
              disabled={validPage === 1}
              title="Về trang đầu tiên"
              className="p-2 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-35 disabled:cursor-not-allowed transition-all cursor-pointer"
            >
              <ChevronsLeft size={16} />
            </button>

            <button
              type="button"
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={validPage === 1}
              title="Trang trước"
              className="p-2 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-35 disabled:cursor-not-allowed transition-all cursor-pointer"
            >
              <ChevronLeft size={16} />
            </button>

            {/* Các nút bấm số trang */}
            <div className="flex items-center flex-wrap justify-center gap-1 mx-0.5">
              {pageNumbers.map((p, idx) =>
                p === '...' ? (
                  <span key={`dots-${idx}`} className="px-1.5 py-1 text-slate-400 select-none font-bold">
                    ...
                  </span>
                ) : (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setCurrentPage(p)}
                    className={`min-w-[34px] h-8 px-2 rounded-lg font-bold text-xs transition-all cursor-pointer ${
                      validPage === p
                        ? 'bg-[#1B4498] text-white shadow-sm'
                        : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {p}
                  </button>
                )
              )}
            </div>

            <button
              type="button"
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={validPage === totalPages}
              title="Trang kế tiếp"
              className="p-2 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-35 disabled:cursor-not-allowed transition-all cursor-pointer"
            >
              <ChevronRight size={16} />
            </button>

            <button
              type="button"
              onClick={() => setCurrentPage(totalPages)}
              disabled={validPage === totalPages}
              title="Đến trang cuối cùng"
              className="p-2 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-35 disabled:cursor-not-allowed transition-all cursor-pointer"
            >
              <ChevronsRight size={16} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
