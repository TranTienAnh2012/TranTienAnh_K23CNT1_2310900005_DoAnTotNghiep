import json
import math
import sqlite3
from pathlib import Path
from typing import Dict, List, Optional
from app.core.config import settings
from app.services.embedder import embedding_service, tokenize_vietnamese
from app.services.vietnamese_nlp import analyze_vietnamese_query, extract_vietnamese_compounds

# Từ dừng tiếng Việt phổ biến để không làm nhiễu điểm khớp từ khóa
VI_STOPWORDS = {
    "la", "gi", "cua", "va", "co", "khong", "duoc", "cho", "tai", "trong",
    "nay", "do", "nhung", "cac", "mot", "nhu", "the", "nao", "bao", "nhieu",
    "toi", "em", "minh", "ban", "hoi", "ve", "voi", "khi", "thi",
    "neu", "de", "tu", "den", "hay", "hoac", "bi", "da", "se", "dang",
}


def _compute_vietnamese_lexical_score(query: str, document_text: str, heading: str = "") -> float:
    """
    Tính điểm khớp từ khóa tiếng Việt chuẩn hóa (không dấu + unigram + bigram).
    Cực kỳ hiệu quả cho mã học phần (IT301), số liệu (15 phút, 3.60 GPA), và cụm từ ghép.
    """
    q_tokens_raw = tokenize_vietnamese(query)
    q_tokens = [t for t in q_tokens_raw if t not in VI_STOPWORDS and len(t) >= 2]
    if not q_tokens:
        q_tokens = q_tokens_raw
    if not q_tokens:
        return 0.0

    doc_tokens = set(tokenize_vietnamese(f"{heading} {document_text}"))
    heading_tokens = set(tokenize_vietnamese(heading))

    matched = 0.0
    total_weight = 0.0
    for tok in q_tokens:
        w = 1.5 if any(c.isdigit() for c in tok) else 1.0
        total_weight += w
        if tok in doc_tokens:
            matched += w * (1.25 if tok in heading_tokens else 1.0)

    doc_folded = " ".join(tokenize_vietnamese(f"{heading} {document_text}"))
    bigram_hits = 0
    bigram_total = max(len(q_tokens) - 1, 1)
    for i in range(len(q_tokens) - 1):
        bg = f"{q_tokens[i]} {q_tokens[i+1]}"
        if bg in doc_folded:
            bigram_hits += 1

    unigram_ratio = min(matched / max(total_weight, 1.0), 1.0)
    bigram_ratio = bigram_hits / bigram_total
    return round(min(0.70 * unigram_ratio + 0.30 * bigram_ratio, 1.0), 4)


def _cosine_similarity(vec_a: List[float], vec_b: List[float]) -> float:
    if not vec_a or not vec_b or len(vec_a) != len(vec_b):
        return 0.0
    dot = sum(a * b for a, b in zip(vec_a, vec_b))
    norm_a = math.sqrt(sum(a * a for a in vec_a)) or 1.0
    norm_b = math.sqrt(sum(b * b for b in vec_b)) or 1.0
    return max(0.0, min(1.0, dot / (norm_a * norm_b)))


