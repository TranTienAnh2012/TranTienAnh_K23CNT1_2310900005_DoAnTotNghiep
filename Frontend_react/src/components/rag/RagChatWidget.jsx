import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Bot,
  X,
  Send,
  Sparkles,
  RotateCcw,
  FileText,
  ThumbsUp,
  ThumbsDown,
  ChevronDown,
  ChevronUp,
  Loader2,
  GripVertical,
  LocateFixed
} from 'lucide-react';
import { ragService } from '../../services/ragService';
import { useAuth } from '../../hooks/useAuth';

const VIEWPORT_MARGIN = 12;

function clampToViewport(x, y, width, height, margin = VIEWPORT_MARGIN) {
  if (typeof window === 'undefined') return { x, y };
  const maxX = Math.max(margin, window.innerWidth - width - margin);
  const maxY = Math.max(margin, window.innerHeight - height - margin);
  return {
    x: Math.round(Math.min(Math.max(margin, x), maxX)),
    y: Math.round(Math.min(Math.max(margin, y), maxY))
  };
}

function loadSavedPositions(role) {
  try {
    const raw = localStorage.getItem(`smartedu_rag_pos_${role}`);
    if (!raw) return { fab: null, panel: null };
    const parsed = JSON.parse(raw);
    const validPoint = (p) =>
      p && typeof p.x === 'number' && typeof p.y === 'number' && Number.isFinite(p.x) && Number.isFinite(p.y);
    return {
      fab: validPoint(parsed?.fab) ? parsed.fab : null,
      panel: validPoint(parsed?.panel) ? parsed.panel : null
    };
  } catch {
    return { fab: null, panel: null };
  }
}

function savePositions(role, fab, panel) {
  try {
    if (!fab && !panel) {
      localStorage.removeItem(`smartedu_rag_pos_${role}`);
    } else {
      localStorage.setItem(`smartedu_rag_pos_${role}`, JSON.stringify({ fab, panel }));
    }
  } catch {}
}

const ROLE_META = {
  guest: {
    badge: 'Tư vấn Tuyển sinh & NTU',
    greeting:
      'Xin chào! Tôi là **Trợ lý AI Đại học Nguyễn Trãi**. Bạn có thể hỏi về phương thức xét tuyển 2026, ngành đào tạo, học phí, học bổng hoặc quy chế trường.'
  },
  student: {
    badge: 'Trợ lý Sinh viên • SmartEdu',
    greeting:
      'Chào bạn! Tôi có thể tra cứu nhanh **lịch học hôm nay, lịch thi & SBD, điểm số, học phí** của bạn và giải đáp mọi quy chế đào tạo, điểm danh khuôn mặt.'
  },
  teacher: {
    badge: 'Trợ lý Giảng viên • SmartEdu',
    greeting:
      'Chào Thầy/Cô! Tôi có thể tra cứu nhanh **lịch giảng dạy, lịch coi thi được phân công** và hướng dẫn quy trình mở ca điểm danh.'
  },
  faculty_manager: {
    badge: 'Trợ lý Quản lý Khoa',
    greeting:
      'Chào Cán bộ Quản lý Khoa! Tôi hỗ trợ tra cứu thống kê sinh viên, cảnh báo học vụ của Khoa và các văn bản quy chế đào tạo đã nạp.'
  },
  admin: {
    badge: 'Trợ lý Quản trị SmartEdu',
    greeting:
      'Chào Quản trị viên! Tôi hỗ trợ tra cứu nhanh số liệu toàn trường hôm nay và kiểm chứng câu trả lời từ kho tài liệu RAG.'
  }
};

