import React from 'react';
import { Check } from 'lucide-react';

export const STORY_GENRE_OPTIONS = [
  'Ngôn tình',
  'Trinh thám',
  'Tiên hiệp',
  'Huyền huyễn',
  'Đô thị',
  'Kinh dị',
  'Xuyên không',
  'Trọng sinh',
  'Cung đấu',
  'Cổ trang',
  'Học đường',
  'Tâm lý xã hội',
  'Khoa học viễn tưởng',
  'Hài hước',
  'Sinh tồn',
  'Chữa lành'
];

export function parseGenresString(raw: string): string[] {
  return raw
    .split(/[,/|;]+/)
    .map((g) => g.trim())
    .filter(Boolean);
}

export function toggleGenreInString(current: string, genre: string): string {
  const list = parseGenresString(current);
  const exists = list.some((item) => item.toLowerCase() === genre.toLowerCase());
  const next = exists
    ? list.filter((item) => item.toLowerCase() !== genre.toLowerCase())
    : [...list, genre];
  return next.join(', ');
}

interface MultiGenreSelectorProps {
  selectedGenres: string[];
  onToggleGenre: (genre: string) => void;
  onClearAll?: () => void;
  compact?: boolean;
}

export const MultiGenreSelector: React.FC<MultiGenreSelectorProps> = ({
  selectedGenres,
  onToggleGenre,
  onClearAll,
  compact = false
}) => {
  const isSelected = (genre: string) =>
    selectedGenres.some((item) => item.toLowerCase() === genre.toLowerCase());

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-[10px]">
        <span className="font-semibold text-stone-600">
          {selectedGenres.length > 0
            ? `Đã chọn ${selectedGenres.length} thể loại (chạm để thêm/bớt)`
            : 'Chọn 1 hoặc nhiều thể loại kết hợp:'}
        </span>
        {selectedGenres.length > 0 && onClearAll && (
          <button
            type="button"
            onClick={onClearAll}
            className="text-accent-700 hover:underline font-semibold cursor-pointer"
          >
            Bỏ chọn hết
          </button>
        )}
      </div>

      <div className="flex flex-wrap gap-1.5">
        {STORY_GENRE_OPTIONS.map((genre) => {
          const active = isSelected(genre);
          return (
            <button
              key={genre}
              type="button"
              onClick={() => onToggleGenre(genre)}
              className={`inline-flex items-center gap-1 rounded-lg border font-semibold transition-all cursor-pointer ${
                compact ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-1 text-[11px]'
              } ${
                active
                  ? 'bg-accent-600 text-white border-accent-600 shadow-2xs'
                  : 'bg-white text-stone-600 border-stone-200 hover:border-accent-300 hover:text-accent-700'
              }`}
            >
              {active && <Check className="w-2.5 h-2.5 shrink-0" />}
              <span>{genre}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
