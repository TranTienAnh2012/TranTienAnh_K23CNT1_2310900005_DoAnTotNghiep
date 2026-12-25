import React, { useState, useEffect } from 'react';
import { resolveMediaUrl } from '../../utils/mediaUrl';

/**
 * Component hiển thị Avatar thống nhất toàn hệ thống:
 * - Tự động chuẩn hóa đường dẫn /uploads/... sang Backend origin
 * - Tự động fallback sang chữ cái đầu của họ tên nếu ảnh rỗng hoặc lỗi tải (404)
 */
export default function UserAvatar({
  src,
  name = '',
  alt,
  className = 'w-9 h-9 rounded-full',
  imgClassName = 'w-full h-full object-cover object-top',
  fallbackClassName = 'bg-[#1B4498]/10 text-[#1B4498] font-bold text-sm'
}) {
  const [failed, setFailed] = useState(false);
  const resolvedSrc = resolveMediaUrl(src);

  useEffect(() => {
    setFailed(false);
  }, [resolvedSrc]);

  const initial = (String(name || '').trim().charAt(0) || 'U').toUpperCase();

  if (resolvedSrc && !failed) {
    return (
      <div className={`overflow-hidden shrink-0 ${className}`}>
        <img
          src={resolvedSrc}
          alt={alt || name || 'Avatar'}
          className={imgClassName}
          onError={() => setFailed(true)}
        />
      </div>
    );
  }

  return (
    <div
      className={`flex items-center justify-center shrink-0 select-none ${fallbackClassName} ${className}`}
      aria-label={alt || name || 'Avatar'}
    >
      {initial}
    </div>
  );
}