const DEFAULT_ROLE_SUGGESTIONS = {
  guest: [
    'Các phương thức xét tuyển Đại học Nguyễn Trãi 2026 gồm những gì?',
    'Trường có những Khoa và ngành đào tạo nào?',
    'Học phí theo tín chỉ và điều kiện nhận học bổng Xuất sắc?',
    'Làm sao để đăng ký tư vấn tuyển sinh trực tuyến?'
  ],
  student: [
    'Hôm nay và tuần này tôi có lịch học nào?',
    'Lịch thi sắp tới và số báo danh của tôi là gì?',
    'Tình hình công nợ học phí của tôi hiện tại ra sao?',
    'Quy định điểm danh Face AI + GPS đi muộn sau bao nhiêu phút?',
    'Điều kiện nhận học bổng khuyến khích và quy đổi điểm GPA?'
  ],
  teacher: [
    'Lịch giảng dạy từ hôm nay của tôi gồm những ca nào?',
    'Tôi được phân công coi thi những phòng nào sắp tới?',
    'Quy trình giảng viên mở ca điểm danh bằng khuôn mặt Face AI?'
  ],
  faculty_manager: [
    'Thống kê tổng quan sinh viên và cảnh báo học vụ của Khoa tôi?',
    'Quy định xét cảnh báo học vụ mức 1 và mức 2 của nhà trường?'
  ],
  admin: [
    'Thống kê tổng quan toàn hệ thống SmartEdu hôm nay?',
    'Quy chế đào tạo tín chỉ và điều kiện dự thi kết thúc học phần?',
    'Quy trình vận hành điểm danh Face AI + GPS và Check-in phòng thi?'
  ]
};

