import os
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parents[2]  # .../Rag_Chat_AI
ROOT_DIR = BASE_DIR.parent                       # .../TranTienAnh_...

# Nạp .env gốc trước, sau đó nạp .env cục bộ trong Rag_Chat_AI (nếu có) để ghi đè
root_env = ROOT_DIR / ".env"
local_env = BASE_DIR / ".env"
if root_env.exists():
    load_dotenv(root_env, override=False)
if local_env.exists():
    load_dotenv(local_env, override=True)


class Settings:
    APP_NAME: str = "SmartEdu Hybrid RAG Chat AI"
    APP_VERSION: str = "1.0.0"

    HOST: str = os.getenv("RAG_AI_HOST", "127.0.0.1")
    PORT: int = int(os.getenv("RAG_AI_PORT", "8001"))
    DEBUG: bool = os.getenv("NODE_ENV", "development") == "development"

    INTERNAL_AI_SECRET: str = os.getenv("INTERNAL_AI_SECRET", "SmartEdu_FaceAI_Secret_Key_9999")

    # Thư mục lưu dữ liệu & kho vector ChromaDB
    DATA_DIR: Path = BASE_DIR / "data"
    SEED_DOCS_DIR: Path = DATA_DIR / "seed_docs"
    UPLOADS_DIR: Path = DATA_DIR / "uploads"
    CHROMA_DIR: Path = Path(os.getenv("RAG_CHROMA_DIR", str(BASE_DIR / "chroma_db")))
    CHROMA_COLLECTION: str = os.getenv("RAG_CHROMA_COLLECTION", "smartedu_knowledge_base")
    VECTOR_BACKEND: str = os.getenv("RAG_VECTOR_BACKEND", "sqlite").strip().lower()

    # Cấu hình Embedding
    EMBEDDING_BACKEND: str = os.getenv("RAG_EMBEDDING_BACKEND", "auto").strip().lower()
    EMBEDDING_MODEL: str = os.getenv(
        "RAG_EMBEDDING_MODEL",
        "sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2",
    )
    EMBEDDING_DIM: int = 384

    # Cấu hình Chunking & Retrieval
    CHUNK_SIZE: int = int(os.getenv("RAG_CHUNK_SIZE", "700"))
    CHUNK_OVERLAP: int = int(os.getenv("RAG_CHUNK_OVERLAP", "120"))
    DEFAULT_TOP_K: int = int(os.getenv("RAG_TOP_K", "4"))
    MIN_SCORE_THRESHOLD: float = float(os.getenv("RAG_MIN_SCORE", "0.18"))

    # Cấu hình LLM đa nhà cung cấp & Cohere Rerank
    LLM_PROVIDER: str = os.getenv("RAG_LLM_PROVIDER", "auto").strip().lower()
    GEMINI_API_KEY: str = os.getenv("GEMINI_API_KEY", "").strip()
    GEMINI_MODEL: str = os.getenv("GEMINI_MODEL", "gemini-flash-latest").strip()
    GEMINI_FALLBACK_MODEL: str = os.getenv("GEMINI_FALLBACK_MODEL", "gemini-flash-lite-latest").strip()
    GROQ_API_KEY: str = (os.getenv("GROQ_API_KEY") or os.getenv("GROQ_IAP_KEY") or "").strip()
    GROQ_MODEL: str = os.getenv("GROQ_MODEL", "openai/gpt-oss-20b").strip()
    OPENAI_API_KEY: str = os.getenv("OPENAI_API_KEY", "").strip()
    OPENAI_MODEL: str = os.getenv("OPENAI_MODEL", "gpt-4o-mini").strip()
    COHERE_API_KEY: str = os.getenv("COHERE_API_KEY", "").strip()
    COHERE_RERANK_MODEL: str = os.getenv("COHERE_RERANK_MODEL", "rerank-multilingual-v3.0").strip()

    # Cấu hình chống chạm hạn mức (Anti-Rate-Limit & Token Budget)
    MAX_OUTPUT_TOKENS: int = int(os.getenv("RAG_MAX_OUTPUT_TOKENS", "650"))
    CACHE_TTL_SECONDS: int = int(os.getenv("RAG_CACHE_TTL_SECONDS", "300"))
    PROVIDER_COOLDOWN_SECONDS: int = int(os.getenv("RAG_PROVIDER_COOLDOWN_SECONDS", "60"))
    COHERE_MAX_PER_MIN: int = int(os.getenv("RAG_COHERE_MAX_PER_MIN", "8"))
    COHERE_MAX_PER_DAY: int = int(os.getenv("RAG_COHERE_MAX_PER_DAY", "30"))


settings = Settings()

# Đảm bảo các thư mục cần thiết tồn tại
settings.SEED_DOCS_DIR.mkdir(parents=True, exist_ok=True)
settings.UPLOADS_DIR.mkdir(parents=True, exist_ok=True)
settings.CHROMA_DIR.mkdir(parents=True, exist_ok=True)
