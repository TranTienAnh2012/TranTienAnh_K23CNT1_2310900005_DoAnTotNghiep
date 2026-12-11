/**
 * UNIVERSAL CURRICULUM FILE IMPORT SERVICE (SOLID Strategy Pattern + AI Fallback)
 *
 * Hỗ trợ trích xuất Khung Chương trình Đào tạo (CTĐT) từ MỌI định dạng phổ biến:
 *  1. Spreadsheet: .xlsx, .xls, .xlsm, .ods, .csv, .tsv (SheetJS - chuẩn bảng 12 cột NTU)
 *  2. JSON: .json
 *  3. HTML: .html, .htm (có thể lưu trực tiếp trang web CTĐT NTU rồi upload!)
 *  4. Word: .docx (Mammoth -> HTML table parser -> text/AI fallback)
 *  5. PDF: .pdf (pdf-parse v2 getTable + getText -> regex -> Gemini Vision/Text fallback cho PDF scan)
 *  6. Hình ảnh bảng CTĐT: .png, .jpg, .jpeg, .webp (Gemini Vision Multimodal)
 *  7. Văn bản / File bất kỳ: .txt, .md, ... (delimiter / markdown table / AI fallback)
 */

const path = require('path');
const XLSX = require('xlsx');
const mammoth = require('mammoth');
const axios = require('axios');
const { PDFParse } = require('pdf-parse');
const { pool } = require('../config/db');
const { isNonGpaCourse } = require('../domain/gradingPolicy');

// =========================================================================
// 1. CHUẨN HÓA CHUỖI, CỘT TIÊU ĐỀ & METADATA (Pure Helpers)
// =========================================================================

