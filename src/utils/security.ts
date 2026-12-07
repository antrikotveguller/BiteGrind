export const MAX_IMAGE_BYTES = 25 * 1024 * 1024; // 25 MB
export const MAX_WEIGHT_MAP_BYTES = 15 * 1024 * 1024; // 15 MB
export const MAX_PRESET_BYTES = 256 * 1024; // 256 KB
export const MAX_PRESET_STORAGE_BYTES = 512 * 1024; // 512 KB
export const MAX_USER_PRESETS = 50;

export const MAX_IMAGE_SAFE_DIM = 4096;
export const MAX_IMAGE_HARD_DIM = 16384;
export const MAX_IMAGE_HARD_PIXELS = 8192 * 8192;

export type FileValidationErrorCode =
  | 'empty-file'
  | 'unsupported-type'
  | 'file-too-large'
  | 'corrupt-file';

export type FileValidationResult =
  | { ok: true }
  | { ok: false; errorCode: FileValidationErrorCode };

const IMAGE_EXT_RE = /\.(png|jpe?g|webp)$/i;
const IMAGE_MIME_SET = new Set(['image/png', 'image/jpeg', 'image/jpg', 'image/webp']);

const PRESET_EXT_RE = /\.json$/i;
const PRESET_MIME_SET = new Set(['application/json', 'text/json', 'text/plain']);

const DANGEROUS_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

/**
 * Checks magic header bytes of an image file to confirm it is genuinely PNG, JPEG, or WebP.
 */
async function hasValidImageMagicBytes(file: File): Promise<boolean> {
  try {
    const headerBuf = await file.slice(0, 16).arrayBuffer();
    const bytes = new Uint8Array(headerBuf);
    if (bytes.length < 4) return false;

    // PNG: 89 50 4E 47 0D 0A 1A 0A
    if (
      bytes.length >= 8 &&
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47 &&
      bytes[4] === 0x0d &&
      bytes[5] === 0x0a &&
      bytes[6] === 0x1a &&
      bytes[7] === 0x0a
    ) {
      return true;
    }

    // JPEG: FF D8 FF
    if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
      return true;
    }

    // WebP: "RIFF" .... "WEBP"
    if (
      bytes.length >= 12 &&
      bytes[0] === 0x52 &&
      bytes[1] === 0x49 &&
      bytes[2] === 0x46 &&
      bytes[3] === 0x46 &&
      bytes[8] === 0x57 &&
      bytes[9] === 0x45 &&
      bytes[10] === 0x42 &&
      bytes[11] === 0x50
    ) {
      return true;
    }

    return false;
  } catch {
    return false;
  }
}

export async function validateImageFile(
  file: File,
  maxBytes = MAX_IMAGE_BYTES
): Promise<FileValidationResult> {
  if (!file || file.size <= 0) {
    return { ok: false, errorCode: 'empty-file' };
  }
  if (file.size > maxBytes) {
    return { ok: false, errorCode: 'file-too-large' };
  }
  const mimeLower = file.type.trim().toLowerCase();
  const hasNameExt = /\.[a-z0-9]+$/i.test(file.name);
  const extOk = hasNameExt ? IMAGE_EXT_RE.test(file.name) : IMAGE_MIME_SET.has(mimeLower);
  const mimeOk = mimeLower === '' || IMAGE_MIME_SET.has(mimeLower);
  if (!extOk || !mimeOk) {
    return { ok: false, errorCode: 'unsupported-type' };
  }
  const magicOk = await hasValidImageMagicBytes(file);
  if (!magicOk) {
    return { ok: false, errorCode: 'corrupt-file' };
  }
  return { ok: true };
}

export function validatePresetFile(file: File): FileValidationResult {
  if (!file || file.size <= 0) {
    return { ok: false, errorCode: 'empty-file' };
  }
  if (file.size > MAX_PRESET_BYTES) {
    return { ok: false, errorCode: 'file-too-large' };
  }
  const extOk = PRESET_EXT_RE.test(file.name);
  const mimeLower = file.type.trim().toLowerCase();
  const mimeOk = mimeLower === '' || PRESET_MIME_SET.has(mimeLower);
  if (!extOk || !mimeOk) {
    return { ok: false, errorCode: 'unsupported-type' };
  }
  return { ok: true };
}

export type DecodedGuardedImageResult =
  | {
      ok: true;
      image: HTMLImageElement;
      url: string;
      isObjectUrl: boolean;
      width: number;
      height: number;
      wasDownscaled: boolean;
    }
  | {
      ok: false;
      errorCode: FileValidationErrorCode | 'dimension-too-large' | 'decode-failed';
    };

function loadHtmlImageFromUrl(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Image decode failed'));
    img.src = url;
  });
}

/**
 * Validates, decodes, checks extreme pixel dimensions, and safely downscales images
 * exceeding MAX_IMAGE_SAFE_DIM (4096px) while guaranteeing Object URL cleanup on failure.
 */
