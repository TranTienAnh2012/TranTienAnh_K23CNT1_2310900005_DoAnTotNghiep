/**
 * QUESTION BULK IMPORT SERVICE (SRP — Pure Parsing & Template Generation)
 * Hỗ trợ nạp nhanh ngân hàng câu hỏi (tối đa 500 câu / bài kiểm tra) từ:
 *  1. Văn bản dán trực tiếp (Paste Text / .txt) — chuẩn Azota / Word / Google Docs / Bảng đáp án cuối đề
 *  2. File Excel / CSV (.xlsx, .xls, .csv)
 *  3. File PDF (.pdf — pdf-parse v2)
 *  4. File Word (.docx — mammoth)
 */

const path = require('path');
const XLSX = require('xlsx');
const mammoth = require('mammoth');
const { PDFParse } = require('pdf-parse');

const MAX_QUESTIONS = 500;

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

function cleanText(str = '') {
  return String(str || '')
    .replace(/\u00A0/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .trim();
}

function parseAnswerKeys(raw = '') {
  const s = String(raw || '').trim().toUpperCase();
  if (!s) return [];
  // Match single letters A-F separated by comma, semicolon, space, slash, or hyphen (or compact like "AC")
  const tokens = s
    .replace(/ĐÁP\s*ÁN(\s*ĐÚNG)?\s*[:=-]?/gi, '')
    .replace(/ANSWER\s*[:=-]?/gi, '')
    .replace(/KEY\s*[:=-]?/gi, '')
    .trim();

  if (/^[A-F]{1,6}$/.test(tokens)) {
    return [...new Set(tokens.split(''))];
  }
  const matches = tokens.match(/\b[A-F]\b/g);
  if (matches && matches.length > 0) {
    return [...new Set(matches)];
  }
  return [];
}

function parsePointsFromText(text = '') {
  const m = String(text).match(/[\[(]\s*(\d+(?:[.,]\d+)?)\s*(?:điểm|diem|đ|d|pts?|points?)\s*[\])]/i);
  if (!m) return { points: null, cleaned: text };
  const pts = Number(m[1].replace(',', '.'));
  const cleaned = text.replace(m[0], '').replace(/\s+/g, ' ').trim();
  return {
    points: Number.isFinite(pts) && pts > 0 ? pts : null,
    cleaned
  };
}

/**
 * Tách các phương án nằm trên cùng 1 dòng (VD: "A. Hà Nội    B. Huế    C. Đà Nẵng    D. Cần Thơ")
 */
function splitInlineOptions(line = '') {
  const trimmed = line.trim();
  if (!trimmed) return [];
  // Chỉ tách nếu dòng bắt đầu bằng option A/a (có thể có dấu *) và chứa thêm B./C./D. ở phía sau
  if (/^\*?[A-Fa-f][.)]\s+/.test(trimmed) && /\s{2,}\*?[B-Fb-f][.)]\s+/.test(trimmed)) {
    return trimmed
      .split(/\s{2,}(?=\*?[A-Fa-f][.)]\s+)/)
      .map((p) => p.trim())
      .filter(Boolean);
  }
  // Cũng hỗ trợ tách bằng Tab: "A. X\tB. Y\tC. Z\tD. W"
  if (/^\*?[A-Fa-f][.)]\s+/.test(trimmed) && /\t+\*?[B-Fb-f][.)]\s+/.test(trimmed)) {
    return trimmed
      .split(/\t+(?=\*?[A-Fa-f][.)]\s+)/)
      .map((p) => p.trim())
      .filter(Boolean);
  }
  return [trimmed];
}

/**
 * Trích xuất Bảng đáp án ở cuối đề (VD: "BẢNG ĐÁP ÁN\n1.A 2.B 3.C 4.A,C" hoặc "1-A 2-D")
 */
