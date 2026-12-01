import hashlib
import time
from collections import OrderedDict, deque
from typing import Any, Dict, Optional


class QuotaGuard:
    """
    Bộ bảo vệ hạn mức API đa tầng giúp tránh chạm Free-Tier Rate Limit & không đốt quota thừa:
    1. TTL Response Cache: tái sử dụng câu trả lời trong 5 phút với câu hỏi chung lặp lại (0 tốn API).
    2. Circuit Breaker / Cooldown: khi provider trả 429/503, tự tạm nghỉ 60s và chuyển sang provider dự phòng.
    3. Sliding-Window Rate Limiter cho Cohere (mặc định <= 8 req/phút & <= 30 req/ngày để luôn dưới 10 RPM / 1000 tháng).
    """

    def __init__(self, cache_ttl_seconds: int = 300, max_cache_items: int = 256):
        self.cache_ttl_seconds = cache_ttl_seconds
        self.max_cache_items = max_cache_items
        self._cache: OrderedDict[str, tuple[float, Any]] = OrderedDict()
        self._cooldown_until: Dict[str, float] = {}
        self._cohere_min_window: deque[float] = deque()
        self._cohere_day_window: deque[float] = deque()
        self.stats = {
            "cache_hits": 0,
            "cohere_calls": 0,
            "cohere_skipped": 0,
            "cooldown_trips": 0,
        }

    # --- 1. Response Cache ---
    def make_cache_key(self, question: str, role: str, allowed_scopes: list[str], top_k: int) -> str:
        norm_q = " ".join((question or "").strip().lower().split())
        scopes_str = ",".join(sorted(set(allowed_scopes or ["public"])))
        raw = f"{role}|{scopes_str}|{top_k}|{norm_q}"
        return hashlib.sha256(raw.encode("utf-8")).hexdigest()

    def get_cached(self, key: str) -> Optional[Any]:
        now = time.time()
        entry = self._cache.get(key)
        if not entry:
            return None
        expires_at, value = entry
        if now > expires_at:
            self._cache.pop(key, None)
            return None
        self._cache.move_to_end(key)
        self.stats["cache_hits"] += 1
        return value

    def set_cached(self, key: str, value: Any) -> None:
        if self.cache_ttl_seconds <= 0:
            return
        self._cache[key] = (time.time() + self.cache_ttl_seconds, value)
        self._cache.move_to_end(key)
        while len(self._cache) > self.max_cache_items:
            self._cache.popitem(last=False)

    def invalidate_cache(self) -> None:
        """Xóa toàn bộ cache khi Admin nạp/xóa/bật-tắt/reindex tài liệu."""
        self._cache.clear()

    # --- 2. Circuit Breaker / Cooldown ---
    def is_in_cooldown(self, provider_key: str) -> bool:
        until = self._cooldown_until.get(provider_key, 0.0)
        return time.time() < until

    def trip_cooldown(self, provider_key: str, seconds: int = 60) -> None:
        self._cooldown_until[provider_key] = time.time() + max(10, seconds)
        self.stats["cooldown_trips"] += 1

    def active_cooldowns(self) -> Dict[str, int]:
        now = time.time()
        return {
            k: int(v - now)
            for k, v in self._cooldown_until.items()
            if v > now
        }

    # --- 3. Cohere Trial Budget Guard ---
    def can_call_cohere(self, max_per_min: int = 8, max_per_day: int = 30) -> bool:
        if self.is_in_cooldown("cohere"):
            self.stats["cohere_skipped"] += 1
            return False

        now = time.time()
        while self._cohere_min_window and now - self._cohere_min_window[0] > 60.0:
            self._cohere_min_window.popleft()
        while self._cohere_day_window and now - self._cohere_day_window[0] > 86400.0:
            self._cohere_day_window.popleft()

        if len(self._cohere_min_window) >= max_per_min or len(self._cohere_day_window) >= max_per_day:
            self.stats["cohere_skipped"] += 1
            return False

        return True

    def record_cohere_call(self) -> None:
        now = time.time()
        self._cohere_min_window.append(now)
        self._cohere_day_window.append(now)
        self.stats["cohere_calls"] += 1

    def get_guard_summary(self) -> Dict[str, Any]:
        return {
            "cache_size": len(self._cache),
            "cache_ttl_seconds": self.cache_ttl_seconds,
            "active_cooldowns_sec": self.active_cooldowns(),
            **self.stats,
        }


quota_guard = QuotaGuard(cache_ttl_seconds=300, max_cache_items=256)
