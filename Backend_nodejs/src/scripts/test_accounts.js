const { pool } = require('../config/db');

async function test() {
  const [rows] = await pool.query('SELECT u.id, u.username, u.role, tk.ma_gv, tk.ho_ten, tk.chuc_vu FROM users u JOIN \`tk_khoa_&_giang_vien\` tk ON u.id = tk.user_id');
  console.log('✅ Accounts in tk_khoa_&_giang_vien:');
  console.table(rows);

  const [tables] = await pool.query('SHOW TABLES');
  console.log('\n✅ Danh sách toàn bộ bảng thực tế trong Database smart_edu_v2:');
  console.log(tables.map(t => Object.values(t)[0]));
  process.exit(0);
}

test().catch(e => {
  console.error(e);
  process.exit(1);
});
