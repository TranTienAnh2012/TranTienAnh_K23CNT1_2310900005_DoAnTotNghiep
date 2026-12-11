import time
from typing import Dict, List
import httpx
from app.core.config import settings
from app.schemas.rag_schemas import ChatRequest, ChatResponse, CitationItem
from app.services.chunker import chunk_document
from app.services.document_parser import parse_document_bytes
from app.services.llm_provider import llm_factory
from app.services.quota_guard import quota_guard
from app.services.vector_store import vector_store


def _rerank_with_cohere(query: str, candidates: List[Dict], top_k: int) -> List[Dict]:
    """
    Gọi Cohere Rerank có điều kiện thông minh để không chạm hạn mức Trial (10 req/phút, 1.000/tháng):
    - Bỏ qua nếu không có key, chỉ có <= 1 ứng viên, hoặc bộ Hybrid cục bộ đã cực kỳ tự tin
      (Top 1 >= 0.72 và vượt Top 2 >= 0.15).
    - Kiểm tra bộ đếm `quota_guard.can_call_cohere` (<= 8 req/phút & <= 30 req/ngày).
    - Nếu Cohere trả 429 -> bật cooldown 60s và fallback mượt về Hybrid cục bộ.
    """
    if not settings.COHERE_API_KEY or len(candidates) <= 1:
        return candidates[:top_k]

    # Nếu Hybrid cục bộ đã xác định Top 1 rõ rệt -> tiết kiệm lượt gọi Cohere
    if len(candidates) >= 2 and candidates[0]["score"] >= 0.72 and (candidates[0]["score"] - candidates[1]["score"]) >= 0.15:
        quota_guard.stats["cohere_skipped"] += 1
        return candidates[:top_k]

    if not quota_guard.can_call_cohere(
        max_per_min=settings.COHERE_MAX_PER_MIN,
        max_per_day=settings.COHERE_MAX_PER_DAY,
    ):
        return candidates[:top_k]

    try:
        quota_guard.record_cohere_call()
        resp = httpx.post(
            "https://api.cohere.com/v2/rerank",
            headers={
                "Authorization": f"Bearer {settings.COHERE_API_KEY}",
                "Content-Type": "application/json",
            },
            json={
                "model": settings.COHERE_RERANK_MODEL,
                "query": query,
                "documents": [f"{c['title']} - {c['section_heading']}\n{c['content'][:500]}" for c in candidates],
                "top_n": min(top_k, len(candidates)),
            },
            timeout=7.0,
        )
        if resp.status_code == 200:
            data = resp.json()
            results = data.get("results") or []
            reranked: List[Dict] = []
            for r in results:
                idx = r.get("index")
                rel = float(r.get("relevance_score", 0.0))
                if idx is not None and 0 <= idx < len(candidates):
                    item = dict(candidates[idx])
                    item["score"] = round(min(1.0, max(0.0, 0.75 * rel + 0.25 * item["score"])), 4)
                    reranked.append(item)
            if reranked:
                reranked.sort(key=lambda x: x["score"], reverse=True)
                # Loại bỏ các đoạn điểm quá thấp (< 15%) sau khi Cohere chấm lại, luôn giữ ít nhất Top 1
                filtered = [x for idx_r, x in enumerate(reranked) if idx_r == 0 or x["score"] >= 0.15]
                return filtered[:top_k]
        elif resp.status_code in (429, 403, 503):
            quota_guard.trip_cooldown("cohere", seconds=settings.PROVIDER_COOLDOWN_SECONDS)
    except Exception as err:
        print(f"[CohereRerank] Dự phòng về Hybrid cục bộ ({err})")

    return candidates[:top_k]


