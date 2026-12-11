/**
 * Chuẩn hóa hiển thị điểm số tối đa 1 chữ số thập phân
 * Khắc phục hoàn toàn sai số IEEE 754 FLOAT từ MySQL (VD: 8.399999618530273 -> 8.4, 3.700000047683716 -> 3.7)
 */

export function roundScore1(val) {
  if (val === null || val === undefined || val === '') return null;
  const num = Number(val);
  if (!Number.isFinite(num)) return null;
  return Math.round((num + Number.EPSILON) * 10) / 10;
}

export function formatScore(val, fallback = '-') {
  const rounded = roundScore1(val);
  return rounded === null ? fallback : String(rounded);
}
