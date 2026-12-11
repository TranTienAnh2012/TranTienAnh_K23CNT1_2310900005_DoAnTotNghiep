import re
from typing import Dict, List, Optional, Set
from app.services.embedder import strip_vietnamese_accents

# Từ điển từ ghép chuyên ngành Đại học & Hệ thống SmartEdu (không dấu, ghép snake_case)
NTU_DOMAIN_COMPOUNDS: Set[str] = {
    "xet tuyen",
    "xet tuyen som",
    "tuyen sinh",
    "hoc ba",
    "tot nghiep",
    "tot nghiep thpt",
    "danh gia nang luc",
    "danh gia tu duy",
    "nganh dao tao",
    "chi tieu",
    "to hop mon",
    "cong nghe thong tin",
    "ky thuat phan mem",
    "khoa hoc may tinh",
    "tri tue nhan tao",
    "dien tu vien thong",
    "tu dong hoa",
    "quan tri kinh doanh",
    "tai chinh ngan hang",
    "ke toan",
    "kien truc",
    "my thuat",
    "ngon ngu anh",
    "ngon ngu nhat",
    "ngon ngu han",
    "truyen thong da phuong tien",
    "quan tri khach san",
    "du lich",
    "hoc phi",
    "tin chi",
    "cong no",
    "hoc bong",
    "hoc bong xuat sac",
    "hoc bong khuyen khich",
    "mien giam",
    "ho tro sinh vien",
    "quy che",
    "dao tao tin chi",
    "diem danh",
    "khuon mat",
    "di muon",
    "vang mat",
    "cam thi",
    "phong thi",
    "lich thi",
    "so bao danh",
    "coi thi",
    "lich hoc",
    "lich giang day",
    "thoi khoa bieu",
    "canh bao hoc vu",
    "buoc thoi hoc",
    "diem trung binh",
    "diem chuyen can",
    "diem giua ky",
    "diem cuoi ky",
    "diem tong ket",
    "sinh vien",
    "giang vien",
    "quan ly khoa",
    "quan tri vien",
    "dang ky hoc phan",
    "ky tuc xa",
    "cau lac bo",
    "thuc tap",
    "doanh nghiep",
    "dai hoc nguyen trai",
}

INTENT_KEYWORDS: Dict[str, List[str]] = {
    "admissions": [
        "xet_tuyen",
        "tuyen_sinh",
        "hoc_ba",
        "chi_tieu",
        "to_hop_mon",
        "nganh_dao_tao",
        "tu van",
        "nganh",
        "khoa",
        "phuong thuc",
    ],
    "tuition": [
        "hoc_phi",
        "cong_no",
        "hoc_bong",
        "mien_giam",
        "ho_tro_sinh_vien",
        "dong tien",
        "nop tien",
        "tai chinh",
    ],
    "attendance": [
        "diem_danh",
        "khuon_mat",
        "di_muon",
        "vang_mat",
        "phong_thi",
        "check",
        "gps",
        "face",
        "sbd",
        "so_bao_danh",
        "coi_thi",
    ],
    "regulation": [
        "quy_che",
        "canh_bao_hoc_vu",
        "buoc_thoi_hoc",
        "tin_chi",
        "gpa",
        "cam_thi",
        "diem_chuyen_can",
        "diem_tong_ket",
        "tot_nghiep",
        "quy doi",
        "thang diem",
    ],
    "catalog": [
        "nganh_dao_tao",
        "mon hoc",
        "hoc phan",
        "chuong trinh",
        "khoa",
        "cong_nghe_thong_tin",
        "ky_thuat_phan_mem",
    ],
}

VI_STOPWORDS: Set[str] = {
    "la", "va", "cua", "cho", "tai", "trong", "voi", "cac", "nhung", "mot", "duoc",
    "co", "khong", "nhu", "the", "nao", "bao", "nhieu", "khi", "dau", "ai", "gi",
    "toi", "minh", "ban", "em", "thay", "co", "nay", "kia", "do", "thi", "ma", "de",
    "ve", "tu", "den", "hay", "hoac", "gom", "nhung", "can", "phai", "bi", "se", "da",
}


def extract_vietnamese_compounds(text: str) -> List[str]:
    """
    Tách từ ghép tiếng Việt theo thuật toán Longest-Prefix Matching (tối đa 4 âm tiết)
    dựa trên bộ từ điển chuyên ngành SmartEdu / ĐH Nguyễn Trãi.
    Trả về danh sách token kết hợp cả từ ghép snake_case lẫn từ đơn có nghĩa.
    """
    folded = strip_vietnamese_accents(text or "").lower()
    words = re.findall(r"[a-z0-9]+", folded)
    if not words:
        return []

    tokens: List[str] = []
    i = 0
    n = len(words)
    while i < n:
        matched_len = 0
        for length in (4, 3, 2):
            if i + length <= n:
                phrase = " ".join(words[i : i + length])
                if phrase in NTU_DOMAIN_COMPOUNDS:
                    tokens.append(phrase.replace(" ", "_"))
                    matched_len = length
                    break
        if matched_len > 0:
            i += matched_len
        else:
            w = words[i]
            if (len(w) >= 2 or any(c.isdigit() for c in w)) and w not in VI_STOPWORDS:
                tokens.append(w)
            i += 1
    return tokens


def analyze_vietnamese_query(text: str) -> Dict:
    """
    Phân tích câu hỏi tiếng Việt:
    - Tách từ ghép chuẩn snake_case (`hoc_bong`, `canh_bao_hoc_vu`, `xet_tuyen`...)
    - Nhận diện danh mục ý định (`detected_intents`) để tăng trọng số đúng nhóm tài liệu
    - Trích xuất ngữ cảnh thời gian (`month`, `year`) nếu câu hỏi đề cập cụ thể
    """
    compounds = extract_vietnamese_compounds(text)
    compound_set = set(compounds)
    folded = strip_vietnamese_accents(text or "").lower()

    detected_intents: List[str] = []
    for intent, kw_list in INTENT_KEYWORDS.items():
        for kw in kw_list:
            if kw in compound_set or (len(kw) >= 4 and kw.replace("_", " ") in folded):
                detected_intents.append(intent)
                break

    year_match = re.search(r"\b(202[4-9]|203[0-5])\b", folded)
    month_match = re.search(r"\bthang\s*([1-9]|1[0-2])\b", folded)

    return {
        "compounds": compounds[:18],
        "detected_intents": detected_intents,
        "year": int(year_match.group(1)) if year_match else None,
        "month": int(month_match.group(1)) if month_match else None,
    }