function stripAccents(str = '') {
  return String(str)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function cleanCell(val) {
  if (val === null || val === undefined) return '';
  return String(val).replace(/\r\n/g, ' ').replace(/\n/g, ' ').replace(/\s+/g, ' ').trim();
}

function normalizeKhoiKienThuc(raw = '', maMon = '', tenMon = '') {
  const norm = stripAccents(raw);
  if (norm.includes('tot nghiep') || norm.includes('khoa luan') || norm.includes('thuc tap tot nghiep')) {
    return 'TotNghiep';
  }
  if (norm.includes('chuyen nganh')) return 'ChuyenNganh';
  if (norm.includes('co so nganh') || norm.includes('co so')) return 'CoSoNganh';
  if (norm.includes('dai cuong') || norm.includes('chung chi') || norm.includes('dieu kien')) return 'DaiCuong';

  const code = String(maMon || '').toUpperCase();
  const name = stripAccents(tenMon);
  if (/^(MILED|PHED|LAW|POL|CDR|PET)/.test(code) || name.includes('quoc phong') || name.includes('the chat') || name.includes('phap luat') || name.includes('triet hoc') || name.includes('chu nghia') || name.includes('tu tuong') || name.includes('lich su dang')) {
    return 'DaiCuong';
  }
  if (name.includes('khoa luan') || name.includes('do an tot nghiep') || name.includes('thuc tap tong hop')) {
    return 'TotNghiep';
  }
  return 'CoSoNganh';
}

function isTruthyMark(val) {
  const v = stripAccents(val);
  if (!v) return false;
  return ['x', 'v', '1', 'true', 'yes', 'co', 'ok', 'bat buoc', 'tu chon'].includes(v) || /[✓✔☑•]/.test(String(val));
}

function parseInteger(val, fallback = null) {
  if (val === null || val === undefined || val === '') return fallback;
  const match = String(val).match(/\d+/);
  if (!match) return fallback;
  const n = parseInt(match[0], 10);
  return Number.isNaN(n) ? fallback : n;
}

function mapHeaderToField(headerText) {
  const h = stripAccents(headerText);
  if (!h) return null;

  if (/(ma hoc phan|ma hp|ma mon|ma mh|course code|^code$|^mahp$|^mamon$)/.test(h)) return 'ma_mon';
  if (/(ten hoc phan|ten hp|ten mon|ten mh|course name|subject name|^ten$)/.test(h)) return 'ten_mon';
  if (/(khoi kien thuc|khoi kt|^khoi$|knowledge block)/.test(h)) return 'khoi_kien_thuc';
  if (/(ky thu|hoc ky|hk goi y|semester|^ky$|^hk$)/.test(h)) return 'hoc_ky_goi_y';
  if (/(so tin chi|so tc|tin chi|credits|^stc$|^tc$)/.test(h)) return 'so_tin_chi';
  if (/(tong so tiet|so tiet|periods|hours|^tiet$)/.test(h)) return 'so_tiet';
  if (/(dieu kien tien quyet|tien quyet|prerequisite)/.test(h)) return 'dieu_kien_tien_quyet';
  if (/(bat buoc|required|^bb$)/.test(h)) return 'bat_buoc';
  if (/(tu chon|elective)/.test(h) && !h.includes('nhom')) return 'tu_chon';
  if (/(loai hoc phan|loai hp|loai mon|^loai$|course type)/.test(h)) return 'loai_hoc_phan';
  if (/(nhom tu chon|^nhom$|group)/.test(h)) return 'nhom_tu_chon';
  if (/(ghi chu|note|remark)/.test(h)) return 'ghi_chu';
  if (/(de cuong|syllabus|link|url)/.test(h)) return 'de_cuong_url';
  if (/(khong tinh tbc|k tinh tbc|non gpa)/.test(h)) return 'khong_tinh_tbc';
  return null;
}

/**
 * Trích xuất metadata Khung CTĐT (Khóa, Hệ, Chuyên ngành, Tên CTĐT) từ đoạn text/banner đầu file
 */
function extractMetadataFromText(text = '') {
  const meta = {};
  const clean = String(text || '').replace(/\s+/g, ' ');

  const heMatch = clean.match(/Hệ\s*:\s*([^|\n\r;]{3,60})/i);
  if (heMatch) meta.he_dao_tao = heMatch[1].trim();

  const khoaMatch = clean.match(/Khóa\s*(?:tuyển sinh|học)?\s*:\s*([A-Za-z0-9\-\s]{2,20})/i);
  if (khoaMatch) {
    const yearInKhoa = khoaMatch[1].match(/\d{4}/);
    meta.khoa_tuyen_sinh = yearInKhoa ? yearInKhoa[0] : khoaMatch[1].trim();
  }

  const cnMatch = clean.match(/Chuyên\s*ngành\s*:\s*([^|\n\r;]{3,80})/i);
  if (cnMatch) meta.chuyen_nganh = cnMatch[1].trim();

  const tcMatch = clean.match(/Tổng\s*số\s*tín\s*chỉ[^0-9]{0,20}(\d{2,3})/i);
  if (tcMatch) meta.tong_tin_chi_yeu_cau = parseInt(tcMatch[1], 10);

  return meta;
}

/**
 * Chuẩn hóa 1 bản ghi môn học sau khi trích xuất từ bất kỳ Strategy nào
 */
function normalizeParsedCourse(raw = {}) {
  const maMon = cleanCell(raw.ma_mon).toUpperCase().replace(/\s+/g, ' ');
  const tenMon = cleanCell(raw.ten_mon);
  if (!maMon || !tenMon) return null;

  // Bỏ qua các dòng tiêu đề lặp hoặc dòng tổng kết (TỔNG CỘNG, NHÓM TỰ CHỌN...)
  const maNorm = stripAccents(maMon);
  const tenNorm = stripAccents(tenMon);
  if (
    ['ma hoc phan', 'ma hp', 'ma mon', 'stt', 'tong', 'tong cong', 'nhom tu chon'].includes(maNorm) ||
    tenNorm.startsWith('tong so') ||
    /^\d+$/.test(maMon)
  ) {
    return null;
  }

  const hocKy = Math.max(1, Math.min(12, parseInteger(raw.hoc_ky_goi_y, 1)));
  const soTinChi = Math.max(0, Math.min(20, parseInteger(raw.so_tin_chi, 3)));
  const rawSoTiet = parseInteger(raw.so_tiet, null);
  const soTiet = rawSoTiet !== null ? rawSoTiet : soTinChi * 15;

  let loaiHocPhan = 'BatBuoc';
  const rawLoai = stripAccents(raw.loai_hoc_phan);
  if (rawLoai.includes('tu chon') || rawLoai === 'tuchon' || rawLoai === 'elective') {
    loaiHocPhan = 'TuChon';
  } else if (isTruthyMark(raw.tu_chon) && !isTruthyMark(raw.bat_buoc)) {
    loaiHocPhan = 'TuChon';
  } else if (cleanCell(raw.nhom_tu_chon) && !isTruthyMark(raw.bat_buoc)) {
    loaiHocPhan = 'TuChon';
  }

  const nhomTuChon = loaiHocPhan === 'TuChon' ? cleanCell(raw.nhom_tu_chon) : '';
  const khoiKienThuc = normalizeKhoiKienThuc(raw.khoi_kien_thuc, maMon, tenMon);
  const nonGpa = isTruthyMark(raw.khong_tinh_tbc) || isNonGpaCourse({ ma_mon: maMon, ten_mon: tenMon });

  return {
    ma_mon: maMon,
    ten_mon: tenMon,
    khoi_kien_thuc: khoiKienThuc,
    hoc_ky_goi_y: hocKy,
    so_tin_chi: soTinChi,
    so_tiet: soTiet,
    dieu_kien_tien_quyet: cleanCell(raw.dieu_kien_tien_quyet).replace(/^[-–—]+$/, ''),
    loai_hoc_phan: loaiHocPhan,
    nhom_tu_chon: nhomTuChon,
    ghi_chu: cleanCell(raw.ghi_chu).replace(/^[-–—]+$/, ''),
    de_cuong_url: cleanCell(raw.de_cuong_url).replace(/^[-–—]+$/, ''),
    khong_tinh_tbc: nonGpa
  };
}

/**
 * Chuyển ma trận 2D (rows of cells) thành danh sách môn học + metadata
 * Dùng chung cho Excel, CSV, HTML table, Word table, và PDF table (SSOT!)
 */
function parseMatrixRows(matrix = []) {
  if (!Array.isArray(matrix) || matrix.length === 0) {
    return { courses: [], metadata: {} };
  }

  // 1. Quét 25 dòng đầu để tìm dòng tiêu đề (chứa tối thiểu ma_mon và ten_mon)
  let headerRowIdx = -1;
  let colMap = {};
  const bannerLines = [];

  const maxScan = Math.min(matrix.length, 30);
  for (let r = 0; r < maxScan; r++) {
    const row = Array.isArray(matrix[r]) ? matrix[r] : [];
    const candidateMap = {};
    let score = 0;

    row.forEach((cell, cIdx) => {
      const field = mapHeaderToField(cell);
      if (field && candidateMap[field] === undefined) {
        candidateMap[field] = cIdx;
        score += field === 'ma_mon' || field === 'ten_mon' ? 3 : 1;
      }
    });

    if (candidateMap.ma_mon !== undefined && candidateMap.ten_mon !== undefined && score >= 6) {
      headerRowIdx = r;
      colMap = candidateMap;
      break;
    }

    const rowText = row.map(cleanCell).filter(Boolean).join(' ');
    if (rowText) bannerLines.push(rowText);
  }

  const metadata = extractMetadataFromText(bannerLines.join('\n'));

  // Nếu không tìm thấy header chuẩn, thử heuristic bảng 6+ cột (cột 0 = mã HP, cột 1 = tên HP)
  if (headerRowIdx === -1) {
    const heuristicCourses = [];
    for (const row of matrix) {
      if (!Array.isArray(row) || row.length < 4) continue;
      const c0 = cleanCell(row[0]);
      const c1 = cleanCell(row[1]);
      if (/^[A-Z]{2,6}[\-\s]?[A-Z0-9]{1,6}$/i.test(c0) && c1.length >= 3) {
        const parsed = normalizeParsedCourse({
          ma_mon: c0,
          ten_mon: c1,
          khoi_kien_thuc: row.length >= 6 ? row[2] : '',
          hoc_ky_goi_y: row.length >= 6 ? row[3] : row[2],
          so_tin_chi: row.length >= 6 ? row[4] : row[3],
          so_tiet: row.length >= 6 ? row[5] : '',
          dieu_kien_tien_quyet: row.length >= 7 ? row[6] : '',
          bat_buoc: row.length >= 8 ? row[7] : '',
          tu_chon: row.length >= 9 ? row[8] : '',
          nhom_tu_chon: row.length >= 10 ? row[9] : '',
          ghi_chu: row.length >= 11 ? row[10] : ''
        });
        if (parsed) heuristicCourses.push(parsed);
      }
    }
    return { courses: heuristicCourses, metadata };
  }

  // 2. Đọc từng dòng dữ liệu sau headerRowIdx
  const courses = [];
  for (let r = headerRowIdx + 1; r < matrix.length; r++) {
    const row = Array.isArray(matrix[r]) ? matrix[r] : [];
    const rowJoined = stripAccents(row.map(cleanCell).join(' '));

    // Dừng khi gặp bảng tổng hợp nhóm tự chọn ở cuối file NTU
    if (rowJoined.includes('nhom tu chon') && rowJoined.includes('tong so mon')) {
      break;
    }

    const getVal = (field) => (colMap[field] !== undefined ? row[colMap[field]] : '');
    const parsed = normalizeParsedCourse({
      ma_mon: getVal('ma_mon'),
      ten_mon: getVal('ten_mon'),
      khoi_kien_thuc: getVal('khoi_kien_thuc'),
      hoc_ky_goi_y: getVal('hoc_ky_goi_y'),
      so_tin_chi: getVal('so_tin_chi'),
      so_tiet: getVal('so_tiet'),
      dieu_kien_tien_quyet: getVal('dieu_kien_tien_quyet'),
      bat_buoc: getVal('bat_buoc'),
      tu_chon: getVal('tu_chon'),
      loai_hoc_phan: getVal('loai_hoc_phan'),
      nhom_tu_chon: getVal('nhom_tu_chon'),
      ghi_chu: getVal('ghi_chu'),
      de_cuong_url: getVal('de_cuong_url'),
      khong_tinh_tbc: getVal('khong_tinh_tbc')
    });
    if (parsed) courses.push(parsed);
  }

  return { courses, metadata };
}

// =========================================================================
// 2. CÁC STRATEGY ĐỌC FILE THEO ĐỊNH DẠNG (OCP — Mở rộng không sửa lõi)
// =========================================================================

function parseSpreadsheetBuffer(buffer) {
  const wb = XLSX.read(buffer, { type: 'buffer', codepage: 65001 });
  let bestCourses = [];
  let bestMeta = {};

  for (const sheetName of wb.SheetNames) {
    const ws = wb.Sheets[sheetName];
    const matrix = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' });
    const { courses, metadata } = parseMatrixRows(matrix);
    if (courses.length > bestCourses.length) {
      bestCourses = courses;
      bestMeta = { ...bestMeta, ...metadata };
    }
  }

  return { courses: bestCourses, metadata: bestMeta, method: 'spreadsheet' };
}

function parseHtmlTables(htmlString = '') {
  const decodeHtml = (s) =>
    String(s || '')
      .replace(/<br\s*\/?>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/gi, ' ')
      .replace(/&amp;/gi, '&')
      .replace(/&lt;/gi, '<')
      .replace(/&gt;/gi, '>')
      .replace(/&quot;/gi, '"')
      .replace(/&#39;/gi, "'")
      .replace(/\s+/g, ' ')
      .trim();

  const tables = htmlString.match(/<table[\s\S]*?<\/table>/gi) || [];
  const beforeTableHtml = htmlString.split(/<table/i)[0] || '';
  let bestCourses = [];
  let bestMeta = extractMetadataFromText(decodeHtml(beforeTableHtml.slice(0, 4000)));

  for (const tbl of tables) {
    const trMatches = tbl.match(/<tr[\s\S]*?<\/tr>/gi) || [];
    const matrix = trMatches.map((tr) => {
      const cells = tr.match(/<(td|th)[\s\S]*?<\/(td|th)>/gi) || [];
      return cells.map((cell) => {
        // Giữ đánh dấu checkbox HTML (<input type="checkbox" checked>)
        if (/<input[^>]*checkbox[^>]*checked/i.test(cell)) return 'X';
        return decodeHtml(cell);
      });
    });
    const { courses, metadata } = parseMatrixRows(matrix);
    if (courses.length > bestCourses.length) {
      bestCourses = courses;
      bestMeta = { ...bestMeta, ...metadata };
    }
  }

  return { courses: bestCourses, metadata: bestMeta, method: 'html_table' };
}

function parsePlainTextLines(text = '') {
  const lines = String(text || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  // Thử dạng bảng Markdown (| col1 | col2 |) hoặc Tab/Semicolon-separated
  const pipeLines = lines.filter((l) => l.includes('|') && !/^\|?[\s\-:|]+\|?$/.test(l));
  if (pipeLines.length >= 2) {
    const matrix = pipeLines.map((l) =>
      l
        .replace(/^\|/, '')
        .replace(/\|$/, '')
        .split('|')
        .map((c) => c.trim())
    );
    const res = parseMatrixRows(matrix);
    if (res.courses.length > 0) return { ...res, method: 'markdown_table' };
  }

  const tabLines = lines.filter((l) => l.includes('\t'));
  if (tabLines.length >= 2) {
    const matrix = tabLines.map((l) => l.split('\t').map((c) => c.trim()));
    const res = parseMatrixRows(matrix);
    if (res.courses.length > 0) return { ...res, method: 'tsv_text' };
  }

  // Regex nhận diện dòng môn học chuẩn (VD: "FL01-E101 Tiếng Anh Sơ cấp 1.1 1 3 45")
  const courses = [];
  const lineRegex = /^([A-Z]{2,6}[\-\s]?[A-Z0-9]{1,6})\s+(.+?)\s+(\d{1,2})\s+(\d{1,2})\s+(\d{1,3})(?:\s+(.*))?$/i;
  for (const line of lines) {
    const m = line.match(lineRegex);
    if (!m) continue;
    const [, maMon, tenMon, ky, tc, tiet, tail = ''] = m;
    const isElective = /\b(tu\s*chon|elective)\b/i.test(tail);
    const parsed = normalizeParsedCourse({
      ma_mon: maMon,
      ten_mon: tenMon,
      hoc_ky_goi_y: ky,
      so_tin_chi: tc,
      so_tiet: tiet,
      loai_hoc_phan: isElective ? 'TuChon' : 'BatBuoc',
      dieu_kien_tien_quyet: /tien quyet/i.test(tail) ? tail : ''
    });
    if (parsed) courses.push(parsed);
  }

  return {
    courses,
    metadata: extractMetadataFromText(lines.slice(0, 20).join('\n')),
    method: 'text_regex'
  };
}

/**
 * AI Extractor Fallback (Gemini Multimodal cho Ảnh / PDF scan / Tài liệu tự do; Groq cho text thuần)
 */
async function extractWithAi({ text = '', buffer = null, mimeType = '' }) {
  const prompt = `Bạn là chuyên gia số hóa Chương trình Đào tạo Đại học Việt Nam (chuẩn ĐH Nguyễn Trãi - NTU).
Hãy trích xuất TOÀN BỘ danh sách học phần và thông tin khung CTĐT từ dữ liệu đính kèm thành JSON thuần (KHÔNG giải thích, KHÔNG markdown).
Định dạng JSON bắt buộc:
{
  "metadata": {
    "he_dao_tao": "string hoặc null",
    "khoa_tuyen_sinh": "VD: 2023 hoặc null",
    "chuyen_nganh": "string hoặc null",
    "tong_tin_chi_yeu_cau": 135
  },
  "courses": [
    {
      "ma_mon": "Mã học phần (VD: CSN27, FL01-E101, MILED 02)",
      "ten_mon": "Tên học phần đầy đủ",
      "khoi_kien_thuc": "DaiCuong | CoSoNganh | ChuyenNganh | TotNghiep",
      "hoc_ky_goi_y": 1,
      "so_tin_chi": 3,
      "so_tiet": 45,
      "dieu_kien_tien_quyet": "",
      "loai_hoc_phan": "BatBuoc | TuChon",
      "nhom_tu_chon": "",
      "ghi_chu": ""
    }
  ]
}
Lưu ý:
- Bỏ qua bảng tổng hợp "NHÓM TỰ CHỌN / TỔNG SỐ MÔN TỰ CHỌN" ở cuối trang.
- Chỉ trích xuất các học phần thật có mã học phần và tên học phần rõ ràng.`;

  const parseAiJson = (rawText) => {
    const cleaned = String(rawText || '')
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/```$/i, '')
      .trim();
    const jsonStart = cleaned.indexOf('{');
    const jsonEnd = cleaned.lastIndexOf('}');
    if (jsonStart === -1 || jsonEnd === -1) return null;
    const obj = JSON.parse(cleaned.slice(jsonStart, jsonEnd + 1));
    const courses = (Array.isArray(obj.courses) ? obj.courses : [])
      .map(normalizeParsedCourse)
      .filter(Boolean);
    return { courses, metadata: obj.metadata || {}, method: 'ai_extractor' };
  };

  // 1. Ưu tiên Gemini API (hỗ trợ cả Text, PDF scan và Ảnh trực tiếp)
  const geminiKey = process.env.GEMINI_API_KEY;
  if (geminiKey && !geminiKey.includes('placeholder')) {
    const models = [process.env.GEMINI_MODEL || 'gemini-2.5-flash', process.env.GEMINI_FALLBACK_MODEL || 'gemini-2.0-flash'];
    const parts = [{ text: prompt }];
    if (buffer && mimeType && (mimeType.startsWith('image/') || mimeType === 'application/pdf')) {
      parts.push({
        inline_data: {
          mime_type: mimeType,
          data: buffer.toString('base64')
        }
      });
    } else if (text) {
      parts.push({ text: `\n--- NỘI DUNG TÀI LIỆU ---\n${String(text).slice(0, 60000)}` });
    }

    for (const model of models) {
      try {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${geminiKey}`;
        const resp = await axios.post(
          url,
          {
            contents: [{ parts }],
            generationConfig: { temperature: 0.1, responseMimeType: 'application/json' }
          },
          { timeout: 45000 }
        );
        const aiText = resp.data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
        const parsed = parseAiJson(aiText);
        if (parsed && parsed.courses.length > 0) {
          return { ...parsed, method: `ai_gemini_${model}` };
        }
      } catch (err) {
        console.warn(`[curriculumImportService Gemini ${model}]`, err.response?.data?.error?.message || err.message);
      }
    }
  }

  // 2. Fallback Groq LLM cho tài liệu dạng text
  const groqKey = process.env.GROQ_API_KEY;
  if (groqKey && text) {
    try {
      const resp = await axios.post(
        'https://api.groq.com/openai/v1/chat/completions',
        {
          model: process.env.GROQ_MODEL || 'llama-3.3-70b-versatile',
          temperature: 0.1,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: prompt },
            { role: 'user', content: String(text).slice(0, 28000) }
          ]
        },
        {
          headers: { Authorization: `Bearer ${groqKey}`, 'Content-Type': 'application/json' },
          timeout: 35000
        }
      );
      const aiText = resp.data?.choices?.[0]?.message?.content || '';
      const parsed = parseAiJson(aiText);
      if (parsed && parsed.courses.length > 0) {
        return { ...parsed, method: 'ai_groq' };
      }
    } catch (err) {
      console.warn('[curriculumImportService Groq]', err.response?.data?.error?.message || err.message);
    }
  }

  return { courses: [], metadata: {}, method: 'ai_unavailable' };
}

