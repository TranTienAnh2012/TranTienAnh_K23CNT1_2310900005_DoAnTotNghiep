import React, { useState } from 'react';
import { ArrowRight, Check, CheckCircle2 } from 'lucide-react';

export default function ConsultationFormSection() {
  const [formRole, setFormRole] = useState('student');
  const [formData, setFormData] = useState({
    fullName: '',
    phone: '',
    email: '',
    major: '',
    province: '',
    question: '',
    agreement: true
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
  };

  const handleFormSubmit = (e) => {
    e.preventDefault();
    if (!formData.fullName || !formData.phone || !formData.agreement) {
      alert('Vui lòng điền đầy đủ họ tên, số điện thoại và đồng ý điều khoản.');
      return;
    }
    setIsSubmitting(true);
    setTimeout(() => {
      setIsSubmitting(false);
      setIsSuccess(true);
      setTimeout(() => {
        setIsSuccess(false);
        setFormData({
          fullName: '',
          phone: '',
          email: '',
          major: '',
          province: '',
          question: '',
          agreement: true
        });
      }, 5000);
    }, 800);
  };

  return (
    <section className="py-20 bg-[#0b2046] text-white relative" data-purpose="consultation-section" id="form-dang-ky">
      <div className="max-w-7xl mx-auto px-4 sm:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          {/* Lead Copy Left */}
          <div className="lg:col-span-5">
            <span className="text-[#f05a22] text-xs font-bold uppercase tracking-wider block mb-2">
              — BƯỚC TIẾP THEO LÀ CỦA BẠN
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight mb-6 leading-tight">
              Bạn có câu hỏi.<br />Chúng mình cùng tìm câu trả lời.
            </h2>
            <p className="text-slate-300 text-sm leading-relaxed mb-8">
              Để lại thông tin và nội dung bạn quan tâm. SmartEdu x Đại học Nguyễn Trãi sẽ đồng hành cùng bạn trong hành trình tìm hiểu ngành học và tuyển sinh.
            </p>

            <ul className="space-y-4 text-xs sm:text-sm text-slate-200 mb-8">
              <li className="flex items-center gap-3">
                <div className="w-5 h-5 rounded-full bg-[#f05a22]/20 flex items-center justify-center shrink-0">
                  <Check className="w-3.5 h-3.5 text-[#f05a22]" />
                </div>
                <span>Tìm hiểu ngành học và định hướng nghề nghiệp</span>
              </li>
              <li className="flex items-center gap-3">
                <div className="w-5 h-5 rounded-full bg-[#f05a22]/20 flex items-center justify-center shrink-0">
                  <Check className="w-3.5 h-3.5 text-[#f05a22]" />
                </div>
                <span>Hướng dẫn tra cứu thông tin và hồ sơ xét tuyển sớm</span>
              </li>
              <li className="flex items-center gap-3">
                <div className="w-5 h-5 rounded-full bg-[#f05a22]/20 flex items-center justify-center shrink-0">
                  <Check className="w-3.5 h-3.5 text-[#f05a22]" />
                </div>
                <span>Tư vấn học phí, chính sách học bổng và ký túc xá</span>
              </li>
            </ul>

            <div className="text-[11px] text-slate-400">
              Hotline tư vấn tuyển sinh 24/7: 098.192.4302 (Zalo / Call)
            </div>
          </div>

          {/* Consultation Form Card */}
          <div className="lg:col-span-7">
            <form
              className="bg-white text-slate-800 p-8 sm:p-10 rounded-2xl shadow-2xl border border-slate-100"
              data-purpose="advising-form"
              onSubmit={handleFormSubmit}
            >
              <h3 className="text-xl font-bold text-slate-900 mb-1">Đăng ký tư vấn trực tuyến</h3>
              <p className="text-xs text-slate-500 mb-6">Các trường có dấu * là thông tin bắt buộc.</p>

              {isSuccess && (
                <div className="mb-6 p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs sm:text-sm flex items-center gap-3 animate-in fade-in">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                  <div>
                    <p className="font-bold">Đăng ký thành công!</p>
                    <p className="text-emerald-700 text-xs">Ban tuyển sinh Đại học Nguyễn Trãi sẽ liên hệ với bạn trong vòng 24 giờ.</p>
                  </div>
                </div>
              )}

              {/* Role Selector */}
              <div className="mb-5">
                <label className="block text-xs font-semibold text-slate-700 mb-2">Bạn là: *</label>
                <div className="flex items-center space-x-6 text-sm">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="role"
                      value="student"
                      checked={formRole === 'student'}
                      onChange={(e) => setFormRole(e.target.value)}
                      className="text-[#f05a22] focus:ring-[#f05a22] border-slate-300"
                    />
                    <span className="text-xs font-medium text-slate-700">Học sinh / Thí sinh</span>
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="role"
                      value="parent"
                      checked={formRole === 'parent'}
                      onChange={(e) => setFormRole(e.target.value)}
                      className="text-[#f05a22] focus:ring-[#f05a22] border-slate-300"
                    />
                    <span className="text-xs font-medium text-slate-700">Phụ huynh học sinh</span>
                  </label>
                </div>
              </div>

              {/* Full Name & Phone */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Họ và tên *</label>
                  <input
                    name="fullName"
                    value={formData.fullName}
                    onChange={handleInputChange}
                    className="w-full text-xs rounded-lg border-slate-300 focus:border-[#f05a22] focus:ring-[#f05a22] py-2.5 px-3"
                    placeholder="Nhập họ và tên"
                    required
                    type="text"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Số điện thoại *</label>
                  <input
                    name="phone"
                    value={formData.phone}
                    onChange={handleInputChange}
                    className="w-full text-xs rounded-lg border-slate-300 focus:border-[#f05a22] focus:ring-[#f05a22] py-2.5 px-3"
                    placeholder="Nhập số điện thoại"
                    required
                    type="tel"
                  />
                </div>
              </div>

              {/* Email Address */}
              <div className="mb-4">
                <label className="block text-xs font-semibold text-slate-700 mb-1">Địa chỉ email</label>
                <input
                  name="email"
                  value={formData.email}
                  onChange={handleInputChange}
                  className="w-full text-xs rounded-lg border-slate-300 focus:border-[#f05a22] focus:ring-[#f05a22] py-2.5 px-3"
                  placeholder="Nhập địa chỉ email của bạn"
                  type="email"
                />
              </div>

              {/* Program & Province Dropdowns */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Lĩnh vực quan tâm *</label>
                  <select
                    name="major"
                    value={formData.major}
                    onChange={handleInputChange}
                    className="w-full text-xs rounded-lg border-slate-300 focus:border-[#f05a22] focus:ring-[#f05a22] py-2.5 px-3 text-slate-600"
                  >
                    <option value="">Chọn lĩnh vực quan tâm</option>
                    <option value="cntt">Công nghệ &amp; Máy tính</option>
                    <option value="kythuat">Kỹ thuật &amp; Công nghệ</option>
                    <option value="suckhoe">Khối ngành Sức khỏe</option>
                    <option value="kinhte">Kinh tế &amp; Kinh doanh</option>
                    <option value="ngonngu">Ngôn ngữ &amp; Xã hội</option>
                    <option value="dulich">Du lịch &amp; Khách sạn</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Tỉnh / Thành phố</label>
                  <select
                    name="province"
                    value={formData.province}
                    onChange={handleInputChange}
                    className="w-full text-xs rounded-lg border-slate-300 focus:border-[#f05a22] focus:ring-[#f05a22] py-2.5 px-3 text-slate-600"
                  >
                    <option value="">Chọn nơi bạn sinh sống</option>
                    <option value="hanoi">Hà Nội</option>
                    <option value="hcm">TP. Hồ Chí Minh</option>
                    <option value="danang">Đà Nẵng</option>
                    <option value="haiphong">Hải Phòng</option>
                    <option value="other">Tỉnh thành khác</option>
                  </select>
                </div>
              </div>

              {/* Question Textarea */}
              <div className="mb-5">
                <label className="block text-xs font-semibold text-slate-700 mb-1">Bạn muốn được tư vấn điều gì?</label>
                <textarea
                  name="question"
                  value={formData.question}
                  onChange={handleInputChange}
                  className="w-full text-xs rounded-lg border-slate-300 focus:border-[#f05a22] focus:ring-[#f05a22] py-2 px-3 resize-none"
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
                    className="rounded text-[#f05a22] focus:ring-[#f05a22] border-slate-300 mt-0.5"
                    required
                    type="checkbox"
                  />
                  <span className="text-[11px] text-slate-500 leading-normal">
                    Tôi đồng ý để SmartEdu và Đại học Nguyễn Trãi sử dụng thông tin này để cung cấp thông tin liên hệ và tư vấn tuyển sinh theo chính sách quyền riêng tư.
                  </span>
                </label>
              </div>

              {/* Submit CTA */}
              <button
                className="w-full bg-[#f05a22] hover:bg-[#d94b17] text-white text-sm font-bold py-3.5 px-6 rounded-lg shadow-lg hover:shadow-orange-500/25 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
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
          </div>
        </div>
      </div>
    </section>
  );
}