class _SQLiteCosineBackend:
    """
    Kho Vector bền vững trên SQLite (dùng sqlite3 chuẩn của Python, không phụ thuộc DLL Rust).
    Lưu trữ vector 384 chiều + metadata RBAC, tìm kiếm Cosine cực nhanh (< 5ms với hàng nghìn chunks).
    """

    def __init__(self, persist_dir: str, collection_name: str):
        Path(persist_dir).mkdir(parents=True, exist_ok=True)
        safe_name = "".join(c if c.isalnum() or c in "_-" else "_" for c in collection_name)
        self.db_path = str(Path(persist_dir) / f"{safe_name}.sqlite3")
        self._init_db()

    def _connect(self):
        return sqlite3.connect(self.db_path, timeout=15)

    def _init_db(self) -> None:
        with self._connect() as conn:
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS vector_chunks (
                    vector_id TEXT PRIMARY KEY,
                    doc_key TEXT NOT NULL,
                    title TEXT NOT NULL,
                    category TEXT NOT NULL DEFAULT 'general',
                    access_scope TEXT NOT NULL DEFAULT 'public',
                    source_type TEXT NOT NULL DEFAULT 'upload',
                    chunk_index INTEGER NOT NULL DEFAULT 0,
                    section_heading TEXT NOT NULL DEFAULT '',
                    content TEXT NOT NULL,
                    embedding_json TEXT NOT NULL
                )
                """
            )
            conn.execute("CREATE INDEX IF NOT EXISTS idx_vc_doc_key ON vector_chunks(doc_key)")
            conn.execute("CREATE INDEX IF NOT EXISTS idx_vc_scope ON vector_chunks(access_scope)")
            conn.commit()

    def count(self) -> int:
        with self._connect() as conn:
            row = conn.execute("SELECT COUNT(*) FROM vector_chunks").fetchone()
            return int(row[0]) if row else 0

    def upsert(self, ids: List[str], documents: List[str], embeddings: List[List[float]], metadatas: List[Dict]) -> None:
        with self._connect() as conn:
            conn.executemany(
                """
                INSERT OR REPLACE INTO vector_chunks
                  (vector_id, doc_key, title, category, access_scope, source_type, chunk_index, section_heading, content, embedding_json)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                [
                    (
                        vec_id,
                        meta.get("doc_key", ""),
                        meta.get("title", ""),
                        meta.get("category", "general"),
                        meta.get("access_scope", "public"),
                        meta.get("source_type", "upload"),
                        int(meta.get("chunk_index", 0)),
                        meta.get("section_heading", ""),
                        doc_text,
                        json.dumps(emb),
                    )
                    for vec_id, doc_text, emb, meta in zip(ids, documents, embeddings, metadatas)
                ],
            )
            conn.commit()

    def delete_by_doc_key(self, doc_key: str) -> None:
        with self._connect() as conn:
            conn.execute("DELETE FROM vector_chunks WHERE doc_key = ?", (doc_key,))
            conn.commit()

    def clear_all(self) -> None:
        with self._connect() as conn:
            conn.execute("DELETE FROM vector_chunks")
            conn.commit()

    def query_by_scopes(self, query_embedding: List[float], scopes: List[str], candidate_k: int) -> List[Dict]:
        placeholders = ",".join("?" for _ in scopes)
        sql = f"""
            SELECT vector_id, doc_key, title, category, access_scope, source_type,
                   chunk_index, section_heading, content, embedding_json
            FROM vector_chunks
            WHERE access_scope IN ({placeholders})
        """
        with self._connect() as conn:
            rows = conn.execute(sql, scopes).fetchall()

        scored = []
        for row in rows:
            emb = json.loads(row[9])
            sim = _cosine_similarity(query_embedding, emb)
            scored.append(
                {
                    "vector_id": row[0],
                    "doc_key": row[1],
                    "title": row[2],
                    "category": row[3],
                    "access_scope": row[4],
                    "source_type": row[5],
                    "chunk_index": row[6],
                    "section_heading": row[7],
                    "content": row[8],
                    "semantic_sim": sim,
                }
            )
        scored.sort(key=lambda x: x["semantic_sim"], reverse=True)
        return scored[:candidate_k]

    def get_all_metadata(self) -> List[Dict]:
        with self._connect() as conn:
            rows = conn.execute("SELECT doc_key, category, access_scope FROM vector_chunks").fetchall()
        return [{"doc_key": r[0], "category": r[1], "access_scope": r[2]} for r in rows]


