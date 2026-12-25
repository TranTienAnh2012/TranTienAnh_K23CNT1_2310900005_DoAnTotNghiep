import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  Search,
  ChevronDown,
  X,
  Check,
  Users,
  User,
  Building2,
  Clock,
  Globe,
  RotateCcw
} from 'lucide-react';

const RECENT_STORAGE_KEY = 'smartedu_recent_course_ids';
const MAX_RECENT = 4;
const INITIAL_VISIBLE_LIMIT = 40;

function normalizeText(value = '') {
  return String(value)
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function getRecentCourseIds() {
  try {
    const raw = localStorage.getItem(RECENT_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

function pushRecentCourseId(courseId) {
  if (!courseId) return;
  try {
    const strId = String(courseId);
    const prev = getRecentCourseIds().filter((id) => id !== strId);
    localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify([strId, ...prev].slice(0, MAX_RECENT)));
  } catch {
    // Bỏ qua lỗi lưu localStorage nếu trình duyệt hạn chế
  }
}

function getSessionProgress(course) {
  const scheduled = Number(course?.total_sessions ?? 0);
  const required = Number(course?.so_buoi_hoc || 15);
  if (scheduled <= 0) {
    return { status: 'empty', scheduled, required, label: `0/${required} buổi` };
  }
  if (scheduled < required) {
    return { status: 'incomplete', scheduled, required, label: `${scheduled}/${required} buổi` };
  }
  return { status: 'done', scheduled, required, label: `${scheduled}/${required} buổi` };
}

function buildSearchHaystack(course) {
  return normalizeText(
    [
      course.ma_lhp,
      course.ten_lhp,
      course.ma_mon,
      course.ten_mon,
      course.ten_giang_vien,
      course.enrolled_class_names,
      course.ten_khoa,
      course.ma_khoa,
      course.ten_hoc_ky,
      course.nam_hoc
    ]
      .filter(Boolean)
      .join(' ')
  );
}

function matchesAllTokens(course, tokens) {
  if (tokens.length === 0) return true;
  const hay = buildSearchHaystack(course);
  return tokens.every((tok) => hay.includes(tok));
}

function matchesProgressFilter(course, filterKey) {
  if (filterKey === 'all') return true;
  const { status } = getSessionProgress(course);
  if (filterKey === 'empty') return status === 'empty';
  if (filterKey === 'incomplete') return status === 'empty' || status === 'incomplete';
  if (filterKey === 'done') return status === 'done';
  return true;
}

/**
 * Tô sáng nhẹ phần từ khóa trùng khớp (hoạt động tốt với tiếng Việt có dấu / không dấu)
 */
function HighlightText({ text, query }) {
  const raw = String(text || '');
  if (!raw || !query) return raw;
  const tokens = normalizeText(query)
    .split(/\s+/)
    .filter((t) => t.length >= 2);
  if (tokens.length === 0) return raw;

  const normChars = [];
  const normToOrig = [];
  for (let i = 0; i < raw.length; i += 1) {
    const ch = raw[i];
    const normCh = normalizeText(ch);
    for (let j = 0; j < normCh.length; j += 1) {
      normChars.push(normCh[j]);
      normToOrig.push(i);
    }
  }
  const normStr = normChars.join('');
  const ranges = [];
  tokens.forEach((tok) => {
    let idx = normStr.indexOf(tok);
    while (idx !== -1) {
      const startOrig = normToOrig[idx];
      const endOrig = normToOrig[idx + tok.length - 1] + 1;
      ranges.push([startOrig, endOrig]);
      idx = normStr.indexOf(tok, idx + tok.length);
    }
  });
  if (ranges.length === 0) return raw;

  // Gộp các đoạn chồng lấn
  ranges.sort((a, b) => a[0] - b[0]);
  const merged = [ranges[0]];
  for (let i = 1; i < ranges.length; i += 1) {
    const prev = merged[merged.length - 1];
    if (ranges[i][0] <= prev[1]) {
      prev[1] = Math.max(prev[1], ranges[i][1]);
    } else {
      merged.push(ranges[i]);
    }
  }

  const parts = [];
  let cursor = 0;
  merged.forEach(([start, end], i) => {
    if (start > cursor) parts.push(raw.slice(cursor, start));
    parts.push(
      <mark key={i} className="bg-amber-200/80 text-slate-900 rounded px-0.5 font-semibold">
        {raw.slice(start, end)}
      </mark>
    );
    cursor = end;
  });
  if (cursor < raw.length) parts.push(raw.slice(cursor));
  return parts;
}

/**
 * Searchable Course Combobox dùng Portal (không bao giờ bị cắt trong Modal có overflow-y-auto).
 * Hỗ trợ: tìm kiếm tiếng Việt không dấu đa từ khóa, chip lọc nhanh theo tiến độ xếp lịch,
 * fallback tìm toàn trường, ưu tiên môn thiếu buổi & vừa chọn gần đây, bàn phím ↑/↓/Enter/Esc.
 */
export default function CourseSearchSelect({
  value,
  onChange,
  courses = [],
  allCourses = null,
  placeholder = '-- Chọn môn học / lớp học phần --',
  required = false,
  disabled = false,
  compact = false,
  showRequiredSessions = false,
  className = ''
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [progressFilter, setProgressFilter] = useState('all');
  const [useGlobalScope, setUseGlobalScope] = useState(false);
  const [visibleLimit, setVisibleLimit] = useState(INITIAL_VISIBLE_LIMIT);
  const [highlightIdx, setHighlightIdx] = useState(0);
  const [recentIds, setRecentIds] = useState(() => getRecentCourseIds());
  const [panelStyle, setPanelStyle] = useState(null);

  const triggerRef = useRef(null);
  const panelRef = useRef(null);
  const inputRef = useRef(null);
  const listRef = useRef(null);

  const poolAll = allCourses && Array.isArray(allCourses) ? allCourses : courses;
  const hasSeparateGlobalPool = allCourses && allCourses.length > courses.length;

  const selectedCourse = useMemo(() => {
    if (!value) return null;
    return poolAll.find((c) => String(c.id) === String(value)) || null;
  }, [poolAll, value]);

  const activeSource = useGlobalScope ? poolAll : courses;

  const tokens = useMemo(
    () =>
      normalizeText(query)
        .split(/\s+/)
        .filter(Boolean),
    [query]
  );

  // Đếm nhanh số lượng theo tiến độ trong phạm vi nguồn hiện tại
  const progressCounts = useMemo(() => {
    const counts = { all: 0, empty: 0, incomplete: 0, done: 0 };
    activeSource.forEach((c) => {
      if (!matchesAllTokens(c, tokens)) return;
      counts.all += 1;
      const { status } = getSessionProgress(c);
      if (status === 'empty') {
        counts.empty += 1;
        counts.incomplete += 1;
      } else if (status === 'incomplete') {
        counts.incomplete += 1;
      } else {
        counts.done += 1;
      }
    });
    return counts;
  }, [activeSource, tokens]);

  // Đếm kết quả phù hợp trên toàn trường để hiện nút fallback khi đang lọc hẹp
  const globalMatchCount = useMemo(() => {
    if (useGlobalScope || !hasSeparateGlobalPool) return 0;
    return poolAll.filter(
      (c) => matchesAllTokens(c, tokens) && matchesProgressFilter(c, progressFilter)
    ).length;
  }, [useGlobalScope, hasSeparateGlobalPool, poolAll, tokens, progressFilter]);

  const filteredList = useMemo(() => {
    const list = activeSource.filter(
      (c) => matchesAllTokens(c, tokens) && matchesProgressFilter(c, progressFilter)
    );

    const recentRank = new Map(recentIds.map((id, idx) => [String(id), idx]));

    return [...list].sort((a, b) => {
      // 1. Môn đang chọn luôn dễ thấy khi chưa gõ tìm kiếm
      const aSelected = String(a.id) === String(value) ? 0 : 1;
      const bSelected = String(b.id) === String(value) ? 0 : 1;
      if (!query && aSelected !== bSelected) return aSelected - bSelected;

      // 2. Môn vừa chọn gần đây (khi chưa gõ từ khóa)
      if (!query) {
        const ra = recentRank.has(String(a.id)) ? recentRank.get(String(a.id)) : 999;
        const rb = recentRank.has(String(b.id)) ? recentRank.get(String(b.id)) : 999;
        if (ra !== rb) return ra - rb;
      }

      // 3. Ưu tiên môn chưa xếp đủ buổi lên trước
      const pa = getSessionProgress(a);
      const pb = getSessionProgress(b);
      const order = { empty: 0, incomplete: 1, done: 2 };
      if (order[pa.status] !== order[pb.status]) return order[pa.status] - order[pb.status];

      return String(a.ten_mon || a.ten_lhp || '').localeCompare(
        String(b.ten_mon || b.ten_lhp || ''),
        'vi'
      );
    });
  }, [activeSource, tokens, progressFilter, recentIds, value, query]);

  const displayedItems = useMemo(
    () => filteredList.slice(0, visibleLimit),
    [filteredList, visibleLimit]
  );

  // Tính toán vị trí dropdown dạng fixed (tự lật lên trên nếu gần đáy màn hình)
  const updatePosition = useCallback(() => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const viewportW = window.innerWidth;
    const viewportH = window.innerHeight;
    const minWidth = Math.min(Math.max(rect.width, 320), viewportW - 16);
    const width = Math.min(Math.max(rect.width, minWidth), viewportW - 16);
    const left = Math.max(8, Math.min(rect.left, viewportW - width - 8));

    const spaceBelow = viewportH - rect.bottom - 12;
    const spaceAbove = rect.top - 12;
    const openUpward = spaceBelow < 240 && spaceAbove > spaceBelow;

    if (openUpward) {
      setPanelStyle({
        position: 'fixed',
        left,
        width,
        bottom: viewportH - rect.top + 6,
        maxHeight: Math.min(400, Math.max(180, spaceAbove)),
        zIndex: 9999
      });
    } else {
      setPanelStyle({
        position: 'fixed',
        left,
        width,
        top: rect.bottom + 6,
        maxHeight: Math.min(400, Math.max(180, spaceBelow)),
        zIndex: 9999
      });
    }
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    updatePosition();
    const timer = setTimeout(() => {
      inputRef.current?.focus();
    }, 20);

    const handleScrollOrResize = (e) => {
      if (panelRef.current && e?.target && panelRef.current.contains(e.target)) return;
      updatePosition();
    };
    const handleOutsideClick = (e) => {
      if (
        triggerRef.current?.contains(e.target) ||
        panelRef.current?.contains(e.target)
      ) {
        return;
      }
      setOpen(false);
    };

    window.addEventListener('resize', handleScrollOrResize);
    window.addEventListener('scroll', handleScrollOrResize, true);
    document.addEventListener('mousedown', handleOutsideClick);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('resize', handleScrollOrResize);
      window.removeEventListener('scroll', handleScrollOrResize, true);
      document.removeEventListener('mousedown', handleOutsideClick);
    };
  }, [open, updatePosition]);

  useEffect(() => {
    setHighlightIdx(0);
    setVisibleLimit(INITIAL_VISIBLE_LIMIT);
  }, [query, progressFilter, useGlobalScope]);

  // Cuộn mục đang highlight bằng bàn phím vào vùng nhìn thấy
  useEffect(() => {
    if (!open || !listRef.current) return;
    const activeEl = listRef.current.querySelector(`[data-option-idx="${highlightIdx}"]`);
    if (activeEl) {
      activeEl.scrollIntoView({ block: 'nearest' });
    }
  }, [highlightIdx, open]);

  const handleSelect = (course) => {
    const nextId = course ? String(course.id) : '';
    if (course) {
      pushRecentCourseId(course.id);
      setRecentIds(getRecentCourseIds());
    }
    onChange?.(nextId, course || null);
    setOpen(false);
    setQuery('');
  };

  const handleClear = (e) => {
    e.stopPropagation();
    onChange?.('', null);
    setQuery('');
  };

  const handleKeyDown = (e) => {
    if (!open) {
      if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        setOpen(true);
      }
      return;
    }

    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
      triggerRef.current?.focus();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightIdx((prev) => Math.min(prev + 1, Math.max(displayedItems.length - 1, 0)));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightIdx((prev) => Math.max(prev - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const chosen = displayedItems[highlightIdx];
      if (chosen) handleSelect(chosen);
    }
  };

  const toggleOpen = () => {
    if (disabled) return;
    setOpen((prev) => {
      const next = !prev;
      if (next) {
        setQuery('');
        setUseGlobalScope(false);
        setProgressFilter('all');
        setRecentIds(getRecentCourseIds());
      }
      return next;
    });
  };

  const selectedProgress = selectedCourse ? getSessionProgress(selectedCourse) : null;

  const progressChips = [
    { key: 'all', label: 'Tất cả', count: progressCounts.all },
    { key: 'empty', label: 'Chưa xếp', count: progressCounts.empty },
    { key: 'incomplete', label: 'Thiếu buổi', count: progressCounts.incomplete },
    { key: 'done', label: 'Đã đủ', count: progressCounts.done }
  ];

  const getBadgeClass = (status) => {
    if (status === 'done') return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    if (status === 'incomplete') return 'bg-amber-50 text-amber-700 border-amber-200';
    return 'bg-slate-100 text-slate-600 border-slate-200';
  };

  return (
    <div className={`relative w-full ${className}`}>
      {/* Input ẩn hỗ trợ kiểm tra required của thẻ <form> HTML5 */}
      {required && (
        <input
          type="text"
          tabIndex={-1}
          aria-hidden="true"
          required
          value={value || ''}
          onChange={() => {}}
          className="sr-only pointer-events-none"
        />
      )}

      {/* Nút mở Combobox */}
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        onClick={toggleOpen}
        onKeyDown={handleKeyDown}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={`w-full text-left rounded-xl border bg-white transition flex items-center justify-between gap-2 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${
          compact ? 'px-2.5 py-1.5 min-h-[38px]' : 'px-3 py-2 min-h-[42px]'
        } ${
          open
            ? 'border-blue-500 ring-2 ring-blue-500/20'
            : 'border-slate-300 hover:border-slate-400'
        }`}
      >
        <div className="min-w-0 flex-1 flex items-center gap-2">
          {selectedCourse ? (
            <>
              <span
                className={`shrink-0 font-mono font-bold rounded-md bg-blue-50 text-blue-700 border border-blue-200/80 ${
                  compact ? 'text-[10px] px-1.5 py-0.5' : 'text-[11px] px-1.5 py-0.5'
                }`}
              >
                {selectedCourse.ma_lhp}
              </span>
              <div className="min-w-0 flex-1">
                <div
                  className={`font-semibold text-slate-800 truncate ${
                    compact ? 'text-[11px]' : 'text-xs'
                  }`}
                >
                  {selectedCourse.ten_mon || selectedCourse.ten_lhp}
                  {selectedCourse.enrolled_class_names
                    ? ` • ${selectedCourse.enrolled_class_names}`
                    : ''}
                </div>
                {!compact && (
                  <div className="text-[10px] text-slate-500 truncate">
                    {selectedCourse.ten_lhp}
                    {selectedCourse.ten_giang_vien ? ` • GV: ${selectedCourse.ten_giang_vien}` : ''}
                    {showRequiredSessions
                      ? ` • Quy định: ${selectedCourse.so_buoi_hoc || 15} buổi`
                      : ''}
                  </div>
                )}
              </div>
              {selectedProgress && (
                <span
                  className={`hidden sm:inline-flex shrink-0 items-center px-1.5 py-0.5 rounded-full border text-[10px] font-bold ${getBadgeClass(
                    selectedProgress.status
                  )}`}
                >
                  {selectedProgress.label}
                </span>
              )}
            </>
          ) : (
            <span className={`text-slate-400 font-medium truncate ${compact ? 'text-xs' : 'text-xs'}`}>
              {placeholder}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {selectedCourse && !disabled && (
            <span
              role="button"
              tabIndex={0}
              onClick={handleClear}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') handleClear(e);
              }}
              title="Bỏ chọn môn"
              className="p-0.5 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
            >
              <X size={14} />
            </span>
          )}
          <ChevronDown
            size={15}
            className={`text-slate-400 transition-transform duration-150 ${open ? 'rotate-180 text-blue-600' : ''}`}
          />
        </div>
      </button>

      {/* Dropdown Portal (không bị cắt bởi overflow của Modal) */}
      {open &&
        panelStyle &&
        createPortal(
          <div
            ref={panelRef}
            style={panelStyle}
            onMouseDown={(e) => e.stopPropagation()}
            className="bg-white border border-slate-200 rounded-2xl shadow-2xl shadow-slate-900/15 flex flex-col overflow-hidden"
          >
            {/* Ô tìm kiếm tức thì */}
            <div className="p-2.5 border-b border-slate-100 bg-slate-50/80 space-y-2 shrink-0">
              <div className="relative">
                <Search
                  size={14}
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                />
                <input
                  ref={inputRef}
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="Tìm mã LHP, tên môn, lớp, giảng viên (hỗ trợ không dấu)..."
                  className="w-full pl-8 pr-8 py-2 text-xs bg-white border border-slate-200 rounded-xl text-slate-800 placeholder-slate-400 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => {
                      setQuery('');
                      inputRef.current?.focus();
                    }}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                    aria-label="Xóa từ khóa"
                  >
                    <X size={13} />
                  </button>
                )}
              </div>

              {/* Chip lọc nhanh theo tiến độ xếp buổi */}
              <div className="flex items-center gap-1.5 flex-wrap">
                {progressChips.map((chip) => {
                  const active = progressFilter === chip.key;
                  return (
                    <button
                      key={chip.key}
                      type="button"
                      onClick={() => setProgressFilter(chip.key)}
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-semibold border transition cursor-pointer ${
                        active
                          ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      <span>{chip.label}</span>
                      <span
                        className={`px-1 rounded text-[9px] font-bold ${
                          active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {chip.count}
                      </span>
                    </button>
                  );
                })}

                {hasSeparateGlobalPool && (
                  <button
                    type="button"
                    onClick={() => setUseGlobalScope((v) => !v)}
                    className={`ml-auto inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-semibold border transition cursor-pointer ${
                      useGlobalScope
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : 'bg-white text-indigo-700 border-indigo-200 hover:bg-indigo-50'
                    }`}
                    title={
                      useGlobalScope
                        ? 'Quay lại bộ lọc Khoa/Lớp hiện tại'
                        : 'Mở rộng tìm trên tất cả các lớp học phần toàn trường'
                    }
                  >
                    {useGlobalScope ? <RotateCcw size={10} /> : <Globe size={10} />}
                    <span>{useGlobalScope ? 'Theo bộ lọc' : 'Toàn trường'}</span>
                  </button>
                )}
              </div>
            </div>

            {/* Danh sách kết quả 2 dòng */}
            <div ref={listRef} role="listbox" className="overflow-y-auto flex-1 p-1.5 space-y-1">
              {displayedItems.length > 0 ? (
                <>
                  {displayedItems.map((course, idx) => {
                    const isSelected = String(course.id) === String(value);
                    const isHighlighted = idx === highlightIdx;
                    const progress = getSessionProgress(course);
                    const isRecent = !query && recentIds.includes(String(course.id));

                    return (
                      <button
                        key={course.id}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        data-option-idx={idx}
                        onMouseEnter={() => setHighlightIdx(idx)}
                        onClick={() => handleSelect(course)}
                        className={`w-full text-left px-2.5 py-2 rounded-xl border transition cursor-pointer flex items-start gap-2 ${
                          isSelected
                            ? 'bg-blue-50/90 border-blue-300'
                            : isHighlighted
                            ? 'bg-slate-50 border-slate-200'
                            : 'bg-white border-transparent hover:bg-slate-50'
                        }`}
                      >
                        <div className="min-w-0 flex-1 space-y-1">
                          {/* Dòng 1: Mã LHP + Tên môn + Tín chỉ + Tiến độ */}
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200/70 shrink-0">
                              <HighlightText text={course.ma_lhp} query={query} />
                            </span>
                            <span className="text-xs font-bold text-slate-800 leading-snug">
                              <HighlightText text={course.ten_mon || course.ten_lhp} query={query} />
                            </span>
                            {course.so_tin_chi ? (
                              <span className="text-[10px] font-medium text-slate-500">
                                ({course.so_tin_chi} TC)
                              </span>
                            ) : null}
                            {isRecent && (
                              <span className="inline-flex items-center gap-0.5 text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-indigo-50 text-indigo-600 border border-indigo-200/70">
                                <Clock size={9} /> Gần đây
                              </span>
                            )}
                            <span
                              className={`ml-auto shrink-0 inline-flex items-center px-1.5 py-0.5 rounded-full border text-[10px] font-bold ${getBadgeClass(
                                progress.status
                              )}`}
                            >
                              {progress.label}
                            </span>
                          </div>

                          {/* Dòng 2: Lớp • Giảng viên • Khoa • Sĩ số */}
                          <div className="flex items-center gap-x-2.5 gap-y-0.5 flex-wrap text-[10.5px] text-slate-500">
                            {course.enrolled_class_names && (
                              <span className="inline-flex items-center gap-1 text-indigo-700 font-semibold">
                                <Users size={11} className="shrink-0" />
                                <HighlightText text={course.enrolled_class_names} query={query} />
                              </span>
                            )}
                            {course.ten_giang_vien && (
                              <span className="inline-flex items-center gap-1 text-slate-600">
                                <User size={11} className="shrink-0 text-slate-400" />
                                <HighlightText text={course.ten_giang_vien} query={query} />
                              </span>
                            )}
                            {course.ten_khoa && (
                              <span className="inline-flex items-center gap-1 text-slate-500">
                                <Building2 size={11} className="shrink-0 text-slate-400" />
                                <HighlightText text={course.ten_khoa} query={query} />
                              </span>
                            )}
                            {typeof course.total_enrolled_students === 'number' && (
                              <span className="text-slate-400">
                                {course.total_enrolled_students} SV
                              </span>
                            )}
                            {course.ten_lhp && course.ten_lhp !== course.ten_mon && (
                              <span className="text-slate-400 truncate max-w-[180px]">
                                • <HighlightText text={course.ten_lhp} query={query} />
                              </span>
                            )}
                          </div>
                        </div>

                        {isSelected && (
                          <Check size={15} className="text-blue-600 shrink-0 mt-0.5" />
                        )}
                      </button>
                    );
                  })}

                  {/* Nút Xem thêm nếu quá 40 kết quả */}
                  {filteredList.length > visibleLimit && (
                    <button
                      type="button"
                      onClick={() => setVisibleLimit((prev) => prev + 40)}
                      className="w-full py-2 text-xs font-semibold text-blue-600 hover:bg-blue-50 rounded-xl transition cursor-pointer"
                    >
                      Xem thêm ({filteredList.length - visibleLimit} môn còn lại)
                    </button>
                  )}

                  {/* Gợi ý mở rộng nếu kết quả trong bộ lọc hiện tại ít hơn toàn trường */}
                  {!useGlobalScope && hasSeparateGlobalPool && globalMatchCount > filteredList.length && (
                    <div className="pt-1.5 mt-1 border-t border-dashed border-slate-200 px-1">
                      <button
                        type="button"
                        onClick={() => setUseGlobalScope(true)}
                        className="w-full py-1.5 px-2.5 text-[11px] font-semibold text-indigo-700 bg-indigo-50/70 hover:bg-indigo-100 rounded-xl flex items-center justify-center gap-1.5 transition cursor-pointer"
                      >
                        <Globe size={12} />
                        <span>
                          Tìm trên toàn trường (+{globalMatchCount - filteredList.length} môn khác)
                        </span>
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <div className="py-6 px-3 text-center space-y-2.5">
                  <p className="text-xs text-slate-500">
                    Không tìm thấy lớp học phần phù hợp
                    {query ? (
                      <>
                        {' '}
                        với <strong className="text-slate-700">"{query}"</strong>
                      </>
                    ) : null}
                    {useGlobalScope ? ' trên toàn trường.' : ' trong bộ lọc hiện tại.'}
                  </p>
                  <div className="flex items-center justify-center gap-2 flex-wrap">
                    {progressFilter !== 'all' && (
                      <button
                        type="button"
                        onClick={() => setProgressFilter('all')}
                        className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 transition cursor-pointer"
                      >
                        Xem tất cả tiến độ
                      </button>
                    )}
                    {!useGlobalScope && hasSeparateGlobalPool && globalMatchCount > 0 && (
                      <button
                        type="button"
                        onClick={() => setUseGlobalScope(true)}
                        className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-indigo-600 hover:bg-indigo-700 text-white inline-flex items-center gap-1 transition cursor-pointer"
                      >
                        <Globe size={12} />
                        <span>Tìm trên toàn trường ({globalMatchCount} môn)</span>
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Footer hướng dẫn phím tắt */}
            <div className="px-3 py-1.5 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-[10px] text-slate-400 shrink-0">
              <span>
                Hiển thị <strong className="text-slate-600">{displayedItems.length}</strong>/
                {filteredList.length} môn {useGlobalScope ? '(Toàn trường)' : '(Theo bộ lọc)'}
              </span>
              <span className="hidden sm:inline">↑↓ di chuyển • Enter chọn • Esc đóng</span>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
