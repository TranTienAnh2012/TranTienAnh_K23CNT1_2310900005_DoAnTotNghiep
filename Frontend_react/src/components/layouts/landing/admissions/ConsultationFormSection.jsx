import React, { useState, useEffect } from 'react';
import { ArrowRight, Check, CheckCircle2 } from 'lucide-react';
import { adminService } from '../../../../services/adminService';
import ScrollReveal from '../../../common/ScrollReveal';

export default function ConsultationFormSection() {
  const [formRole, setFormRole] = useState('student');
  const [faculties, setFaculties] = useState([]);
  const [formData, setFormData] = useState({
    fullName: '',
    phone: '',
    email: '',
    khoaId: '',
    major: '',
    province: '',
    question: '',
    agreement: true
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [submitError, setSubmitError] = useState('');

  // Tải danh sách Khoa đào tạo thật từ MySQL
  useEffect(() => {
    let mounted = true;
    adminService
      .getPublicFaculties()
      .then((res) => {
        const payload = res?.success ? res : res?.data;
        if (mounted && payload?.success && Array.isArray(payload.data)) {
          setFaculties(payload.data);
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    if (name === 'khoaId') {
      const matched = faculties.find((f) => String(f.id) === String(value));
      setFormData((prev) => ({
        ...prev,
        khoaId: value,
        major: matched ? matched.ten_khoa : ''
      }));
      return;
    }
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    setSubmitError('');
    if (!formData.fullName.trim() || !formData.phone.trim() || !formData.agreement) {
      setSubmitError('Vui lòng điền đầy đủ họ tên, số điện thoại và đồng ý điều khoản.');
      return;
    }
    if (!formData.khoaId) {
      setSubmitError('Vui lòng chọn Khoa đào tạo bạn quan tâm.');
      return;
    }
    setIsSubmitting(true);
    try {
      const res = await adminService.submitConsultation({
        fullName: formData.fullName.trim(),
        phone: formData.phone.trim(),
        email: formData.email.trim(),
        role: formRole,
        khoaId: Number(formData.khoaId),
        major: formData.major,
        province: formData.province,
        question: formData.question.trim()
      });
      const payload = res?.success ? res : res?.data;
      if (payload?.success) {
        setIsSuccess(true);
        setFormData({
          fullName: '',
          phone: '',
          email: '',
          khoaId: '',
          major: '',
          province: '',
          question: '',
          agreement: true
        });
      } else {
        setSubmitError(payload?.message || 'Không thể gửi đăng ký tư vấn. Vui lòng thử lại!');
      }
    } catch (err) {
      console.error('Lỗi khi gửi thông tin tư vấn:', err);
      setSubmitError(err?.message || 'Không thể gửi đăng ký tư vấn. Vui lòng thử lại sau ít phút!');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section className="py-12 md:py-20 bg-gradient-to-br from-[#0b192e] via-[#132f66] to-[#1B4498] text-white relative overflow-hidden" data-purpose="consultation-section" id="form-dang-ky">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          {/* Lead Copy Left */}
          <div className="lg:col-span-5">
            <ScrollReveal animation="fade-up" delay={60}>
              <span className="text-sky-300 text-xs font-bold uppercase tracking-wider block mb-2">
                — BƯỚC TIẾP THEO LÀ CỦA BẠN
              </span>
              <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight mb-5 sm:mb-6 leading-tight">
                Bạn có câu hỏi.<br />Chúng mình cùng tìm câu trả lời.
              </h2>
              <p className="text-slate-200 text-sm leading-relaxed mb-6 sm:mb-8">
                Để lại thông tin và nội dung bạn quan tâm. SmartEdu x Đại học Nguyễn Trãi sẽ đồng hành cùng bạn trong hành trình tìm hiểu ngành học và tuyển sinh.
              </p>

              <ul className="space-y-3.5 text-xs sm:text-sm text-slate-100 mb-6 sm:mb-8">
                <li className="flex items-center gap-3">
                  <div className="w-5 h-5 rounded-full bg-sky-400/20 flex items-center justify-center shrink-0">
                    <Check className="w-3.5 h-3.5 text-sky-300" />
                  </div>
                  <span>Tìm hiểu ngành học và định hướng nghề nghiệp</span>
                </li>
                <li className="flex items-center gap-3">
                  <div className="w-5 h-5 rounded-full bg-sky-400/20 flex items-center justify-center shrink-0">
                    <Check className="w-3.5 h-3.5 text-sky-300" />
                  </div>
                  <span>Hướng dẫn tra cứu thông tin và hồ sơ xét tuyển sớm</span>
                </li>
                <li className="flex items-center gap-3">
                  <div className="w-5 h-5 rounded-full bg-sky-400/20 flex items-center justify-center shrink-0">
                    <Check className="w-3.5 h-3.5 text-sky-300" />
                  </div>
                  <span>Tư vấn học phí, chính sách học bổng và ký túc xá</span>
                </li>
              </ul>

              <div className="text-xs text-sky-200/90 font-medium">
                Hotline tư vấn tuyển sinh 24/7: <a href="tel:0981924302" className="underline hover:text-white">098.192.4302</a> (Zalo / Call)
              </div>
            </ScrollReveal>
          </div>

          {/* Consultation Form Card */}
          <div className="lg:col-span-7">
            <ScrollReveal animation="fade-up" delay={120}>
              <form
                className="bg-white text-slate-800 p-5 sm:p-8 rounded-2xl sm:rounded-3xl shadow-2xl border border-slate-200/80"
                data-purpose="advising-form"
                onSubmit={handleFormSubmit}
              >
                <h3 className="text-lg sm:text-xl font-bold text-slate-900 mb-1">Đăng ký tư vấn trực tuyến</h3>
                <p className="text-xs text-slate-500 mb-5 sm:mb-6">Các trường có dấu * là thông tin bắt buộc.</p>

                {isSuccess && (
                  <div className="mb-5 p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs sm:text-sm flex items-center gap-3 animate-fade-in">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                    <div>
                      <p className="font-bold">Đăng ký thành công!</p>
                      <p className="text-emerald-700 text-xs">Thông tin của bạn đã được lưu vào hệ thống tuyển sinh. Ban tuyển sinh Đại học Nguyễn Trãi sẽ liên hệ trong vòng 24 giờ.</p>
                    </div>
                  </div>
                )}

                {submitError && (
                  <div className="mb-5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
                    {submitError}
                  </div>
                )}

                {/* Role Selector */}
                <div className="mb-5">
                  <label className="block text-xs font-semibold text-slate-700 mb-2">Bạn là: *</label>
                  <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2 sm:gap-4 text-sm">
                    <label className="inline-flex items-center gap-2 min-h-[40px] cursor-pointer">
                      <input
                        type="radio"
                        name="role"
                        value="student"
                        checked={formRole === 'student'}
                        onChange={(e) => setFormRole(e.target.value)}
                        className="w-4 h-4 accent-[#1B4498] border border-slate-300 shrink-0"
                      />
                      <span className="text-xs sm:text-sm font-medium text-slate-700">Học sinh / Thí sinh</span>
                    </label>
                    <label className="inline-flex items-center gap-2 min-h-[40px] cursor-pointer">
                      <input
                        type="radio"
                        name="role"
                        value="parent"
                        checked={formRole === 'parent'}
                        onChange={(e) => setFormRole(e.target.value)}
                        className="w-4 h-4 accent-[#1B4498] border border-slate-300 shrink-0"
                      />
                      <span className="text-xs sm:text-sm font-medium text-slate-700">Phụ huynh học sinh</span>
                    </label>
                  </div>
                </div>

                {/* Full Name & Phone */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">Họ và tên *</label>
                    <input
                      name="fullName"
                      value={formData.fullName}
                      onChange={handleInputChange}
                      className="w-full min-h-[44px] text-base sm:text-sm rounded-xl border border-slate-300 bg-white focus:outline-none focus:border-[#1B4498] focus:ring-2 focus:ring-[#1B4498]/20 py-2.5 px-3.5 transition-colors"
                      placeholder="Nhập họ và tên"
                      required
                      type="text"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">Số điện thoại *</label>
                    <input
                      name="phone"
                      value={formData.phone}
                      onChange={handleInputChange}
                      className="w-full min-h-[44px] text-base sm:text-sm rounded-xl border border-slate-300 bg-white focus:outline-none focus:border-[#1B4498] focus:ring-2 focus:ring-[#1B4498]/20 py-2.5 px-3.5 transition-colors"
                      placeholder="Nhập số điện thoại"
                      required
                      type="tel"
                    />
                  </div>
                </div>

                {/* Email Address */}
                <div className="mb-4">
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">Địa chỉ email</label>
                  <input
                    name="email"
                    value={formData.email}
                    onChange={handleInputChange}
                    className="w-full min-h-[44px] text-base sm:text-sm rounded-xl border border-slate-300 bg-white focus:outline-none focus:border-[#1B4498] focus:ring-2 focus:ring-[#1B4498]/20 py-2.5 px-3.5 transition-colors"
                    placeholder="Nhập địa chỉ email của bạn"
                    type="email"
                  />
                </div>

                {/* Program (Real Faculties) & Province Dropdowns */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">Khoa đào tạo quan tâm *</label>
                    <select
                      name="khoaId"
                      required
                      value={formData.khoaId}
                      onChange={handleInputChange}
                      className="w-full min-h-[44px] text-base sm:text-sm rounded-xl border border-slate-300 bg-white focus:outline-none focus:border-[#1B4498] focus:ring-2 focus:ring-[#1B4498]/20 py-2.5 px-3.5 text-slate-700 transition-colors"
                    >
                      <option value="">-- Chọn Khoa đào tạo tại NTU --</option>
                      {faculties.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.ten_khoa}{f.ma_khoa ? ` (${f.ma_khoa})` : ''}
                        </option>
                      ))}
                    </select>
                    {formData.khoaId && (() => {
                      const sel = faculties.find((f) => String(f.id) === String(formData.khoaId));
                      if (!sel?.danh_sach_nganh) return null;
                      return (
                        <p className="text-[11px] text-[#1B4498] mt-1 leading-snug">
                          Ngành thuộc khoa: {sel.danh_sach_nganh}
                        </p>
                      );
                    })()}
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">Tỉnh / Thành phố</label>
                    <select
                      name="province"
                      value={formData.province}
                      onChange={handleInputChange}
                      className="w-full min-h-[44px] text-base sm:text-sm rounded-xl border border-slate-300 bg-white focus:outline-none focus:border-[#1B4498] focus:ring-2 focus:ring-[#1B4498]/20 py-2.5 px-3.5 text-slate-700 transition-colors"
                    >
                      <option value="">Chọn nơi bạn sinh sống</option>
                      <option value="Hà Nội">Hà Nội</option>
                      <option value="TP. Hồ Chí Minh">TP. Hồ Chí Minh</option>
                      <option value="Đà Nẵng">Đà Nẵng</option>
                      <option value="Hải Phòng">Hải Phòng</option>
                      <option value="Tỉnh thành khác">Tỉnh thành khác</option>
                    </select>
                  </div>
                </div>

                {/* Question Textarea */}
                <div className="mb-5">
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">Bạn muốn được tư vấn điều gì?</label>
                  <textarea
                    name="question"
                    value={formData.question}
                    onChange={handleInputChange}
                    className="w-full min-h-[88px] text-base sm:text-sm rounded-xl border border-slate-300 bg-white focus:outline-none focus:border-[#1B4498] focus:ring-2 focus:ring-[#1B4498]/20 py-2.5 px-3.5 resize-none transition-colors"
                    placeholder="Chia sẻ câu hỏi hoặc nguyện vọng của bạn..."
                    rows="3"
                  ></textarea>
                </div>

                {/* Privacy Policy Agreement */}
                <div className="mb-6">
                  <label className="inline-flex items-start gap-2.5 cursor-pointer">
                    <input
                      name="agreement"
                      checked={formData.agreement}
                      onChange={handleInputChange}
                      className="w-4 h-4 rounded accent-[#1B4498] border border-slate-300 mt-0.5 shrink-0"
                      required
                      type="checkbox"
                    />
                    <span className="text-xs text-slate-500 leading-normal">
                      Tôi đồng ý để SmartEdu và Đại học Nguyễn Trãi sử dụng thông tin này để cung cấp thông tin liên hệ và tư vấn tuyển sinh theo chính sách quyền riêng tư.
                    </span>
                  </label>
                </div>

                {/* Submit CTA */}
                <button
                  className="human-interactive w-full min-h-[48px] bg-[#1B4498] hover:bg-[#15367A] text-white text-sm font-bold py-3.5 px-6 rounded-xl shadow-lg hover:shadow-blue-900/20 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  type="submit"
                  disabled={isSubmitting}
                >
                  <span>{isSubmitting ? 'Đang gửi đăng ký...' : 'Gửi đăng ký tư vấn'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <p className="text-[11px] text-center text-slate-400 mt-3">
                  Đăng ký tư vấn không thay thế hồ sơ đăng ký xét tuyển chính thức.
                </p>
              </form>
            </ScrollReveal>
          </div>
        </div>
      </div>
    </section>
  );
}
