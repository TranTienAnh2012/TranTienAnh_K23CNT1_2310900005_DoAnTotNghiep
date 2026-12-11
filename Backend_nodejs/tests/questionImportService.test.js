const test = require('node:test');
const assert = require('node:assert/strict');
const {
  MAX_QUESTIONS,
  parseQuestionsFromText,
  parseQuestionsFromSpreadsheet,
  buildExcelTemplateBuffer
} = require('../src/services/questionImportService');

test('parseQuestionsFromText parses SingleChoice, MultipleChoice, inline options, Essay, and points', () => {
  const sample = `
Câu 1: Thủ đô của Việt Nam là gì? (1.5 điểm)
*A. Hà Nội   B. Đà Nẵng   C. Huế   D. Cần Thơ
Giải thích: Hà Nội là thủ đô của nước CHXHCN Việt Nam.

Câu 2: Chọn các cơ sở dữ liệu NoSQL:
A. MongoDB
B. Redis
C. MySQL
D. SQL Server
Đáp án: A, B

Câu 3: [Tự luận] Phân tích lợi ích của kiến trúc SOLID. (3 điểm)
  `;

  const report = parseQuestionsFromText(sample);
  assert.equal(report.questions.length, 3);

  assert.equal(report.questions[0].type, 'SingleChoice');
  assert.deepEqual(report.questions[0].correct_answers, ['A']);
  assert.equal(report.questions[0].options.length, 4);
  assert.equal(report.questions[0].points, 1.5);
  assert.match(report.questions[0].explanation, /Hà Nội/);

  assert.equal(report.questions[1].type, 'MultipleChoice');
  assert.deepEqual(report.questions[1].correct_answers, ['A', 'B']);

  assert.equal(report.questions[2].type, 'Essay');
  assert.equal(report.questions[2].points, 3);
});

test('parseQuestionsFromText maps trailing BẢNG ĐÁP ÁN accurately', () => {
  const sample = `
Câu 1: 1 + 1 = ?
A. 1
B. 2
C. 3
D. 4

Câu 2: 2 + 2 = ?
A. 3
B. 4
C. 5
D. 6

BẢNG ĐÁP ÁN
1.B  2.B
  `;

  const report = parseQuestionsFromText(sample);
  assert.equal(report.questions.length, 2);
  assert.deepEqual(report.questions[0].correct_answers, ['B']);
  assert.deepEqual(report.questions[1].correct_answers, ['B']);
  assert.equal(report.stats.missing_answer_count, 0);
});

test('parseQuestionsFromText handles 550 questions and caps cleanly at MAX_QUESTIONS (500)', () => {
  const blocks = [];
  for (let i = 1; i <= 550; i++) {
    blocks.push(`Câu ${i}: Nội dung câu hỏi số ${i}?\n*A. Đáp án A\nB. Đáp án B\nC. Đáp án C\nD. Đáp án D`);
  }
  const report = parseQuestionsFromText(blocks.join('\n\n'));
  assert.equal(MAX_QUESTIONS, 500);
  assert.equal(report.questions.length, 500);
  assert.equal(report.stats.truncated_count, 50);
  assert.equal(report.stats.missing_answer_count, 0);
});

test('Excel template round-trip parses all 3 sample question types accurately', () => {
  const buf = buildExcelTemplateBuffer();
  assert.ok(Buffer.isBuffer(buf) && buf.length > 1000);

  const report = parseQuestionsFromSpreadsheet(buf);
  assert.equal(report.questions.length, 3);
  assert.equal(report.questions[0].type, 'SingleChoice');
  assert.deepEqual(report.questions[0].correct_answers, ['A']);
  assert.equal(report.questions[1].type, 'MultipleChoice');
  assert.deepEqual(report.questions[1].correct_answers, ['A', 'B']);
  assert.equal(report.questions[2].type, 'Essay');
});