// =========================================================================
// 3. ORCHESTRATOR: PHÂN TÍCH FILE ĐA ĐỊNH DẠNG & ĐỐI SOÁT CSDL `mon_hoc`
// =========================================================================

async function parseCurriculumFile({ buffer, originalname = '', mimetype = '' }) {
  const ext = path.extname(originalname || '').toLowerCase();
  let result = { courses: [], metadata: {}, method: 'unknown' };
  let extractedRawText = '';

  // 1. Excel / CSV / TSV
  if (['.xlsx', '.xls', '.xlsm', '.xlsb', '.ods', '.csv', '.tsv'].includes(ext) || mimetype.includes('spreadsheet') || mimetype.includes('excel') || mimetype === 'text/csv') {
    result = parseSpreadsheetBuffer(buffer);
  }
  // 2. JSON
  else if (ext === '.json' || mimetype === 'application/json') {
    try {
      const parsedJson = JSON.parse(buffer.toString('utf8'));
      const list = Array.isArray(parsedJson) ? parsedJson : Array.isArray(parsedJson?.courses) ? parsedJson.courses : [];
      result = {
        courses: list.map(normalizeParsedCourse).filter(Boolean),
        metadata: parsedJson?.metadata || {},
        method: 'json'
      };
    } catch (e) {
      throw new Error('File JSON không đúng cấu trúc: ' + e.message);
    }
  }
  // 3. HTML (trang web CTĐT lưu về)
  else if (['.html', '.htm'].includes(ext) || mimetype === 'text/html') {
    const html = buffer.toString('utf8');
    result = parseHtmlTables(html);
    extractedRawText = html.replace(/<[^>]+>/g, ' ');
  }
  // 4. Word (.docx)
  else if (ext === '.docx' || mimetype === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
    const htmlRes = await mammoth.convertToHtml({ buffer });
    result = parseHtmlTables(htmlRes.value || '');
    if (result.courses.length === 0) {
      const textRes = await mammoth.extractRawText({ buffer });
      extractedRawText = textRes.value || '';
      result = parsePlainTextLines(extractedRawText);
    }
    if (result.courses.length === 0 && extractedRawText.trim().length > 20) {
      result = await extractWithAi({ text: extractedRawText });
    }
  }
  // 5. PDF (.pdf)
  else if (ext === '.pdf' || mimetype === 'application/pdf') {
    const parser = new PDFParse({ data: buffer });
    try {
      // Thử trích bảng trực tiếp từ PDF (pdf-parse v2)
      try {
        const tableRes = await parser.getTable();
        const pages = tableRes?.pages || [];
        let combinedMatrix = [];
        for (const p of pages) {
          for (const tbl of p.tables || []) {
            if (Array.isArray(tbl)) combinedMatrix = combinedMatrix.concat(tbl);
          }
        }
        if (combinedMatrix.length > 0) {
          const tblParsed = parseMatrixRows(combinedMatrix);
          if (tblParsed.courses.length > 0) {
            result = { ...tblParsed, method: 'pdf_table' };
          }
        }
      } catch (_) {}

      // Đọc toàn văn PDF để bổ sung metadata hoặc fallback parser
      const textRes = await parser.getText();
      extractedRawText = textRes?.text || '';
      const textMeta = extractMetadataFromText(extractedRawText.slice(0, 3000));
      result.metadata = { ...textMeta, ...result.metadata };

      if (result.courses.length === 0 && extractedRawText.trim().length > 20) {
        result = parsePlainTextLines(extractedRawText);
      }

      // Nếu PDF là bản scan hoặc bố cục phức tạp -> nhờ AI Vision/Text đọc trực tiếp PDF
      if (result.courses.length === 0) {
        const aiRes = await extractWithAi({
          text: extractedRawText,
          buffer: extractedRawText.trim().length < 150 ? buffer : null,
          mimeType: 'application/pdf'
        });
        if (aiRes.courses.length > 0) {
          result = { ...aiRes, metadata: { ...result.metadata, ...aiRes.metadata } };
        }
      }
    } finally {
      await parser.destroy().catch(() => {});
    }
  }
  // 6. Ảnh chụp bảng CTĐT (.png, .jpg, .jpeg, .webp)
  else if (['.png', '.jpg', '.jpeg', '.webp'].includes(ext) || mimetype.startsWith('image/')) {
    const imgMime = mimetype && mimetype.startsWith('image/') ? mimetype : `image/${ext.replace('.', '') || 'png'}`;
    result = await extractWithAi({ buffer, mimeType: imgMime });
  }
  // 7. File text / Markdown / Định dạng bất kỳ khác
  else {
    extractedRawText = buffer.toString('utf8');
    result = parsePlainTextLines(extractedRawText);
    if (result.courses.length === 0 && extractedRawText.trim().length > 20) {
      result = await extractWithAi({ text: extractedRawText });
    }
  }

  // Khử trùng theo mã học phần & giữ cảnh báo rõ ràng
  const seen = new Map();
  const warnings = [];
  const uniqueCourses = [];

  for (const c of result.courses || []) {
    const key = c.ma_mon.toUpperCase();
    if (seen.has(key)) {
      warnings.push(`Bỏ qua dòng trùng mã học phần "${c.ma_mon}" (${c.ten_mon}).`);
      continue;
    }
    seen.set(key, true);
    uniqueCourses.push(c);
  }

  // Đối soát danh mục `mon_hoc` hiện có trong MySQL để báo sẵn môn nào đã có vs môn nào sẽ tự tạo mới
  const [existingSubjects] = await pool.execute(
    'SELECT id, ma_mon, ten_mon, so_tin_chi, khoa_id FROM mon_hoc WHERE is_deleted = FALSE'
  );
  const subjectByCode = new Map();
  existingSubjects.forEach((s) => {
    subjectByCode.set(String(s.ma_mon || '').trim().toUpperCase(), s);
  });

  let matchedCount = 0;
  let newSubjectCount = 0;
  const enrichedCourses = uniqueCourses.map((c) => {
    const existing = subjectByCode.get(c.ma_mon.toUpperCase());
    if (existing) {
      matchedCount++;
      return {
        ...c,
        mon_hoc_id: existing.id,
        match_status: 'existing',
        existing_ten_mon: existing.ten_mon
      };
    }
    newSubjectCount++;
    return {
      ...c,
      mon_hoc_id: null,
      match_status: 'new'
    };
  });

  const totalCredits = enrichedCourses
    .filter((c) => !c.khong_tinh_tbc && c.loai_hoc_phan === 'BatBuoc')
    .reduce((s, c) => s + (Number(c.so_tin_chi) || 0), 0);

  return {
    fileName: originalname,
    method: result.method,
    metadata: result.metadata || {},
    summary: {
      totalParsed: enrichedCourses.length,
      matchedExisting: matchedCount,
      willAutoCreate: newSubjectCount,
      mandatoryCredits: totalCredits
    },
    warnings,
    courses: enrichedCourses
  };
}

