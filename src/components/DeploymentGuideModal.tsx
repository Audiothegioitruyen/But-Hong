import React, { useState } from 'react';
import { X, Rocket, Copy, Check, Terminal, ExternalLink, ShieldCheck, Flame } from 'lucide-react';

interface DeploymentGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
  onNotify: (message: string, type?: 'success' | 'warning' | 'error') => void;
}

export const DeploymentGuideModal: React.FC<DeploymentGuideModalProps> = ({
  isOpen,
  onClose,
  onNotify
}) => {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleCopy = (key: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    onNotify('Đã sao chép vào bộ nhớ tạm!', 'success');
    setTimeout(() => setCopiedKey(null), 2500);
  };

  const vercelJsonSnippet = `{
  "rewrites": [
    {
      "source": "/api/(.*)",
      "destination": "/api/$1"
    },
    {
      "source": "/(.*)",
      "destination": "/index.html"
    }
  ]
}`;

  const envSnippet = `GEMINI_API_KEY="AIzaSy..."`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/40 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white border border-accent-200 rounded-2xl shadow-2xl max-w-2xl w-full max-h-[88vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="p-4 border-b border-accent-100 bg-linear-to-r from-accent-50 to-accent-100/50 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-accent-600 text-white flex items-center justify-center">
              <Rocket className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-stone-900">
                Hướng Dẫn Triển Khai Lên Vercel (Deployment Guide)
              </h3>
              <p className="text-[11px] text-accent-700">
                Đưa ứng dụng Viết Truyện AI của bạn lên mạng miễn phí chỉ trong 5 phút
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-stone-400 hover:text-stone-600 rounded-lg hover:bg-stone-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5 text-xs text-stone-700 leading-relaxed">
          {/* CÁCH NHANH NHẤT: CHIA SẺ TRỰC TIẾP */}
          <div className="p-4 bg-accent-50/70 border border-accent-200 rounded-xl space-y-2">
            <div className="flex items-center gap-2 font-bold text-accent-950 text-sm">
              <Flame className="w-4 h-4 text-accent-600" />
              <span>Cách Nhanh Nhất: Chia Sẻ Link Dùng Chung Ngay</span>
            </div>
            <p className="text-stone-700">
              Ứng dụng đã tích hợp sẵn máy chủ AI và cơ sở dữ liệu tách biệt theo từng tài khoản Google. Bạn chỉ cần bấm nút <strong>Share (Chia sẻ)</strong> hoặc <strong>Deploy</strong> ở góc trên bên phải trình chỉnh sửa để cấp quyền truy cập, sau đó gửi đường link ứng dụng cho mọi người cùng vào đăng nhập Google và viết truyện.
            </p>
          </div>

          {/* CÀI ĐẶT THÀNH APP ĐIỆN THOẠI (PWA) */}
          <div className="p-4 bg-stone-50 border border-stone-200 rounded-xl space-y-2">
            <div className="flex items-center gap-2 font-bold text-stone-900 text-sm">
              <ShieldCheck className="w-4 h-4 text-accent-600" />
              <span>Biến Thành App Trên Điện Thoại (iPhone &amp; Android)</span>
            </div>
            <p className="text-stone-600">
              Ứng dụng đã hỗ trợ chuẩn <strong>PWA (cài trực tiếp ra màn hình chính)</strong> mà không cần đưa lên App Store hay CH Play:
            </p>
            <ul className="list-disc list-inside space-y-1 text-stone-600">
              <li>
                <strong>Trên Android (Chrome):</strong> Mở link ứng dụng &rarr; bấm nút <strong>Cài đặt thành App trên điện thoại</strong> (hoặc dấu 3 chấm &rarr; <em>Cài đặt ứng dụng</em>).
              </li>
              <li>
                <strong>Trên iPhone/iPad (Safari):</strong> Mở link bằng Safari &rarr; bấm <strong>Chia sẻ</strong> &rarr; <strong>Thêm vào MH chính</strong> (Add to Home Screen).
              </li>
            </ul>
          </div>

          {/* BƯỚC 1: Đẩy mã nguồn lên GitHub */}
          <div className="p-4 bg-stone-50 border border-stone-200 rounded-xl space-y-2">
            <div className="flex items-center gap-2 font-bold text-stone-900 text-sm">
              <span className="w-5 h-5 rounded-full bg-accent-600 text-white flex items-center justify-center text-[10px]">
                1
              </span>
              <span>Đẩy Mã Nguồn Lên GitHub (Nếu muốn tự host trên Vercel)</span>
            </div>
            <p className="text-stone-600">
              Khởi tạo git repository trên máy của bạn và đẩy toàn bộ mã nguồn lên GitHub:
            </p>
            <div className="p-2.5 bg-stone-900 text-stone-100 font-mono text-[11px] rounded-lg flex items-center justify-between">
              <code>git init && git add . && git commit -m "feat: AI Story Writer" && git push</code>
              <button
                type="button"
                onClick={() =>
                  handleCopy('git', 'git init && git add . && git commit -m "feat: AI Story Writer"')
                }
                className="text-stone-400 hover:text-accent-300 ml-2"
              >
                {copiedKey === 'git' ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* BƯỚC 2: Import vào Vercel */}
          <div className="p-4 bg-stone-50 border border-stone-200 rounded-xl space-y-2">
            <div className="flex items-center gap-2 font-bold text-stone-900 text-sm">
              <span className="w-5 h-5 rounded-full bg-accent-600 text-white flex items-center justify-center text-[10px]">
                2
              </span>
              <span>Import Dự Án Vào Vercel</span>
            </div>
            <ol className="list-decimal list-inside space-y-1 text-stone-600">
              <li>Truy cập <a href="https://vercel.com" target="_blank" rel="noreferrer" className="text-accent-600 font-semibold underline">vercel.com</a> và đăng nhập bằng tài khoản GitHub.</li>
              <li>Chọn <strong>Add New Project</strong> &rarr; Chọn Repository vừa đẩy lên.</li>
              <li>Tại mục <strong>Framework Preset</strong>, chọn <strong>Vite</strong>.</li>
            </ol>
          </div>

          {/* BƯỚC 3: Cấu hình Biến môi trường */}
          <div className="p-4 bg-accent-50/60 border border-accent-200 rounded-xl space-y-2">
            <div className="flex items-center gap-2 font-bold text-accent-950 text-sm">
              <span className="w-5 h-5 rounded-full bg-accent-600 text-white flex items-center justify-center text-[10px]">
                3
              </span>
              <span>Thêm Biến Môi Trường (Environment Variables)</span>
            </div>
            <p className="text-stone-600">
              Trong phần <strong>Environment Variables</strong> trên trang cấu hình Vercel, hãy thêm khóa API của Gemini:
            </p>
            <div className="p-2.5 bg-stone-900 text-accent-200 font-mono text-[11px] rounded-lg flex items-center justify-between">
              <code>GEMINI_API_KEY = "YOUR_GOOGLE_AI_STUDIO_API_KEY"</code>
              <button
                type="button"
                onClick={() => handleCopy('env', envSnippet)}
                className="text-stone-400 hover:text-accent-300 ml-2"
              >
                {copiedKey === 'env' ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
              </button>
            </div>
            <p className="text-[11px] text-accent-800">
              * Khóa API hoàn toàn nằm an toàn tại Serverless Function phía backend của Vercel (<code className="font-mono">/api/generate</code>), không bao giờ bị lộ ra trình duyệt người dùng.
            </p>
          </div>

          {/* BƯỚC 4: Cấp quyền tên miền cho Google Sign-In */}
          <div className="p-4 bg-stone-50 border border-stone-200 rounded-xl space-y-2">
            <div className="flex items-center gap-2 font-bold text-stone-900 text-sm">
              <span className="w-5 h-5 rounded-full bg-accent-600 text-white flex items-center justify-center text-[10px]">
                4
              </span>
              <span>Cấp Quyền Tên Miền Mới Cho Đăng Nhập Google</span>
            </div>
            <p className="text-stone-600">
              Nếu bạn chạy trên tên miền Vercel mới, hãy cho phép tên miền đó đăng nhập Google:
            </p>
            <ul className="list-disc list-inside space-y-1 text-stone-600">
              <li>Mở <a href="https://console.firebase.google.com" target="_blank" rel="noreferrer" className="text-accent-600 underline">Firebase Console</a> &rarr; chọn dự án của bạn &rarr; <strong>Authentication</strong> &rarr; <strong>Settings</strong> &rarr; <strong>Authorized Domains</strong>.</li>
              <li>Thêm domain Vercel của bạn (ví dụ: <code className="bg-stone-200 px-1 rounded-sm">my-novel.vercel.app</code>) vào danh sách.</li>
              <li>Sau đó tất cả người dùng truy cập domain mới đều có thể đăng nhập Google và lưu trữ dữ liệu riêng.</li>
            </ul>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-accent-100 bg-stone-50 flex items-center justify-between">
          <span className="text-[11px] text-stone-500">
            Dự án đã có sẵn tập tin <code className="font-mono text-accent-700">vercel.json</code> và <code className="font-mono text-accent-700">api/generate.ts</code>.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 font-bold text-white bg-accent-600 hover:bg-accent-700 rounded-xl shadow-xs cursor-pointer"
          >
            Đã hiểu, sẵn sàng!
          </button>
        </div>
      </div>
    </div>
  );
};
