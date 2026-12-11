import React, { useEffect, useRef, useState } from 'react';

/**
 * ScrollReveal - Human UI Component
 * Tối ưu hiệu năng 60/120fps bằng IntersectionObserver native, 0 dependencies bên ngoài.
 * Giúp các section xuất hiện tự nhiên, có trọng lượng và quán tính hãm phanh tinh tế.
 */
export default function ScrollReveal({
  children,
  animation = 'fade-up', // 'fade-up' | 'fade-down' | 'fade-in' | 'scale'
  delay = 0,             // Trễ tính bằng ms (ví dụ: 100, 200)
  staggerIndex = null,   // Nhịp điệu so le (1, 2, 3, 4, 5, 6)
  threshold = 0.08,      // Kích hoạt khi cuộn chạm 8% chiều cao phần tử
  rootMargin = '0px 600px -30px 600px', // Mở rộng biên ngang 600px để thẻ trong thanh trượt ngang không bị trễ hiển thị khi vuốt
  once = true,           // Kích hoạt 1 lần duy nhất, tránh giật cục khi cuộn ngược
  className = '',
  as = 'div',
  style = {}
}) {
  const [isVisible, setIsVisible] = useState(false);
  const elementRef = useRef(null);

  useEffect(() => {
    // Trợ năng: nếu người dùng bật "prefers-reduced-motion", hiển thị ngay lập tức
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setIsVisible(true);
      return;
    }

    if (!('IntersectionObserver' in window)) {
      setIsVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setIsVisible(true);
            if (once) {
              observer.unobserve(entry.target);
            }
          } else if (!once) {
            setIsVisible(false);
          }
        });
      },
      {
        threshold,
        rootMargin,
      }
    );

    const currentElem = elementRef.current;
    if (currentElem) {
      observer.observe(currentElem);
    }

    return () => {
      if (currentElem) {
        observer.unobserve(currentElem);
      }
    };
  }, [threshold, rootMargin, once]);

  // Xác định class hoạt họa tương ứng
  const getAnimationClass = () => {
    switch (animation) {
      case 'fade-up':
        return 'reveal-up';
      case 'fade-down':
        return 'reveal-down';
      case 'scale':
        return 'reveal-scale';
      case 'fade-in':
      default:
        return '';
    }
  };

  const staggerClass = staggerIndex ? `stagger-${Math.min(Math.max(staggerIndex, 1), 6)}` : '';
  const inlineDelayStyle = delay > 0 ? { transitionDelay: `${delay}ms`, ...style } : style;

  const Component = as;

  return (
    <Component
      ref={elementRef}
      className={`reveal-hidden ${getAnimationClass()} ${isVisible ? 'reveal-visible' : ''} ${staggerClass} ${className}`.trim()}
      style={inlineDelayStyle}
    >
      {children}
    </Component>
  );
}