/**
 * Tạo file Excel mẫu chuẩn 12 cột Chương trình đào tạo khung NTU (.xlsx)
 */
function generateNtuExcelTemplateBuffer() {
  const rows = [
    ['CHƯƠNG TRÌNH ĐÀO TẠO KHUNG — MẪU CHUẨN ĐẠI HỌC NGUYỄN TRÃI (NTU)'],
    ['Hệ: Đại học chính quy 25 | Khóa: 2024 | Chuyên Ngành: Công nghệ thông tin'],
    [],
    [
      'MÃ HỌC PHẦN',
      'TÊN HỌC PHẦN',
      'KHỐI KIẾN THỨC',
      'KỲ THỨ',
      'SỐ TÍN CHỈ',
      'SỐ TIẾT',
      'ĐIỀU KIỆN TIÊN QUYẾT',
      'BẮT BUỘC',
      'TỰ CHỌN',
      'NHÓM',
      'GHI CHÚ',
      'ĐỀ CƯƠNG'
    ],
    ['DCN01', 'Đại cương ngành Công nghệ thông tin', 'Cơ sở ngành', 1, 3, 45, '', 'X', '', '', '', ''],
    ['CSN26', 'Tin học cơ bản', 'Cơ sở ngành', 1, 2, 75, '', 'X', '', '', '', ''],
    ['CSN27', 'Kỹ thuật lập trình C', 'Cơ sở ngành', 1, 3, 75, '', 'X', '', '', '', ''],
    ['LAW-01', 'Pháp luật đại cương', 'Đại cương', 1, 2, 30, '', 'X', '', '', '', ''],
    ['FL01-E101', 'Tiếng Anh Sơ cấp 1.1', 'Cơ sở ngành', 1, 3, 45, '', '', 'X', '1', 'Ngoại ngữ tự chọn nhóm 1', ''],
    ['FL01-J101', 'Tiếng Nhật Sơ cấp 1.1', 'Cơ sở ngành', 1, 3, 45, '', '', 'X', '1', 'Ngoại ngữ tự chọn nhóm 1', ''],
    ['MILED 02', 'Giáo dục Quốc phòng - An ninh 2', 'Đại cương', 2, 2, 30, '', 'X', '', '', 'Không tính TBC', ''],
    ['PHED 01', 'Giáo dục thể chất 1', 'Đại cương', 2, 1, 45, '', 'X', '', '', 'Không tính TBC', ''],
    ['DB101', 'Cơ sở Dữ liệu & Hệ quản trị CSDL', 'Cơ sở ngành', 2, 3, 45, 'Tiên quyết: CSN27', 'X', '', '', '', ''],
    ['IT301', 'Trí tuệ nhân tạo & Thị giác máy tính', 'Chuyên ngành', 3, 3, 45, 'Tiên quyết: AI201', 'X', '', '', '', '']
  ];

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws['!cols'] = [
    { wch: 15 },
    { wch: 42 },
    { wch: 16 },
    { wch: 10 },
    { wch: 12 },
    { wch: 10 },
    { wch: 24 },
    { wch: 11 },
    { wch: 11 },
    { wch: 10 },
    { wch: 24 },
    { wch: 20 }
  ];
  XLSX.utils.book_append_sheet(wb, ws, 'CTDT_Khung_NTU');
  return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
}

module.exports = {
  parseCurriculumFile,
  generateNtuExcelTemplateBuffer,
  parseMatrixRows,
  parseHtmlTables,
  parsePlainTextLines,
  normalizeParsedCourse
};
