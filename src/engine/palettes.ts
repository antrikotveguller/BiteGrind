import { PaletteCategoryId, PaletteId, PalettePreset } from '../types/media';

export const PALETTE_CATEGORIES: PaletteCategoryId[] = [
  'consoles',
  'scifi',
  'horror',
  'cinema',
  'atmospheric',
  'industrial',
];

export const BUILTIN_PALETTES: PalettePreset[] = [
  // Classic Consoles, Games & Low-Bit
  {
    id: '1bit-bw',
    category: 'consoles',
    colors: ['#11100F', '#F3EFE8'],
  },
  {
    id: 'espresso-2bit',
    category: 'consoles',
    colors: ['#1A1412', '#5A4134', '#C87D55', '#EFE6DD'],
  },
  {
    id: 'gameboy',
    category: 'consoles',
    colors: ['#0F380F', '#306230', '#8BAC0F', '#9BBC0F'],
  },
  {
    id: 'gameboy-pocket',
    category: 'consoles',
    colors: ['#181A18', '#4B504A', '#8F968C', '#D2D8CE'],
  },
  {
    id: 'cga-1',
    category: 'consoles',
    colors: ['#000000', '#55FFFF', '#FF55FF', '#FFFFFF'],
  },
  {
    id: 'ega-classics',
    category: 'consoles',
    colors: [
      '#000000',
      '#0000AA',
      '#00AA00',
      '#00AAAA',
      '#AA0000',
      '#AA00AA',
      '#AA5500',
      '#AAAAAA',
      '#555555',
      '#5555FF',
      '#55FF55',
      '#55FFFF',
      '#FF5555',
      '#FF55FF',
      '#FFFF55',
      '#FFFFFF',
    ],
  },
  {
    id: 'acidic-retro',
    category: 'consoles',
    colors: [
      '#120D1A',
      '#3A1E4D',
      '#D9386A',
      '#F29F3D',
      '#D8E846',
      '#4EC991',
      '#3E8BC2',
      '#E8EBF0',
    ],
  },
  {
    id: 'pico-8',
    category: 'consoles',
    colors: [
      '#000000',
      '#1D2B53',
      '#7E2553',
      '#008751',
      '#AB5236',
      '#5F574F',
      '#C2C3C7',
      '#FFF1E8',
      '#FF004D',
      '#FFA300',
      '#FFEC27',
      '#00E436',
      '#29ADFF',
      '#83769C',
      '#FF77A8',
      '#FFCCAA',
    ],
  },
  {
    id: 'ps1-stone',
    category: 'consoles',
    colors: ['#17181B', '#33363C', '#575B62', '#81858B', '#B2B5B8', '#DADCD9'],
  },
  {
    id: 'outrun-sunset',
    category: 'consoles',
    colors: ['#140724', '#4A1259', '#B3246C', '#F26444', '#FFCC4D'],
  },
  {
    id: 'obra-dinn',
    category: 'consoles',
    colors: ['#333319', '#E5FFFF'],
  },
  {
    id: 'doom-mud',
    category: 'consoles',
    colors: ['#160F0D', '#3D271E', '#6B4331', '#993B2B', '#A6835D', '#D9C2A3'],
  },
  {
    id: 'teletext',
    category: 'consoles',
    colors: [
      '#000000',
      '#FF0000',
      '#00FF00',
      '#FFFF00',
      '#0000FF',
      '#FF00FF',
      '#00FFFF',
      '#FFFFFF',
    ],
  },

  // Sci-Fi & Cyberpunk
  {
    id: 'matrix',
    category: 'scifi',
    colors: ['#020904', '#082E14', '#167C32', '#34D358', '#B8F7C6'],
  },
  {
    id: 'cyberpunk-neon',
    category: 'scifi',
    colors: ['#120624', '#2C0E4A', '#00E5FF', '#FF2A85', '#F7F052'],
  },
  {
    id: 'amber-crt',
    category: 'scifi',
    colors: ['#0A0602', '#3A1E04', '#944D08', '#E88A1A', '#FFD37A'],
  },
  {
    id: 'vector-blueprint',
    category: 'scifi',
    colors: ['#07172E', '#103563', '#2B6CB0', '#7FC8F8', '#EEF7FF'],
  },

  // Dark Horror & Grotesque
  {
    id: 'blood-ash',
    category: 'horror',
    colors: ['#0E0D0D', '#4A251D', '#8C1D18', '#C44536', '#DFD3C3'],
  },
  {
    id: 'crypt-mist',
    category: 'horror',
    colors: ['#0B100F', '#222F2C', '#465B54', '#7B9087', '#C8D3CB'],
  },
  {
    id: 'bruised-nocturne',
    category: 'horror',
    colors: ['#0C0A17', '#26183A', '#4B2856', '#7F3F68', '#BE8CA6'],
  },
  {
    id: 'toxic-sludge',
    category: 'horror',
    colors: ['#0B0F08', '#233118', '#4F6E25', '#8DB638', '#D7EB73'],
  },
  {
    id: 'silent-fog',
    category: 'horror',
    colors: ['#141517', '#35393D', '#62676C', '#9AA0A5', '#D6D9DC'],
  },

  // Cinema, Print & Analog
  {
    id: 'warm-sepia',
    category: 'cinema',
    colors: ['#1E1612', '#473125', '#7B5640', '#B18564', '#DAB795', '#F3E1CC'],
  },
  {
    id: 'film-noir',
    category: 'cinema',
    colors: ['#09090B', '#27272C', '#56565F', '#9A9AA3', '#EAEAEF'],
  },
  {
    id: 'risograph',
    category: 'cinema',
    colors: ['#192038', '#D84339', '#E6A13C', '#38857A', '#F4EAD5'],
  },
  {
    id: 'antique-sepia',
    category: 'cinema',
    colors: ['#1C120B', '#482F1E', '#7D583B', '#B68C67', '#EAD8B9'],
  },
  {
    id: 'cyanotype',
    category: 'cinema',
    colors: ['#07162E', '#153B6B', '#2F68A4', '#72A8D8', '#E7F2FA'],
  },

  // Atmospheric, Minimalist & Natural Contrast
  {
    id: 'thermal-camera',
    category: 'atmospheric',
    colors: ['#0B0426', '#4E0B6F', '#B62359', '#F47A1F', '#FCF479'],
  },
  {
    id: 'night-vision',
    category: 'atmospheric',
    colors: ['#020B03', '#0B3310', '#1E7A26', '#56D45E', '#D5FAD6'],
  },
  {
    id: 'frostbite',
    category: 'atmospheric',
    colors: ['#091421', '#1E3C5C', '#4D7EA8', '#98C4E2', '#EFF8FF'],
  },
  {
    id: 'dune',
    category: 'atmospheric',
    colors: ['#21140C', '#5C3820', '#9E663A', '#D69F63', '#F5DFBA'],
  },
  {
    id: 'pure-ink',
    category: 'atmospheric',
    colors: ['#121210', '#F4F1EA'],
  },
  {
    id: 'sin-city',
    category: 'atmospheric',
    colors: ['#08080A', '#4D4D52', '#C9141C', '#F3F3F5'],
  },
  {
    id: 'gilded-ash',
    category: 'atmospheric',
    colors: ['#141312', '#3F3D39', '#8A7336', '#D4B254', '#DFD9CE'],
  },
  {
    id: 'chalk-pitch',
    category: 'atmospheric',
    colors: ['#0B0C0E', '#2A2D33', '#7A7F87', '#F2F3F5'],
  },

  // Swamp, Industrial & Surreal
  {
    id: 'bog-moss',
    category: 'industrial',
    colors: ['#10150D', '#2A3620', '#516339', '#81925E', '#BCC497'],
  },
  {
    id: 'pine-autumn',
    category: 'industrial',
    colors: ['#121A13', '#2B4229', '#7C4D25', '#C77A2F', '#E8C58E'],
  },
  {
    id: 'deep-ocean',
    category: 'industrial',
    colors: ['#040F1C', '#0B2B45', '#175778', '#3B94AD', '#ADE1EB'],
  },
  {
    id: 'rusted-steel',
    category: 'industrial',
    colors: ['#151416', '#3B2F2D', '#6E4130', '#A35C3E', '#9EA6AD'],
  },
  {
    id: 'copper-patina',
    category: 'industrial',
    colors: ['#161210', '#4A2C1D', '#8C5638', '#418E82', '#95D6C7'],
  },
  {
    id: 'xray-negative',
    category: 'industrial',
    colors: ['#F2F8FF', '#9DC4E2', '#4479A8', '#173A5C', '#060E1A'],
  },
  {
    id: 'pale-dreams',
    category: 'industrial',
    colors: ['#2E2738', '#6B5C7B', '#B89FB8', '#E6C9D8', '#FBF2EB'],
  },
  {
    id: 'red-room',
    category: 'industrial',
    colors: ['#0D0406', '#3D0A11', '#8A1220', '#D13B47', '#E6DEC8'],
  },
  {
    id: 'broken-screen',
    category: 'industrial',
    colors: ['#0A0B0E', '#D92B6B', '#28E09B', '#409CFF', '#F5E742', '#EDEDEF'],
  },
];

