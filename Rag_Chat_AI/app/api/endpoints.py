from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from app.core.config import settings
from app.core.security import verify_internal_secret
from app.schemas.rag_schemas import (
    ChatRequest,
    ChatResponse,
    ChunkOutput,
    IngestResponse,
    IngestTextRequest,
    ReindexRequest,
    RuntimeConfigRequest,
    SearchPreviewRequest,
)
from app.services.chunker import chunk_document
from app.services.document_parser import parse_document_bytes
from app.services.llm_provider import llm_factory
from app.services.quota_guard import quota_guard
from app.services.rag_pipeline import run_rag_chat, seed_default_documents
from app.services.vector_store import vector_store
from app.services.vietnamese_nlp import analyze_vietnamese_query

router = APIRouter(dependencies=[Depends(verify_internal_secret)])


@router.post("/internal/chat", response_model=ChatResponse, tags=["RAG Chat"])
def internal_chat(payload: ChatRequest):
    """Xử lý câu hỏi Hybrid RAG (Vector ChromaDB + Live MySQL Context + Multi-LLM)."""
    return run_rag_chat(payload)


@router.post("/internal/search-preview", tags=["RAG Admin"])
def internal_search_preview(payload: SearchPreviewRequest):
    """Cho phép Admin kiểm tra trước phân tích tiếng Việt + các đoạn chunk và điểm Semantic/Lexical."""
    nlp_analysis = analyze_vietnamese_query(payload.query)
    results = vector_store.hybrid_search(
        query=payload.query,
        allowed_scopes=payload.allowed_scopes,
        top_k=payload.top_k,
        min_score=0.05,
    )
    return {
        "success": True,
        "query": payload.query,
        "allowed_scopes": payload.allowed_scopes,
        "nlp_analysis": nlp_analysis,
        "results": results,
    }


@router.post("/internal/ingest-file", response_model=IngestResponse, tags=["RAG Ingestion"])
async def internal_ingest_file(
    file: UploadFile = File(...),
    doc_key: str = Form(...),
    title: str = Form(...),
    category: str = Form(default="general"),
    access_scope: str = Form(default="public"),
    source_type: str = Form(default="upload"),
):
    """Nạp tệp PDF/DOCX/MD/TXT, trích xuất văn bản, cắt đoạn và lưu vector vào ChromaDB."""
    try:
        file_bytes = await file.read()
        if not file_bytes:
            raise HTTPException(status_code=400, detail="Tệp tải lên rỗng.")

        text, _ = parse_document_bytes(file_bytes, file.filename or "document.txt")
        chunks = chunk_document(text, default_heading=title)
        if not chunks:
            raise HTTPException(status_code=400, detail="Không tạo được đoạn văn bản hợp lệ từ tệp.")

        saved = vector_store.upsert_document(
            doc_key=doc_key,
            title=title,
            category=category,
            access_scope=access_scope,
            source_type=source_type,
            chunks=chunks,
        )
        quota_guard.invalidate_cache()
        return IngestResponse(
            success=True,
            doc_key=doc_key,
            title=title,
            chunk_count=len(saved),
            char_count=len(text),
            extracted_text=text,
            chunks=[ChunkOutput(**c) for c in saved],
        )
    except ValueError as err:
        raise HTTPException(status_code=400, detail=str(err))
    except HTTPException:
        raise
    except Exception as err:
        raise HTTPException(status_code=500, detail=f"Lỗi nạp tài liệu RAG: {err}")


