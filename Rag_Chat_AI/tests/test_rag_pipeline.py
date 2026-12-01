import os
import tempfile
from pathlib import Path

# Dùng hashing embedder & chế độ extractive để pytest chạy cực nhanh (< 2 giây), không phụ thuộc mạng
os.environ["RAG_EMBEDDING_BACKEND"] = "hashing"
os.environ["RAG_LLM_PROVIDER"] = "extractive"

from app.schemas.rag_schemas import ChatRequest
from app.services.chunker import chunk_document
from app.services.document_parser import parse_document_bytes
from app.services.rag_pipeline import run_rag_chat
from app.services.vector_store import VectorStoreService


def test_parse_markdown_and_chunk_preserves_headings():
    raw = (
        "# Quy định Học bổng 2026\n\n"
        "## Điều 1. Học bổng Xuất sắc\n"
        "Sinh viên đạt GPA từ 3.60 trở lên và điểm rèn luyện từ 90 điểm được nhận học bổng 100% học phí.\n\n"
        "## Điều 2. Học bổng Giỏi\n"
        "Sinh viên đạt GPA từ 3.20 đến 3.59 được nhận học bổng 50% học phí học kỳ.\n"
    ).encode("utf-8")

    cleaned, ext = parse_document_bytes(raw, "hoc_bong.md")
    assert ext == "md"
    assert "3.60" in cleaned

    chunks = chunk_document(cleaned, default_heading="Quy định Học bổng 2026", chunk_size=260, chunk_overlap=40)
    assert len(chunks) >= 2
    headings = [c["section_heading"] for c in chunks]
    assert any("Điều 1" in h for h in headings)
    assert any("Điều 2" in h for h in headings)


def test_vector_store_rbac_scope_isolation_and_delete():
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp_dir:
        store = VectorStoreService(persist_dir=tmp_dir, collection_name="test_rbac_kb")

        pub_chunks = chunk_document(
            "## Điểm danh Face AI\nSinh viên điểm danh trong 15 phút đầu tính Đúng giờ, sau 15 phút tính Đi muộn.",
            default_heading="Hướng dẫn điểm danh",
        )
        admin_chunks = chunk_document(
            "## Mật khẩu nội bộ Admin\nQuy trình kiểm toán bí mật dành riêng cho Ban Giám hiệu mã AUDIT999.",
            default_heading="Tài liệu mật Admin",
        )

        store.upsert_document("doc_public", "Hướng dẫn điểm danh", "attendance", "public", "upload", pub_chunks)
        store.upsert_document("doc_admin", "Tài liệu mật Admin", "general", "admin", "upload", admin_chunks)

        # Khách công khai chỉ thấy tài liệu public, TUYỆT ĐỐI không thấy tài liệu admin
        guest_hits = store.hybrid_search("AUDIT999 quy trình kiểm toán bí mật", allowed_scopes=["public"], top_k=4, min_score=0.05)
        assert all(h["access_scope"] == "public" for h in guest_hits)
        assert all(h["doc_key"] != "doc_admin" for h in guest_hits)

        # Admin có quyền thấy tài liệu admin
        admin_hits = store.hybrid_search("AUDIT999 quy trình kiểm toán bí mật", allowed_scopes=["public", "admin"], top_k=4, min_score=0.05)
        assert len(admin_hits) >= 1
        assert admin_hits[0]["doc_key"] == "doc_admin"

        # Xóa doc_admin khỏi vector store
        store.delete_document("doc_admin")
        after_delete = store.hybrid_search("AUDIT999", allowed_scopes=["public", "admin"], top_k=4, min_score=0.05)
        assert all(h["doc_key"] != "doc_admin" for h in after_delete)


def test_bulk_reindex_and_extractive_chat():
    from app.services import rag_pipeline

    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp_dir:
        temp_store = VectorStoreService(persist_dir=tmp_dir, collection_name="test_chat_kb")
        old_store = rag_pipeline.vector_store
        rag_pipeline.vector_store = temp_store
        try:
            count = temp_store.bulk_reindex(
                [
                    {
                        "doc_key": "doc_hoc_bong",
                        "title": "Quy định Học bổng NTU 2026",
                        "category": "tuition",
                        "access_scope": "public",
                        "source_type": "upload",
                        "chunk_index": 0,
                        "section_heading": "Điều 4. Mức học bổng Xuất sắc",
                        "content": "Điều kiện học bổng loại Xuất sắc: GPA từ 3.60 trở lên, điểm rèn luyện từ 90 điểm, hỗ trợ 100% học phí.",
                        "vector_id": "doc_hoc_bong_chunk_0",
                    }
                ],
                clear_existing=True,
            )
            assert count == 1

            req = ChatRequest(
                question="Điều kiện nhận học bổng Xuất sắc là GPA bao nhiêu?",
                role="student",
                allowed_scopes=["public", "student"],
                user_name="Trần Tiến Anh",
                live_context="GPA tích lũy hiện tại của sinh viên Trần Tiến Anh là 3.72.",
                top_k=3,
            )
            res = run_rag_chat(req)
            assert res.success is True
            assert res.used_live_context is True
            assert res.provider_used == "extractive"
            assert "3.60" in res.answer
            assert "3.72" in res.answer
            assert len(res.citations) >= 1
            assert res.citations[0].doc_key == "doc_hoc_bong"
        finally:
            rag_pipeline.vector_store = old_store