export async function validateAndDecodeImageFile(
  file: File,
  maxBytes = MAX_IMAGE_BYTES
): Promise<DecodedGuardedImageResult> {
  const valid = await validateImageFile(file, maxBytes);
  if (valid.ok === false) {
    return { ok: false, errorCode: valid.errorCode };
  }

  const rawUrl = URL.createObjectURL(file);
  try {
    const img = await loadHtmlImageFromUrl(rawUrl);
    const w = img.naturalWidth;
    const h = img.naturalHeight;

    if (
      w <= 0 ||
      h <= 0 ||
      w > MAX_IMAGE_HARD_DIM ||
      h > MAX_IMAGE_HARD_DIM ||
      w * h > MAX_IMAGE_HARD_PIXELS
    ) {
      img.src = '';
      URL.revokeObjectURL(rawUrl);
      return { ok: false, errorCode: 'dimension-too-large' };
    }

    if (w <= MAX_IMAGE_SAFE_DIM && h <= MAX_IMAGE_SAFE_DIM) {
      return {
        ok: true,
        image: img,
        url: rawUrl,
        isObjectUrl: true,
        width: w,
        height: h,
        wasDownscaled: false,
      };
    }

    // Safely downscale large (e.g. 5K-16K) images to <= 4096px to protect Canvas/WebGL memory
    const ratio = Math.min(MAX_IMAGE_SAFE_DIM / w, MAX_IMAGE_SAFE_DIM / h);
    const targetW = Math.max(1, Math.round(w * ratio));
    const targetH = Math.max(1, Math.round(h * ratio));

    const offscreen = document.createElement('canvas');
    offscreen.width = targetW;
    offscreen.height = targetH;
    const ctx = offscreen.getContext('2d');
    if (!ctx) {
      img.src = '';
      URL.revokeObjectURL(rawUrl);
      return { ok: false, errorCode: 'decode-failed' };
    }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, targetW, targetH);

    const scaledBlob = await new Promise<Blob | null>((resolve) =>
      offscreen.toBlob(resolve, 'image/png')
    );
    offscreen.width = 0;
    offscreen.height = 0;
    img.src = '';
    URL.revokeObjectURL(rawUrl);

    if (!scaledBlob) {
      return { ok: false, errorCode: 'decode-failed' };
    }

    const scaledUrl = URL.createObjectURL(scaledBlob);
    try {
      const scaledImg = await loadHtmlImageFromUrl(scaledUrl);
      return {
        ok: true,
        image: scaledImg,
        url: scaledUrl,
        isObjectUrl: true,
        width: scaledImg.naturalWidth,
        height: scaledImg.naturalHeight,
        wasDownscaled: true,
      };
    } catch {
      URL.revokeObjectURL(scaledUrl);
      return { ok: false, errorCode: 'decode-failed' };
    }
  } catch {
    URL.revokeObjectURL(rawUrl);
    return { ok: false, errorCode: 'decode-failed' };
  }
}

/**
 * Parses JSON safely with a byte cap and strips prototype-polluting keys
 * (__proto__, constructor, prototype) during parsing.
 */
export function safeJsonParse(
  rawText: string,
  maxBytes = MAX_PRESET_BYTES
): { ok: true; data: unknown } | { ok: false; reason: 'too-large' | 'invalid-json' } {
  if (typeof rawText !== 'string' || rawText.length === 0) {
    return { ok: false, reason: 'invalid-json' };
  }
  const byteLen = new Blob([rawText]).size;
  if (byteLen > maxBytes) {
    return { ok: false, reason: 'too-large' };
  }
  try {
    const parsed = JSON.parse(rawText, (key, value) => {
      if (DANGEROUS_KEYS.has(key)) {
        return undefined;
      }
      return value;
    });
    return { ok: true, data: parsed };
  } catch {
    return { ok: false, reason: 'invalid-json' };
  }
}

/**
 * Sanitizes filenames prior to browser download so path traversal, control characters,
 * reserved OS characters, and disallowed extensions are stripped.
 */
const WINDOWS_RESERVED_RE = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i;

export function sanitizeExportFilename(
  rawName: string,
  fallbackBase = 'bitegrind-output',
  forcedExtension?: string
): string {
  const baseSegment = (rawName.split(/[/\\]/).pop() ?? '').normalize('NFC');
  // eslint-disable-next-line no-control-regex
  let cleaned = baseSegment.replace(/[\x00-\x1f\x7f<>:"/\\|?*]/g, '');
  cleaned = cleaned.replace(/\.\.+/g, '').trim();

  if (forcedExtension) {
    const extClean = forcedExtension.replace(/^\.+/, '').toLowerCase();
    const extEscaped = extClean.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const extSuffixRe = new RegExp(`\\.${extEscaped}$`, 'i');
    cleaned = cleaned.replace(extSuffixRe, '');
    const stemRaw = cleaned
      .replace(/[^\p{L}\p{M}\p{N}. _-]/gu, '_')
      .replace(/^[._\s-]+|[._\s-]+$/g, '');
    let stem = Array.from(stemRaw)
      .slice(0, 64)
      .join('')
      .replace(/^[._\s-]+|[._\s-]+$/g, '');
    if (!stem || WINDOWS_RESERVED_RE.test(stem.split('.')[0])) {
      stem = fallbackBase;
    }
    return `${stem}.${extClean}`;
  }

  const fullRaw = cleaned
    .replace(/[^\p{L}\p{M}\p{N}. _-]/gu, '_')
    .replace(/^[._\s-]+|[._\s-]+$/g, '');
  const fullSafe = Array.from(fullRaw)
    .slice(0, 72)
    .join('')
    .replace(/^[._\s-]+|[._\s-]+$/g, '');
  if (!fullSafe || WINDOWS_RESERVED_RE.test(fullSafe.split('.')[0])) {
    return fallbackBase;
  }
  return fullSafe;
}

export function safeStorageGet(key: string): string | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function safeStorageSet(
  key: string,
  value: string,
  maxBytes = MAX_PRESET_STORAGE_BYTES
): { ok: true } | { ok: false; reason: 'too-large' | 'storage-error' } {
  try {
    const bytes = new Blob([value]).size;
    if (bytes > maxBytes) {
      return { ok: false, reason: 'too-large' };
    }
    if (typeof window === 'undefined' || !window.localStorage) {
      return { ok: false, reason: 'storage-error' };
    }
    window.localStorage.setItem(key, value);
    return { ok: true };
  } catch {
    return { ok: false, reason: 'storage-error' };
  }
}