@router.post("/internal/ingest-text", response_model=IngestResponse, tags=["RAG Ingestion"])
def internal_ingest_text(payload: IngestTextRequest):
    """Nạp văn bản tổng hợp (ví dụ: Đồng bộ danh mục Khoa/Ngành/Môn/CTĐT từ MySQL)."""
    try:
        chunks = chunk_document(payload.content, default_heading=payload.title)
        if not chunks:
            raise HTTPException(status_code=400, detail="Nội dung văn bản quá ngắn để tạo chunk.")

        saved = vector_store.upsert_document(
            doc_key=payload.doc_key,
            title=payload.title,
            category=payload.category,
            access_scope=payload.access_scope,
            source_type=payload.source_type,
            chunks=chunks,
        )
        quota_guard.invalidate_cache()
        return IngestResponse(
            success=True,
            doc_key=payload.doc_key,
            title=payload.title,
            chunk_count=len(saved),
            char_count=len(payload.content),
            chunks=[ChunkOutput(**c) for c in saved],
        )
    except HTTPException:
        raise
    except Exception as err:
        raise HTTPException(status_code=500, detail=f"Lỗi nạp văn bản RAG: {err}")


@router.delete("/internal/documents/{doc_key}", tags=["RAG Ingestion"])
def internal_delete_document(doc_key: str):
    """Xóa toàn bộ vector chunks thuộc doc_key khỏi ChromaDB."""
    vector_store.delete_document(doc_key)
    quota_guard.invalidate_cache()
    return {"success": True, "doc_key": doc_key, "message": "Đã xóa vector của tài liệu khỏi kho tìm kiếm."}


@router.post("/internal/reindex", tags=["RAG Ingestion"])
def internal_reindex(payload: ReindexRequest):
    """Dựng lại toàn bộ kho vector ChromaDB từ danh sách chunks lưu trong MySQL."""
    chunk_dicts = [c.model_dump() for c in payload.chunks]
    total_indexed = vector_store.bulk_reindex(chunk_dicts, clear_existing=payload.clear_existing)
    quota_guard.invalidate_cache()
    return {
        "success": True,
        "total_indexed_chunks": total_indexed,
        "message": f"Đã đồng bộ lại {total_indexed} vector chunks vào kho tìm kiếm.",
    }


@router.post("/internal/reseed", tags=["RAG Admin"])
def internal_reseed():
    """Nạp lại bộ 4 tài liệu gốc ĐH Nguyễn Trãi từ thư mục data/seed_docs/."""
    res = seed_default_documents(force=True)
    quota_guard.invalidate_cache()
    return {"success": True, **res}


@router.get("/internal/stats", tags=["RAG Admin"])
def internal_stats():
    """Trả về thống kê kho vector, embedding backend, LLM provider và trạng thái Quota Guard."""
    stats = vector_store.get_stats()
    llm_info = llm_factory.get_configured_provider_info()
    return {
        "success": True,
        **stats,
        "llm_provider": llm_info["provider"],
        "llm_model": llm_info["model"],
        "cohere_rerank_enabled": bool(settings.COHERE_API_KEY),
        "cohere_rerank_model": settings.COHERE_RERANK_MODEL if settings.COHERE_API_KEY else None,
        "quota_guard": quota_guard.get_guard_summary(),
    }


@router.get("/internal/model-limits", tags=["RAG Admin"])
def internal_model_limits():
    """Giám sát thời gian thực RPM, RPD, lỗi 429, Cooldown của từng Model AI & Cohere."""
    configured_models = [
        {
            "key": f"groq:{settings.GROQ_MODEL}",
            "provider": "groq",
            "model": settings.GROQ_MODEL,
            "configured": bool(settings.GROQ_API_KEY),
            "rpm_limit": 30,
            "rpd_limit": 1000,
        },
        {
            "key": f"gemini:{settings.GEMINI_MODEL}",
            "provider": "gemini",
            "model": settings.GEMINI_MODEL,
            "configured": bool(settings.GEMINI_API_KEY),
            "rpm_limit": 15,
            "rpd_limit": 1500,
        },
        {
            "key": f"gemini:{settings.GEMINI_FALLBACK_MODEL}",
            "provider": "gemini-fallback",
            "model": settings.GEMINI_FALLBACK_MODEL,
            "configured": bool(settings.GEMINI_API_KEY and settings.GEMINI_FALLBACK_MODEL),
            "rpm_limit": 15,
            "rpd_limit": 1500,
        },
        {
            "key": f"openai:{settings.OPENAI_MODEL}",
            "provider": "openai",
            "model": settings.OPENAI_MODEL,
            "configured": bool(settings.OPENAI_API_KEY),
            "rpm_limit": 60,
            "rpd_limit": 5000,
        },
        {
            "key": "cohere:rerank",
            "provider": "cohere",
            "model": settings.COHERE_RERANK_MODEL,
            "configured": bool(settings.COHERE_API_KEY),
            "rpm_limit": settings.COHERE_MAX_PER_MIN,
            "rpd_limit": settings.COHERE_MAX_PER_DAY,
        },
    ]
    report = quota_guard.get_model_limits_report(configured_models)
    return {"success": True, **report}