function extractTrailingAnswerKey(rawText = '') {
  const markerRegex = /\n\s*(?:BẢNG\s*ĐÁP\s*ÁN|ĐÁP\s*ÁN\s*(?:ĐỀ\s*THI|THAM\s*KHẢO|CHI\s*TIẾT|TỔNG\s*HỢP)?|ANSWER\s*KEY)\s*:?\s*\n([\s\S]+)$/i;
  const match = rawText.match(markerRegex);
  if (!match) return { mainText: rawText, answerMap: new Map() };

  const keyBlock = match[1] || '';
  const mainText = rawText.slice(0, match.index).trim();
  const answerMap = new Map();

  // Khớp các dạng: "1. A", "1-B", "1: C", "Câu 1: A,C", "1A"
  const pairRegex = /(?:(?:câu|cau|q)\s*)?(\d{1,3})\s*(?:[.:)\-\s]+)?([A-F](?:\s*[,;/]\s*[A-F])*)(?=\s|$|[|;])/gi;
  let m;
  while ((m = pairRegex.exec(keyBlock)) !== null) {
    const num = parseInt(m[1], 10);
    const keys = parseAnswerKeys(m[2]);
    if (num >= 1 && num <= MAX_QUESTIONS && keys.length > 0) {
      answerMap.set(num, keys);
    }
  }

  // Nếu block không có ít nhất 2 cặp đáp án hợp lệ thì coi như không phải bảng đáp án
  if (answerMap.size < 2) {
    return { mainText: rawText, answerMap: new Map() };
  }
  return { mainText, answerMap };
}

/**
 * Chuẩn hóa 1 câu hỏi sau khi parse
 */
function finalizeParsedQuestion(raw, idx, answerMap = new Map()) {
  if (!raw || !cleanText(raw.content)) return null;
  let content = cleanText(raw.content);
  const { points: parsedPts, cleaned } = parsePointsFromText(content);
  content = cleaned;

  const isExplicitEssay = /[\[(]\s*(?:tự\s*luận|tu\s*luan|essay)\s*[\])]/i.test(content);
  content = content.replace(/[\[(]\s*(?:tự\s*luận|tu\s*luan|essay)\s*[\])]/gi, '').trim();

  const options = (Array.isArray(raw.options) ? raw.options : [])
    .map((o) => ({
      key: String(o.key || '').trim().toUpperCase(),
      text: cleanText(o.text)
    }))
    .filter((o) => o.key && o.text);

  let correctAnswers = [...new Set((raw.correct_answers || []).map((k) => String(k).trim().toUpperCase()).filter(Boolean))];
  if (correctAnswers.length === 0 && raw.questionNumber && answerMap.has(raw.questionNumber)) {
    correctAnswers = answerMap.get(raw.questionNumber);
  }
  // Chỉ giữ các đáp án tồn tại trong options (nếu có options)
  if (options.length > 0) {
    const validKeys = new Set(options.map((o) => o.key));
    correctAnswers = correctAnswers.filter((k) => validKeys.has(k));
  }

  let type = raw.type;
  if (!['SingleChoice', 'MultipleChoice', 'Essay'].includes(type)) {
    if (isExplicitEssay || options.length === 0) {
      type = 'Essay';
    } else if (correctAnswers.length > 1) {
      type = 'MultipleChoice';
    } else {
      type = 'SingleChoice';
    }
  } else if (type === 'SingleChoice' && correctAnswers.length > 1) {
    type = 'MultipleChoice';
  } else if (type !== 'Essay' && options.length === 0) {
    type = 'Essay';
  }

  const points =
    Number.isFinite(Number(raw.points)) && Number(raw.points) > 0
      ? Number(raw.points)
      : parsedPts || (type === 'Essay' ? 2 : 1);

  return {
    question_id: `imp_${Date.now().toString(36)}_${idx + 1}`,
    type,
    content,
    options: type === 'Essay' ? [] : options,
    correct_answers: type === 'Essay' ? [] : correctAnswers,
    points,
    explanation: cleanText(raw.explanation || ''),
    order: idx + 1
  };
}

/**
 * 1. PARSE TỪ VĂN BẢN THUẦN (Dán Text / PDF Text / Word Text / .txt)
 */
