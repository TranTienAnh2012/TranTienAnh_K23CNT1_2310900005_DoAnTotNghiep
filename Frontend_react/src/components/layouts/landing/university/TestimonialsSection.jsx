import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { ChevronLeft, ChevronRight, Quote, BookOpen, X, ChevronsDown } from 'lucide-react';
import { adminService } from '../../../../services/adminService';
import ScrollReveal from '../../../common/ScrollReveal';

const DEFAULT_TESTIMONIALS = [
  {
    id: 1,
    author_name: 'TS. Nguyễn Viết Hương',
    author_title: 'Phó trưởng Khoa',
    author_department: 'Khoa Khoa học và Kỹ thuật vật liệu',
    avatar_url: '/images/landing/avatar-huong.jpg',
    quote_content:
      'Với vai trò là một nhà nghiên cứu trẻ tại Đại học Nguyễn Trãi, tôi cảm nhận rõ sự trân trọng và khích lệ dành cho các ý tưởng khoa học mới. Nhà trường không chỉ cung cấp cơ sở vật chất hiện đại, môi trường học thuật cởi mở mà còn tạo điều kiện để chúng tôi dấn thân, thử nghiệm và kiên trì theo đuổi các mục tiêu dài hạn.',
  },
  {
    id: 2,
    author_name: 'ThS. Phùng Thị Hà Thuý',
    author_title: 'Chuyên viên Kế hoạch',
    author_department: 'Ban Đào tạo',
    avatar_url: '/images/landing/avatar-thuy.jpg',
    quote_content:
      'Với tôi, mỗi ngày làm việc tại trường không đơn thuần là hoàn thành nhiệm vụ hay chấm công đúng giờ, mà là cơ hội để phát huy năng lực, hỗ trợ sinh viên, đồng hành cùng đồng nghiệp trong một môi trường tôn trọng, minh bạch và không khoảng cách giữa các cấp bậc. Tại đây, tôi được lắng nghe, được ghi nhận và truyền cảm hứng để cống hiến lâu dài.',
  },
  {
    id: 3,
    author_name: 'Khuất Thị Thư',
    author_title: 'Cựu sinh viên K12',
    author_department: 'Ngành Kỹ thuật Vật liệu',
    avatar_url: '/images/landing/avatar-thu.jpg',
    quote_content:
      'Tôi lựa chọn Đại học Nguyễn Trãi là nơi bắt đầu hành trình đại học của mình và tiếp tục con đường sau đại học tại chính nơi này. Với tôi, đây không chỉ là một ngôi trường, mà là một phần thanh xuân, là nơi chắp cánh cho những ước mơ trở thành sự thật cùng những người thầy, người cô tận tâm.',
  },
  {
    id: 4,
    author_name: 'PGS.TS. Trần Quốc Tuấn',
    author_title: 'Trưởng khoa',
    author_department: 'Khoa Công nghệ Thông tin & AI',
    avatar_url: '/images/landing/avatar-tuan.jpg',
    quote_content:
      'Chương trình đào tạo tại NTU luôn bám sát nhu cầu thực tế của doanh nghiệp công nghệ cao. Sinh viên không chỉ học lý thuyết vững chắc mà còn được thực chiến với các dự án phần mềm, trí tuệ nhân tạo và dữ liệu lớn ngay từ năm thứ hai trong hệ sinh thái kết nối doanh nghiệp rộng mở.',
  },
];

const CLONE_COUNT = 2;
const SLIDE_DURATION_MS = 650;
const API_ORIGIN = (
  import.meta.env.VITE_API_URL ||
  import.meta.env.VITE_API_BASE_URL ||
  'http://localhost:5000'
)
  .replace(/\/api\/?$/, '')
  .replace(/\/$/, '');

