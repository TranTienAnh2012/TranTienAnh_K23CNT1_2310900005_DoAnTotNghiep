/**
 * BACKWARD-COMPATIBLE FACADE — Giữ tương thích 100% cho các module đang `require('./utils/gradeCalculator')`
 *
 * Kiến trúc SOLID 3 lớp (SSOT được bảo toàn):
 * - Domain thuần túy (SRP + OCP): `src/domain/gradingPolicy.js`
 * - Data Access / Migration (SRP): `src/repositories/academicRepository.js`
 * - Application Service (DIP): `src/services/academicGradingService.js`
 */

const gradingPolicy = require('../domain/gradingPolicy');
const { ensureNonGpaColumn } = require('../repositories/academicRepository');
const { evaluateCourseCompletion, isStudentCourseCreditCompleted } = require('./courseCompletionHelper');

function normalizeGradeRow(row, customDeps = {}) {
  return gradingPolicy.normalizeGradeRow(row, {
    evaluateCourseCompletion,
    isStudentCourseCreditCompleted,
    ...customDeps
  });
}

module.exports = {
  ...gradingPolicy,
  ensureNonGpaColumn,
  normalizeGradeRow
};