function parseQuestionsFromText(rawInput = '', { maxQuestions = MAX_QUESTIONS } = {}) {
  const limit = Math.max(1, Math.min(MAX_QUESTIONS, Number(maxQuestions) || MAX_QUESTIONS));
  const normalized = String(rawInput || '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    // Bỏ dòng đánh số trang phổ biến trong PDF: "Trang 1/10", "Page 2 of 5", "--- 1 ---"
    .replace(/^\s*(?:trang|page)\s+\d+(?:\s*[/of]+\s*\d+)?\s*$/gim, '')
    .trim();

  if (!normalized) {
    return buildImportReport([], limit, 'text', ['Không có nội dung văn bản để phân tích.']);
  }

  const { mainText, answerMap } = extractTrailingAnswerKey(normalized);
  const rawLines = mainText.split('\n');
  const lines = [];
  for (const rl of rawLines) {
    const trimmed = rl.trim();
    if (!trimmed) continue;
    const expanded = splitInlineOptions(trimmed);
    lines.push(...expanded);
  }

  const questionStartRegex = /^(?:(?:Câu|Cau|Bài|Bai|Question|Ques|Q)\s*(\d{1,3})\s*[:.)\-]|(\d{1,3})\s*[.)])\s*(.+)$/i;
  const optionRegex = /^(\*)?\s*([A-Fa-f])\s*[.)]\s*(.+)$/;
  const answerLineRegex = /^(?:Đáp\s*án(?:\s*đúng)?|Dap\s*an(?:\s*dung)?|Answer|Correct\s*Answer|Key|DA|ĐA)\s*[:=-]\s*(.+)$/i;
  const explanationRegex = /^(?:Giải\s*thích|Giai\s*thich|Hướng\s*dẫn|Huong\s*dan|Explanation|Note|Ghi\s*chú)\s*[:=-]\s*(.+)$/i;

  const rawQuestions = [];
  let current = null;
  let lastTarget = null; // 'content' | 'option' | 'explanation'

  const pushCurrent = () => {
    if (current && cleanText(current.content)) {
      rawQuestions.push(current);
    }
    current = null;
    lastTarget = null;
  };

  for (const line of lines) {
    // 1. Dòng đáp án đúng
    const ansMatch = line.match(answerLineRegex);
    if (ansMatch && current) {
      const keys = parseAnswerKeys(ansMatch[1]);
      if (keys.length > 0) {
        current.correct_answers.push(...keys);
      }
      lastTarget = null;
      continue;
    }

    // 2. Dòng giải thích
    const expMatch = line.match(explanationRegex);
    if (expMatch && current) {
      current.explanation = current.explanation
        ? `${current.explanation} ${expMatch[1].trim()}`
        : expMatch[1].trim();
      lastTarget = 'explanation';
      continue;
    }

    // 3. Dòng bắt đầu câu hỏi mới
    const qMatch = line.match(questionStartRegex);
    if (qMatch) {
      const qNum = parseInt(qMatch[1] || qMatch[2], 10);
      const qContent = (qMatch[3] || '').trim();
      // Tránh bắt nhầm số thứ tự nhỏ trong văn bản nếu chưa có câu nào hoặc hợp lý về thứ tự
      const isExplicitKeyword = Boolean(qMatch[1]);
      const looksLikeNewQuestion =
        isExplicitKeyword ||
        !current ||
        current.options.length >= 2 ||
        current.correct_answers.length > 0 ||
        qNum === (current.questionNumber || 0) + 1;

      if (looksLikeNewQuestion && qContent) {
        pushCurrent();
        current = {
          questionNumber: qNum,
          content: qContent,
          options: [],
          correct_answers: [],
          explanation: ''
        };
        lastTarget = 'content';
        continue;
      }
    }

    // 4. Dòng phương án A. / B. / *C. / D)
    const optMatch = line.match(optionRegex);
    if (optMatch && current) {
      const isStarred = Boolean(optMatch[1]);
      const key = optMatch[2].toUpperCase();
      let text = optMatch[3].trim();
      // Cũng hỗ trợ dấu * hoặc (đúng) đặt ở cuối phương án
      let markedCorrect = isStarred;
      if (/\(\s*(?:đúng|dung|correct)\s*\)$/i.test(text)) {
        markedCorrect = true;
        text = text.replace(/\(\s*(?:đúng|dung|correct)\s*\)$/i, '').trim();
      }
      // Tránh ghi đè nếu đã có key đó
      const existingIdx = current.options.findIndex((o) => o.key === key);
      if (existingIdx >= 0) {
        current.options[existingIdx].text = text;
      } else {
        current.options.push({ key, text });
      }
      if (markedCorrect) current.correct_answers.push(key);
      lastTarget = 'option';
      continue;
    }

    // 5. Dòng nối tiếp nội dung câu hỏi / phương án / giải thích bị xuống dòng trong PDF/Word
    if (current) {
      if (lastTarget === 'option' && current.options.length > 0) {
        current.options[current.options.length - 1].text += ` ${line}`;
      } else if (lastTarget === 'explanation') {
        current.explanation += ` ${line}`;
      } else {
        current.content += ` ${line}`;
      }
    }
  }
  pushCurrent();

  const finalized = rawQuestions
    .map((rq, idx) => finalizeParsedQuestion(rq, idx, answerMap))
    .filter(Boolean);

  return buildImportReport(finalized, limit, 'text');
}