@router.post("/internal/quota/reset-cache", tags=["RAG Admin"])
def internal_reset_cache():
    """Xóa thủ công RAM Response Cache của QuotaGuard."""
    cleared = quota_guard.invalidate_cache()
    return {"success": True, "cleared_entries": cleared, "message": f"Đã xóa {cleared} mục trong RAM Cache."}


@router.post("/internal/quota/clear-cooldowns", tags=["RAG Admin"])
def internal_clear_cooldowns():
    """Gỡ toàn bộ trạng thái Cooldown của các model AI."""
    cleared = quota_guard.clear_cooldowns()
    return {"success": True, "cleared_cooldowns": cleared, "message": f"Đã gỡ {cleared} trạng thái Cooldown."}


@router.post("/internal/runtime-config", tags=["RAG Admin"])
def internal_apply_runtime_config(payload: RuntimeConfigRequest):
    """Áp dụng nóng cấu hình AI từ MongoDB chatbot_configs mà không cần restart Rag_Chat_AI."""
    if payload.default_provider in ("auto", "groq", "gemini", "openai", "extractive"):
        settings.LLM_PROVIDER = payload.default_provider
    if payload.groq_model:
        settings.GROQ_MODEL = payload.groq_model.strip()
    if payload.gemini_model:
        settings.GEMINI_MODEL = payload.gemini_model.strip()
    if payload.gemini_fallback_model:
        settings.GEMINI_FALLBACK_MODEL = payload.gemini_fallback_model.strip()
    if payload.openai_model:
        settings.OPENAI_MODEL = payload.openai_model.strip()
    if payload.max_output_tokens is not None:
        settings.MAX_OUTPUT_TOKENS = int(payload.max_output_tokens)
    if payload.cache_ttl_seconds is not None:
        settings.CACHE_TTL_SECONDS = int(payload.cache_ttl_seconds)
        quota_guard.cache_ttl_seconds = settings.CACHE_TTL_SECONDS
    if payload.cohere_max_per_min is not None:
        settings.COHERE_MAX_PER_MIN = int(payload.cohere_max_per_min)
    if payload.cohere_max_per_day is not None:
        settings.COHERE_MAX_PER_DAY = int(payload.cohere_max_per_day)

    quota_guard.invalidate_cache()
    return {
        "success": True,
        "active_llm": llm_factory.get_configured_provider_info(),
        "settings": {
            "default_provider": settings.LLM_PROVIDER,
            "groq_model": settings.GROQ_MODEL,
            "gemini_model": settings.GEMINI_MODEL,
            "gemini_fallback_model": settings.GEMINI_FALLBACK_MODEL,
            "openai_model": settings.OPENAI_MODEL,
            "max_output_tokens": settings.MAX_OUTPUT_TOKENS,
            "cache_ttl_seconds": settings.CACHE_TTL_SECONDS,
            "cohere_max_per_min": settings.COHERE_MAX_PER_MIN,
            "cohere_max_per_day": settings.COHERE_MAX_PER_DAY,
        },
    }
