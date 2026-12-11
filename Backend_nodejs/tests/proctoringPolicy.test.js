/**
 * UNIT TEST — Tầng Domain Proctoring Policy & Auto-Grading (Zero-DB, chạy độc lập siêu nhanh)
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  evaluateProctorEvent,
  autoGradeAttempt,
  stripAnswersForStudent
} = require('../src/domain/proctoringPolicy');

test('FlagForReview mode deducts integrity and flags critical without forcing AutoSubmit', () => {
  const res = evaluateProctorEvent({
    currentIntegrity: 50,
    currentViolationCount: 4,
    eventType: 'FACE_MISMATCH',
    violationMode: 'FlagForReview',
    maxViolations: 5
  });

  assert.equal(res.penalty, 25);
  assert.equal(res.nextIntegrity, 25);
  assert.equal(res.nextViolationCount, 5);
  assert.equal(res.flagLevel, 'Critical');
  assert.equal(res.limitReached, true);
  assert.equal(res.shouldAutoSubmit, false);
});

test('AutoSubmit mode triggers shouldAutoSubmit when maxViolations reached or integrity < 40', () => {
  const resByCount = evaluateProctorEvent({
    currentIntegrity: 70,
    currentViolationCount: 2,
    eventType: 'TAB_SWITCH',
    violationMode: 'AutoSubmit',
    maxViolations: 3
  });
  assert.equal(resByCount.nextViolationCount, 3);
  assert.equal(resByCount.shouldAutoSubmit, true);

  const resByScore = evaluateProctorEvent({
    currentIntegrity: 55,
    currentViolationCount: 1,
    eventType: 'FACE_MISMATCH',
    violationMode: 'AutoSubmit',
    maxViolations: 5
  });
  assert.equal(resByScore.nextIntegrity, 30);
  assert.equal(resByScore.shouldAutoSubmit, true);
});

test('Info events (START_VERIFIED, IDENTITY_OK) do not penalize or increment violations', () => {
  const res = evaluateProctorEvent({
    currentIntegrity: 100,
    currentViolationCount: 0,
    eventType: 'IDENTITY_OK',
    violationMode: 'AutoSubmit',
    maxViolations: 3
  });
  assert.equal(res.penalty, 0);
  assert.equal(res.nextIntegrity, 100);
  assert.equal(res.nextViolationCount, 0);
  assert.equal(res.shouldAutoSubmit, false);
});

test('autoGradeAttempt grades SingleChoice and MultipleChoice accurately and scales to 10', () => {
  const questions = [
    { question_id: 'q1', type: 'SingleChoice', points: 2, correct_answers: ['A'] },
    { question_id: 'q2', type: 'MultipleChoice', points: 3, correct_answers: ['B', 'C'] }
  ];

  // Full correct (order-insensitive & case-insensitive)
  const full = autoGradeAttempt(questions, { q1: 'a', q2: ['c', 'b'] }, 10);
  assert.equal(full.hasEssay, false);
  assert.equal(full.objectiveScore, 10);
  assert.equal(full.totalAutoScore, 10);

  // Partial: only q1 correct (2 / 5 * 10 = 4.0)
  const partial = autoGradeAttempt(questions, { q1: 'A', q2: ['B'] }, 10);
  assert.equal(partial.objectiveScore, 4);
  assert.equal(partial.totalAutoScore, 4);
});

test('autoGradeAttempt leaves totalAutoScore null when Essay question is present', () => {
  const questions = [
    { question_id: 'q1', type: 'SingleChoice', points: 5, correct_answers: ['A'] },
    { question_id: 'q2', type: 'Essay', points: 5, correct_answers: [] }
  ];
  const res = autoGradeAttempt(questions, { q1: 'A', q2: 'Trình bày SRP...' }, 10);
  assert.equal(res.hasEssay, true);
  assert.equal(res.objectiveScore, 5);
  assert.equal(res.totalAutoScore, null);
});

test('stripAnswersForStudent removes correct_answers and explanation', () => {
  const stripped = stripAnswersForStudent([
    {
      question_id: 'q1',
      type: 'SingleChoice',
      content: 'Test?',
      options: [{ key: 'A', text: 'Yes' }],
      correct_answers: ['A'],
      explanation: 'Secret'
    }
  ]);
  assert.equal(stripped[0].correct_answers, undefined);
  assert.equal(stripped[0].explanation, undefined);
  assert.equal(stripped[0].content, 'Test?');
});
