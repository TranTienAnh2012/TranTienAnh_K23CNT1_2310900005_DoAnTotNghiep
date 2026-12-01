const { pool } = require('../config/db');

async function run() {
  const [cols] = await pool.query('SHOW COLUMNS FROM \`tk_khoa_&_giang_vien\`');
  const names = cols.map(c => c.Field);
  if (!names.includes('ma_can_bo')) {
    await pool.query('ALTER TABLE \`tk_khoa_&_giang_vien\` ADD COLUMN ma_can_bo VARCHAR(50) GENERATED ALWAYS AS (ma_gv) VIRTUAL AFTER ma_gv');
    console.log('✅ Added virtual column ma_can_bo to tk_khoa_&_giang_vien');
  }
  const [sample] = await pool.query('SELECT id, ma_gv, ma_can_bo, ho_ten, chuc_vu FROM \`tk_khoa_&_giang_vien\` LIMIT 2');
  console.log('Sample with ma_can_bo:', sample);
  process.exit(0);
}

run().catch(e => {
  console.error(e);
  process.exit(1);
});
