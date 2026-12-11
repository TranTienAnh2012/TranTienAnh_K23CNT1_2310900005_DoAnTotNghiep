import hashlib
import time
from collections import OrderedDict, deque
from typing import Any, Dict, List, Optional


class QuotaGuard:
    """
    Bộ bảo vệ hạn mức API đa tầng (5 lớp QuotaGuard):
    1. TTL Response Cache: tái sử dụng câu trả lời trong 5 phút với câu hỏi chung lặp lại (0 tốn API).
    2. Circuit Breaker / Cooldown: khi provider trả 429/503, tự tạm nghỉ 60s và chuyển sang provider dự phòng.
    3. Giám sát RPM / RPD / lỗi 429 theo thời gian thực cho từng model LLM & Cohere Rerank.
    4. Sliding-Window Rate Limiter cho Cohere (mặc định <= 8 req/phút & <= 30 req/ngày).
    """

    def __init__(self, cache_ttl_seconds: int = 300, max_cache_items: int = 256):
        self.cache_ttl_seconds = cache_ttl_seconds
        self.max_cache_items = max_cache_items
        self._cache: OrderedDict[str, tuple[float, Any]] = OrderedDict()
        self._cooldown_until: Dict[str, float] = {}
        self._cohere_min_window: deque[float] = deque()
        self._cohere_day_window: deque[float] = deque()
        self._model_min_windows: Dict[str, deque[float]] = {}
        self._model_day_windows: Dict[str, deque[float]] = {}
        self._model_429_counts: Dict[str, int] = {}
        self._model_total_calls: Dict[str, int] = {}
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

    def invalidate_cache(self) -> int:
        """Xóa toàn bộ cache khi Admin nạp/xóa/bật-tắt/sửa/reindex tài liệu."""
        cleared = len(self._cache)
        self._cache.clear()
        return cleared

    # --- 2. Circuit Breaker / Cooldown ---
    def is_in_cooldown(self, provider_key: str) -> bool:
        until = self._cooldown_until.get(provider_key, 0.0)
        return time.time() < until

    def trip_cooldown(self, provider_key: str, seconds: int = 60) -> None:
        self._cooldown_until[provider_key] = time.time() + max(10, seconds)
        self.stats["cooldown_trips"] += 1

    def clear_cooldowns(self) -> int:
        cleared = len(self.active_cooldowns())
        self._cooldown_until.clear()
        return cleared

    def active_cooldowns(self) -> Dict[str, int]:
        now = time.time()
        return {
            k: int(v - now)
            for k, v in self._cooldown_until.items()
            if v > now
        }

    # --- 3. Model Telemetry (RPM / RPD / 429) ---
    def record_model_call(self, provider_key: str, is_rate_limit: bool = False) -> None:
        now = time.time()
        mw = self._model_min_windows.setdefault(provider_key, deque())
        dw = self._model_day_windows.setdefault(provider_key, deque())
        mw.append(now)
        dw.append(now)
        self._prune_window(mw, 60.0, now)
        self._prune_window(dw, 86400.0, now)
        self._model_total_calls[provider_key] = self._model_total_calls.get(provider_key, 0) + 1
        if is_rate_limit:
            self._model_429_counts[provider_key] = self._model_429_counts.get(provider_key, 0) + 1

    def _prune_window(self, dq: deque, window_seconds: float, now: float) -> None:
        while dq and now - dq[0] > window_seconds:
            dq.popleft()

    # --- 4. Cohere Trial Budget Guard ---
    def can_call_cohere(self, max_per_min: int = 8, max_per_day: int = 30) -> bool:
        if self.is_in_cooldown("cohere"):
            self.stats["cohere_skipped"] += 1
            return False

        now = time.time()
        self._prune_window(self._cohere_min_window, 60.0, now)
        self._prune_window(self._cohere_day_window, 86400.0, now)

        if len(self._cohere_min_window) >= max_per_min or len(self._cohere_day_window) >= max_per_day:
            self.stats["cohere_skipped"] += 1
            return False

        return True

    def record_cohere_call(self) -> None:
        now = time.time()
        self._cohere_min_window.append(now)
        self._cohere_day_window.append(now)
        self.stats["cohere_calls"] += 1
        self.record_model_call("cohere:rerank")

    def get_model_limits_report(self, configured_models: List[Dict[str, Any]]) -> Dict[str, Any]:
        now = time.time()
        self._prune_window(self._cohere_min_window, 60.0, now)
        self._prune_window(self._cohere_day_window, 86400.0, now)

        rows = []
        seen_keys = set()
        for item in configured_models:
            key = item["key"]
            seen_keys.add(key)
            mw = self._model_min_windows.get(key)
            dw = self._model_day_windows.get(key)
            if mw:
                self._prune_window(mw, 60.0, now)
            if dw:
                self._prune_window(dw, 86400.0, now)
            cd_until = self._cooldown_until.get(key, 0.0)
            cd_remaining = max(0, int(cd_until - now))
            rows.append(
                {
                    "key": key,
                    "provider": item["provider"],
                    "model": item["model"],
                    "configured": bool(item.get("configured", False)),
                    "rpm_used": len(mw) if mw else 0,
                    "rpm_limit": item.get("rpm_limit"),
                    "rpd_used": len(dw) if dw else 0,
                    "rpd_limit": item.get("rpd_limit"),
                    "total_calls": self._model_total_calls.get(key, 0),
                    "rate_limit_errors": self._model_429_counts.get(key, 0),
                    "cooldown_remaining_sec": cd_remaining,
                    "status": "cooldown" if cd_remaining > 0 else ("ready" if item.get("configured") else "unconfigured"),
                }
            )

        return {
            "models": rows,
            "summary": self.get_guard_summary(),
            "cohere_window": {
                "rpm_used": len(self._cohere_min_window),
                "rpd_used": len(self._cohere_day_window),
            },
        }

    def get_guard_summary(self) -> Dict[str, Any]:
        return {
            "cache_size": len(self._cache),
            "cache_ttl_seconds": self.cache_ttl_seconds,
            "active_cooldowns_sec": self.active_cooldowns(),
            **self.stats,
        }


quota_guard = QuotaGuard(cache_ttl_seconds=300, max_cache_items=256)