function renderInlineMarkdown(text = '') {
  const parts = String(text).split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={idx} className="font-bold text-slate-900">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code key={idx} className="px-1.5 py-0.5 rounded bg-blue-50 text-[#1B4498] font-mono text-[11px]">
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return (
        <em key={idx} className="italic text-slate-600">
          {part.slice(1, -1)}
        </em>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function parseMarkdownTableRow(rowText) {
  return String(rowText || '')
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((cell) => cell.trim());
}

function isTableSeparatorLine(line) {
  return /^\|?(\s*:?-{2,}:?\s*\|)+\s*:?-{2,}:?\s*\|?$/.test(String(line || '').trim());
}

function FormattedAnswer({ content }) {
  const cleaned = String(content || '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/?(p|div)>/gi, '\n');
  const lines = cleaned.split('\n');
  const blocks = [];

  for (let i = 0; i < lines.length; i += 1) {
    const trimmed = lines[i].trim();

    // Nhận diện Bảng Markdown chuẩn (dòng header có | + dòng kế tiếp là | --- | --- |)
    if (trimmed.includes('|') && i + 1 < lines.length && isTableSeparatorLine(lines[i + 1])) {
      const headers = parseMarkdownTableRow(trimmed);
      const rows = [];
      i += 2;
      while (i < lines.length && lines[i].trim().includes('|') && !isTableSeparatorLine(lines[i])) {
        rows.push(parseMarkdownTableRow(lines[i]));
        i += 1;
      }
      i -= 1;
      blocks.push({ type: 'table', headers, rows });
      continue;
    }

    if (!trimmed) {
      blocks.push({ type: 'spacer' });
    } else if (trimmed === '---') {
      blocks.push({ type: 'hr' });
    } else if (/^#{1,3}\s+/.test(trimmed)) {
      blocks.push({ type: 'heading', text: trimmed.replace(/^#{1,3}\s+/, '') });
    } else if (trimmed.startsWith('- ') || trimmed.startsWith('• ') || trimmed.startsWith('* ')) {
      blocks.push({ type: 'bullet', text: trimmed.slice(2) });
    } else {
      blocks.push({ type: 'paragraph', text: trimmed });
    }
  }

  return (
    <div className="space-y-1.5 text-[13px] leading-relaxed text-slate-700 break-words">
      {blocks.map((blk, idx) => {
        if (blk.type === 'spacer') return <div key={idx} className="h-1" />;
        if (blk.type === 'hr') return <hr key={idx} className="border-slate-200 my-2" />;
        if (blk.type === 'heading') {
          return (
            <div key={idx} className="font-extrabold text-[#1B4498] text-[13px] pt-1">
              {renderInlineMarkdown(blk.text)}
            </div>
          );
        }
        if (blk.type === 'bullet') {
          return (
            <div key={idx} className="flex items-start gap-2 pl-1">
              <span className="w-1.5 h-1.5 rounded-full bg-[#1B4498] mt-2 shrink-0" />
              <span className="flex-1">{renderInlineMarkdown(blk.text)}</span>
            </div>
          );
        }
        if (blk.type === 'table') {
          return (
            <div key={idx} className="my-2 overflow-x-auto rounded-xl border border-slate-200 bg-white">
              <table className="w-full text-left border-collapse text-[11.5px]">
                <thead>
                  <tr className="bg-blue-50/90 text-[#1B4498] border-b border-slate-200">
                    {blk.headers.map((h, hIdx) => (
                      <th key={hIdx} className="px-2.5 py-2 font-bold whitespace-nowrap">
                        {renderInlineMarkdown(h)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {blk.rows.map((r, rIdx) => (
                    <tr key={rIdx} className="odd:bg-white even:bg-slate-50/50">
                      {blk.headers.map((_, cIdx) => (
                        <td key={cIdx} className="px-2.5 py-1.5 text-slate-700 align-top">
                          {renderInlineMarkdown(r[cIdx] || '')}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }
        return <p key={idx}>{renderInlineMarkdown(blk.text)}</p>;
      })}
    </div>
  );
}

export default function RagChatWidget() {
  const { user } = useAuth();
  const role = user?.role || 'guest';
  const roleInfo = ROLE_META[role] || ROLE_META.guest;

  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [suggestions, setSuggestions] = useState(
    () => DEFAULT_ROLE_SUGGESTIONS[role] || DEFAULT_ROLE_SUGGESTIONS.guest
  );
  const [sessionUuid, setSessionUuid] = useState(() => {
    try {
      return sessionStorage.getItem(`smartedu_rag_session_${role}`) || '';
    } catch {
      return '';
    }
  });
  const [expandedCitations, setExpandedCitations] = useState({});
  const [fabPos, setFabPos] = useState(() => loadSavedPositions(role).fab);
  const [panelPos, setPanelPos] = useState(() => loadSavedPositions(role).panel);
  const [draggingTarget, setDraggingTarget] = useState(null); // null | 'fab' | 'panel'
  const [isDesktopViewport, setIsDesktopViewport] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 640 : true
  );

  const scrollRef = useRef(null);
  const inputRef = useRef(null);
  const fabRef = useRef(null);
  const panelRef = useRef(null);
  const justDraggedRef = useRef(false);
  const fabPosRef = useRef(fabPos);
  const panelPosRef = useRef(panelPos);

  useEffect(() => {
    fabPosRef.current = fabPos;
  }, [fabPos]);

  useEffect(() => {
    panelPosRef.current = panelPos;
  }, [panelPos]);

  // Nạp lại vị trí đã lưu theo từng vai trò (guest/student/teacher/faculty_manager/admin)
  useEffect(() => {
    const saved = loadSavedPositions(role);
    setFabPos(saved.fab);
    setPanelPos(saved.panel);
  }, [role]);

  // Tự động co gọn vị trí vào trong khung nhìn khi đổi kích thước màn hình / xoay điện thoại
  useEffect(() => {
    const syncViewport = () => {
      const desktop = window.innerWidth >= 640;
      setIsDesktopViewport(desktop);

      if (fabPosRef.current) {
        const rect = fabRef.current?.getBoundingClientRect();
        const w = rect?.width || (desktop ? 176 : 64);
        const h = rect?.height || 56;
        setFabPos((prev) => (prev ? clampToViewport(prev.x, prev.y, w, h) : null));
      }
      if (desktop && panelPosRef.current) {
        const rect = panelRef.current?.getBoundingClientRect();
        const w = rect?.width || 415;
        const h = rect?.height || Math.min(620, Math.round(window.innerHeight * 0.85));
        setPanelPos((prev) => (prev ? clampToViewport(prev.x, prev.y, w, h) : null));
      }
    };

    syncViewport();
    window.addEventListener('resize', syncViewport);
    return () => window.removeEventListener('resize', syncViewport);
  }, []);

  // Kéo thả nút nổi FAB (hỗ trợ cả chuột & cảm ứng trên mọi role)
  const handleFabPointerDown = useCallback(
    (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      const el = fabRef.current;
      if (!el) return;

      const rect = el.getBoundingClientRect();
      const startX = e.clientX;
      const startY = e.clientY;
      const originX = rect.left;
      const originY = rect.top;
      const width = rect.width;
      const height = rect.height;
      let moved = false;
      let latestPos = fabPosRef.current;

      const onPointerMove = (ev) => {
        const dx = ev.clientX - startX;
        const dy = ev.clientY - startY;
        if (!moved && Math.hypot(dx, dy) >= 6) {
          moved = true;
          setDraggingTarget('fab');
        }
        if (moved) {
          latestPos = clampToViewport(originX + dx, originY + dy, width, height);
          setFabPos(latestPos);
        }
      };

      const onPointerEnd = () => {
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', onPointerEnd);
        window.removeEventListener('pointercancel', onPointerEnd);
        setDraggingTarget(null);

        if (moved && latestPos) {
          justDraggedRef.current = true;
          savePositions(role, latestPos, panelPosRef.current);
          setTimeout(() => {
            justDraggedRef.current = false;
          }, 140);
        }
      };

      window.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerup', onPointerEnd);
      window.addEventListener('pointercancel', onPointerEnd);
    },
    [role]
  );

  // Kéo thả khung chatbox bằng thanh tiêu đề (Desktop & Tablet >= 640px)
  const handlePanelHeaderPointerDown = useCallback(
    (e) => {
      if (window.innerWidth < 640) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (e.target.closest('button')) return;

      const el = panelRef.current;
      if (!el) return;

      const rect = el.getBoundingClientRect();
      const startX = e.clientX;
      const startY = e.clientY;
      const originX = rect.left;
      const originY = rect.top;
      const width = rect.width;
      const height = rect.height;
      let moved = false;
      let latestPos = panelPosRef.current;

      const onPointerMove = (ev) => {
        const dx = ev.clientX - startX;
        const dy = ev.clientY - startY;
        if (!moved && Math.hypot(dx, dy) >= 4) {
          moved = true;
          setDraggingTarget('panel');
        }
        if (moved) {
          latestPos = clampToViewport(originX + dx, originY + dy, width, height);
          setPanelPos(latestPos);
        }
      };

      const onPointerEnd = () => {
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', onPointerEnd);
        window.removeEventListener('pointercancel', onPointerEnd);
        setDraggingTarget(null);

        if (moved && latestPos) {
          savePositions(role, fabPosRef.current, latestPos);
        }
      };

      window.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerup', onPointerEnd);
      window.addEventListener('pointercancel', onPointerEnd);
    },
    [role]
  );

  const handleResetPosition = useCallback(() => {
    setFabPos(null);
    setPanelPos(null);
    savePositions(role, null, null);
  }, [role]);

  const handleOpenChat = useCallback(() => {
    if (justDraggedRef.current) return;
    // Nếu người dùng đã kéo nút FAB nhưng chưa đặt riêng vị trí khung chat -> mở gần nút FAB (trong khung nhìn)
    if (window.innerWidth >= 640 && fabPosRef.current && !panelPosRef.current) {
      const panelW = 415;
      const panelH = Math.min(620, Math.round(window.innerHeight * 0.85));
      const anchored = clampToViewport(
        fabPosRef.current.x - panelW + 170,
        fabPosRef.current.y - panelH + 56,
        panelW,
        panelH
      );
      setPanelPos(anchored);
    }
    setIsOpen(true);
  }, []);

  // Reset lịch sử nhẹ khi đổi vai trò đăng nhập/đăng xuất
  useEffect(() => {
    setSuggestions(DEFAULT_ROLE_SUGGESTIONS[role] || DEFAULT_ROLE_SUGGESTIONS.guest);
    setMessages([
      {
        id: 'welcome',
        sender: 'assistant',
        content: roleInfo.greeting,
        citations: [],
        isWelcome: true
      }
    ]);
    try {
      const saved = sessionStorage.getItem(`smartedu_rag_session_${role}`) || '';
      setSessionUuid(saved);
    } catch {
      setSessionUuid('');
    }
  }, [role, roleInfo.greeting]);

  // Đồng bộ câu hỏi gợi ý từ Backend (vẫn luôn giữ danh sách mặc định nếu Backend chưa bật)
  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    ragService
      .getSuggestions()
      .then((res) => {
        const payload = res?.success ? res : res?.data;
        if (active && payload?.success && Array.isArray(payload.data?.suggestions) && payload.data.suggestions.length > 0) {
          setSuggestions(payload.data.suggestions);
        }
      })
      .catch(() => {});
    setTimeout(() => inputRef.current?.focus(), 180);
    return () => {
      active = false;
    };
  }, [isOpen, role]);

  // Tự cuộn xuống cuối khi có tin nhắn mới
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, sending, isOpen]);

  const handleResetChat = () => {
    setSessionUuid('');
    try {
      sessionStorage.removeItem(`smartedu_rag_session_${role}`);
    } catch {}
    setMessages([
      {
        id: `welcome-${Date.now()}`,
        sender: 'assistant',
        content: roleInfo.greeting,
        citations: [],
        isWelcome: true
      }
    ]);
  };

  const handleSend = async (customText) => {
    const text = String(customText ?? input).trim();
    if (!text || sending) return;

    const tempUserId = `u-${Date.now()}`;
    setMessages((prev) => [...prev, { id: tempUserId, sender: 'user', content: text }]);
    setInput('');
    setSending(true);

    try {
      const res = await ragService.sendMessage({
        message: text,
        session_uuid: sessionUuid || undefined,
        top_k: 4
      });
      const payload = res?.success ? res : res?.data;
      if (payload?.success && payload.data) {
        const d = payload.data;
        if (d.session_uuid) {
          setSessionUuid(d.session_uuid);
          try {
            sessionStorage.setItem(`smartedu_rag_session_${role}`, d.session_uuid);
          } catch {}
        }
        setMessages((prev) => [
          ...prev,
          {
            id: d.assistant_message_id || `a-${Date.now()}`,
            dbId: d.assistant_message_id,
            sender: 'assistant',
            content: d.answer,
            citations: Array.isArray(d.citations) ? d.citations : [],
            feedback: null
          }
        ]);
      } else {
        throw new Error(payload?.message || 'Không nhận được phản hồi từ Trợ lý AI.');
      }
    } catch (err) {
      const isNetworkDown =
        err?.code === 'ERR_NETWORK' ||
        String(err?.message || '').toLowerCase().includes('network error');
      const errorText = isNetworkDown
        ? 'Hiện không thể kết nối tới máy chủ SmartEdu. Vui lòng kiểm tra kết nối mạng và thử lại sau ít phút.'
        : 'Xin lỗi, Trợ lý AI hiện đang tạm bận. Vui lòng thử lại sau giây lát.';
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          sender: 'assistant',
          content: errorText,
          citations: [],
          isError: true
        }
      ]);
    } finally {
      setSending(false);
    }
  };

  const handleFeedback = async (msg, value) => {
    if (!msg.dbId || msg.feedback === value) return;
    setMessages((prev) => prev.map((m) => (m.id === msg.id ? { ...m, feedback: value } : m)));
    try {
      await ragService.submitFeedback(msg.dbId, value);
    } catch {}
  };

  const toggleCitationExpand = (msgId) => {
    setExpandedCitations((prev) => ({ ...prev, [msgId]: !prev[msgId] }));
  };

  const fabInlineStyle = fabPos
    ? { left: `${fabPos.x}px`, top: `${fabPos.y}px`, right: 'auto', bottom: 'auto' }
    : undefined;

  const panelInlineStyle =
    isDesktopViewport && panelPos
      ? { left: `${panelPos.x}px`, top: `${panelPos.y}px`, right: 'auto', bottom: 'auto' }
      : undefined;

  const hasCustomPosition = Boolean(fabPos || panelPos);

  return (
    <>
      {/* Nút nổi có thể kéo thả tự do tới bất kỳ vị trí nào trên màn hình */}
      {!isOpen && (
        <button
          ref={fabRef}
          type="button"
          onPointerDown={handleFabPointerDown}
          onClick={handleOpenChat}
          style={fabInlineStyle}
          title="Bấm để mở • Giữ và kéo để di chuyển nút AI"
          aria-label="Mở hoặc kéo di chuyển Trợ lý AI SmartEdu"
          className={`rag-fab fixed z-40 group flex items-center justify-center gap-2 w-12 h-12 md:w-auto md:h-14 md:pl-3 md:pr-5 rounded-full bg-[#1B4498] hover:bg-[#15367A] text-white shadow-lg shadow-blue-950/25 md:shadow-xl border border-white/20 touch-none select-none ${
            fabPos ? '' : 'right-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] md:bottom-6 md:right-6'
          } ${
            draggingTarget === 'fab'
              ? 'cursor-grabbing scale-105 ring-4 ring-blue-400/40 shadow-2xl transition-none'
              : 'cursor-grab hover:scale-[1.03] active:scale-95 transition-transform duration-200'
          }`}
        >
          <GripVertical className="hidden md:block w-3.5 h-3.5 text-white/60 group-hover:text-white/95 shrink-0 -mr-0.5" aria-hidden="true" />
          <span className="relative flex items-center justify-center">
            <Bot className="w-[22px] h-[22px] md:w-6 md:h-6" />
            <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-[#E85A2A] ring-2 ring-[#1B4498]" />
          </span>
          <span className="hidden md:inline text-sm font-bold tracking-tight">Trợ lý AI NTU</span>
        </button>
      )}

      {/* Khung hội thoại Responsive (Full-screen trên mobile < sm, Kéo thả tự do trên Tablet/Desktop >= sm) */}
      {isOpen && (
        <div
          ref={panelRef}
          role="dialog"
          aria-label="Trợ lý Ảo Hybrid RAG SmartEdu"
          style={panelInlineStyle}
          className={`fixed z-50 bg-white sm:rounded-3xl shadow-2xl border border-slate-200/90 flex flex-col overflow-hidden ${
            isDesktopViewport && panelPos
              ? 'sm:w-[415px] sm:h-[620px] sm:max-h-[85vh]'
              : 'inset-0 sm:inset-auto sm:bottom-5 sm:right-5 sm:w-[415px] sm:h-[620px] sm:max-h-[85vh]'
          } ${
            draggingTarget === 'panel'
              ? 'ring-2 ring-[#1B4498]/35 select-none transition-none'
              : 'animate-fade-in'
          }`}
        >
          {/* Header xanh #1B4498 - Giữ & kéo thanh này để di chuyển hộp thoại */}
          <div
            onPointerDown={handlePanelHeaderPointerDown}
            onDoubleClick={handleResetPosition}
            title="Giữ & kéo thanh tiêu đề để di chuyển hộp thoại (nhấp đúp để về góc mặc định)"
            className={`px-4 py-3.5 bg-gradient-to-r from-[#133273] to-[#1B4498] text-white flex items-center justify-between gap-2 shrink-0 select-none touch-none ${
              draggingTarget === 'panel' ? 'sm:cursor-grabbing' : 'sm:cursor-grab'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <GripVertical className="hidden sm:block w-4 h-4 text-white/55 shrink-0 -ml-1" aria-hidden="true" />
              <div className="w-10 h-10 rounded-2xl bg-white/15 border border-white/20 flex items-center justify-center shrink-0">
                <Sparkles className="w-5 h-5 text-white" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <h3 className="text-sm font-extrabold tracking-tight truncate">Trợ lý AI SmartEdu</h3>
                  <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
                </div>
                <p className="text-[11px] text-blue-100 truncate">{roleInfo.badge}</p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {hasCustomPosition && (
                <button
                  type="button"
                  onClick={handleResetPosition}
                  title="Đưa về góc mặc định"
                  aria-label="Đưa hộp thoại AI về góc mặc định"
                  className="hidden sm:flex min-w-[36px] min-h-[36px] rounded-xl text-white/80 hover:text-white hover:bg-white/15 items-center justify-center transition-colors cursor-pointer"
                >
                  <LocateFixed className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={handleResetChat}
                title="Cuộc trò chuyện mới"
                aria-label="Bắt đầu cuộc trò chuyện mới"
                className="min-w-[36px] min-h-[36px] rounded-xl text-white/80 hover:text-white hover:bg-white/15 flex items-center justify-center transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                title="Thu gọn"
                aria-label="Đóng hộp thoại Trợ lý AI"
                className="min-w-[36px] min-h-[36px] rounded-xl text-white/80 hover:text-white hover:bg-white/15 flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Nội dung hội thoại */}
          <div ref={scrollRef} className="flex-1 overflow-y-auto p-3.5 sm:p-4 space-y-3.5 bg-slate-50/70">
            {messages.map((msg) => {
              const isUser = msg.sender === 'user';
              const isCitOpen = !!expandedCitations[msg.id];
              return (
                <div key={msg.id} className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}>
                  <div
                    className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 shadow-sm ${
                      isUser
                        ? 'bg-[#1B4498] text-white rounded-br-md text-[13px] leading-relaxed'
                        : 'bg-white border border-slate-200/80 text-slate-800 rounded-bl-md'
                    }`}
                  >
                    {isUser ? (
                      <p className="whitespace-pre-wrap break-words">{msg.content}</p>
                    ) : (
                      <FormattedAnswer content={msg.content} />
                    )}

                    {/* Chỉ hiển thị trích dẫn nguồn tài liệu công khai + đánh giá 👍 / 👎 (không lộ nguồn CSDL hay nội bộ) */}
                    {!isUser && !msg.isWelcome && !msg.isError && ((msg.citations && msg.citations.length > 0) || msg.dbId) && (
                      <div className="mt-2.5 pt-2 border-t border-slate-100 space-y-2">
                        <div className="flex items-center flex-wrap gap-1.5">
                          {msg.citations && msg.citations.length > 0 && (
                            <button
                              type="button"
                              onClick={() => toggleCitationExpand(msg.id)}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-[#1B4498] border border-blue-200 hover:bg-blue-100 transition-colors cursor-pointer"
                            >
                              <FileText className="w-3 h-3" />
                              <span>{msg.citations.length} tài liệu công khai</span>
                              {isCitOpen ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                            </button>
                          )}

                          {/* Nút đánh giá 👍 / 👎 */}
                          {msg.dbId && (
                            <div className="ml-auto flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleFeedback(msg, 1)}
                                title="Câu trả lời hữu ích"
                                className={`p-1 rounded-lg transition-colors cursor-pointer ${
                                  msg.feedback === 1
                                    ? 'bg-emerald-100 text-emerald-700'
                                    : 'text-slate-400 hover:text-emerald-600 hover:bg-emerald-50'
                                }`}
                              >
                                <ThumbsUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleFeedback(msg, -1)}
                                title="Cần cải thiện"
                                className={`p-1 rounded-lg transition-colors cursor-pointer ${
                                  msg.feedback === -1
                                    ? 'bg-rose-100 text-rose-700'
                                    : 'text-slate-400 hover:text-rose-600 hover:bg-rose-50'
                                }`}
                              >
                                <ThumbsDown className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </div>

                        {/* Danh sách đoạn trích dẫn mở rộng */}
                        {isCitOpen && msg.citations?.length > 0 && (
                          <div className="space-y-1.5 pt-1">
                            {msg.citations.map((cit, idx) => (
                              <div
                                key={`${cit.title || 'doc'}-${idx}`}
                                className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 text-[11px]"
                              >
                                <div className="flex items-center justify-between gap-2 font-bold text-[#1B4498]">
                                  <span className="truncate">{cit.title}</span>
                                  <span className="shrink-0 px-1.5 py-0.5 rounded bg-blue-100 text-[#1B4498] text-[10px]">
                                    {Math.round((cit.score || 0) * 100)}%
                                  </span>
                                </div>
                                {cit.section_heading && (
                                  <div className="text-[10px] font-semibold text-slate-500 mt-0.5 truncate">
                                    Mục: {cit.section_heading}
                                  </div>
                                )}
                                <p className="text-slate-600 mt-1 leading-relaxed line-clamp-3">
                                  {cit.snippet}
                                </p>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}

            {/* Chip gợi ý câu hỏi khi mới bắt đầu */}
            {messages.length <= 1 && suggestions.length > 0 && !sending && (
              <div className="space-y-1.5 pt-1">
                <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider px-1">
                  Gợi ý hỏi nhanh
                </div>
                <div className="flex flex-col gap-1.5">
                  {suggestions.map((q, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleSend(q)}
                      className="text-left px-3 py-2 rounded-xl bg-white hover:bg-blue-50 border border-slate-200 hover:border-blue-300 text-xs font-medium text-slate-700 hover:text-[#1B4498] transition-all cursor-pointer shadow-sm"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Trạng thái đang truy xuất & tổng hợp */}
            {sending && (
              <div className="flex items-start">
                <div className="bg-white border border-slate-200 rounded-2xl rounded-bl-md px-3.5 py-2.5 shadow-sm inline-flex items-center gap-2 text-xs text-slate-500">
                  <Loader2 className="w-4 h-4 animate-spin text-[#1B4498]" />
                  <span>Đang tra cứu kho tri thức & dữ liệu SmartEdu...</span>
                </div>
              </div>
            )}
          </div>

          {/* Ô nhập câu hỏi */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="p-3 bg-white border-t border-slate-200 flex items-center gap-2 shrink-0"
          >
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={sending}
              placeholder="Nhập câu hỏi về tuyển sinh, lịch học, quy chế..."
              className="flex-1 min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white text-base sm:text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:border-[#1B4498] focus:ring-2 focus:ring-blue-500/20 transition-all"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              aria-label="Gửi câu hỏi"
              className="min-w-[44px] min-h-[44px] rounded-xl bg-[#1B4498] hover:bg-[#15367A] disabled:opacity-50 text-white flex items-center justify-center shadow-sm transition-colors cursor-pointer shrink-0"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </>
  );
}