export function getBuiltinPaletteColors(id: PaletteId): string[] {
  const found = BUILTIN_PALETTES.find((p) => p.id === id);
  return found ? [...found.colors] : ['#11100F', '#F3EFE8'];
}

export function normalizeHex(input: string): string {
  const cleaned = input.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    return `#${cleaned.toUpperCase()}`;
  }
  if (/^[0-9a-fA-F]{3}$/.test(cleaned)) {
    const [r, g, b] = cleaned.split('');
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  return '#888888';
}

export function hexToRgb(hex: string): [number, number, number] {
  const norm = normalizeHex(hex).slice(1);
  const num = parseInt(norm, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

export function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  const hex = ((1 << 24) + (clamp(r) << 16) + (clamp(g) << 8) + clamp(b))
    .toString(16)
    .slice(1)
    .toUpperCase();
  return `#${hex}`;
}

/**
 * Generates a natural darker or lighter shade from a picked hex color using HSL lightness adjustment.
 */
export function generateShadeHex(hex: string, direction: 'dark' | 'light'): string {
  const [r8, g8, b8] = hexToRgb(hex);
  const r = r8 / 255;
  const g = g8 / 255;
  const b = b8 / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;

  let h = 0;
  let s = 0;
  let l = (max + min) / 2;

  if (d > 0) {
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      default:
        h = (r - g) / d + 4;
        break;
    }
    h /= 6;
  }

  if (direction === 'dark') {
    l = Math.max(0.04, l > 0.28 ? l - 0.18 : l * 0.55);
  } else {
    l = Math.min(0.96, l < 0.72 ? l + 0.18 : l + (1 - l) * 0.45);
  }

  if (s === 0) {
    const v = Math.round(l * 255);
    return rgbToHex(v, v, v);
  }

  const hue2rgb = (p: number, q: number, t: number) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };

  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return rgbToHex(
    hue2rgb(p, q, h + 1 / 3) * 255,
    hue2rgb(p, q, h) * 255,
    hue2rgb(p, q, h - 1 / 3) * 255
  );
}