/**
 * 2. PARSE TỪ EXCEL / CSV (.xlsx, .xls, .csv)
 */
function mapExcelHeader(header = '') {
  const h = stripAccents(header);
  if (!h) return null;
  if (/^(stt|so thu tu|no|#|index)$/.test(h)) return 'stt';
  if (/(noi dung|cau hoi|question|de bai|content)/.test(h)) return 'content';
  if (/(loai|type|dang cau hoi)/.test(h)) return 'type';
  if (/^(a|dap an a|phuong an a|lua chon a|option a)$/.test(h)) return 'opt_A';
  if (/^(b|dap an b|phuong an b|lua chon b|option b)$/.test(h)) return 'opt_B';
  if (/^(c|dap an c|phuong an c|lua chon c|option c)$/.test(h)) return 'opt_C';
  if (/^(d|dap an d|phuong an d|lua chon d|option d)$/.test(h)) return 'opt_D';
  if (/^(e|dap an e|phuong an e|lua chon e|option e)$/.test(h)) return 'opt_E';
  if (/^(f|dap an f|phuong an f|lua chon f|option f)$/.test(h)) return 'opt_F';
  if (/(dap an dung|dap an|correct|answer|ket qua|^key$|^da$)/.test(h)) return 'correct';
  if (/(diem|trong so|points?|score)/.test(h)) return 'points';
  if (/(giai thich|explanation|huong dan|ghi chu|note)/.test(h)) return 'explanation';
  return null;
}

function normalizeExcelType(raw = '') {
  const t = stripAccents(raw);
  if (!t) return null;
  if (t.includes('essay') || t.includes('tu luan')) return 'Essay';
  if (t.includes('multiple') || t.includes('nhieu')) return 'MultipleChoice';
  if (t.includes('single') || t.includes('trac nghiem') || t.includes('mot')) return 'SingleChoice';
  return null;
}

function parseQuestionsFromSpreadsheet(buffer, { maxQuestions = MAX_QUESTIONS } = {}) {
  const limit = Math.max(1, Math.min(MAX_QUESTIONS, Number(maxQuestions) || MAX_QUESTIONS));
  const workbook = XLSX.read(buffer, { type: 'buffer' });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    return buildImportReport([], limit, 'excel', ['File Excel không có trang tính (sheet) nào.']);
  }

  const sheet = workbook.Sheets[firstSheetName];
  const matrix = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' });
  if (!matrix || matrix.length === 0) {
    return buildImportReport([], limit, 'excel', ['File Excel trống.']);
  }

  // Tìm dòng header trong 10 dòng đầu
  let headerRowIdx = -1;
  let colMap = {};
  for (let r = 0; r < Math.min(10, matrix.length); r++) {
    const row = matrix[r] || [];
    const candidateMap = {};
    let hits = 0;
    row.forEach((cell, cIdx) => {
      const field = mapExcelHeader(cell);
      if (field && candidateMap[field] === undefined) {
        candidateMap[field] = cIdx;
        hits++;
      }
    });
    if (candidateMap.content !== undefined && hits >= 2) {
      headerRowIdx = r;
      colMap = candidateMap;
      break;
    }
  }

  // Fallback nếu không có header row: giả định thứ tự chuẩn [STT?, Nội dung, A, B, C, D, Đáp án, Điểm, Giải thích]
  let startRow = headerRowIdx + 1;
  if (headerRowIdx === -1) {
    startRow = 0;
    const firstRow = matrix[0] || [];
    const firstIsNum = /^\d+$/.test(String(firstRow[0] || '').trim());
    const offset = firstIsNum ? 1 : 0;
    colMap = {
      content: offset,
      opt_A: offset + 1,
      opt_B: offset + 2,
      opt_C: offset + 3,
      opt_D: offset + 4,
      correct: offset + 5,
      points: offset + 6,
      explanation: offset + 7
    };
  }

  const parsed = [];
  for (let r = startRow; r < matrix.length; r++) {
    const row = matrix[r] || [];
    const content = cleanText(row[colMap.content]);
    if (!content) continue;

    const options = [];
    for (const letter of ['A', 'B', 'C', 'D', 'E', 'F']) {
      const cIdx = colMap[`opt_${letter}`];
      if (cIdx !== undefined) {
        const txt = cleanText(row[cIdx]);
        if (txt) options.push({ key: letter, text: txt });
      }
    }

    const correctRaw = colMap.correct !== undefined ? row[colMap.correct] : '';
    const correctAnswers = parseAnswerKeys(correctRaw);
    const pointsRaw = colMap.points !== undefined ? row[colMap.points] : '';
    const ptsNum = Number(String(pointsRaw).replace(',', '.'));
    const type = colMap.type !== undefined ? normalizeExcelType(row[colMap.type]) : null;
    const explanation = colMap.explanation !== undefined ? cleanText(row[colMap.explanation]) : '';

    const item = finalizeParsedQuestion(
      {
        content,
        type,
        options,
        correct_answers: correctAnswers,
        points: Number.isFinite(ptsNum) && ptsNum > 0 ? ptsNum : undefined,
        explanation
      },
      parsed.length
    );
    if (item) parsed.push(item);
  }

  return buildImportReport(parsed, limit, 'excel');
}

/**
 * 3. TỔNG HỢP BÁO CÁO & ÁP DỤNG GIỚI HẠN 500 CÂU
 */
function buildImportReport(allQuestions = [], limit = MAX_QUESTIONS, sourceType = 'text', extraWarnings = []) {
  const warnings = [...extraWarnings];
  let questions = allQuestions;
  let truncatedCount = 0;

  if (allQuestions.length > limit) {
    truncatedCount = allQuestions.length - limit;
    questions = allQuestions.slice(0, limit).map((q, i) => ({ ...q, order: i + 1 }));
    warnings.push(`File có ${allQuestions.length} câu, hệ thống đã lấy ${limit} câu đầu tiên (bỏ qua ${truncatedCount} câu vượt giới hạn).`);
  }

  const missingAnswerIndices = [];
  let singleChoice = 0;
  let multipleChoice = 0;
  let essay = 0;

  questions.forEach((q, idx) => {
    if (q.type === 'Essay') {
      essay++;
    } else {
      if (q.type === 'MultipleChoice') multipleChoice++;
      else singleChoice++;
      if (!q.correct_answers || q.correct_answers.length === 0) {
        missingAnswerIndices.push(idx + 1);
      }
    }
  });

  if (missingAnswerIndices.length > 0) {
    const previewList = missingAnswerIndices.slice(0, 10).join(', ');
    warnings.push(
      `Có ${missingAnswerIndices.length} câu trắc nghiệm chưa nhận diện được đáp án đúng (Câu ${previewList}${
        missingAnswerIndices.length > 10 ? '...' : ''
      }). Bạn có thể tick chọn đáp án đúng sau khi nạp vào đề.`
    );
  }

  return {
    questions,
    source_type: sourceType,
    max_limit: MAX_QUESTIONS,
    stats: {
      total: questions.length,
      single_choice: singleChoice,
      multiple_choice: multipleChoice,
      essay,
      missing_answer_count: missingAnswerIndices.length,
      truncated_count: truncatedCount
    },
    warnings
  };
}

/**
 * 4. ENTRYPOINT CHUNG CHO MỌI NGUỒN (File Upload hoặc Paste Text)
 */
async function parseQuestionsInput({ file = null, rawText = '', maxQuestions = MAX_QUESTIONS }) {
  const limit = Math.max(1, Math.min(MAX_QUESTIONS, Number(maxQuestions) || MAX_QUESTIONS));

  if (file && file.buffer) {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const mime = String(file.mimetype || '').toLowerCase();

    if (['.xlsx', '.xls', '.xlsm', '.csv', '.ods'].includes(ext) || mime.includes('spreadsheet') || mime.includes('excel') || mime.includes('csv')) {
      return parseQuestionsFromSpreadsheet(file.buffer, { maxQuestions: limit });
    }

    if (ext === '.pdf' || mime === 'application/pdf') {
      const parser = new PDFParse({ data: file.buffer });
      try {
        const textRes = await parser.getText();
        const extracted = textRes?.text || '';
        const report = parseQuestionsFromText(extracted, { maxQuestions: limit });
        report.source_type = 'pdf';
        if (report.questions.length === 0) {
          report.warnings.push(
            'Không trích xuất được câu hỏi từ PDF này. Lưu ý: nếu PDF là bản ảnh scan (không bôi đen copy chữ được), hãy chuyển sang Word/Excel hoặc dán text.'
          );
        }
        return report;
      } finally {
        await parser.destroy().catch(() => {});
      }
    }

    if (ext === '.docx' || mime.includes('wordprocessingml')) {
      const res = await mammoth.extractRawText({ buffer: file.buffer });
      const report = parseQuestionsFromText(res?.value || '', { maxQuestions: limit });
      report.source_type = 'docx';
      return report;
    }

    // Fallback: .txt, .md, .json
    const textContent = file.buffer.toString('utf8');
    if (ext === '.json') {
      try {
        const jsonObj = JSON.parse(textContent);
        const arr = Array.isArray(jsonObj) ? jsonObj : Array.isArray(jsonObj.questions) ? jsonObj.questions : [];
        const finalized = arr.map((q, idx) => finalizeParsedQuestion(q, idx)).filter(Boolean);
        return buildImportReport(finalized, limit, 'json');
      } catch {
        // Fallback to text parser
      }
    }
    const report = parseQuestionsFromText(textContent, { maxQuestions: limit });
    report.source_type = 'txt';
    return report;
  }

  return parseQuestionsFromText(rawText, { maxQuestions: limit });
}

/**
 * 5. TẠO FILE EXCEL MẪU CHUẨN SMARTEDU (.xlsx)
 */
function buildExcelTemplateBuffer() {
  const wb = XLSX.utils.book_new();
  const sampleRows = [
    [
      'STT',
      'Nội dung câu hỏi',
      'Loại',
      'A',
      'B',
      'C',
      'D',
      'Đáp án đúng',
      'Điểm',
      'Giải thích'
    ],
    [
      1,
      'Trong hệ quản trị CSDL quan hệ MySQL, lệnh nào dùng để truy vấn dữ liệu?',
      'SingleChoice',
      'SELECT',
      'INSERT',
      'DELETE',
      'DROP',
      'A',
      1,
      'SELECT dùng để đọc dữ liệu từ bảng.'
    ],
    [
      2,
      'Những cơ sở dữ liệu nào sau đây là NoSQL? (Chọn nhiều đáp án)',
      'MultipleChoice',
      'MongoDB',
      'Redis',
      'MySQL',
      'PostgreSQL',
      'A, B',
      2,
      'MongoDB và Redis là hệ CSDL NoSQL.'
    ],
    [
      3,
      'Trình bày ưu điểm của kiến trúc Polyglot Persistence (kết hợp MySQL và MongoDB).',
      'Essay',
      '',
      '',
      '',
      '',
      '',
      3,
      'Giảng viên chấm tự luận dựa trên tính chính xác và đầy đủ.'
    ]
  ];

  const wsMain = XLSX.utils.aoa_to_sheet(sampleRows);
  wsMain['!cols'] = [
    { wch: 6 },
    { wch: 52 },
    { wch: 15 },
    { wch: 20 },
    { wch: 20 },
    { wch: 20 },
    { wch: 20 },
    { wch: 14 },
    { wch: 8 },
    { wch: 36 }
  ];
  XLSX.utils.book_append_sheet(wb, wsMain, 'NganHangCauHoi');

  const guideRows = [
    ['HƯỚNG DẪN NHẬP NGÂN HÀNG CÂU HỎI SMARTEDU (TỐI ĐA 500 CÂU / ĐỀ)'],
    ['1. Cột "Loại" có thể để trống (hệ thống tự nhận diện) hoặc điền: SingleChoice / MultipleChoice / Essay.'],
    ['2. Với câu nhiều đáp án, ngăn cách bằng dấu phẩy ở cột "Đáp án đúng" (VD: A, B hoặc A,C,D).'],
    ['3. Với câu Tự luận (Essay), để trống các cột A, B, C, D và Đáp án đúng.'],
    ['4. Bạn có thể thêm tối đa 500 dòng câu hỏi trong sheet NganHangCauHoi rồi tải lên hệ thống.']
  ];
  const wsGuide = XLSX.utils.aoa_to_sheet(guideRows);
  wsGuide['!cols'] = [{ wch: 95 }];
  XLSX.utils.book_append_sheet(wb, wsGuide, 'HuongDan');

  return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
}

module.exports = {
  MAX_QUESTIONS,
  parseQuestionsFromText,
  parseQuestionsFromSpreadsheet,
  parseQuestionsInput,
  buildExcelTemplateBuffer
};
