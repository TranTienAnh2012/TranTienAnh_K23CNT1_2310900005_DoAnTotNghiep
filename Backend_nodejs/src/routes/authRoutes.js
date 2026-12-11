const express = require('express');
const router = express.Router();
const authController = require('../controllers/auth/authController');
const authMiddleware = require('../middlewares/authMiddleware');
const upload = require('../middlewares/uploadMiddleware');

// Public endpoints
router.post('/login', authController.login);
router.post('/login-face', upload.single('frame'), authController.loginFace);
router.post('/check-face-account', authController.checkFaceAccount);

// Quên mật khẩu qua mã xác thực OTP gửi về email cá nhân (Public)
router.post('/forgot-password/send-otp', authController.forgotPasswordSendOtp);
router.post('/forgot-password/verify-otp', authController.forgotPasswordVerifyOtp);
router.post('/forgot-password/reset-password', authController.forgotPasswordReset);

// Protected endpoints (Yêu cầu đăng nhập)
router.get('/me', authMiddleware, authController.getProfile);
router.put('/profile', authMiddleware, authController.updateMyProfile);
router.post('/test-face-verify', authMiddleware, upload.single('frame'), authController.testFaceVerify);
router.post('/change-password', authMiddleware, authController.changePassword);

// Đổi mật khẩu có xác thực OTP qua email cá nhân (Protected)
router.post('/change-password/send-otp', authMiddleware, authController.changePasswordSendOtp);
router.post('/change-password/verify-and-update', authMiddleware, authController.changePasswordVerifyAndUpdate);

module.exports = router;
