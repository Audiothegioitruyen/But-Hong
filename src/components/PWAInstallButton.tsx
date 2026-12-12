import React, { useState } from 'react';
import { Smartphone, Download, Share, MoreVertical, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'compact' | 'banner';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'compact' }) => {
  const { isInstallable, isInstalled, isIOS, isAndroid, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  // Hiển thị nút khi trình duyệt hỗ trợ cài trực tiếp, hoặc trên thiết bị iOS / Android
  if (!isInstallable && !isIOS && !isAndroid) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (!accepted && (isIOS || isAndroid)) {
        setShowGuide(true);
      }
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      {variant === 'banner' ? (
        <button
          type="button"
          onClick={handleClick}
          className="w-full py-2.5 px-3 rounded-xl bg-accent-50 hover:bg-accent-100 border border-accent-200 text-accent-800 text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-2"
        >
          <Smartphone className="w-4 h-4 text-accent-600 shrink-0" />
          <span>Cài đặt thành App trên điện thoại</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={handleClick}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-accent-700 bg-white hover:bg-accent-50 border border-accent-200 rounded-xl transition-colors cursor-pointer"
          title="Cài đặt lên màn hình chính điện thoại"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Cài app</span>
        </button>
      )}

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/50 backdrop-blur-xs p-4"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-white border border-accent-200 p-5 shadow-2xl space-y-4 text-left"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-accent-600 text-white flex items-center justify-center">
                  <Smartphone className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-bold text-stone-900">
                  Cài lên màn hình chính
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="p-1 text-stone-400 hover:text-stone-700 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <div className="space-y-2.5 text-xs text-stone-700 leading-relaxed">
                <p className="text-stone-600">
                  Trên <strong>iPhone / iPad</strong>, hãy mở trang này bằng trình duyệt{' '}
                  <strong>Safari</strong> rồi làm theo 3 bước:
                </p>
                <ol className="space-y-2 bg-accent-50/60 border border-accent-100 rounded-xl p-3 list-decimal list-inside">
                  <li>
                    Chạm nút <strong>Chia sẻ</strong>{' '}
                    <Share className="inline w-3.5 h-3.5 text-accent-600 -mt-0.5" /> ở thanh công
                    cụ dưới cùng của Safari.
                  </li>
                  <li>
                    Cuộn xuống chọn <strong>Thêm vào MH chính</strong> (Add to Home Screen).
                  </li>
                  <li>
                    Nhấn <strong>Thêm</strong> ở góc trên bên phải để có biểu tượng app riêng.
                  </li>
                </ol>
              </div>
            ) : (
              <div className="space-y-2.5 text-xs text-stone-700 leading-relaxed">
                <p className="text-stone-600">
                  Trên <strong>Android</strong>, hãy mở trang này bằng trình duyệt{' '}
                  <strong>Chrome</strong> hoặc <strong>Edge</strong> rồi làm theo:
                </p>
                <ol className="space-y-2 bg-accent-50/60 border border-accent-100 rounded-xl p-3 list-decimal list-inside">
                  <li>
                    Chạm biểu tượng <strong>3 chấm</strong>{' '}
                    <MoreVertical className="inline w-3.5 h-3.5 text-accent-600 -mt-0.5" /> ở góc
                    trên bên phải trình duyệt.
                  </li>
                  <li>
                    Chọn <strong>Cài đặt ứng dụng</strong> hoặc{' '}
                    <strong>Thêm vào màn hình chính</strong>.
                  </li>
                  <li>
                    Nhấn <strong>Cài đặt</strong> để mở ứng dụng toàn màn hình như app thật.
                  </li>
                </ol>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full py-2.5 rounded-xl bg-accent-600 hover:bg-accent-700 text-white text-xs font-bold cursor-pointer"
            >
              Đã hiểu
            </button>
          </div>
        </div>
      )}
    </>
  );
};
