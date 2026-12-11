import api from './api';

export const authService = {
  async login(username, password) {
    const res = await api.post('/auth/login', { username, password });
    if (res.success && res.data?.token) {
      localStorage.setItem('smartedu_token', res.data.token);
      localStorage.setItem('smartedu_user', JSON.stringify(res.data.user));
    }
    return res;
  },

  async checkFaceAccount(identifier) {
    return api.post('/auth/check-face-account', { identifier });
  },

  async loginFace(formDataOrPayload) {
    let res;
    if (formDataOrPayload instanceof FormData) {
      res = await api.post('/auth/login-face', formDataOrPayload, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
    } else {
      res = await api.post('/auth/login-face', formDataOrPayload);
    }
    if (res.success && res.data?.token) {
      localStorage.setItem('smartedu_token', res.data.token);
      localStorage.setItem('smartedu_user', JSON.stringify(res.data.user));
    }
    return res;
  },

  async getCurrentUser() {
    return api.get('/auth/me');
  },

  async updateProfile(data) {
    return api.put('/auth/profile', data);
  },

  async testFaceVerify(formData) {
    return api.post('/auth/test-face-verify', formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    });
  },

  async changePassword(oldPassword, newPassword) {
    return api.post('/auth/change-password', { oldPassword, newPassword });
  },

  // 1. Quên mật khẩu qua mã OTP gửi về Email
  async forgotPasswordSendOtp(identifier) {
    return api.post('/auth/forgot-password/send-otp', { identifier });
  },

  async forgotPasswordVerifyOtp(userId, otpCode) {
    return api.post('/auth/forgot-password/verify-otp', { userId, otpCode });
  },

  async forgotPasswordReset(resetToken, newPassword, confirmPassword) {
    return api.post('/auth/forgot-password/reset-password', { resetToken, newPassword, confirmPassword });
  },

  // 2. Đổi mật khẩu qua mã OTP gửi về Email cá nhân sau khi đăng nhập
  async changePasswordSendOtp(currentPassword) {
    return api.post('/auth/change-password/send-otp', { currentPassword });
  },

  async changePasswordVerifyAndUpdate(otpCode, newPassword, confirmPassword) {
    return api.post('/auth/change-password/verify-and-update', { otpCode, newPassword, confirmPassword });
  },

  logout() {
    localStorage.removeItem('smartedu_token');
    localStorage.removeItem('smartedu_user');
  },

  getSavedUser() {
    try {
      const token = localStorage.getItem('smartedu_token');
      if (!token) {
        localStorage.removeItem('smartedu_user');
        return null;
      }
      const u = localStorage.getItem('smartedu_user');
      return u ? JSON.parse(u) : null;
    } catch {
      localStorage.removeItem('smartedu_user');
      return null;
    }
  }
};