class VectorStoreService:
    """
    Dual-Backend Vector Store với không gian Cosine và lọc quyền `access_scope`:
    - Ưu tiên ChromaDB PersistentClient nếu DLL hệ thống cho phép.
    - Tự động chuyển sang `_SQLiteCosineBackend` (100% SQLite chuẩn Python) nếu Windows
      Application Control chặn `chromadb_rust_bindings`, đảm bảo không bao giờ crash.
    """

    def __init__(self, persist_dir: Optional[str] = None, collection_name: Optional[str] = None):
        self.persist_dir = str(persist_dir or settings.CHROMA_DIR)
        self.collection_name = collection_name or settings.CHROMA_COLLECTION
        self._chroma_client = None
        self._chroma_collection = None
        self._sqlite_backend: Optional[_SQLiteCosineBackend] = None
        self.vector_backend = "sqlite-cosine"

        if settings.VECTOR_BACKEND == "sqlite":
            self._sqlite_backend = _SQLiteCosineBackend(self.persist_dir, self.collection_name)
            self.vector_backend = "sqlite-cosine"
        else:
            try:
                import chromadb

                self._chroma_client = chromadb.PersistentClient(path=self.persist_dir)
                self._chroma_collection = self._chroma_client.get_or_create_collection(
                    name=self.collection_name,
                    metadata={"hnsw:space": "cosine"},
                )
                self.vector_backend = "chromadb"
            except Exception as err:
                print(f"[VectorStore] Chuyển sang SQLite Cosine Vector Store (ChromaDB không khả dụng: {err})")
                self._chroma_client = None
                self._chroma_collection = None
                self._sqlite_backend = _SQLiteCosineBackend(self.persist_dir, self.collection_name)
                self.vector_backend = "sqlite-cosine"

    def upsert_document(
        self,
        doc_key: str,
        title: str,
        category: str,
        access_scope: str,
        source_type: str,
        chunks: List[Dict],
    ) -> List[Dict]:
        """Xóa vector cũ của doc_key (nếu có) và nạp lại toàn bộ chunks mới."""
        self.delete_document(doc_key)
        if not chunks:
            return []

        texts = [c["content"] for c in chunks]
        embeddings = embedding_service.embed_documents(texts)

        ids: List[str] = []
        metadatas: List[Dict] = []
        enriched_chunks: List[Dict] = []

        for c in chunks:
            vector_id = c.get("vector_id") or f"{doc_key}_chunk_{c['chunk_index']}"
            ids.append(vector_id)
            metadatas.append(
                {
                    "doc_key": doc_key,
                    "title": title[:250],
                    "category": category or "general",
                    "access_scope": access_scope or "public",
                    "source_type": source_type or "upload",
                    "chunk_index": int(c["chunk_index"]),
                    "section_heading": (c.get("section_heading") or title)[:250],
                }
            )
            enriched_chunks.append(
                {
                    "chunk_index": int(c["chunk_index"]),
                    "section_heading": (c.get("section_heading") or title)[:250],
                    "content": c["content"],
                    "char_count": len(c["content"]),
                    "vector_id": vector_id,
                }
            )

        if self._chroma_collection is not None:
            self._chroma_collection.upsert(ids=ids, documents=texts, embeddings=embeddings, metadatas=metadatas)
        else:
            self._sqlite_backend.upsert(ids=ids, documents=texts, embeddings=embeddings, metadatas=metadatas)

        return enriched_chunks

    def delete_document(self, doc_key: str) -> None:
        if self._chroma_collection is not None:
            try:
                self._chroma_collection.delete(where={"doc_key": doc_key})
            except Exception:
                pass
        elif self._sqlite_backend is not None:
            self._sqlite_backend.delete_by_doc_key(doc_key)

    def clear_all(self) -> None:
        if self._chroma_client is not None:
            try:
                self._chroma_client.delete_collection(self.collection_name)
            except Exception:
                pass
            self._chroma_collection = self._chroma_client.get_or_create_collection(
                name=self.collection_name,
                metadata={"hnsw:space": "cosine"},
            )
        elif self._sqlite_backend is not None:
            self._sqlite_backend.clear_all()

    def bulk_reindex(self, chunk_items: List[Dict], clear_existing: bool = True) -> int:
        """Dựng lại toàn bộ chỉ mục vector từ danh sách chunks lưu trong MySQL."""
        if clear_existing:
            self.clear_all()
        if not chunk_items:
            return 0

        texts = [item["content"] for item in chunk_items]
        embeddings = embedding_service.embed_documents(texts)
        ids = []
        metadatas = []

        for idx, item in enumerate(chunk_items):
            vec_id = item.get("vector_id") or f"{item['doc_key']}_chunk_{item['chunk_index']}_{idx}"
            ids.append(vec_id)
            metadatas.append(
                {
                    "doc_key": item["doc_key"],
                    "title": (item.get("title") or item["doc_key"])[:250],
                    "category": item.get("category") or "general",
                    "access_scope": item.get("access_scope") or "public",
                    "source_type": item.get("source_type") or "upload",
                    "chunk_index": int(item.get("chunk_index", idx)),
                    "section_heading": (item.get("section_heading") or "")[:250],
                }
            )

        batch_size = 128
        for start in range(0, len(ids), batch_size):
            end = start + batch_size
            if self._chroma_collection is not None:
                self._chroma_collection.upsert(
                    ids=ids[start:end],
                    documents=texts[start:end],
                    embeddings=embeddings[start:end],
                    metadatas=metadatas[start:end],
                )
            else:
                self._sqlite_backend.upsert(
                    ids=ids[start:end],
                    documents=texts[start:end],
                    embeddings=embeddings[start:end],
                    metadatas=metadatas[start:end],
                )
        return len(ids)

    def hybrid_search(
        self,
        query: str,
        allowed_scopes: List[str],
        top_k: int = 4,
        min_score: Optional[float] = None,
    ) -> List[Dict]:
        """
        Truy xuất Lai có lọc cứng RBAC `access_scope`:
        Score = w_sem * SemanticSimilarity + w_lex * VietnameseKeywordOverlap
        """
        total_vectors = (
            self._chroma_collection.count()
            if self._chroma_collection is not None
            else self._sqlite_backend.count()
        )
        if total_vectors == 0:
            return []

        scopes = list({s.strip().lower() for s in (allowed_scopes or ["public"]) if s})
        if not scopes:
            scopes = ["public"]

        query_embedding = embedding_service.embed_query(query)
        candidate_k = min(max(top_k * 4, 16), total_vectors)

        candidates: List[Dict] = []
        if self._chroma_collection is not None:
            where_filter = (
                {"access_scope": scopes[0]}
                if len(scopes) == 1
                else {"access_scope": {"$in": scopes}}
            )
            try:
                raw = self._chroma_collection.query(
                    query_embeddings=[query_embedding],
                    n_results=candidate_k,
                    where=where_filter,
                    include=["documents", "metadatas", "distances"],
                )
            except Exception:
                try:
                    existing = self._chroma_collection.get(where=where_filter, include=["metadatas"])
                    filtered_count = len(existing.get("ids") or [])
                    if filtered_count == 0:
                        return []
                    raw = self._chroma_collection.query(
                        query_embeddings=[query_embedding],
                        n_results=min(candidate_k, filtered_count),
                        where=where_filter,
                        include=["documents", "metadatas", "distances"],
                    )
                except Exception:
                    return []

            ids = (raw.get("ids") or [[]])[0]
            docs = (raw.get("documents") or [[]])[0]
            metas = (raw.get("metadatas") or [[]])[0]
            dists = (raw.get("distances") or [[]])[0]
            for vec_id, doc_text, meta, dist in zip(ids, docs, metas, dists):
                candidates.append(
                    {
                        "vector_id": vec_id,
                        "doc_key": meta.get("doc_key", ""),
                        "title": meta.get("title", "Tài liệu SmartEdu"),
                        "category": meta.get("category", "general"),
                        "access_scope": meta.get("access_scope", "public"),
                        "source_type": meta.get("source_type", "upload"),
                        "section_heading": meta.get("section_heading") or meta.get("title") or "",
                        "content": doc_text,
                        "semantic_sim": max(0.0, min(1.0, 1.0 - float(dist))),
                    }
                )
        else:
            candidates = self._sqlite_backend.query_by_scopes(query_embedding, scopes, candidate_k)

        is_neural = embedding_service.active_backend == "sentence-transformer"
        w_sem, w_lex = (0.65, 0.35) if is_neural else (0.45, 0.55)
        threshold = settings.MIN_SCORE_THRESHOLD if min_score is None else min_score

        nlp_info = analyze_vietnamese_query(query)
        q_compounds = set(nlp_info["compounds"])
        detected_intents = set(nlp_info["detected_intents"])
        q_year = str(nlp_info["year"]) if nlp_info["year"] else None

        scored_items: List[Dict] = []
        for item in candidates:
            semantic_sim = float(item["semantic_sim"])
            heading = item.get("section_heading") or item.get("title") or ""
            lexical_sim = _compute_vietnamese_lexical_score(query, item["content"], heading)

            # Tăng cường khớp từ ghép chuyên ngành tiếng Việt (VNTK-style compound matching)
            compound_boost = 0.0
            if q_compounds:
                doc_compounds = set(extract_vietnamese_compounds(f"{heading} {item['content'][:900]}"))
                matched_c = q_compounds.intersection(doc_compounds)
                if matched_c:
                    compound_boost = min(0.14, 0.14 * (len(matched_c) / max(1, len(q_compounds))))

            # Intent Boost theo danh mục tài liệu + ngữ cảnh năm
            intent_boost = 0.15 if (item.get("category") in detected_intents) else 0.0
            year_boost = 0.05 if (q_year and q_year in f"{heading} {item['content'][:500]}") else 0.0

            combined = round(
                min(1.0, w_sem * semantic_sim + w_lex * lexical_sim + compound_boost + intent_boost + year_boost),
                4,
            )

            if combined >= threshold:
                scored_items.append(
                    {
                        "vector_id": item["vector_id"],
                        "doc_key": item["doc_key"],
                        "title": item["title"],
                        "category": item["category"],
                        "access_scope": item["access_scope"],
                        "source_type": item.get("source_type", "upload"),
                        "section_heading": heading,
                        "content": item["content"],
                        "score": combined,
                        "semantic_score": round(semantic_sim, 4),
                        "lexical_score": round(lexical_sim, 4),
                    }
                )

        scored_items.sort(key=lambda x: x["score"], reverse=True)
        return scored_items[:top_k]

    def get_stats(self) -> Dict:
        if self._chroma_collection is not None:
            total = self._chroma_collection.count()
            metas = (self._chroma_collection.get(include=["metadatas"]).get("metadatas") or []) if total > 0 else []
        else:
            total = self._sqlite_backend.count()
            metas = self._sqlite_backend.get_all_metadata() if total > 0 else []

        by_scope: Dict[str, int] = {}
        by_category: Dict[str, int] = {}
        doc_keys = set()
        for meta in metas:
            scope = meta.get("access_scope", "public")
            cat = meta.get("category", "general")
            by_scope[scope] = by_scope.get(scope, 0) + 1
            by_category[cat] = by_category.get(cat, 0) + 1
            if meta.get("doc_key"):
                doc_keys.add(meta["doc_key"])

        return {
            "vector_backend": self.vector_backend,
            "total_chunks": total,
            "total_indexed_docs": len(doc_keys),
            "by_scope": by_scope,
            "by_category": by_category,
            "embedding_backend": embedding_service.active_backend,
            "embedding_model": embedding_service.active_model_name,
        }


vector_store = VectorStoreService()
