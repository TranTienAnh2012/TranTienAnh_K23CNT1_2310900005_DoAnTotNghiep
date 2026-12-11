const { pool } = require('../config/db');

let isMarketingReady = false;
let initPromise = null;

/**
 * Đảm bảo 2 bảng marketing_testimonials & marketing_leads tồn tại trong MySQL.
 * Tự động chạy an toàn khi server khởi động (hoặc lần đầu gọi API marketing).
 */
async function ensureMarketingTables({ seedSampleData = true } = {}) {
  if (isMarketingReady) return true;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    try {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS marketing_testimonials (
          id INT AUTO_INCREMENT PRIMARY KEY,
          author_name VARCHAR(255) NOT NULL,
          author_title VARCHAR(255) NOT NULL,
          author_department VARCHAR(255) NULL,
          avatar_url TEXT NULL,
          quote_content TEXT NOT NULL,
          display_order INT DEFAULT 0,
          is_active TINYINT(1) DEFAULT 1,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
      `);

      await pool.query(`
        CREATE TABLE IF NOT EXISTS marketing_leads (
          id INT AUTO_INCREMENT PRIMARY KEY,
          full_name VARCHAR(255) NOT NULL,
          phone VARCHAR(50) NOT NULL,
          email VARCHAR(255) NULL,
          role_type VARCHAR(50) DEFAULT 'student',
          khoa_id INT NULL,
          ten_khoa VARCHAR(150) NULL,
          major_interest VARCHAR(255) NULL,
          province VARCHAR(255) NULL,
          question TEXT NULL,
          status VARCHAR(50) DEFAULT 'new',
          notes TEXT NULL,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
      `);

      // Bổ sung cột khoa_id & ten_khoa an toàn cho bảng marketing_leads đã tồn tại trước đó
      const [khoaCol] = await pool.query("SHOW COLUMNS FROM marketing_leads LIKE 'khoa_id'");
      if (khoaCol.length === 0) {
        await pool.query('ALTER TABLE marketing_leads ADD COLUMN khoa_id INT NULL AFTER role_type');
      }
      const [tenKhoaCol] = await pool.query("SHOW COLUMNS FROM marketing_leads LIKE 'ten_khoa'");
      if (tenKhoaCol.length === 0) {
        await pool.query('ALTER TABLE marketing_leads ADD COLUMN ten_khoa VARCHAR(150) NULL AFTER khoa_id');
      }

      if (seedSampleData) {
        const [[tCount]] = await pool.query('SELECT COUNT(*) AS count FROM marketing_testimonials');
        if (tCount.count === 0) {
          const sampleTestimonials = [
            [
              'TS. Nguyễn Viết Hương',
              'Phó trưởng Khoa',
              'Khoa Khoa học và Kỹ thuật vật liệu',
              '/images/landing/avatar-huong.jpg',
              'Với vai trò là một nhà nghiên cứu trẻ tại Đại học Nguyễn Trãi, tôi cảm nhận rõ sự trân trọng và khích lệ dành cho các ý tưởng khoa học mới. Nhà trường luôn đầu tư phòng thí nghiệm hiện đại và môi trường học thuật cởi mở.',
              1,
              1
            ],
            [
              'ThS. Phùng Thị Hà Thuý',
              'Chuyên viên Kế hoạch',
              'Ban Đào tạo',
              '/images/landing/avatar-thuy.jpg',
              'Mỗi ngày làm việc tại trường là cơ hội phát huy năng lực, đồng hành cùng sinh viên và đội ngũ giảng viên trong một môi trường tôn trọng, minh bạch và ứng dụng công nghệ đào tạo hiện đại.',
              2,
              1
            ],
            [
              'Khuất Thị Thư',
              'Cựu sinh viên K12',
              'Ngành Kỹ thuật Vật liệu',
              '/images/landing/avatar-thu.jpg',
              'Tôi lựa chọn Đại học Nguyễn Trãi là nơi bắt đầu hành trình đại học và tiếp tục con đường sau đại học tại đây. Đội ngũ giảng viên tận tâm luôn đồng hành và mở ra nhiều cơ hội nghề nghiệp thực tế.',
              3,
              1
            ],
            [
              'PGS.TS. Trần Quốc Tuấn',
              'Trưởng khoa',
              'Khoa Công nghệ Thông tin & AI',
              '/images/landing/avatar-tuan.jpg',
              'Chương trình đào tạo tại NTU luôn bám sát nhu cầu thực tế của doanh nghiệp công nghệ cao. Sinh viên được thực chiến với các dự án phần mềm, trí tuệ nhân tạo và dữ liệu lớn ngay từ năm thứ hai.',
              4,
              1
            ]
          ];
          for (const row of sampleTestimonials) {
            await pool.query(
              `INSERT INTO marketing_testimonials
                (author_name, author_title, author_department, avatar_url, quote_content, display_order, is_active)
               VALUES (?, ?, ?, ?, ?, ?, ?)`,
              row
            );
          }
          console.log(`[Marketing] Đã khởi tạo ${sampleTestimonials.length} đánh giá mẫu Góc nhìn NTU.`);
        }

        const [[lCount]] = await pool.query('SELECT COUNT(*) AS count FROM marketing_leads');
        if (lCount.count === 0) {
          const sampleLeads = [
            ['Trần Bảo Ngọc', '0912345678', 'baongoc2008@gmail.com', 'student', 'Công nghệ & Máy tính', 'Hà Nội', 'Em muốn tìm hiểu học bổng tài năng và quy trình xét tuyển thẳng bằng học bạ.', 'new', 'Quan tâm học bổng toàn phần'],
            ['Hoàng Minh Đức', '0987654321', 'minhduc.h@gmail.com', 'student', 'Trí tuệ nhân tạo (AI)', 'Bắc Ninh', 'Trường có chương trình liên kết thực tập nước ngoài không ạ?', 'consulting', 'Đã gửi brochure qua Zalo'],
            ['Nguyễn Thị Mai', '0903112233', 'mainguyen.parent@gmail.com', 'parent', 'Kỹ thuật & Công nghệ', 'Hải Phòng', 'Phụ huynh muốn hỏi về cơ sở vật chất ký túc xá và học phí trọn gói.', 'contacted', 'Đã gọi trao đổi 15 phút, hẹn ngày Open Day'],
            ['Lê Quốc Anh', '0934889900', 'quocanh.le@gmail.com', 'student', 'Kinh tế & Kinh doanh', 'Quảng Ninh', 'Em muốn đăng ký tham gia tour trải nghiệm thực tế một ngày làm sinh viên.', 'enrolled', 'Đã nộp hồ sơ xét tuyển sớm đợt 1'],
            ['Vũ Hải Yến', '0945678912', 'haiyen.vu@gmail.com', 'student', 'Ngôn ngữ & Xã hội', 'Hà Nam', 'Điểm chuẩn các năm trước ngành Truyền thông khoảng bao nhiêu ạ?', 'new', null]
          ];
          for (const lead of sampleLeads) {
            await pool.query(
              `INSERT INTO marketing_leads
                (full_name, phone, email, role_type, major_interest, province, question, status, notes)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
              lead
            );
          }
          console.log(`[Marketing] Đã khởi tạo ${sampleLeads.length} hồ sơ tư vấn tuyển sinh mẫu.`);
        }
      }

      isMarketingReady = true;
      return true;
    } catch (err) {
      initPromise = null;
      console.error('[Marketing ensureMarketingTables Error]:', err.message);
      throw err;
    }
  })();

  return initPromise;
}

module.exports = { ensureMarketingTables };
