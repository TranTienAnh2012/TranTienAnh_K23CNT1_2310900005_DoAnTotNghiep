from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class ChatHistoryItem(BaseModel):
    role: str = Field(..., description="'user' hoặc 'assistant'")
    content: str


class ChatRequest(BaseModel):
    question: str = Field(..., min_length=1, max_length=3000)
    role: str = Field(default="guest", description="guest | student | teacher | faculty_manager | admin")
    allowed_scopes: List[str] = Field(default_factory=lambda: ["public"])
    user_name: Optional[str] = Field(default=None)
    live_context: Optional[str] = Field(default=None, description="Ngữ cảnh dữ liệu sống truy vấn từ MySQL theo RBAC")
    history: List[ChatHistoryItem] = Field(default_factory=list)
    top_k: int = Field(default=4, ge=1, le=10)


class CitationItem(BaseModel):
    doc_key: str
    title: str
    category: str
    access_scope: str
    source_type: str = "upload"
    section_heading: str
    snippet: str
    vector_id: str
    score: float
    semantic_score: float
    lexical_score: float


class ChatResponse(BaseModel):
    success: bool = True
    answer: str
    citations: List[CitationItem] = Field(default_factory=list)
    used_live_context: bool = False
    provider_used: str
    model_used: str
    retrieved_count: int = 0
    latency_ms: int = 0


class ChunkOutput(BaseModel):
    chunk_index: int
    section_heading: str
    content: str
    char_count: int
    vector_id: str


class IngestTextRequest(BaseModel):
    doc_key: str = Field(..., min_length=1, max_length=120)
    title: str = Field(..., min_length=1, max_length=255)
    content: str = Field(..., min_length=1)
    category: str = Field(default="general")
    access_scope: str = Field(default="public")
    source_type: str = Field(default="mysql_sync")


class IngestResponse(BaseModel):
    success: bool = True
    doc_key: str
    title: str
    chunk_count: int
    char_count: int
    extracted_text: Optional[str] = None
    chunks: List[ChunkOutput] = Field(default_factory=list)


class ReindexChunkPayload(BaseModel):
    doc_key: str
    title: str
    category: str = "general"
    access_scope: str = "public"
    source_type: str = "upload"
    chunk_index: int
    section_heading: str = ""
    content: str
    vector_id: Optional[str] = None


class ReindexRequest(BaseModel):
    chunks: List[ReindexChunkPayload] = Field(default_factory=list)
    clear_existing: bool = True


class SearchPreviewRequest(BaseModel):
    query: str = Field(..., min_length=1, max_length=2000)
    allowed_scopes: List[str] = Field(default_factory=lambda: ["public"])
    top_k: int = Field(default=5, ge=1, le=15)


class RuntimeConfigRequest(BaseModel):
    default_provider: Optional[str] = None
    groq_model: Optional[str] = None
    gemini_model: Optional[str] = None
    gemini_fallback_model: Optional[str] = None
    openai_model: Optional[str] = None
    max_output_tokens: Optional[int] = Field(default=None, ge=128, le=2048)
    cache_ttl_seconds: Optional[int] = Field(default=None, ge=0, le=3600)
    cohere_max_per_min: Optional[int] = Field(default=None, ge=0, le=60)
    cohere_max_per_day: Optional[int] = Field(default=None, ge=0, le=1000)
