from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.api.endpoints import router as rag_router
from app.core.config import settings
from app.services.llm_provider import llm_factory
from app.services.rag_pipeline import seed_default_documents
from app.services.vector_store import vector_store


@asynccontextmanager
async def lifespan(_app: FastAPI):
    seed_res = seed_default_documents(force=False)
    print(f"[Rag_Chat_AI] Startup seed status: {seed_res}")
    yield


app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    description="SmartEdu Hybrid RAG Chat AI Microservice - ChromaDB Vector Retrieval + Multi-Provider LLM",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(rag_router)
app.include_router(rag_router, prefix="/api")


@app.get("/health", tags=["System"])
def health_check():
    stats = vector_store.get_stats()
    llm_info = llm_factory.get_configured_provider_info()
    return {
        "status": "healthy",
        "service": settings.APP_NAME,
        "version": settings.APP_VERSION,
        "port": settings.PORT,
        "vector_store": {
            "total_chunks": stats["total_chunks"],
            "total_indexed_docs": stats["total_indexed_docs"],
            "embedding_backend": stats["embedding_backend"],
            "embedding_model": stats["embedding_model"],
        },
        "llm": llm_info,
        "reranker": {
            "enabled": bool(settings.COHERE_API_KEY),
            "provider": "cohere" if settings.COHERE_API_KEY else "local-hybrid",
            "model": settings.COHERE_RERANK_MODEL if settings.COHERE_API_KEY else "semantic+vi-lexical",
        },
    }


@app.get("/", tags=["System"])
def root():
    return {
        "service": settings.APP_NAME,
        "version": settings.APP_VERSION,
        "docs_url": "/docs",
        "health_url": "/health",
    }


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("app.main:app", host=settings.HOST, port=settings.PORT, reload=settings.DEBUG)
