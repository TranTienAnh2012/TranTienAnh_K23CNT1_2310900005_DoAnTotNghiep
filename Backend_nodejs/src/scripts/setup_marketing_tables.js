const { ensureMarketingTables } = require('../services/marketingSetupService');

async function run() {
  try {
    await ensureMarketingTables({ seedSampleData: true });
    console.log('[Setup] Hoàn thành khởi tạo bảng Marketing thành công!');
    process.exit(0);
  } catch (err) {
    console.error('[Setup Error]', err);
    process.exit(1);
  }
}

run();
