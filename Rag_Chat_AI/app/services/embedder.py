import hashlib
import math
import re
import unicodedata
from typing import List
from app.core.config import settings


def strip_vietnamese_accents(text: str) -> str:
    """Chuyển tiếng Việt có dấu sang không dấu để tăng độ chính xác khớp từ khóa & hashing."""
    if not text:
        return ""
    text = text.replace("đ", "d").replace("Đ", "D")
    nfkd = unicodedata.normalize("NFKD", text)
    return "".join(ch for ch in nfkd if not unicodedata.combining(ch))


def tokenize_vietnamese(text: str) -> List[str]:
    """Tách token chuẩn hóa (cả không dấu lẫn mã học phần/số như IT301, K23CNT1, 15)."""
    folded = strip_vietnamese_accents(text or "").lower()
    return re.findall(r"[a-z0-9]+", folded)


class VietnameseHashingEmbedder:
    """
    Bộ sinh vector 384 chiều thuần toán học (L2-normalized Multi-Scale Hashing:
    unigram + bigram + char 3-gram tiếng Việt).
    Khởi động tức thì (~1ms), không phụ thuộc mạng Internet, dùng làm dự phòng tin cậy.
    """

    def __init__(self, dim: int = 384):
        self.dim = dim
        self.backend_name = "vietnamese-hashing-384"

    def _hash_slot(self, feature: str) -> tuple[int, float]:
        digest = hashlib.blake2b(feature.encode("utf-8"), digest_size=8).digest()
        val = int.from_bytes(digest, "little")
        idx = val % self.dim
        sign = 1.0 if ((val >> 16) & 1) == 0 else -1.0
        return idx, sign

    def _embed_one(self, text: str) -> List[float]:
        vec = [0.0] * self.dim
        tokens = tokenize_vietnamese(text)
        if not tokens:
            vec[0] = 1.0
            return vec

        # 1. Word unigrams (trọng số cao cho thuật ngữ & mã học phần)
        for tok in tokens:
            weight = 1.6 if any(c.isdigit() for c in tok) else 1.2
            idx, sign = self._hash_slot(f"w:{tok}")
            vec[idx] += sign * weight
            # Character 3-grams giúp khớp từ ghép tiếng Việt
            if len(tok) >= 4:
                padded = f"^{tok}$"
                for i in range(len(padded) - 2):
                    c_idx, c_sign = self._hash_slot(f"c:{padded[i:i+3]}")
                    vec[c_idx] += c_sign * 0.35

        # 2. Word bigrams (cực kỳ hiệu quả với từ ghép 2 âm tiết tiếng Việt: "hoc bong", "diem danh")
        for i in range(len(tokens) - 1):
            idx, sign = self._hash_slot(f"b:{tokens[i]}_{tokens[i+1]}")
            vec[idx] += sign * 1.5

        norm = math.sqrt(sum(v * v for v in vec)) or 1.0
        return [round(v / norm, 6) for v in vec]

    def embed_documents(self, texts: List[str]) -> List[List[float]]:
        return [self._embed_one(t) for t in texts]

    def embed_query(self, text: str) -> List[float]:
        return self._embed_one(text)


class EmbeddingService:
    """
    Quản lý thống nhất Embedding (384 chiều):
    - Ưu tiên `sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2` nếu sẵn sàng.
    - Tự động dự phòng sang `VietnameseHashingEmbedder` (384 chiều) khi offline hoặc chế độ hashing.
    """

    def __init__(self):
        self._st_model = None
        self._fallback = VietnameseHashingEmbedder(dim=settings.EMBEDDING_DIM)
        self._initialized = False
        self.active_backend = "uninitialized"
        self.active_model_name = self._fallback.backend_name

    def _ensure_initialized(self) -> None:
        if self._initialized:
            return
        self._initialized = True

        if settings.EMBEDDING_BACKEND == "hashing":
            self.active_backend = "hashing"
            self.active_model_name = self._fallback.backend_name
            return

        try:
            from sentence_transformers import SentenceTransformer

            if settings.EMBEDDING_BACKEND == "sentence-transformer":
                # Chỉ tải online khi người dùng chủ động ép chế độ sentence-transformer
                self._st_model = SentenceTransformer(settings.EMBEDDING_MODEL)
            else:
                # Chế độ auto: chỉ nạp nếu model đã có sẵn trong cache máy (không bao giờ treo request để tải 470MB)
                self._st_model = SentenceTransformer(
                    settings.EMBEDDING_MODEL,
                    local_files_only=True,
                )

            self.active_backend = "sentence-transformer"
            self.active_model_name = settings.EMBEDDING_MODEL
        except Exception as err:
            print(f"[Embedder] Dùng chế độ nhanh cục bộ '{self._fallback.backend_name}' ({err})")
            self._st_model = None
            self.active_backend = "hashing"
            self.active_model_name = self._fallback.backend_name

    def embed_documents(self, texts: List[str]) -> List[List[float]]:
        self._ensure_initialized()
        if not texts:
            return []
        if self._st_model is not None:
            vectors = self._st_model.encode(texts, normalize_embeddings=True, show_progress_bar=False)
            return [v.tolist() for v in vectors]
        return self._fallback.embed_documents(texts)

    def embed_query(self, text: str) -> List[float]:
        self._ensure_initialized()
        if self._st_model is not None:
            vector = self._st_model.encode([text], normalize_embeddings=True, show_progress_bar=False)[0]
            return vector.tolist()
        return self._fallback.embed_query(text)


embedding_service = EmbeddingService()
