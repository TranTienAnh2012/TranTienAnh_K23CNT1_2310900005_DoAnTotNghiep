import React from 'react';
import { Link } from 'react-router-dom';

export default function ExperienceSection() {
  return (
    <section className="py-20 bg-[#0b2046] text-white relative overflow-hidden" data-purpose="learning-experience" id="trai-nghiem">
      <div className="max-w-7xl mx-auto px-4 sm:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          {/* Visual Column */}
          <div className="lg:col-span-6 relative">
            <div className="rounded-2xl overflow-hidden shadow-2xl border border-white/10 relative">
              <img
                alt="Sinh viên làm việc nhóm trong phòng thí nghiệm"
                className="w-full h-[400px] object-cover"
                src="https://lh3.googleusercontent.com/aida-public/AB6AXuCN6TcBH114OMGzARf8DyVkqzf8IZwTq4_-_mA4cgYZhWBx-kCWjpWKYYnrlFV8hCNCQYGQ-qKSZ9u3IZ59jIUebEKIMFrYr5F9Rwr6ovQpH0iq5rCzrxZd4d3c7fB7qD3HVX8k3qT8VOtxZbovxaeWVaOvlbxV8qaNz56cWQdjtSSV1ZMU9bAbngCrwcbKpSrxrsu4LRjmfeWtzh7VuXGYsyKH4edtgxqA-jx1BU5s"
              />
              <div className="absolute -bottom-1 -left-1 bg-white p-6 rounded-tr-2xl shadow-xl max-w-xs text-slate-800">
                <span className="text-[10px] uppercase font-bold text-[#f05a22] tracking-wider">
                  HỌC TỪ NHỮNG ĐIỀU THẬT
                </span>
                <p className="text-sm font-bold mt-1 text-slate-900">
                  Ý tưởng bắt đầu từ một câu hỏi.
                </p>
              </div>
            </div>
          </div>

          {/* Content Column */}
          <div className="lg:col-span-6">
            <span className="text-[#f05a22] text-xs font-bold uppercase tracking-wider block mb-2">
              — TRẢI NGHIỆM HỌC TẬP
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight mb-4 leading-tight">
              Không chỉ nghe giảng.<br />Hãy thử, làm và khám phá.
            </h2>
            <p className="text-slate-300 text-sm leading-relaxed mb-8">
              Đại học là nơi bạn rèn cách suy nghĩ, đặt vấn đề và cùng tác chiến. Khám phá các hình thức học tập và trải nghiệm phong phú của sinh viên Đại học Nguyễn Trãi.
            </p>

            <div className="space-y-6">
              {/* Item 1 */}
              <div className="flex items-start gap-4">
                <span className="text-[#f05a22] font-mono font-bold text-lg pt-0.5">01</span>
                <div>
                  <h4 className="text-base font-bold text-white mb-1">Kết nối kiến thức với thực hành</h4>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Hệ thống phòng lab thông minh, trung tâm đổi mới sáng tạo và xưởng thực hành công nghệ hiện đại.
                  </p>
                </div>
              </div>

              {/* Item 2 */}
              <div className="flex items-start gap-4">
                <span className="text-[#f05a22] font-mono font-bold text-lg pt-0.5">02</span>
                <div>
                  <h4 className="text-base font-bold text-white mb-1">Nuôi dưỡng tinh thần nghiên cứu & Khởi nghiệp</h4>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Khám phá cách đặt câu hỏi, giải quyết bài toán của doanh nghiệp và tham gia các cuộc thi khởi nghiệp sinh viên toàn quốc.
                  </p>
                </div>
              </div>

              {/* Item 3 */}
              <div className="flex items-start gap-4">
                <span className="text-[#f05a22] font-mono font-bold text-lg pt-0.5">03</span>
                <div>
                  <h4 className="text-base font-bold text-white mb-1">Chuẩn bị cho hành trình nghề nghiệp toàn cầu</h4>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Chương trình thực tập có lương (Co-op/Internship) tại các tập đoàn đối tác Nhật Bản, Hàn Quốc và doanh nghiệp công nghệ cao.
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-8 pt-6 border-t border-slate-700/60">
              <Link
                to="/tuyensinh/trai-nghiem"
                className="inline-flex items-center gap-2 text-sm font-bold text-orange-300 hover:text-white transition"
              >
                <span>Xem chi tiết môi trường học tập</span>
                <span>→</span>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

