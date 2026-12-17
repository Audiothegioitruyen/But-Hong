import React, { useState } from 'react';
import { X, BookPlus, Sparkles } from 'lucide-react';
import {
  MultiGenreSelector,
  parseGenresString,
  toggleGenreInString
} from './MultiGenreSelector';

interface NewStoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreate: (data: {
    title: string;
    genre: string;
    tone: string;
    synopsis: string;
    authorNotes: string;
  }) => void;
}

export const NewStoryModal: React.FC<NewStoryModalProps> = ({ isOpen, onClose, onCreate }) => {
  const [title, setTitle] = useState('');
  const [genre, setGenre] = useState('');
  const [tone, setTone] = useState('');
  const [synopsis, setSynopsis] = useState('');
  const [authorNotes, setAuthorNotes] = useState('');

  if (!isOpen) return null;

  const selectedGenres = parseGenresString(genre);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const finalTitle = title.trim() || `Truyện mới (${new Date().toLocaleDateString('vi-VN')})`;
    onCreate({
      title: finalTitle,
      genre: genre.trim(),
      tone: tone.trim(),
      synopsis: synopsis.trim(),
      authorNotes: authorNotes.trim()
    });
    setTitle('');
    setGenre('');
    setTone('');
    setSynopsis('');
    setAuthorNotes('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/40 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white border border-accent-200 rounded-2xl shadow-2xl max-w-lg w-full max-h-[90vh] flex flex-col overflow-hidden">
        <div className="p-4 border-b border-accent-100 bg-linear-to-r from-accent-50 to-accent-100/50 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-accent-600 text-white flex items-center justify-center">
              <BookPlus className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-stone-900">Tạo Tác Phẩm Mới</h3>
              <p className="text-[11px] text-accent-700">
                Truyện đang viết của bạn đã được lưu an toàn trong Tủ truyện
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

        <form onSubmit={handleSubmit} className="p-5 space-y-3.5 text-xs text-stone-700 overflow-y-auto">
          <div>
            <label className="block font-bold text-stone-800 mb-1">
              Tên truyện mới *
            </label>
            <input
              type="text"
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="VD: Ánh Trăng Bên Hồ, Vụ Án Phố Cổ..."
              className="w-full px-3 py-2 text-sm font-semibold bg-stone-50 border border-stone-200 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-accent-400 focus:bg-white"
            />
            <p className="text-[10px] text-stone-500 mt-1">
              Đặt tên rõ ràng để hôm sau bạn dễ dàng chọn lại đúng truyện này trong Tủ truyện.
            </p>
          </div>

          <div className="space-y-2">
            <label className="block font-bold text-stone-800">Thể loại (có thể chọn nhiều)</label>
            <MultiGenreSelector
              compact
              selectedGenres={selectedGenres}
              onToggleGenre={(g) => setGenre((prev) => toggleGenreInString(prev, g))}
              onClearAll={() => setGenre('')}
            />
            <input
              type="text"
              value={genre}
              onChange={(e) => setGenre(e.target.value)}
              placeholder="Hoặc gõ thêm thể loại tùy ý, cách nhau bằng dấu phẩy..."
              className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-accent-400 focus:bg-white"
            />
          </div>

          <div>
            <label className="block font-bold text-stone-800 mb-1">Giọng văn chủ đạo</label>
            <input
              type="text"
              value={tone}
              onChange={(e) => setTone(e.target.value)}
              placeholder="VD: Hào hùng, hài hước, sâu lắng..."
              className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-accent-400 focus:bg-white"
            />
          </div>

          <div>
            <label className="block font-bold text-stone-800 mb-1">Ý tưởng tóm tắt (không bắt buộc)</label>
            <textarea
              rows={2}
              value={synopsis}
              onChange={(e) => setSynopsis(e.target.value)}
              placeholder="Mô tả ngắn gọn ý tưởng ban đầu..."
              className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-accent-400 focus:bg-white"
            />
          </div>

          <div>
            <label className="block font-bold text-accent-900 mb-1">
              Ghi chú thiết lập cho AI (luôn bắt buộc tuân theo)
            </label>
            <textarea
              rows={2}
              value={authorNotes}
              onChange={(e) => setAuthorNotes(e.target.value)}
              placeholder="VD: Bối cảnh Việt Nam 1990; không phép thuật; nhân vật chính luôn giữ bình tĩnh; không viết cảnh bạo lực..."
              className="w-full px-3 py-2 bg-accent-50/40 border border-accent-200 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-accent-400 focus:bg-white"
            />
            <p className="text-[10px] text-accent-700 mt-1">
              Mọi gợi ý AI (nhân vật, cốt truyện) và lúc viết tiếp đều phải tuân thủ tuyệt đối ghi chú này.
            </p>
          </div>

          <div className="pt-2 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 font-medium text-stone-600 bg-stone-100 hover:bg-stone-200 rounded-xl cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="px-5 py-2 font-bold text-white bg-accent-600 hover:bg-accent-700 rounded-xl shadow-xs cursor-pointer flex items-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Bắt đầu viết truyện này
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
