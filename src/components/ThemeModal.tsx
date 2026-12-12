import React from 'react';
import { X, Palette, Check, Sparkles, Sun, BookOpen } from 'lucide-react';
import { PRESET_THEMES, ThemeSettings } from '../services/theme';

interface ThemeModalProps {
  isOpen: boolean;
  onClose: () => void;
  themeSettings: ThemeSettings;
  onChangeTheme: (next: ThemeSettings) => void;
}

export const ThemeModal: React.FC<ThemeModalProps> = ({
  isOpen,
  onClose,
  themeSettings,
  onChangeTheme
}) => {
  if (!isOpen) return null;

  const activeColor =
    themeSettings.presetId === 'custom'
      ? themeSettings.customHex
      : PRESET_THEMES.find((p) => p.id === themeSettings.presetId)?.hex || themeSettings.customHex;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/40 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white border border-accent-200 rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden">
        {/* Header */}
        <div className="p-4 border-b border-accent-100 bg-linear-to-r from-accent-50 to-accent-100/50 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-accent-600 text-white flex items-center justify-center shadow-xs">
              <Palette className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-stone-900">Tùy Chỉnh Màu Giao Diện</h3>
              <p className="text-[11px] text-accent-700 font-medium">
                Chọn màu sắc yêu thích và nền trang viết dịu mắt
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1 text-stone-400 hover:text-stone-600 rounded-lg hover:bg-stone-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-6 text-xs text-stone-700">
          {/* 1. Bảng màu gợi ý */}
          <div>
            <label className="block text-xs font-bold text-stone-800 mb-2.5">
              1. Chọn nhanh tông màu chủ đạo
            </label>
            <div className="grid grid-cols-4 gap-2.5">
              {PRESET_THEMES.map((preset) => {
                const isSelected = themeSettings.presetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() =>
                      onChangeTheme({
                        ...themeSettings,
                        presetId: preset.id,
                        customHex: preset.hex
                      })
                    }
                    className={`flex flex-col items-center gap-1.5 p-2.5 rounded-xl border transition-all cursor-pointer ${
                      isSelected
                        ? 'border-accent-500 bg-accent-50 shadow-xs ring-2 ring-accent-200'
                        : 'border-stone-200 hover:border-stone-300 hover:bg-stone-50'
                    }`}
                  >
                    <div
                      className="w-7 h-7 rounded-full flex items-center justify-center text-white shadow-xs"
                      style={{ backgroundColor: preset.hex }}
                    >
                      {isSelected && <Check className="w-4 h-4" />}
                    </div>
                    <span className="text-[11px] font-semibold text-stone-800 text-center leading-tight">
                      {preset.name}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Tự chọn màu bất kỳ */}
          <div className="p-3.5 rounded-xl border border-stone-200 bg-stone-50/80 flex items-center justify-between gap-4">
            <div>
              <p className="font-bold text-stone-900">2. Hoặc tự chọn màu bất kỳ bạn thích</p>
              <p className="text-[11px] text-stone-500 mt-0.5">
                Bấm vào ô màu để chọn chính xác sắc độ mong muốn.
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <input
                type="color"
                value={activeColor}
                onChange={(e) =>
                  onChangeTheme({
                    ...themeSettings,
                    presetId: 'custom',
                    customHex: e.target.value
                  })
                }
                className="w-10 h-9 rounded-lg border border-stone-300 cursor-pointer bg-white p-0.5"
                title="Chọn màu tùy thích"
              />
              <input
                type="text"
                value={activeColor.toUpperCase()}
                onChange={(e) => {
                  const val = e.target.value;
                  if (/^#[0-9A-Fa-f]{0,6}$/.test(val)) {
                    onChangeTheme({
                      ...themeSettings,
                      presetId: 'custom',
                      customHex: val
                    });
                  }
                }}
                className="w-20 px-2 py-1.5 text-xs font-mono bg-white border border-stone-200 rounded-lg text-center focus:outline-hidden focus:ring-2 focus:ring-accent-400"
              />
            </div>
          </div>

          {/* 3. Màu nền trang viết */}
          <div>
            <label className="block text-xs font-bold text-stone-800 mb-2">
              3. Nền giấy khung soạn thảo (bảo vệ mắt khi viết lâu)
            </label>
            <div className="grid grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={() => onChangeTheme({ ...themeSettings, surfaceMode: 'light' })}
                className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                  themeSettings.surfaceMode === 'light'
                    ? 'border-accent-500 bg-accent-50/60 ring-1 ring-accent-300'
                    : 'border-stone-200 hover:bg-stone-50'
                }`}
              >
                <div className="flex items-center gap-1.5 font-bold text-stone-900">
                  <Sun className="w-3.5 h-3.5 text-amber-500" />
                  <span>Trắng sáng</span>
                </div>
                <p className="text-[10px] text-stone-500 mt-0.5">Sạch sẽ, rõ nét</p>
              </button>

              <button
                type="button"
                onClick={() => onChangeTheme({ ...themeSettings, surfaceMode: 'warm' })}
                className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                  themeSettings.surfaceMode === 'warm'
                    ? 'border-accent-500 bg-accent-50/60 ring-1 ring-accent-300'
                    : 'border-stone-200 hover:bg-stone-50'
                }`}
              >
                <div className="flex items-center gap-1.5 font-bold text-stone-900">
                  <BookOpen className="w-3.5 h-3.5 text-amber-700" />
                  <span>Giấy kem</span>
                </div>
                <p className="text-[10px] text-stone-500 mt-0.5">Như trang sách in</p>
              </button>

              <button
                type="button"
                onClick={() => onChangeTheme({ ...themeSettings, surfaceMode: 'dark' })}
                className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                  themeSettings.surfaceMode === 'dark'
                    ? 'border-accent-500 bg-accent-50/60 ring-1 ring-accent-300'
                    : 'border-stone-200 hover:bg-stone-50'
                }`}
              >
                <div className="flex items-center gap-1.5 font-bold text-stone-900">
                  <Sparkles className="w-3.5 h-3.5 text-stone-700" />
                  <span>Tối dịu mắt</span>
                </div>
                <p className="text-[10px] text-stone-500 mt-0.5">Viết ban đêm</p>
              </button>
            </div>
          </div>

          {/* Live Preview */}
          <div className="p-3.5 rounded-xl border border-accent-200 bg-accent-50/60 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-1 rounded-lg bg-accent-100 text-accent-800 font-bold text-[11px]">
                Thẻ xem trước
              </span>
              <span className="text-accent-900 font-medium">Màu giao diện đang áp dụng</span>
            </div>
            <span className="px-3 py-1.5 rounded-xl bg-accent-600 text-white font-bold text-[11px] shadow-xs">
              Nút hành động
            </span>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-accent-100 bg-stone-50 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 text-xs font-bold text-white bg-accent-600 hover:bg-accent-700 rounded-xl shadow-xs cursor-pointer"
          >
            Xong, áp dụng ngay
          </button>
        </div>
      </div>
    </div>
  );
};