function getInitials(name = '') {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'NT';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

const NON_BREAK_ABBR = /\b(?:TS|ThS|PGS|GS|BS|KS|CN|TP|Q|P|H|Mr|Mrs|Ms|Dr|St|No)\.$|^\d+\.$/;

/**
 * Chuẩn hóa nội dung chia sẻ thành các đoạn văn mạch lạc:
 * - Tôn trọng xuống dòng sẵn có từ Admin
 * - Nếu nội dung là một khối dài không xuống dòng (> 280 ký tự), tự động tách đoạn tự nhiên theo câu
 */
function formatQuoteParagraphs(rawText = '') {
  const cleaned = String(rawText || '').replace(/\r\n/g, '\n').trim();
  if (!cleaned) return [];

  const manualParas = cleaned
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);

  if (manualParas.length > 1 || cleaned.length <= 280) {
    return manualParas;
  }

  // Tách câu an toàn (tránh ngắt nhầm viết tắt học hàm/học vị như TS., ThS., PGS.)
  const tokens = cleaned.split(/\s+/);
  const sentences = [];
  let buffer = [];

  for (let i = 0; i < tokens.length; i += 1) {
    const word = tokens[i];
    buffer.push(word);
    const endsSentence = /[.!?…]["”»)]?$/.test(word) && !NON_BREAK_ABBR.test(word);
    if (endsSentence) {
      sentences.push(buffer.join(' '));
      buffer = [];
    }
  }
  if (buffer.length > 0) {
    sentences.push(buffer.join(' '));
  }

  if (sentences.length <= 2) return [cleaned];

  // Gom 2–3 câu (~220–320 ký tự) thành mỗi đoạn để dễ đọc như bài báo
  const paragraphs = [];
  let current = '';
  for (let i = 0; i < sentences.length; i += 1) {
    const s = sentences[i];
    const candidate = current ? `${current} ${s}` : s;
    const remaining = sentences.length - 1 - i;

    if (current && candidate.length > 290 && remaining >= 1) {
      paragraphs.push(current);
      current = s;
    } else {
      current = candidate;
      if (current.length >= 230 && remaining >= 2) {
        paragraphs.push(current);
        current = '';
      }
    }
  }
  if (current) paragraphs.push(current);

  return paragraphs.length > 0 ? paragraphs : [cleaned];
}

export default function TestimonialsSection() {
  const [items, setItems] = useState(DEFAULT_TESTIMONIALS);
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );
  const [trackIndex, setTrackIndex] = useState(CLONE_COUNT);
  const [transitionEnabled, setTransitionEnabled] = useState(true);
  const [isHovered, setIsHovered] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [failedImages, setFailedImages] = useState({});
  const [readingItem, setReadingItem] = useState(null);

  const isAnimatingRef = useRef(false);
  const safetyTimerRef = useRef(null);
  const touchStartXRef = useRef(0);
  const touchDeltaXRef = useRef(0);
  const dragStartXRef = useRef(null);

  const total = items.length;
  const canSlide = total > 1;

  // Theo dõi breakpoint desktop (>= 1024px: 3 card đồng thời, < 1024px: 1 card)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mqDesktop = window.matchMedia('(min-width: 1024px)');
    const mqMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

    const syncDesktop = () => setIsDesktop(mqDesktop.matches);
    const syncMotion = () => setReducedMotion(mqMotion.matches);

    syncDesktop();
    syncMotion();

    mqDesktop.addEventListener?.('change', syncDesktop);
    mqMotion.addEventListener?.('change', syncMotion);
    return () => {
      mqDesktop.removeEventListener?.('change', syncDesktop);
      mqMotion.removeEventListener?.('change', syncMotion);
    };
  }, []);

  // Fetch testimonials từ backend API
  useEffect(() => {
    let isMounted = true;
    adminService
      .getPublicTestimonials()
      .then((res) => {
        const payload = res?.success ? res : res?.data;
        if (isMounted && payload?.success && Array.isArray(payload.data) && payload.data.length > 0) {
          setItems(payload.data);
          setTransitionEnabled(false);
          setTrackIndex(payload.data.length > 1 ? CLONE_COUNT : 0);
          requestAnimationFrame(() => {
            requestAnimationFrame(() => {
              if (isMounted) setTransitionEnabled(true);
            });
          });
        }
      })
      .catch(() => {
        // Giữ danh sách mặc định nội bộ khi offline hoặc API lỗi
      });

    return () => {
      isMounted = false;
    };
  }, []);

  // Tạo dải slide mở rộng với bản sao ở 2 đầu để trượt vòng tròn vô hạn mượt mà
  const extendedSlides = useMemo(() => {
    if (total === 0) return [];
    if (total === 1) {
      return [{ item: items[0], realIndex: 0, slotKey: `single-${items[0].id ?? 0}` }];
    }

    const headClones = Array.from({ length: CLONE_COUNT }, (_, idx) => {
      const realIndex = idx % total;
      return {
        item: items[realIndex],
        realIndex,
        slotKey: `head-${idx}-${items[realIndex].id ?? realIndex}`,
      };
    });

    const tailClones = Array.from({ length: CLONE_COUNT }, (_, idx) => {
      const realIndex = (total - CLONE_COUNT + idx + total * 4) % total;
      return {
        item: items[realIndex],
        realIndex,
        slotKey: `tail-${idx}-${items[realIndex].id ?? realIndex}`,
      };
    });

    const coreSlides = items.map((item, realIndex) => ({
      item,
      realIndex,
      slotKey: `real-${realIndex}-${item.id ?? realIndex}`,
    }));

    return [...tailClones, ...coreSlides, ...headClones];
  }, [items, total]);

  const activeRealIndex = useMemo(() => {
    if (total <= 1) return 0;
    return (((trackIndex - CLONE_COUNT) % total) + total) % total;
  }, [trackIndex, total]);

  const clearSafetyTimer = useCallback(() => {
    if (safetyTimerRef.current) {
      clearTimeout(safetyTimerRef.current);
      safetyTimerRef.current = null;
    }
  }, []);

  const snapIfNeeded = useCallback(
    (currentIdx) => {
      if (!canSlide) return;
      let targetIdx = null;
      if (currentIdx >= CLONE_COUNT + total) {
        targetIdx = currentIdx - total;
      } else if (currentIdx < CLONE_COUNT) {
        targetIdx = currentIdx + total;
      }

      if (targetIdx !== null) {
        setTransitionEnabled(false);
        setTrackIndex(targetIdx);
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            setTransitionEnabled(true);
            isAnimatingRef.current = false;
          });
        });
      } else {
        isAnimatingRef.current = false;
      }
    },
    [canSlide, total]
  );

  const stepBy = useCallback(
    (delta) => {
      if (!canSlide || isAnimatingRef.current) return;
      isAnimatingRef.current = true;
      setTransitionEnabled(true);
      setTrackIndex((prev) => {
        const next = prev + delta;
        clearSafetyTimer();
        safetyTimerRef.current = setTimeout(() => {
          snapIfNeeded(next);
        }, SLIDE_DURATION_MS + 60);
        return next;
      });
    },
    [canSlide, clearSafetyTimer, snapIfNeeded]
  );

  const nextSlide = useCallback(() => stepBy(1), [stepBy]);
  const prevSlide = useCallback(() => stepBy(-1), [stepBy]);

  const goToRealIndex = useCallback(
    (targetRealIdx) => {
      if (!canSlide || isAnimatingRef.current) return;
      if (targetRealIdx === activeRealIndex) return;
      isAnimatingRef.current = true;
      setTransitionEnabled(true);
      const nextTrackIdx = CLONE_COUNT + targetRealIdx;
      setTrackIndex(nextTrackIdx);
      clearSafetyTimer();
      safetyTimerRef.current = setTimeout(() => {
        isAnimatingRef.current = false;
      }, SLIDE_DURATION_MS + 60);
    },
    [canSlide, activeRealIndex, clearSafetyTimer]
  );

  const handleTrackTransitionEnd = (e) => {
    if (e.target !== e.currentTarget || e.propertyName !== 'transform') return;
    clearSafetyTimer();
    snapIfNeeded(trackIndex);
  };

  useEffect(() => {
    return () => clearSafetyTimer();
  }, [clearSafetyTimer]);

  // Tự động trượt mượt mỗi 5.2 giây, tạm dừng khi rê chuột vào, đang đọc toàn văn hoặc reduced-motion
  useEffect(() => {
    if (!canSlide || isHovered || reducedMotion || readingItem) return;
    const timer = setInterval(() => {
      nextSlide();
    }, 5200);
    return () => clearInterval(timer);
  }, [canSlide, isHovered, reducedMotion, readingItem, nextSlide]);

  // Đóng Modal đọc toàn văn bằng phím Escape
  useEffect(() => {
    if (!readingItem) return;
    const handleKey = (e) => {
      if (e.key === 'Escape') setReadingItem(null);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [readingItem]);

  // Vuốt cảm ứng (mobile/tablet)
  const handleTouchStart = (e) => {
    touchStartXRef.current = e.targetTouches[0].clientX;
    touchDeltaXRef.current = 0;
  };

  const handleTouchMove = (e) => {
    touchDeltaXRef.current = touchStartXRef.current - e.targetTouches[0].clientX;
  };

  const handleTouchEnd = () => {
    if (touchDeltaXRef.current > 45) {
      nextSlide();
    } else if (touchDeltaXRef.current < -45) {
      prevSlide();
    }
    touchStartXRef.current = 0;
    touchDeltaXRef.current = 0;
  };

  // Kéo chuột ngang trên desktop để chuyển slide giống Swiper
  const handleMouseDown = (e) => {
    dragStartXRef.current = e.clientX;
  };

  const handleMouseUp = (e) => {
    if (dragStartXRef.current === null) return;
    const delta = dragStartXRef.current - e.clientX;
    dragStartXRef.current = null;
    if (delta > 60) {
      nextSlide();
    } else if (delta < -60) {
      prevSlide();
    }
  };

  const handleAvatarError = (itemKey, e) => {
    e.currentTarget.onerror = null;
    setFailedImages((prev) => (prev[itemKey] ? prev : { ...prev, [itemKey]: true }));
  };

  // Tính toán độ dịch chuyển ngang theo màn hình (desktop hiển thị 3 cột 33.333%, mobile 1 cột 100%)
  const translatePercent = canSlide
    ? isDesktop
      ? -(trackIndex - 1) * (100 / 3)
      : -trackIndex * 100
    : 0;

  return (
    <section
      id="goc-nhin-ntu"
      aria-roledescription="carousel"
      aria-label="Góc nhìn Đại học Nguyễn Trãi"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => {
        setIsHovered(false);
        dragStartXRef.current = null;
      }}
      className="relative py-12 sm:py-20 lg:py-24 overflow-hidden select-none bg-[#CBE7F7]"
    >
      {/* Nền ảnh khuôn viên trường mờ dịu hòa cùng bầu trời xanh (giống mẫu hình 2) */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-cover bg-center bg-no-repeat scale-[1.02] opacity-45 pointer-events-none"
        style={{ backgroundImage: "url('/images/landing/hero-campus.jpg')" }}
      />
      {/* Lớp phủ chuyển sắc xanh trời dịu từ trên xuống và 2 bên để nổi bật cụm 3 thẻ trắng */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(180deg, rgba(203,231,247,0.92) 0%, rgba(212,236,250,0.68) 38%, rgba(218,239,251,0.72) 78%, rgba(203,231,247,0.92) 100%)',
        }}
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse 75% 70% at 50% 45%, rgba(255,255,255,0.12) 0%, rgba(196,227,246,0.78) 100%)',
        }}
      />

      <div className="relative z-10 max-w-[1260px] mx-auto px-4 sm:px-6 lg:px-8">
        {/* Tiêu đề trung tâm in hoa đậm xanh navy + gạch nhấn mảnh giống mẫu */}
        <ScrollReveal animation="fade-up" delay={40}>
          <div className="text-center mb-8 sm:mb-12 lg:mb-14">
            <h2 className="text-2xl sm:text-3xl lg:text-[34px] font-extrabold uppercase tracking-[0.04em] text-[#1B3A7A]">
              Góc nhìn Đại học Nguyễn Trãi
            </h2>
            <div
              aria-hidden="true"
              className="w-20 h-[3px] bg-sky-500/80 mx-auto mt-3 rounded-full"
            />
          </div>
        </ScrollReveal>

        {/* Sân khấu Carousel trượt ngang 3 thẻ (Center Focus) */}
        <div className="relative">
          {/* Nút mũi tên trái/phải tinh tế 2 bên */}
          {canSlide && (
            <>
              <button
                type="button"
                onClick={prevSlide}
                aria-label="Xem chia sẻ trước"
                className="hidden xl:flex absolute -left-5 top-1/2 -translate-y-1/2 z-30 w-11 h-11 rounded-full bg-white/85 hover:bg-white text-[#1B3A7A] border border-white shadow-lg shadow-blue-950/10 items-center justify-center transition-all duration-200 hover:scale-105 cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={nextSlide}
                aria-label="Xem chia sẻ tiếp theo"
                className="hidden xl:flex absolute -right-5 top-1/2 -translate-y-1/2 z-30 w-11 h-11 rounded-full bg-white/85 hover:bg-white text-[#1B3A7A] border border-white shadow-lg shadow-blue-950/10 items-center justify-center transition-all duration-200 hover:scale-105 cursor-pointer"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </>
          )}

          {/* Khung cắt tràn ngang với đệm dọc cho đổ bóng & hiệu ứng nâng thẻ trung tâm */}
          <div
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            onMouseDown={handleMouseDown}
            onMouseUp={handleMouseUp}
            className="overflow-hidden py-5 -my-5 px-1"
          >
            <div
              onTransitionEnd={handleTrackTransitionEnd}
              className="flex items-center will-change-transform"
              style={{
                transform: `translate3d(${translatePercent}%, 0, 0)`,
                transition: transitionEnabled
                  ? `transform ${SLIDE_DURATION_MS}ms cubic-bezier(0.22, 1, 0.36, 1)`
                  : 'none',
              }}
            >
              {extendedSlides.map(({ item, realIndex, slotKey }, slotIdx) => {
                const offset = slotIdx - trackIndex;
                const isCenter = !canSlide || offset === 0;
                const isLeft = canSlide && offset === -1;
                const isRight = canSlide && offset === 1;
                const isVisibleSide = isLeft || isRight;

                const resolvedAvatarUrl =
                  item.avatar_url && item.avatar_url.startsWith('/uploads/')
                    ? `${API_ORIGIN}${item.avatar_url}`
                    : item.avatar_url;
                const imgKey = `${item.id ?? realIndex}-${resolvedAvatarUrl ?? ''}`;
                const showFallback = !resolvedAvatarUrl || failedImages[imgKey];

                const handleClickCard = () => {
                  if (isLeft) prevSlide();
                  else if (isRight) nextSlide();
                };

                const handleKeyDownCard = (e) => {
                  if (!isCenter && (e.key === 'Enter' || e.key === ' ')) {
                    e.preventDefault();
                    handleClickCard();
                  }
                };

                const paragraphs = formatQuoteParagraphs(item.quote_content);
                const isLongQuote = (item.quote_content || '').trim().length > 340 || paragraphs.length > 2;

                return (
                  <div
                    key={slotKey}
                    className={`shrink-0 ${canSlide ? 'w-full lg:w-1/3' : 'w-full max-w-md mx-auto'} px-2 sm:px-3.5`}
                  >
                    <article
                      role={isVisibleSide ? 'button' : undefined}
                      tabIndex={isVisibleSide ? 0 : -1}
                      onClick={isVisibleSide ? handleClickCard : undefined}
                      onKeyDown={isVisibleSide ? handleKeyDownCard : undefined}
                      aria-label={isVisibleSide ? `Xem chia sẻ của ${item.author_name}` : undefined}
                      style={{
                        transition: transitionEnabled
                          ? `transform ${SLIDE_DURATION_MS}ms cubic-bezier(0.22, 1, 0.36, 1), opacity ${SLIDE_DURATION_MS}ms ease, box-shadow ${SLIDE_DURATION_MS}ms ease`
                          : 'none',
                      }}
                      className={`relative max-w-xl mx-auto lg:max-w-none bg-white/96 backdrop-blur-sm rounded-[24px] sm:rounded-[26px] border border-white/95 flex flex-col items-center text-center overflow-hidden ${
                        isCenter
                          ? 'z-20 scale-100 opacity-100 px-6 sm:px-8 pt-7 sm:pt-8 pb-6 h-[500px] sm:h-[545px] shadow-[0_24px_60px_-14px_rgba(15,43,91,0.22)]'
                          : isVisibleSide
                            ? 'z-10 scale-[0.92] opacity-[0.93] hover:opacity-100 px-6 sm:px-7 pt-6 sm:pt-7 pb-6 h-[435px] sm:h-[475px] shadow-[0_14px_36px_-12px_rgba(15,43,91,0.14)] cursor-pointer'
                            : 'z-0 scale-[0.86] opacity-0 px-6 py-7 h-[435px] pointer-events-none'
                      }`}
                    >
                      {/* Thanh điểm nhấn tinh tế trên đỉnh thẻ trung tâm */}
                      {isCenter && (
                        <div
                          aria-hidden="true"
                          className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-[#1B4498] via-sky-500 to-[#1B4498]"
                        />
                      )}

                      {/* Ảnh chân dung tròn căn giữa phía trên */}
                      <div
                        style={{
                          transition: transitionEnabled
                            ? `width ${SLIDE_DURATION_MS}ms ease, height ${SLIDE_DURATION_MS}ms ease`
                            : 'none',
                        }}
                        className={`rounded-full overflow-hidden shrink-0 ring-4 ring-sky-50 shadow-md bg-slate-100 ${
                          isCenter ? 'w-20 h-20 sm:w-24 sm:h-24' : 'w-[72px] h-[72px] sm:w-20 sm:h-20'
                        }`}
                      >
                        {showFallback ? (
                          <div
                            aria-hidden="true"
                            className="w-full h-full bg-gradient-to-br from-[#1B4498] to-sky-500 text-white font-extrabold text-xl flex items-center justify-center"
                          >
                            {getInitials(item.author_name)}
                          </div>
                        ) : (
                          <img
                            src={resolvedAvatarUrl}
                            alt={item.author_name}
                            loading="lazy"
                            draggable={false}
                            onError={(e) => handleAvatarError(imgKey, e)}
                            className="w-full h-full object-cover object-top"
                          />
                        )}
                      </div>

                      {/* Họ tên, chức vụ & đơn vị căn giữa */}
                      <h3
                        className={`font-extrabold text-[#1B3A7A] leading-snug mt-3.5 shrink-0 ${
                          isCenter ? 'text-lg sm:text-[20px]' : 'text-base sm:text-[18px]'
                        }`}
                      >
                        {item.author_name}
                      </h3>

                      {item.author_title && (
                        <p className="text-[13px] font-semibold text-slate-600 mt-1 leading-snug shrink-0">
                          {item.author_title}
                        </p>
                      )}

                      {item.author_department && (
                        <p className="text-[12px] sm:text-[12.5px] text-slate-500 mt-0.5 leading-snug max-w-[280px] shrink-0 line-clamp-2">
                          {item.author_department}
                        </p>
                      )}

                      {/* Đường kẻ phân tách tinh tế kèm dấu trích dẫn nhỏ */}
                      <div
                        aria-hidden="true"
                        className="w-full flex items-center gap-3 my-4 shrink-0"
                      >
                        <div className="flex-1 border-t border-dashed border-slate-200" />
                        <div className="w-7 h-7 rounded-full bg-sky-50 border border-sky-100 text-[#1B4498]/70 flex items-center justify-center">
                          <Quote className="w-3.5 h-3.5" />
                        </div>
                        <div className="flex-1 border-t border-dashed border-slate-200" />
                      </div>

                      {/* Nội dung chia sẻ: Căn đều 2 bên + thụt đầu dòng + cuộn mượt khi bài dài */}
                      {isCenter ? (
                        <>
                          <div className="relative w-full flex-1 min-h-0 flex flex-col">
                            <div
                              onMouseDown={(e) => e.stopPropagation()}
                              onTouchStart={(e) => e.stopPropagation()}
                              onTouchMove={(e) => e.stopPropagation()}
                              className="ntu-quote-scroll w-full flex-1 overflow-y-auto pr-2.5 pb-4 text-slate-700 text-[13.5px] sm:text-[14.25px] leading-[1.82] select-text space-y-2.5"
                            >
                              {paragraphs.map((para, pIdx) => (
                                <p
                                  key={pIdx}
                                  className="text-justify indent-6 [hyphens:auto] break-words"
                                >
                                  {para}
                                </p>
                              ))}
                            </div>

                            {/* Hiệu ứng mờ chân nhẹ gợi ý còn nội dung bên dưới khi bài dài */}
                            {isLongQuote && (
                              <div
                                aria-hidden="true"
                                className="pointer-events-none absolute bottom-0 inset-x-0 h-7 bg-gradient-to-t from-white via-white/80 to-transparent"
                              />
                            )}
                          </div>

                          {/* Thanh chân thẻ: Gợi ý cuộn & nút Đọc toàn văn khi nội dung dài */}
                          {isLongQuote && (
                            <div className="w-full pt-2.5 mt-1 border-t border-slate-100 flex items-center justify-between gap-2 shrink-0">
                              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-400">
                                <ChevronsDown className="w-3.5 h-3.5 text-sky-500 animate-bounce" />
                                <span>Cuộn để đọc tiếp</span>
                              </span>

                              <button
                                type="button"
                                onMouseDown={(e) => e.stopPropagation()}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setReadingItem({
                                    ...item,
                                    resolvedAvatarUrl,
                                    showFallback,
                                    paragraphs,
                                  });
                                }}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-sky-50 hover:bg-[#1B4498] text-[#1B4498] hover:text-white border border-sky-200/80 text-[11.5px] font-bold transition-colors cursor-pointer"
                              >
                                <BookOpen className="w-3.5 h-3.5" />
                                <span>Đọc toàn văn</span>
                              </button>
                            </div>
                          )}
                        </>
                      ) : (
                        <div className="w-full flex-1 min-h-0 overflow-hidden relative">
                          <div className="text-slate-600 text-[13px] leading-[1.75] space-y-2 line-clamp-6 text-justify">
                            {paragraphs.slice(0, 2).map((para, pIdx) => (
                              <p key={pIdx} className="indent-5">
                                {para}
                              </p>
                            ))}
                          </div>
                          <div
                            aria-hidden="true"
                            className="pointer-events-none absolute bottom-0 inset-x-0 h-8 bg-gradient-to-t from-white via-white/85 to-transparent"
                          />
                        </div>
                      )}
                    </article>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Thanh điều hướng gọn nhẹ phía dưới (nút mobile >= 44px + chấm chỉ mục) */}
        {canSlide && (
          <div className="flex items-center justify-center gap-3 mt-7 sm:mt-8">
            <button
              type="button"
              onClick={prevSlide}
              aria-label="Xem chia sẻ trước"
              className="xl:hidden w-11 h-11 min-w-[44px] min-h-[44px] rounded-full bg-white/90 hover:bg-white text-[#1B3A7A] border border-white shadow-sm flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2">
              {items.map((item, idx) => {
                const isActiveDot = idx === activeRealIndex;
                return (
                  <button
                    key={item.id ?? idx}
                    type="button"
                    onClick={() => goToRealIndex(idx)}
                    aria-label={`Chuyển đến chia sẻ của ${item.author_name}`}
                    aria-current={isActiveDot ? 'true' : undefined}
                    className={`h-2.5 rounded-full transition-all duration-300 cursor-pointer ${
                      isActiveDot
                        ? 'w-7 bg-[#1B3A7A] shadow-sm'
                        : 'w-2.5 bg-white/80 hover:bg-white border border-blue-900/15'
                    }`}
                  />
                );
              })}
            </div>

            <button
              type="button"
              onClick={nextSlide}
              aria-label="Xem chia sẻ tiếp theo"
              className="xl:hidden w-11 h-11 min-w-[44px] min-h-[44px] rounded-full bg-white/90 hover:bg-white text-[#1B3A7A] border border-white shadow-sm flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        )}
      </div>

      {/* Thanh cuộn mảnh tinh tế dành riêng cho khung bài chia sẻ dài */}
      <style>{`
        .ntu-quote-scroll {
          scrollbar-width: thin;
          scrollbar-color: rgba(27, 68, 152, 0.28) rgba(226, 232, 240, 0.45);
        }
        .ntu-quote-scroll::-webkit-scrollbar {
          width: 5px;
        }
        .ntu-quote-scroll::-webkit-scrollbar-track {
          background: rgba(226, 232, 240, 0.45);
          border-radius: 999px;
        }
        .ntu-quote-scroll::-webkit-scrollbar-thumb {
          background: rgba(27, 68, 152, 0.28);
          border-radius: 999px;
        }
        .ntu-quote-scroll::-webkit-scrollbar-thumb:hover {
          background: rgba(27, 68, 152, 0.55);
        }
      `}</style>

      {/* Modal Đọc Toàn Văn phong cách tạp chí cho các bài chia sẻ dài */}
      {readingItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Chia sẻ của ${readingItem.author_name}`}
          onClick={() => setReadingItem(null)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-slate-900/65 backdrop-blur-sm select-text"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-2xl max-h-[86vh] bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col"
          >
            {/* Header tác giả */}
            <div className="px-6 py-5 bg-gradient-to-r from-[#1B4498] to-[#153578] text-white flex items-center justify-between gap-4 shrink-0">
              <div className="flex items-center gap-4 min-w-0">
                <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full overflow-hidden ring-2 ring-white/40 bg-white/10 shrink-0">
                  {readingItem.showFallback ? (
                    <div className="w-full h-full flex items-center justify-center font-extrabold text-lg">
                      {getInitials(readingItem.author_name)}
                    </div>
                  ) : (
                    <img
                      src={readingItem.resolvedAvatarUrl}
                      alt={readingItem.author_name}
                      className="w-full h-full object-cover object-top"
                    />
                  )}
                </div>
                <div className="min-w-0">
                  <span className="inline-block text-[10px] font-bold uppercase tracking-[0.12em] text-sky-200 mb-0.5">
                    Góc nhìn Đại học Nguyễn Trãi
                  </span>
                  <h3 className="text-base sm:text-lg font-extrabold leading-snug truncate">
                    {readingItem.author_name}
                  </h3>
                  <p className="text-xs text-blue-100/90 leading-snug">
                    {[readingItem.author_title, readingItem.author_department].filter(Boolean).join(' • ')}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setReadingItem(null)}
                aria-label="Đóng cửa sổ đọc bài"
                className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Nội dung toàn văn căn đều 2 bên + thụt đầu dòng chuẩn tạp chí */}
            <div className="ntu-quote-scroll p-6 sm:p-8 overflow-y-auto space-y-4 text-slate-700 text-[15px] sm:text-[15.5px] leading-[1.9]">
              <div className="flex items-center gap-2 text-[#1B4498]/70 pb-1">
                <Quote className="w-5 h-5" />
                <div className="flex-1 h-px bg-slate-200" />
              </div>

              {(readingItem.paragraphs || []).map((para, idx) => (
                <p key={idx} className="text-justify indent-7 [hyphens:auto] break-words">
                  {para}
                </p>
              ))}
            </div>

            {/* Footer đóng */}
            <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-100 flex justify-end shrink-0">
              <button
                type="button"
                onClick={() => setReadingItem(null)}
                className="px-5 py-2 rounded-xl bg-[#1B4498] hover:bg-[#153578] text-white text-xs font-bold transition-colors cursor-pointer"
              >
                Đóng bài viết
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
