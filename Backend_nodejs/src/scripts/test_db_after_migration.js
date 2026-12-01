const { pool } = require('../config/db');

async function check() {
  const [rows] = await pool.query('SELECT id, user_id, ma_gv, ho_ten, chuc_vu FROM \`tk_khoa_&_giang_vien\`');
  console.log('✅ Bảng tk_khoa_&_giang_vien hoạt động bình thường! Tổng số bản ghi:', rows.length);
  console.log('Sample data:', rows.slice(0, 5));

  const [notifications] = await pool.query('SHOW TABLES LIKE "thong_bao_he_thong"');
  console.log('✅ Bảng thong_bao_he_thong đã sẵn sàng:', notifications.length > 0);

  const [userCols] = await pool.query('SHOW COLUMNS FROM users');
  const cols = userCols.map(c => c.Field);
  console.log('✅ Cột trong users đã có fcm_token:', cols.includes('fcm_token'));
  console.log('✅ Cột trong users đã có reset_otp:', cols.includes('reset_otp'));

  process.exit(0);
}

check().catch(err => {
  console.error('Error:', err);
  process.exit(1);
});
