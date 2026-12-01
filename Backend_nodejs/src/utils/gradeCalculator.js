/**
 * Module hỗ trợ tính toán và quy đổi điểm chuẩn Đại học (Thang 10 sang Thang 4 & Điểm chữ)
 */

function calculateGrades(diemCC, diemGK, diemCK, tyLeCC = 0.1, tyLeGK = 0.3, tyLeCK = 0.6, dieuKienDuThi = 'du_dieu_kien') {
  // Nếu bị cấm thi (do vắng quá 20% số buổi)
  if (dieuKienDuThi === 'cam_thi') {
    return {
      diem_tong_ket_he10: 0,
      diem_tong_ket_he4: 0,
      diem_chu: 'F',
      ket_qua: 'KhongDat',
      ghi_chu: 'Cấm thi do vắng quá số tiết quy định'
    };
  }

  // Kiểm tra nếu chưa đủ cả 3 cột điểm
  const hasCC = diemCC !== null && diemCC !== undefined && !isNaN(diemCC);
  const hasGK = diemGK !== null && diemGK !== undefined && !isNaN(diemGK);
  const hasCK = diemCK !== null && diemCK !== undefined && !isNaN(diemCK);

  if (!hasCC || !hasGK || !hasCK) {
    return {
      diem_tong_ket_he10: null,
      diem_tong_ket_he4: null,
      diem_chu: null,
      ket_qua: 'ChuaXet',
      ghi_chu: 'Chưa đủ điểm các thành phần'
    };
  }

  const cc = Math.max(0, Math.min(10, parseFloat(diemCC)));
  const gk = Math.max(0, Math.min(10, parseFloat(diemGK)));
  const ck = Math.max(0, Math.min(10, parseFloat(diemCK)));

  // Đảm bảo tổng trọng số = 1.0 (chuẩn hóa nếu chưa đúng 1)
  const sumWeights = tyLeCC + tyLeGK + tyLeCK;
  const wCC = sumWeights > 0 ? tyLeCC / sumWeights : 0.1;
  const wGK = sumWeights > 0 ? tyLeGK / sumWeights : 0.3;
  const wCK = sumWeights > 0 ? tyLeCK / sumWeights : 0.6;

  // Tính điểm tổng kết hệ 10 làm tròn 1 chữ số thập phân
  const rawHe10 = (cc * wCC) + (gk * wGK) + (ck * wCK);
  const diemHe10 = Math.round(rawHe10 * 10) / 10;

  // Điểm liệt thi cuối kỳ (< 4.0 điểm hệ 10) coi như không đạt theo quy chế
  const isFailedExam = ck < 4.0;

  let diemHe4 = 0.0;
  let diemChu = 'F';
  let ketQua = 'KhongDat';

  if (!isFailedExam && diemHe10 >= 4.0) {
    ketQua = 'Dat';
    if (diemHe10 >= 8.5) {
      diemHe4 = 4.0;
      diemChu = 'A';
    } else if (diemHe10 >= 8.0) {
      diemHe4 = 3.5;
      diemChu = 'B+';
    } else if (diemHe10 >= 7.0) {
      diemHe4 = 3.0;
      diemChu = 'B';
    } else if (diemHe10 >= 6.5) {
      diemHe4 = 2.5;
      diemChu = 'C+';
    } else if (diemHe10 >= 5.5) {
      diemHe4 = 2.0;
      diemChu = 'C';
    } else if (diemHe10 >= 5.0) {
      diemHe4 = 1.5;
      diemChu = 'D+';
    } else {
      diemHe4 = 1.0;
      diemChu = 'D';
    }
  } else {
    diemHe4 = 0.0;
    diemChu = 'F';
    ketQua = 'KhongDat';
  }

  return {
    diem_tong_ket_he10: diemHe10,
    diem_tong_ket_he4: diemHe4,
    diem_chu: diemChu,
    ket_qua: ketQua,
    ghi_chu: isFailedExam ? 'Điểm thi cuối kỳ < 4.0 (Điểm liệt)' : ''
  };
}

module.exports = {
  calculateGrades
};
