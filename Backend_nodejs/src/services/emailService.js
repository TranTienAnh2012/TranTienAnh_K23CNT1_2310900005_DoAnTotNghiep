const nodemailer = require('nodemailer');
const config = require('../config/env');

class EmailService {
  constructor() {
    this.transporter = nodemailer.createTransport({
      host: config.EMAIL_HOST,
      port: config.EMAIL_PORT,
      secure: config.EMAIL_SECURE, // true for 465, false for 587
      auth: {
        user: config.EMAIL_USER,
        pass: config.EMAIL_APP_PASSWORD
      }
    });
  }

  /**
   * Che bớt ký tự email để hiển thị an toàn (VD: t***h@gmail.com)
   */
  maskEmail(email) {
    if (!email || !email.includes('@')) return email;
    const [user, domain] = email.split('@');
    if (user.length <= 2) return `${user[0]}*@${domain}`;
    return `${user[0]}${'*'.repeat(Math.min(user.length - 2, 5))}${user[user.length - 1]}@${domain}`;
  }

  /**
   * Tạo mã OTP ngẫu nhiên gồm 6 chữ số
   */
  generateOtp() {
    return Math.floor(100000 + Math.random() * 900000).toString();
  }

  /**
   * Gửi email chứa mã xác thực OTP
   */
  async sendOtpEmail({ to, fullName, roleTitle, otpCode, actionType = 'FORGOT_PASSWORD', expiresInMinutes = 15 }) {
    const isForgot = actionType === 'FORGOT_PASSWORD';
    const actionText = isForgot ? 'Yêu cầu đặt lại mật khẩu' : 'Yêu cầu đổi mật khẩu tài khoản';
    const subject = `[SmartEdu] Mã xác thực OTP - ${actionText}`;

    const htmlContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <style>
          body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background-color: #f4f6fa; margin: 0; padding: 20px; color: #1e293b; }
          .container { max-width: 580px; margin: 0 auto; background: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.08); border: 1px solid #e2e8f0; }
          .header { background: linear-gradient(135deg, #0b2356 0%, #144893 100%); padding: 32px 24px; text-align: center; color: #ffffff; }
          .header h1 { margin: 0 0 6px; font-size: 22px; font-weight: 800; letter-spacing: 0.5px; }
          .header p { margin: 0; font-size: 13px; color: #cbd5e1; }
          .content { padding: 32px 28px; }
          .greeting { font-size: 16px; font-weight: 600; margin-bottom: 12px; color: #0f172a; }
          .intro { font-size: 14px; line-height: 1.6; color: #475569; margin-bottom: 24px; }
          .otp-box { background: #f0f6ff; border: 2px dashed #93c5fd; border-radius: 14px; padding: 20px; text-align: center; margin-bottom: 24px; }
          .otp-label { font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 1.5px; color: #1d4ed8; margin-bottom: 8px; }
          .otp-code { font-size: 34px; font-weight: 800; letter-spacing: 10px; color: #0f3168; font-family: 'Courier New', Courier, monospace; margin: 4px 0; }
          .otp-expiry { font-size: 12px; color: #64748b; margin-top: 8px; }
          .warning { background: #fffbeb; border-left: 4px solid #f59e0b; padding: 12px 16px; border-radius: 8px; font-size: 12px; color: #92400e; line-height: 1.5; margin-bottom: 24px; }
          .footer { background: #f8fafc; border-top: 1px solid #e2e8f0; padding: 20px 24px; text-align: center; font-size: 12px; color: #94a3b8; }
          .footer p { margin: 4px 0; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>HỆ THỐNG SMARTEDU</h1>
            <p>Trường Đại học Nguyễn Trãi - Cổng Thông Tin Đào Tạo & Khảo Thí</p>
          </div>
          <div class="content">
            <div class="greeting">Xin chào ${fullName || 'Quý người dùng'}${roleTitle ? ` (${roleTitle})` : ''},</div>
            <p class="intro">
              Hệ thống SmartEdu vừa nhận được yêu cầu <strong>${actionText.toLowerCase()}</strong> từ tài khoản của bạn.
              Vui lòng sử dụng mã OTP dưới đây để hoàn tất quá trình xác thực:
            </p>
            
            <div class="otp-box">
              <div class="otp-label">MÃ XÁC THỰC OTP</div>
              <div class="otp-code">${otpCode}</div>
              <div class="otp-expiry">Mã này có hiệu lực trong vòng <strong>${expiresInMinutes} phút</strong>.</div>
            </div>

            <div class="warning">
              <strong>⚠️ Lưu ý bảo mật:</strong> Tuyệt đối không chia sẻ mã xác thực này cho bất kỳ ai, kể cả nhân viên kỹ thuật trường. Nếu bạn không thực hiện yêu cầu này, vui lòng bỏ qua email hoặc liên hệ ngay với Phòng Đào tạo để được hỗ trợ.
            </div>
          </div>
          <div class="footer">
            <p><strong>Phòng Đào tạo & Khảo thí - Trường Đại học Nguyễn Trãi</strong></p>
            <p>Email: tienanhtran755@gmail.com | Website: SmartEdu Portal</p>
            <p style="font-size: 11px; margin-top: 8px;">Đây là email tự động từ hệ thống SmartEdu. Vui lòng không trả lời trực tiếp email này.</p>
          </div>
        </div>
      </body>
      </html>
    `;

    const mailOptions = {
      from: `"SmartEdu NTU" <${config.EMAIL_USER}>`,
      to,
      subject,
      html: htmlContent
    };

    const info = await this.transporter.sendMail(mailOptions);
    return {
      success: true,
      messageId: info.messageId,
      maskedEmail: this.maskEmail(to)
    };
  }
}

module.exports = new EmailService();

