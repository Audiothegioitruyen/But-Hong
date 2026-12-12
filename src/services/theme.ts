export interface ThemePalette {
  id: string;
  name: string;
  hex: string;
  shades?: Record<string, string>;
}

export interface ThemeSettings {
  presetId: string; // 'custom' hoặc id preset
  customHex: string;
  surfaceMode: 'light' | 'warm' | 'dark';
}

const THEME_STORAGE_KEY = 'but_hong_theme_settings_v1';

export const PRESET_THEMES: ThemePalette[] = [
  { id: 'pink', name: 'Hồng Pastel', hex: '#db2777' },
  { id: 'blue', name: 'Xanh Dương', hex: '#2563eb' },
  { id: 'teal', name: 'Xanh Ngọc', hex: '#0d9488' },
  { id: 'emerald', name: 'Xanh Lá', hex: '#16a34a' },
  { id: 'purple', name: 'Tím Mộng Mơ', hex: '#7c3aed' },
  { id: 'orange', name: 'Cam Ấm Áp', hex: '#ea580c' },
  { id: 'indigo', name: 'Chàm Sâu Lắng', hex: '#4f46e5' },
  { id: 'slate', name: 'Xám Tối Giản', hex: '#334155' }
];

export const DEFAULT_THEME_SETTINGS: ThemeSettings = {
  presetId: 'pink',
  customHex: '#db2777',
  surfaceMode: 'light'
};

// Chuyển đổi Hex sang HSL để tạo dải màu 50..950 hài hòa cho bất kỳ màu nào người dùng chọn
function hexToHsl(hex: string): { h: number; s: number; l: number } {
  let clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    clean = clean
      .split('')
      .map((c) => c + c)
      .join('');
  }
  const num = parseInt(clean, 16);
  if (isNaN(num)) return { h: 330, s: 81, l: 60 };

  const r = ((num >> 16) & 255) / 255;
  const g = ((num >> 8) & 255) / 255;
  const b = (num & 255) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      case b:
        h = (r - g) / d + 4;
        break;
    }
    h /= 6;
  }

  return {
    h: Math.round(h * 360),
    s: Math.round(s * 100),
    l: Math.round(l * 100)
  };
}

function hslToHex(h: number, s: number, l: number): string {
  const sNorm = Math.max(0, Math.min(100, s)) / 100;
  const lNorm = Math.max(0, Math.min(100, l)) / 100;

  const a = sNorm * Math.min(lNorm, 1 - lNorm);
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    const color = lNorm - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
    return Math.round(255 * color)
      .toString(16)
      .padStart(2, '0');
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}

export function generateShadeScale(baseHex: string): Record<string, string> {
  const { h, s } = hexToHsl(baseHex);
  // Giữ độ bão hòa dễ nhìn cho các tông nhạt và đậm
  const softSat = Math.min(s, 85);
  const midSat = Math.min(Math.max(s, 15), 90);

  return {
    '50': hslToHex(h, Math.min(softSat, 95), 97),
    '100': hslToHex(h, Math.min(softSat, 90), 93),
    '200': hslToHex(h, Math.min(softSat, 85), 86),
    '300': hslToHex(h, midSat, 74),
    '400': hslToHex(h, midSat, 62),
    '500': hslToHex(h, midSat, 52),
    '600': hslToHex(h, midSat, 44),
    '700': hslToHex(h, midSat, 36),
    '800': hslToHex(h, Math.min(midSat + 5, 95), 29),
    '900': hslToHex(h, Math.min(midSat + 5, 95), 22),
    '950': hslToHex(h, Math.min(midSat + 5, 95), 14)
  };
}

export function loadThemeSettings(uid?: string | null): ThemeSettings {
  try {
    const key = uid ? `${THEME_STORAGE_KEY}_${uid}` : THEME_STORAGE_KEY;
    const raw = localStorage.getItem(key);
    if (!raw) return DEFAULT_THEME_SETTINGS;
    const parsed = JSON.parse(raw);
    return {
      presetId: parsed.presetId || 'pink',
      customHex: parsed.customHex || '#db2777',
      surfaceMode: parsed.surfaceMode || 'light'
    };
  } catch {
    return DEFAULT_THEME_SETTINGS;
  }
}

export function saveThemeSettings(settings: ThemeSettings, uid?: string | null) {
  try {
    const key = uid ? `${THEME_STORAGE_KEY}_${uid}` : THEME_STORAGE_KEY;
    localStorage.setItem(key, JSON.stringify(settings));
  } catch {
    // ignore storage quota errors
  }
}

export function applyThemeToDocument(settings: ThemeSettings) {
  const preset = PRESET_THEMES.find((p) => p.id === settings.presetId);
  const activeHex = settings.presetId === 'custom' ? settings.customHex : preset?.hex || settings.customHex;
  const scale = generateShadeScale(activeHex);

  const root = document.documentElement;
  Object.entries(scale).forEach(([shade, value]) => {
    root.style.setProperty(`--theme-${shade}`, value);
  });
  root.setAttribute('data-surface', settings.surfaceMode || 'light');

  const metaThemeColor = document.querySelector('meta[name="theme-color"]');
  if (metaThemeColor) {
    metaThemeColor.setAttribute('content', activeHex);
  }
}
