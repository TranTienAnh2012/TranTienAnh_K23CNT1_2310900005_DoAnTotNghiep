const express = require('express');
const router = express.Router();
const marketingController = require('../controllers/admin/marketingController');

// Lấy danh sách đánh giá Góc nhìn NTU hiển thị trang chủ
router.get('/testimonials', marketingController.getPublicTestimonials);

// Gửi thông tin tư vấn tuyển sinh từ Landing Page
router.post('/consultations', marketingController.submitConsultation);

module.exports = router;
