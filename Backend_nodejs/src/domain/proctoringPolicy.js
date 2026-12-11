/**
 * DOMAIN LAYER — Chính sách Giám sát AI Proctoring & Tự động chấm điểm (100% Pure Logic — SRP + OCP)
 * Không phụ thuộc MySQL / MongoDB / Express -> dễ chạy Unit Test độc lập.
 */

const VIOLATION_RULES = Object.freeze({
  START_VERIFIED: { penalty: 0, severity: 'Info', isViolation: false, label: 'Xác thực khuôn mặt đầu giờ thành công' },
  IDENTITY_OK: { penalty: 0, severity: 'Info', isViolation: false, label: 'Xác thực định kỳ khớp chính chủ' },
  NO_FACE: { penalty: 10, severity: 'Warning', isViolation: true, label: 'Rời khỏi khung hình camera' },
  LOOK_AWAY: { penalty: 8, severity: 'Warning', isViolation: true, label: 'Quay đầu / nhìn ra khỏi màn hình quá lâu' },
  TAB_SWITCH: { penalty: 10, severity: 'Warning', isViolation: true, label: 'Chuyển tab hoặc rời khỏi cửa sổ làm bài' },
  EXIT_FULLSCREEN: { penalty: 8, severity: 'Warning', isViolation: true, label: 'Thoát chế độ toàn màn hình' },
  COPY_PASTE: { penalty: 10, severity: 'Warning', isViolation: true, label: 'Thao tác sao chép / dán nội dung' },
  MULTI_FACE: { penalty: 18, severity: 'Critical', isViolation: true, label: 'Phát hiện nhiều hơn 1 khuôn mặt trong khung hình' },
  SPOOF_SUSPECTED: { penalty: 20, severity: 'Critical', isViolation: true, label: 'Nghi vấn ảnh/video giả mạo trước camera' },
  FACE_MISMATCH: { penalty: 25, severity: 'Critical', isViolation: true, label: 'Khuôn mặt không khớp với chủ tài khoản đang làm bài' }
});

/**
 * Đánh giá tác động của 1 sự kiện giám sát AI lên Integrity Score & quyết định xử lý vi phạm
 * Hỗ trợ song song cả 2 chế độ do Giảng viên cấu hình:
 *  - 'FlagForReview': Cảnh báo + gắn cờ đỏ hậu kiểm (KHÔNG cưỡng bức nộp bài)
 *  - 'AutoSubmit': Tự động khóa & nộp bài ngay khi đạt ngưỡng vi phạm tối đa hoặc Integrity < 40
 */
function evaluateProctorEvent({
  currentIntegrity = 100,
  currentViolationCount = 0,
  eventType = 'NO_FACE',
  violationMode = 'FlagForReview',
  maxViolations = 5,
  rules = VIOLATION_RULES
}) {
  const rule = rules[eventType] || { penalty: 10, severity: 'Warning', isViolation: true, label: eventType };

  const nextIntegrity = Math.max(0, Math.min(100, Number(currentIntegrity) - (rule.penalty || 0)));
  const nextViolationCount = Number(currentViolationCount) + (rule.isViolation ? 1 : 0);

  let flagLevel = 'Safe';
  if (nextIntegrity < 50 || nextViolationCount >= Number(maxViolations || 5)) {
    flagLevel = 'Critical';
  } else if (nextIntegrity < 80 || nextViolationCount >= 2) {
    flagLevel = 'Warning';
  }

  const limitReached =
    rule.isViolation &&
    (nextViolationCount >= Math.max(1, Number(maxViolations || 5)) || nextIntegrity < 40);

  const shouldAutoSubmit = violationMode === 'AutoSubmit' && limitReached;

  return {
    penalty: rule.penalty || 0,
    severity: rule.severity,
    isViolation: Boolean(rule.isViolation),
    defaultLabel: rule.label,
    nextIntegrity,
    nextViolationCount,
    flagLevel,
    limitReached,
    shouldAutoSubmit
  };
}

/**
 * Tự động chấm điểm câu hỏi trắc nghiệm (SingleChoice & MultipleChoice)
 * Quy đổi linh hoạt về thang điểm chuẩn của bài tập (mặc định 10.0)
 */
function autoGradeAttempt(questions = [], studentAnswers = {}, targetScale = 10) {
  let rawObjectiveEarned = 0;
  let rawObjectiveMax = 0;
  let rawTotalMax = 0;
  let hasEssay = false;

  const details = questions.map((q) => {
    const pts = Math.max(0, Number(q.points) || 1);
    rawTotalMax += pts;
    const ans = studentAnswers?.[q.question_id];

    if (q.type === 'Essay') {
      hasEssay = true;
      return {
        question_id: q.question_id,
        type: q.type,
        max_points: pts,
        earned_points: null,
        is_correct: null,
        student_answer: ans ?? ''
      };
    }

    rawObjectiveMax += pts;
    const expected = (Array.isArray(q.correct_answers) ? q.correct_answers : [])
      .map((x) => String(x).trim().toUpperCase())
      .filter(Boolean)
      .sort();

    let given = [];
    if (Array.isArray(ans)) {
      given = ans.map((x) => String(x).trim().toUpperCase()).filter(Boolean).sort();
    } else if (ans !== null && ans !== undefined && String(ans).trim() !== '') {
      given = [String(ans).trim().toUpperCase()];
    }

    const isCorrect =
      expected.length > 0 &&
      expected.length === given.length &&
      expected.every((val, i) => val === given[i]);

    const earned = isCorrect ? pts : 0;
    rawObjectiveEarned += earned;

    return {
      question_id: q.question_id,
      type: q.type,
      max_points: pts,
      earned_points: earned,
      is_correct: isCorrect,
      student_answer: q.type === 'MultipleChoice' ? given : (given[0] || '')
    };
  });

  // Quy đổi sang thang điểm chuẩn (mặc định thang 10)
  const scaleFactor = rawTotalMax > 0 ? Number(targetScale) / rawTotalMax : 1;
  const objectiveScoreScaled = Number((rawObjectiveEarned * scaleFactor).toFixed(2));
  const maxObjectiveScaled = Number((rawObjectiveMax * scaleFactor).toFixed(2));

  return {
    rawObjectiveEarned: Number(rawObjectiveEarned.toFixed(2)),
    rawObjectiveMax: Number(rawObjectiveMax.toFixed(2)),
    rawTotalMax: Number(rawTotalMax.toFixed(2)),
    objectiveScore: objectiveScoreScaled,
    maxObjectiveScore: maxObjectiveScaled,
    hasEssay,
    totalAutoScore: hasEssay ? null : objectiveScoreScaled,
    details
  };
}

/**
 * Ẩn đáp án đúng trước khi gửi đề thi cho Sinh viên đang làm bài
 */
function stripAnswersForStudent(questions = []) {
  return questions.map((q) => ({
    question_id: q.question_id,
    type: q.type,
    content: q.content,
    options: q.options || [],
    points: q.points || 1,
    order: q.order || 1
  }));
}

module.exports = {
  VIOLATION_RULES,
  evaluateProctorEvent,
  autoGradeAttempt,
  stripAnswersForStudent
};
