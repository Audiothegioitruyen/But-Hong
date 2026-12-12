import React, { useState } from 'react';
import {
  X,
  BookOpen,
  Scroll,
  Sparkles,
  Palette,
  Download,
  Save,
  Plus,
  Users,
  CheckCircle2,
  HelpCircle,
  Lightbulb
} from 'lucide-react';

interface UserGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type GuideSection = 'start' | 'bible' | 'editor' | 'export';

export const UserGuideModal: React.FC<UserGuideModalProps> = ({ isOpen, onClose }) => {
  const [activeSection, setActiveSection] = useState<GuideSection>('start');

  if (!isOpen) return null;

  const tabs: { id: GuideSection; label: string; icon: React.ReactNode }[] = [
    { id: 'start', label: '1. Tạo & Lưu truyện', icon: <BookOpen className="w-3.5 h-3.5" /> },
    { id: 'bible', label: '2. Bách khoa bối cảnh', icon: <Scroll className="w-3.5 h-3.5" /> },
    { id: 'editor', label: '3. Viết cùng AI', icon: <Sparkles className="w-3.5 h-3.5" /> },
    { id: 'export', label: '4. Giao diện & Xuất file', icon: <Download className="w-3.5 h-3.5" /> }
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/45 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white border border-accent-200 rounded-2xl shadow-2xl max-w-3xl w-full max-h-[88vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="p-4 border-b border-accent-100 bg-linear-to-r from-accent-50 to-accent-100/50 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-accent-600 text-white flex items-center justify-center shadow-xs">
              <HelpCircle className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-stone-900">
                Hướng Dẫn Sử Dụng Chi Tiết Phần Mềm
              </h3>
              <p className="text-[11px] text-accent-700">
                Quy trình sáng tác tiểu thuyết chuẩn xác, không lo AI quên tình tiết hay nhầm xưng hô
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-stone-400 hover:text-stone-700 rounded-lg hover:bg-stone-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Section Tabs */}
        <div className="px-4 pt-3 pb-2 border-b border-stone-100 bg-stone-50/70 flex flex-wrap gap-1.5 shrink-0">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveSection(tab.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                activeSection === tab.id
                  ? 'bg-accent-600 text-white shadow-xs'
                  : 'bg-white text-stone-600 border border-stone-200 hover:border-accent-300 hover:text-accent-700'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          ))}
        </div>

        {/* Body Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5 text-xs text-stone-700 leading-relaxed">
          {activeSection === 'start' && (
            <>
              <div className="p-4 rounded-2xl bg-accent-50/60 border border-accent-100 space-y-1.5">
                <h4 className="font-bold text-sm text-accent-950 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-accent-600" />
                  Tổng quan luồng làm việc 4 bước
                </h4>
                <p className="text-stone-700">
                  <strong>Bước 1:</strong> Tạo bộ truyện mới &rarr; <strong>Bước 2:</strong> Khai báo nhân vật, xưng hô và cốt truyện ở bảng bên phải &rarr; <strong>Bước 3:</strong> Soạn thảo hoặc bấm nút AI viết tiếp / viết lại ở khung giữa &rarr; <strong>Bước 4:</strong> Lưu tác phẩm và xuất ra file Word / TXT.
                </p>
              </div>

              <div className="space-y-3">
                <div className="p-4 rounded-xl border border-stone-200 space-y-2">
                  <h5 className="font-bold text-stone-900 text-sm flex items-center gap-2">
                    <Plus className="w-4 h-4 text-accent-600" />
                    Tạo truyện mới & Quản lý Tủ truyện
                  </h5>
                  <ul className="space-y-1.5 list-disc pl-5 text-stone-600">
                    <li>
                      Bấm nút <strong>"Truyện mới"</strong> ở cột bên trái, điền Tên truyện, Thể loại (VD: Trinh thám, Ngôn tình, Tiên hiệp...) và Giọng văn chủ đạo.
                    </li>
                    <li>
                      Mọi bộ truyện của bạn đều nằm trong mục <strong>"Tủ truyện đã lưu"</strong>. Bạn có thể tạo nhiều bộ truyện cùng lúc và bấm chọn tên truyện bất cứ lúc nào (kể cả ngày hôm sau mở lại) để viết tiếp đúng chương đang dang dở.
                    </li>
                    <li>
                      Nếu tủ truyện dài, hãy dùng ô <strong>"Tìm tên truyện đã lưu..."</strong> để lọc nhanh theo tên hoặc thể loại.
                    </li>
                  </ul>
                </div>

                <div className="p-4 rounded-xl border border-stone-200 space-y-2">
                  <h5 className="font-bold text-stone-900 text-sm flex items-center gap-2">
                    <Save className="w-4 h-4 text-accent-600" />
                    Lưu dữ liệu & Tự động lưu (Auto-save)
                  </h5>
                  <ul className="space-y-1.5 list-disc pl-5 text-stone-600">
                    <li>
                      Bấm nút <strong>"Lưu truyện này"</strong> (ở cột trái) hoặc nút <strong>"Lưu"</strong> trên thanh công cụ để đồng bộ ngay toàn bộ chương và bối cảnh lên tài khoản Google của bạn.
                    </li>
                    <li>
                      Ngoài ra, hệ thống <strong>tự động lưu mỗi 30 giây</strong> khi bạn có chỉnh sửa mới, giúp hạn chế tối đa mất dữ liệu.
                    </li>
                    <li>
                      Trong mục <strong>"Các Chương"</strong>, bấm <strong>"Thêm chương"</strong> để chia truyện thành nhiều chương mạch lạc, dễ quản lý và đếm tổng số từ.
                    </li>
                  </ul>
                </div>
              </div>
            </>
          )}

          {activeSection === 'bible' && (
            <>
              <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-1.5">
                <h4 className="font-bold text-sm text-amber-900 flex items-center gap-1.5">
                  <Lightbulb className="w-4 h-4 text-amber-600" />
                  Tại sao phải điền Bách Khoa Toàn Thư Bối Cảnh?
                </h4>
                <p className="text-amber-950/80">
                  AI thông thường hay bị quên tình tiết cũ, lặp lại mô-típ và đảo lộn cách xưng hô (lúc gọi "anh - em", lúc lại thành "hắn - cô ta"). Mọi thông tin bạn nhập ở cột bên phải sẽ tự động đính kèm vào hệ thống mỗi khi gọi AI để khóa cứng mạch truyện.
                </p>
              </div>

              <div className="space-y-3">
                <div className="p-4 rounded-xl border border-stone-200 space-y-2">
                  <h5 className="font-bold text-stone-900 text-sm">1. Tab "Thông tin"</h5>
                  <p className="text-stone-600">
                    Cập nhật <strong>Tên truyện</strong>, <strong>Thể loại</strong>, <strong>Giọng văn</strong> (VD: hài hước, u tối, nhẹ nhàng, cổ phong...) và <strong>Tóm tắt cốt truyện tổng quan</strong> để AI giữ đúng phong cách văn chương xuyên suốt tác phẩm.
                  </p>
                </div>

                <div className="p-4 rounded-xl border border-stone-200 space-y-2">
                  <h5 className="font-bold text-stone-900 text-sm flex items-center gap-1.5">
                    <Users className="w-4 h-4 text-accent-600" />
                    2. Tab "Nhân vật" (Khóa xưng hô)
                  </h5>
                  <ul className="space-y-1.5 list-disc pl-5 text-stone-600">
                    <li>
                      Bấm <strong>"+ Thêm nhân vật"</strong> để khai báo từng nhân vật xuất hiện trong truyện.
                    </li>
                    <li>
                      <strong>Đại từ xưng hô quy chuẩn:</strong> Ghi rõ cặp xưng hô của nhân vật với từng người (VD: <em>"Anh - Em (với Lan) | Tôi - Cậu (với bạn thân)"</em>). Đây là dữ liệu quan trọng nhất để AI không viết sai vai vế.
                    </li>
                    <li>
                      Điền thêm <strong>Tính cách</strong>, <strong>Vai trò</strong>, <strong>Mối quan hệ</strong> và <strong>Ghi chú bí mật</strong> (nếu có).
                    </li>
                  </ul>
                </div>

                <div className="p-4 rounded-xl border border-stone-200 space-y-2">
                  <h5 className="font-bold text-stone-900 text-sm">3. Tab "Cốt truyện" (Plot / Lore)</h5>
                  <ul className="space-y-1.5 list-disc pl-5 text-stone-600">
                    <li>
                      <strong>Tóm tắt diễn biến đã qua:</strong> Sau khi viết xong mỗi 1–2 chương, hãy tóm tắt ngắn các sự kiện vừa xảy ra vào đây để AI luôn nhớ.
                    </li>
                    <li>
                      <strong>Mục tiêu chương / hồi hiện tại:</strong> Mô tả đích đến của cảnh bạn sắp viết (VD: <em>"Hai nhân vật đối chất tại quán cà phê và phát hiện hiểu lầm"</em>).
                    </li>
                    <li>
                      <strong>Sự kiện đã giải quyết:</strong> Ghi các nút thắt đã xử lý xong để AI không lặp lại tình huống cũ.
                    </li>
                    <li>
                      <strong>Quy tắc thế giới:</strong> Bối cảnh địa lý, luật lệ xã hội, hệ thống phép thuật hoặc niên đại.
                    </li>
                  </ul>
                </div>

                <div className="p-4 rounded-xl border border-stone-200 space-y-1">
                  <h5 className="font-bold text-stone-900 text-sm">4. Tab "Xem Prompt"</h5>
                  <p className="text-stone-600">
                    Cho phép bạn xem chính xác toàn bộ bản chỉ dẫn ngữ cảnh mà phần mềm sẽ gửi cho AI trước khi viết, giúp kiểm tra xem thông tin đã đầy đủ chưa.
                  </p>
                </div>
              </div>
            </>
          )}

          {activeSection === 'editor' && (
            <div className="space-y-3">
              <div className="p-4 rounded-xl border border-stone-200 space-y-2">
                <h5 className="font-bold text-stone-900 text-sm flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-accent-600" />
                  Các công cụ AI trên thanh soạn thảo
                </h5>
                <ul className="space-y-2 list-disc pl-5 text-stone-600">
                  <li>
                    <strong>Viết tiếp:</strong> Đặt nội dung mở đầu (hoặc đoạn đang viết dở) vào khung soạn thảo rồi bấm <strong>"Viết tiếp"</strong>. AI sẽ đọc mạch văn hiện tại cùng Story Bible để viết nối tiếp tự nhiên, hạn chế lặp từ sáo rỗng.
                  </li>
                  <li>
                    <strong>Viết lại đoạn này:</strong> Dùng chuột <strong>bôi đen</strong> một đoạn văn bản bạn muốn trau chuốt lại, sau đó bấm <strong>"Viết lại đoạn này"</strong>. AI sẽ viết lại đoạn đó hay hơn, giàu hình ảnh hơn mà vẫn giữ đúng nội dung gốc.
                  </li>
                  <li>
                    <strong>Gợi ý cốt truyện:</strong> Khi bị bí ý tưởng, bấm nút này để AI đề xuất 3 hướng diễn biến hợp lý tiếp theo dựa trên cốt truyện hiện tại.
                  </li>
                </ul>
              </div>

              <div className="p-4 rounded-xl border border-stone-200 space-y-2">
                <h5 className="font-bold text-stone-900 text-sm">
                  Tùy chỉnh Độ dài & Ý đồ phân đoạn
                </h5>
                <ul className="space-y-1.5 list-disc pl-5 text-stone-600">
                  <li>
                    Chọn độ dài đoạn AI sinh ra: <strong>Ngắn</strong> (~150–250 từ), <strong>Vừa</strong> (~350–500 từ), hoặc <strong>Dài</strong> (~700–900 từ).
                  </li>
                  <li>
                    Bấm <strong>"Ý đồ phân đoạn"</strong> để mở ô nhập chỉ đạo riêng cho lần viết sắp tới (VD: <em>"Tập trung miêu tả tâm lý lo âu, thêm đối thoại ngắn"</em>).
                  </li>
                </ul>
              </div>

              <div className="p-4 rounded-xl border border-stone-200 space-y-2">
                <h5 className="font-bold text-stone-900 text-sm">
                  Kiểm duyệt & Chỉnh sửa văn bản AI
                </h5>
                <ul className="space-y-1.5 list-disc pl-5 text-stone-600">
                  <li>
                    Khi AI viết xong, kết quả sẽ hiện ở khung xem trước màu nổi bật để bạn đọc thử trước khi chèn.
                  </li>
                  <li>
                    Bấm <strong>"Chấp nhận & Chèn"</strong> để đưa vào bản thảo, hoặc <strong>"Viết lại phương án khác"</strong> nếu chưa ưng ý, hoặc bấm <strong>"Bỏ qua"</strong> để hủy.
                  </li>
                  <li>
                    Bạn có thể chỉnh sửa trực tiếp từng câu chữ trong khung soạn thảo bất cứ lúc nào và bật biểu tượng phóng to góc phải để vào <strong>Chế độ Tập trung</strong>.
                  </li>
                </ul>
              </div>
            </div>
          )}

          {activeSection === 'export' && (
            <div className="space-y-3">
              <div className="p-4 rounded-xl border border-stone-200 space-y-2">
                <h5 className="font-bold text-stone-900 text-sm flex items-center gap-1.5">
                  <Palette className="w-4 h-4 text-accent-600" />
                  Đổi màu giao diện & Nền giấy đọc
                </h5>
                <ul className="space-y-1.5 list-disc pl-5 text-stone-600">
                  <li>
                    Bấm nút <strong>"Màu"</strong> ở góc trên hoặc <strong>"Đổi màu"</strong> ở cuối thanh bên trái để mở bảng tùy chỉnh giao diện.
                  </li>
                  <li>
                    Chọn nhanh 8 bảng màu gợi ý (Hồng Pastel, Xanh Dương, Xanh Ngọc, Tím, Cam...) hoặc bấm vào ô chọn màu tự do để phối bất kỳ mã màu nào bạn thích.
                  </li>
                  <li>
                    Chọn nền giấy khung soạn thảo: <strong>Sáng tinh khiết</strong>, <strong>Giấy vàng ấm</strong> (giảm mỏi mắt khi viết lâu), hoặc <strong>Ban đêm</strong>.
                  </li>
                </ul>
              </div>

              <div className="p-4 rounded-xl border border-stone-200 space-y-2">
                <h5 className="font-bold text-stone-900 text-sm flex items-center gap-1.5">
                  <Download className="w-4 h-4 text-accent-600" />
                  Xuất bản truyện ra file (.txt / .doc)
                </h5>
                <ul className="space-y-1.5 list-disc pl-5 text-stone-600">
                  <li>
                    Bấm nút <strong>"Xuất file"</strong> ở góc dưới cột bên trái.
                  </li>
                  <li>
                    Chọn phạm vi xuất: <strong>Chỉ chương đang mở</strong> hoặc <strong>Toàn bộ tác phẩm (tất cả các chương)</strong>.
                  </li>
                  <li>
                    Chọn định dạng tải về: <strong>File Văn bản (.txt)</strong> gọn nhẹ hoặc <strong>Microsoft Word (.doc)</strong> có sẵn định dạng tiêu đề đẹp mắt để in ấn hay chỉnh sửa tiếp.
                  </li>
                </ul>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-stone-100 bg-stone-50 flex items-center justify-between shrink-0">
          <p className="text-[11px] text-stone-500">
            Mẹo: Nhớ cập nhật mục Tóm tắt cốt truyện sau mỗi vài chương để AI viết mượt và nhất quán nhất.
          </p>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 text-xs font-bold text-white bg-accent-600 hover:bg-accent-700 rounded-xl shadow-xs cursor-pointer"
          >
            Đã hiểu, bắt đầu viết
          </button>
        </div>
      </div>
    </div>
  );
};
