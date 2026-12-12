import React, { useState } from 'react';
import { X, Download, FileText, FileCode, Check } from 'lucide-react';
import { Story, Chapter } from '../types/story';
import { exportStoryAsTxt, exportStoryAsDocx } from '../services/exportStory';

interface ExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  story: Story;
  chapters: Chapter[];
  currentChapter?: Chapter;
  onNotify: (message: string, type?: 'success' | 'warning' | 'error') => void;
}

export const ExportModal: React.FC<ExportModalProps> = ({
  isOpen,
  onClose,
  story,
  chapters,
  currentChapter,
  onNotify
}) => {
  const [scope, setScope] = useState<'all' | 'current'>('all');
  const [format, setFormat] = useState<'docx' | 'txt'>('docx');

  if (!isOpen) return null;

  const handleExport = () => {
    try {
      if (format === 'txt') {
        exportStoryAsTxt(story, chapters, scope === 'current', currentChapter);
      } else {
        exportStoryAsDocx(
          story,
          scope === 'current' && currentChapter ? [currentChapter] : chapters
        );
      }
      onNotify('Đã xuất file truyện thành công! Kiểm tra thư mục Tải về.', 'success');
      onClose();
    } catch (err: any) {
      onNotify(err.message || 'Lỗi khi xuất file!', 'warning');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/40 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white border border-accent-200 rounded-2xl shadow-2xl max-w-md w-full overflow-hidden">
        {/* Header */}
        <div className="p-4 border-b border-accent-100 bg-linear-to-r from-accent-50 to-accent-100/50 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-accent-600 text-white flex items-center justify-center">
              <Download className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-stone-900">Xuất Bản Tác Phẩm</h3>
              <p className="text-[11px] text-accent-700">Tải xuống file truyện định dạng .DOCX hoặc .TXT</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-stone-400 hover:text-stone-600 rounded-lg hover:bg-stone-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5 text-xs text-stone-700">
          {/* Định dạng */}
          <div>
            <label className="block text-xs font-bold text-stone-800 mb-2">
              1. Chọn định dạng tập tin
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setFormat('docx')}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  format === 'docx'
                    ? 'border-accent-500 bg-accent-50/70 shadow-xs'
                    : 'border-stone-200 hover:border-accent-200'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="font-bold text-stone-900">Microsoft Word (.doc)</span>
                  {format === 'docx' && <Check className="w-4 h-4 text-accent-600" />}
                </div>
                <p className="text-[11px] text-stone-500 leading-normal">
                  Kèm định dạng trang in, tiêu đề, mục lục và Story Bible.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setFormat('txt')}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  format === 'txt'
                    ? 'border-accent-500 bg-accent-50/70 shadow-xs'
                    : 'border-stone-200 hover:border-accent-200'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="font-bold text-stone-900">Văn bản thuần (.txt)</span>
                  {format === 'txt' && <Check className="w-4 h-4 text-accent-600" />}
                </div>
                <p className="text-[11px] text-stone-500 leading-normal">
                  Nhẹ, tương thích mọi máy đọc sách và app đọc truyện.
                </p>
              </button>
            </div>
          </div>

          {/* Phạm vi */}
          <div>
            <label className="block text-xs font-bold text-stone-800 mb-2">
              2. Chọn phạm vi nội dung
            </label>
            <div className="space-y-2">
              <label
                onClick={() => setScope('all')}
                className={`flex items-center justify-between p-3 rounded-xl border cursor-pointer transition-all ${
                  scope === 'all'
                    ? 'border-accent-400 bg-accent-50/50'
                    : 'border-stone-200 hover:bg-stone-50'
                }`}
              >
                <div>
                  <p className="font-bold text-stone-900">Toàn bộ tác phẩm ({chapters.length} chương)</p>
                  <p className="text-[11px] text-stone-500">
                    Bao gồm cả Bách khoa toàn thư nhân vật và tất cả các chương.
                  </p>
                </div>
                <input
                  type="radio"
                  name="scope"
                  checked={scope === 'all'}
                  onChange={() => setScope('all')}
                  className="text-accent-600 focus:ring-accent-500"
                />
              </label>

              {currentChapter && (
                <label
                  onClick={() => setScope('current')}
                  className={`flex items-center justify-between p-3 rounded-xl border cursor-pointer transition-all ${
                    scope === 'current'
                      ? 'border-accent-400 bg-accent-50/50'
                      : 'border-stone-200 hover:bg-stone-50'
                  }`}
                >
                  <div>
                    <p className="font-bold text-stone-900">Chỉ chương hiện tại</p>
                    <p className="text-[11px] text-stone-500 truncate max-w-[280px]">
                      {currentChapter.title} ({currentChapter.wordCount} từ)
                    </p>
                  </div>
                  <input
                    type="radio"
                    name="scope"
                    checked={scope === 'current'}
                    onChange={() => setScope('current')}
                    className="text-accent-600 focus:ring-accent-500"
                  />
                </label>
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-accent-100 bg-stone-50 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 font-medium text-stone-600 bg-stone-200 hover:bg-stone-300 rounded-xl cursor-pointer"
          >
            Hủy
          </button>
          <button
            type="button"
            onClick={handleExport}
            className="px-5 py-2 font-bold text-white bg-accent-600 hover:bg-accent-700 active:scale-95 rounded-xl shadow-xs shadow-accent-500/20 transition-all cursor-pointer flex items-center gap-1.5"
          >
            <Download className="w-4 h-4" />
            Tải tập tin về máy
          </button>
        </div>
      </div>
    </div>
  );
};