export function paletteToFlatRgb(colors: string[]): Uint8Array {
  const safeColors = colors.length > 0 ? colors.slice(0, 32) : ['#11100F', '#F3EFE8'];
  const out = new Uint8Array(safeColors.length * 3);
  for (let i = 0; i < safeColors.length; i++) {
    const [r, g, b] = hexToRgb(safeColors[i]);
    out[i * 3] = r;
    out[i * 3 + 1] = g;
    out[i * 3 + 2] = b;
  }
  return out;
}

/**
 * Median-Cut color quantization for extracting dominant colors from an ImageData frame.
 */
export function extractPaletteFromImageData(
  imageData: ImageData,
  targetCount: number
): string[] {
  const data = imageData.data;
  const pixelCount = imageData.width * imageData.height;
  // Sample at most ~4096 pixels for consistent <2ms execution
  const stride = Math.max(1, Math.floor(pixelCount / 4096));

  type RGB = [number, number, number];
  const samples: RGB[] = [];

  for (let idx = 0; idx < pixelCount; idx += stride) {
    const offset = idx * 4;
    if (data[offset + 3] < 24) continue;
    samples.push([data[offset], data[offset + 1], data[offset + 2]]);
  }

  if (samples.length === 0) {
    return getBuiltinPaletteColors('espresso-2bit');
  }

  let buckets: RGB[][] = [samples];

  while (buckets.length < targetCount) {
    // Pick bucket with widest channel range and >= 2 samples
    let splitIndex = -1;
    let maxRange = -1;
    let splitChannel = 0;

    for (let b = 0; b < buckets.length; b++) {
      const bucket = buckets[b];
      if (bucket.length < 2) continue;

      let rMin = 255,
        rMax = 0,
        gMin = 255,
        gMax = 0,
        bMin = 255,
        bMax = 0;

      for (let i = 0; i < bucket.length; i++) {
        const [r, g, bl] = bucket[i];
        if (r < rMin) rMin = r;
        if (r > rMax) rMax = r;
        if (g < gMin) gMin = g;
        if (g > gMax) gMax = g;
        if (bl < bMin) bMin = bl;
        if (bl > bMax) bMax = bl;
      }

      const rRange = rMax - rMin;
      const gRange = gMax - gMin;
      const bRange = bMax - bMin;
      const best = Math.max(rRange, gRange, bRange);

      if (best > maxRange) {
        maxRange = best;
        splitIndex = b;
        splitChannel = best === rRange ? 0 : best === gRange ? 1 : 2;
      }
    }

    if (splitIndex === -1 || maxRange <= 2) {
      break;
    }

    const chosen = buckets[splitIndex];
    chosen.sort((a, b) => a[splitChannel] - b[splitChannel]);
    const mid = Math.floor(chosen.length / 2);
    const left = chosen.slice(0, mid);
    const right = chosen.slice(mid);
    buckets.splice(splitIndex, 1, left, right);
  }

  const extracted = buckets.map((bucket) => {
    let rSum = 0,
      gSum = 0,
      bSum = 0;
    for (let i = 0; i < bucket.length; i++) {
      rSum += bucket[i][0];
      gSum += bucket[i][1];
      bSum += bucket[i][2];
    }
    const len = Math.max(1, bucket.length);
    const r = rSum / len;
    const g = gSum / len;
    const b = bSum / len;
    const luma = 0.299 * r + 0.587 * g + 0.114 * b;
    return { hex: rgbToHex(r, g, b), luma };
  });

  // Sort darkest to brightest and deduplicate close hexes
  extracted.sort((a, b) => a.luma - b.luma);
  const unique: string[] = [];
  for (const item of extracted) {
    if (!unique.includes(item.hex)) {
      unique.push(item.hex);
    }
  }

  return unique.length >= 2 ? unique : getBuiltinPaletteColors('1bit-bw');
}
