import re
from typing import Dict, List, Tuple
from app.core.config import settings

try:
    from langchain_text_splitters import RecursiveCharacterTextSplitter
except Exception:  # pragma: no cover
    RecursiveCharacterTextSplitter = None


HEADING_PATTERN = re.compile(
    r"^(?:#{1,4}\s+.+|(?:CHƯƠNG|Chương|ĐIỀU|Điều|PHẦN|Phần|MỤC|Mục)\s+[0-9IVXLC]+[\.\:\-\s]?.*)$"
)


def _split_into_sections(text: str, default_heading: str) -> List[Tuple[str, str]]:
    """Tách văn bản thành từng mục (heading, body) giữ ngữ cảnh tiêu đề điều khoản."""
    sections: List[Tuple[str, str]] = []
    current_heading = default_heading
    buffer: List[str] = []

    for line in text.split("\n"):
        stripped = line.strip()
        if stripped and HEADING_PATTERN.match(stripped) and len(stripped) <= 180:
            if buffer:
                body = "\n".join(buffer).strip()
                if body:
                    sections.append((current_heading, body))
                buffer = []
            current_heading = re.sub(r"^#{1,4}\s*", "", stripped).strip()
            buffer.append(stripped)
        else:
            buffer.append(line)

    if buffer:
        body = "\n".join(buffer).strip()
        if body:
            sections.append((current_heading, body))

    if not sections and text.strip():
        sections.append((default_heading, text.strip()))

    return sections


def _fallback_split(text: str, chunk_size: int, chunk_overlap: int) -> List[str]:
    if len(text) <= chunk_size:
        return [text]
    chunks: List[str] = []
    start = 0
    step = max(chunk_size - chunk_overlap, 100)
    while start < len(text):
        end = min(start + chunk_size, len(text))
        piece = text[start:end].strip()
        if piece:
            chunks.append(piece)
        if end >= len(text):
            break
        start += step
    return chunks


def chunk_document(
    text: str,
    default_heading: str = "Nội dung chung",
    chunk_size: int = None,
    chunk_overlap: int = None,
) -> List[Dict]:
    """
    Cắt tài liệu tiếng Việt thành các đoạn giữ trọn tiêu đề mục & ngữ cảnh gối đoạn.
    """
    c_size = chunk_size or settings.CHUNK_SIZE
    c_overlap = min(chunk_overlap if chunk_overlap is not None else settings.CHUNK_OVERLAP, c_size // 2)

    splitter = None
    if RecursiveCharacterTextSplitter is not None:
        splitter = RecursiveCharacterTextSplitter(
            chunk_size=c_size,
            chunk_overlap=c_overlap,
            separators=["\n\n", "\n", ". ", "; ", ", ", " ", ""],
            length_function=len,
        )

    sections = _split_into_sections(text, default_heading)
    output: List[Dict] = []
    idx = 0

    for heading, body in sections:
        pieces = splitter.split_text(body) if splitter else _fallback_split(body, c_size, c_overlap)
        for piece in pieces:
            cleaned = piece.strip()
            if len(cleaned) < 20 and len(pieces) > 1:
                continue
            output.append(
                {
                    "chunk_index": idx,
                    "section_heading": heading[:250],
                    "content": cleaned,
                    "char_count": len(cleaned),
                }
            )
            idx += 1

    return output