def seed_default_documents(force: bool = False) -> Dict:
    """
    Tự động nạp bộ tài liệu tri thức gốc của ĐH Nguyễn Trãi từ data/seed_docs/
    khi kho vector ChromaDB đang trống (hoặc khi force=True).
    """
    stats = vector_store.get_stats()
    if stats["total_chunks"] > 0 and not force:
        return {"seeded": False, "total_chunks": stats["total_chunks"]}

    seed_meta_map = {
        "01_thong_tin_tuyen_sinh_ntu_2026.md": (
            "Thông tin Tuyển sinh Đại học Nguyễn Trãi 2026",
            "admissions",
            "public",
        ),
        "02_quy_che_dao_tao_tin_chi_va_diem.md": (
            "Quy chế Đào tạo Tín chỉ, Chấm điểm & Cảnh báo Học vụ NTU",
            "regulation",
            "public",
        ),
        "03_huong_dan_diem_danh_face_ai_gps_va_phong_thi.md": (
            "Hướng dẫn Điểm danh Face AI + GPS & Check-in Phòng thi SmartEdu",
            "attendance",
            "public",
        ),
        "04_chinh_sach_hoc_phi_hoc_bong_va_ho_tro_sv.md": (
            "Chính sách Học phí, Học bổng Khuyến khích & Hỗ trợ Sinh viên NTU",
            "tuition",
            "public",
        ),
    }

    total_seeded_chunks = 0
    seeded_files: List[str] = []

    for path in sorted(settings.SEED_DOCS_DIR.glob("*.md")):
        file_bytes = path.read_bytes()
        text, _ = parse_document_bytes(file_bytes, path.name)
        title, category, scope = seed_meta_map.get(
            path.name, (path.stem.replace("_", " ").title(), "general", "public")
        )
        doc_key = f"seed_{path.stem}"
        chunks = chunk_document(text, default_heading=title)
        saved = vector_store.upsert_document(
            doc_key=doc_key,
            title=title,
            category=category,
            access_scope=scope,
            source_type="seed",
            chunks=chunks,
        )
        total_seeded_chunks += len(saved)
        seeded_files.append(path.name)

    return {
        "seeded": True,
        "files": seeded_files,
        "total_chunks": total_seeded_chunks,
    }


def run_rag_chat(req: ChatRequest) -> ChatResponse:
    """
    Luồng Hybrid RAG hoàn chỉnh:
    1. Truy xuất Hybrid Search (Semantic + Vietnamese Lexical) có lọc quyền `allowed_scopes`.
    2. Ghép Live MySQL Context (từ Backend_nodejs theo RBAC) + Top Chunks + Lịch sử chat.
    3. Sinh câu trả lời qua Multi-Provider LLM (Gemini / Groq / OpenAI / Extractive Fallback).
    4. Trả về câu trả lời kèm danh sách Citations minh bạch.
    """
    t0 = time.perf_counter()

    # Lớp bảo vệ 1: Cache câu trả lời 5 phút cho các câu hỏi chung (không có live_context cá nhân & không phụ thuộc hội thoại sâu)
    is_cacheable = not (req.live_context and req.live_context.strip()) and len(req.history) <= 1
    cache_key = None
    if is_cacheable:
        quota_guard.cache_ttl_seconds = settings.CACHE_TTL_SECONDS
        cache_key = quota_guard.make_cache_key(req.question, req.role, req.allowed_scopes, req.top_k)
        cached_resp = quota_guard.get_cached(cache_key)
        if cached_resp is not None:
            return cached_resp.model_copy(
                update={
                    "provider_used": f"{cached_resp.provider_used} (cache)",
                    "latency_ms": max(1, int((time.perf_counter() - t0) * 1000)),
                }
            )

    candidates = vector_store.hybrid_search(
        query=req.question,
        allowed_scopes=req.allowed_scopes,
        top_k=max(req.top_k * 2, 6),
    )
    retrieved = _rerank_with_cohere(req.question, candidates, req.top_k)

    history_dicts = [{"role": h.role, "content": h.content} for h in req.history]
    answer, provider_used, model_used = llm_factory.generate(
        question=req.question,
        role=req.role,
        user_name=req.user_name,
        live_context=req.live_context,
        chunks=retrieved,
        history=history_dicts,
    )

    citations = [
        CitationItem(
            doc_key=item["doc_key"],
            title=item["title"],
            category=item["category"],
            access_scope=item["access_scope"],
            source_type=item.get("source_type", "upload"),
            section_heading=item["section_heading"],
            snippet=(item["content"][:280] + "...") if len(item["content"]) > 280 else item["content"],
            vector_id=item["vector_id"],
            score=item["score"],
            semantic_score=item["semantic_score"],
            lexical_score=item["lexical_score"],
        )
        for item in retrieved
    ]

    latency_ms = int((time.perf_counter() - t0) * 1000)
    response = ChatResponse(
        success=True,
        answer=answer,
        citations=citations,
        used_live_context=bool(req.live_context and req.live_context.strip()),
        provider_used=provider_used,
        model_used=model_used,
        retrieved_count=len(citations),
        latency_ms=latency_ms,
    )
    if is_cacheable and cache_key and provider_used != "extractive":
        quota_guard.set_cached(cache_key, response)
    return response
