import io
import re
from pathlib import Path
from typing import Tuple


def normalize_text(raw: str) -> str:
    """Làm sạch văn bản trích xuất nhưng giữ cấu trúc tiêu đề & xuống dòng để chunk chuẩn."""
    if not raw:
        return ""
    text = raw.replace("\x00", "").replace("\r\n", "\n").replace("\r", "\n")
    # Loại bỏ khoảng trắng thừa cuối dòng và các dòng trống lặp > 2 lần
    lines = [re.sub(r"[ \t]+", " ", line).strip() for line in text.split("\n")]
    cleaned = "\n".join(lines)
    cleaned = re.sub(r"\n{3,}", "\n\n", cleaned)
    return cleaned.strip()


def _parse_pdf_bytes(file_bytes: bytes) -> str:
    import pypdfium2 as pdfium

    pdf = pdfium.PdfDocument(file_bytes)
    pages_text = []
    try:
        for idx in range(len(pdf)):
            page = pdf[idx]
            textpage = page.get_textpage()
            try:
                content = textpage.get_text_range()
            finally:
                textpage.close()
                page.close()
            if content and content.strip():
                pages_text.append(f"## Trang {idx + 1}\n{content.strip()}")
    finally:
        pdf.close()
    return "\n\n".join(pages_text)


def _parse_docx_bytes(file_bytes: bytes) -> str:
    from docx import Document

    doc = Document(io.BytesIO(file_bytes))
    blocks = []

    for para in doc.paragraphs:
        txt = (para.text or "").strip()
        if not txt:
            continue
        style_name = (para.style.name if para.style else "") or ""
        if "Heading 1" in style_name:
            blocks.append(f"# {txt}")
        elif "Heading 2" in style_name:
            blocks.append(f"## {txt}")
        elif "Heading 3" in style_name:
            blocks.append(f"### {txt}")
        else:
            blocks.append(txt)

    # Đọc toàn bộ bảng biểu trong Word (rất quan trọng với biểu phí, học bổng, lịch trình)
    for t_idx, table in enumerate(doc.tables):
        rows_out = []
        for row in table.rows:
            cells = [re.sub(r"\s+", " ", cell.text or "").strip() for cell in row.cells]
            if any(cells):
                rows_out.append(" | ".join(cells))
        if rows_out:
            blocks.append(f"### Bảng dữ liệu {t_idx + 1}\n" + "\n".join(rows_out))

    return "\n\n".join(blocks)


def _parse_text_bytes(file_bytes: bytes) -> str:
    for enc in ("utf-8-sig", "utf-8", "cp1258", "latin-1"):
        try:
            return file_bytes.decode(enc)
        except UnicodeDecodeError:
            continue
    return file_bytes.decode("utf-8", errors="ignore")


def parse_document_bytes(file_bytes: bytes, filename: str) -> Tuple[str, str]:
    """
    Trích xuất văn bản sạch từ PDF, DOCX, MD, TXT.
    Trả về (normalized_text, file_ext).
    """
    ext = Path(filename or "document.txt").suffix.lower().lstrip(".")
    if ext == "pdf":
        raw = _parse_pdf_bytes(file_bytes)
    elif ext == "docx":
        raw = _parse_docx_bytes(file_bytes)
    elif ext in ("md", "markdown", "txt", "csv", "json"):
        raw = _parse_text_bytes(file_bytes)
    else:
        raise ValueError(f"Định dạng tệp '.{ext}' chưa được hỗ trợ. Chỉ chấp nhận: PDF, DOCX, MD, TXT.")

    cleaned = normalize_text(raw)
    if not cleaned:
        raise ValueError("Không trích xuất được nội dung văn bản từ tệp (tệp trống hoặc là PDF dạng ảnh scan chưa OCR).")

    return cleaned, ext
