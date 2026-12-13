import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  Download,
  Grid,
  Layers,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  generateGodotShader,
  generateUnityHlslShader,
  processSpriteSheet,
  runBatchProcess,
} from '../engine/exporters';
import { PipelineModulesInput } from '../engine/framePipeline';
import { isDiffusionAlgorithm } from '../engine/ditherEngine';
import { useI18n } from '../i18n';
import { getMediaAdapter } from '../services/mediaAdapter';
import {
  BatchQueueItem,
  LoadedMedia,
  PipelineConfig,
  SpriteSheetMetadata,
} from '../types/media';
import {
  sanitizeExportFilename,
  validateAndDecodeImageFile,
  validateImageFile,
} from '../utils/security';

export type GameDevTab = 'spritesheet' | 'shader' | 'batch';

interface GameDevToolsModalProps {
  open: boolean;
  initialTab: GameDevTab;
  onClose: () => void;
  config: PipelineConfig;
  modules?: PipelineModulesInput;
  activeMedia: LoadedMedia | null;
  exportFormat: 'png' | 'webp' | 'jpeg';
  exportScale: 1 | 2;
}

function isValidImageSource(img: HTMLImageElement | null | undefined): img is HTMLImageElement {
  return Boolean(img && img.complete && img.naturalWidth > 0 && img.naturalHeight > 0);
}

async function cloneImageElementSnapshot(
  srcImg: HTMLImageElement
): Promise<{ image: HTMLImageElement; objectUrl: string } | null> {
  if (!isValidImageSource(srcImg)) return null;

  const canvas = document.createElement('canvas');
  canvas.width = srcImg.naturalWidth;
  canvas.height = srcImg.naturalHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    canvas.width = 0;
    canvas.height = 0;
    return null;
  }

  ctx.drawImage(srcImg, 0, 0);

  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob(resolve, 'image/png');
  });
  canvas.width = 0;
  canvas.height = 0;
  if (!blob) return null;

  const objectUrl = URL.createObjectURL(blob);
  const cloned = new Image();
  cloned.decoding = 'async';

  const loaded = await new Promise<boolean>((resolve) => {
    cloned.onload = () => resolve(true);
    cloned.onerror = () => resolve(false);
    cloned.src = objectUrl;
  });

  if (!loaded || !isValidImageSource(cloned)) {
    URL.revokeObjectURL(objectUrl);
    return null;
  }

  return { image: cloned, objectUrl };
}

export function GameDevToolsModal({
  open,
  initialTab,
  onClose,
  config,
  modules,
  activeMedia,
  exportFormat,
  exportScale,
}: GameDevToolsModalProps) {
  const { t } = useI18n();
  const [tab, setTab] = useState<GameDevTab>(initialTab);

  // Sprite Sheet state
  const [sheetImg, setSheetImg] = useState<HTMLImageElement | null>(null);
  const [sheetName, setSheetName] = useState<string>('spritesheet');
  const [sheetCols, setSheetCols] = useState<number>(4);
  const [sheetRows, setSheetRows] = useState<number>(4);
  const [sheetPadding, setSheetPadding] = useState<number>(0);
  const [sheetBusy, setSheetBusy] = useState<boolean>(false);
  const [sheetPreviewUrl, setSheetPreviewUrl] = useState<string | null>(null);
  const [sheetMeta, setSheetMeta] = useState<SpriteSheetMetadata | null>(null);
  const sheetOutCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const sheetSrcObjectUrlRef = useRef<string | null>(null);
  const sheetSourceMediaIdRef = useRef<string | null>(null);
  const sheetLoadSeqRef = useRef<number>(0);
  const isMountedRef = useRef<boolean>(true);
  const [modalNotice, setModalNotice] = useState<{ type: 'error' | 'info'; text: string } | null>(
    null
  );

  // Shader Exporter state
  const [shaderEngine, setShaderEngine] = useState<'godot' | 'unity'>('godot');
  const [copiedShader, setCopiedShader] = useState<boolean>(false);

  // Batch Queue state
  const [batchQueue, setBatchQueue] = useState<BatchQueueItem[]>([]);
  const [batchRunning, setBatchRunning] = useState<boolean>(false);
  const batchAbortRef = useRef<AbortController | null>(null);
  const sheetAbortRef = useRef<AbortController | null>(null);
  const copiedTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setTab(initialTab);
    setModalNotice(null);
    if (!open) {
      batchAbortRef.current?.abort();
      sheetAbortRef.current?.abort();
    }
  }, [initialTab, open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    return () => {
      if (sheetPreviewUrl) URL.revokeObjectURL(sheetPreviewUrl);
    };
  }, [sheetPreviewUrl]);

  useEffect(() => {
    if (open && sheetImg && !isValidImageSource(sheetImg)) {
      sheetSourceMediaIdRef.current = null;
      if (sheetSrcObjectUrlRef.current) {
        URL.revokeObjectURL(sheetSrcObjectUrlRef.current);
        sheetSrcObjectUrlRef.current = null;
      }
      setSheetImg(null);
      setSheetMeta(null);
      setSheetPreviewUrl(null);
    }
  }, [open, sheetImg]);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (sheetSrcObjectUrlRef.current) {
        URL.revokeObjectURL(sheetSrcObjectUrlRef.current);
        sheetSrcObjectUrlRef.current = null;
      }
      if (sheetOutCanvasRef.current) {
        sheetOutCanvasRef.current.width = 0;
        sheetOutCanvasRef.current.height = 0;
        sheetOutCanvasRef.current = null;
      }
      if (copiedTimerRef.current !== null) {
        window.clearTimeout(copiedTimerRef.current);
        copiedTimerRef.current = null;
      }
      batchAbortRef.current?.abort();
      sheetAbortRef.current?.abort();
    };
  }, []);

  if (!open) return null;

  const validSheetImg = isValidImageSource(sheetImg) ? sheetImg : null;
  const adapter = getMediaAdapter();

  // Sprite Sheet handlers
  const handlePickSpriteSheet = async () => {
    setModalNotice(null);
    const file = await adapter.pickFile('image/png,image/jpeg,image/webp');
    if (!file || !isMountedRef.current) return;
    const loadSeq = ++sheetLoadSeqRef.current;
    const decoded = await validateAndDecodeImageFile(file);
    if (!isMountedRef.current || sheetLoadSeqRef.current !== loadSeq) {
      if (decoded.ok) {
        URL.revokeObjectURL(decoded.url);
      }
      return;
    }
    if (decoded.ok === false) {
      const msg =
        decoded.errorCode === 'file-too-large'
          ? t.viewport.fileTooLargeImage
          : decoded.errorCode === 'dimension-too-large'
            ? t.viewport.imageDimensionTooLarge
            : decoded.errorCode === 'unsupported-type'
              ? t.viewport.unsupportedFile
              : t.viewport.emptyOrCorruptFile;
      setModalNotice({ type: 'error', text: msg });
      return;
    }

    if (sheetSrcObjectUrlRef.current) {
      URL.revokeObjectURL(sheetSrcObjectUrlRef.current);
    }
    sheetSrcObjectUrlRef.current = decoded.url;
    sheetSourceMediaIdRef.current = null;
    setSheetImg(decoded.image);
    setSheetName(sanitizeExportFilename(file.name.replace(/\.[^.]+$/, ''), 'spritesheet'));
    setSheetMeta(null);
    if (sheetPreviewUrl) {
      URL.revokeObjectURL(sheetPreviewUrl);
      setSheetPreviewUrl(null);
    }
    if (decoded.wasDownscaled) {
      setModalNotice({ type: 'info', text: t.viewport.imageDownscaledNotice });
    }
  };

  const handleUseActivePhoto = async () => {
    setModalNotice(null);
    const srcImg = activeMedia?.imageElement;
    if (!activeMedia || !isValidImageSource(srcImg)) {
      return;
    }

    const loadSeq = ++sheetLoadSeqRef.current;
    const targetMediaId = activeMedia.id;
    const targetSheetName = sanitizeExportFilename(
      activeMedia.name.replace(/\.[^.]+$/, '') + '-sheet',
      'spritesheet'
    );

    const snapshot = await cloneImageElementSnapshot(srcImg);
    if (!snapshot) {
      if (isMountedRef.current && sheetLoadSeqRef.current === loadSeq) {
        setModalNotice({ type: 'error', text: t.viewport.loadError });
      }
      return;
    }
    if (!isMountedRef.current || sheetLoadSeqRef.current !== loadSeq) {
      URL.revokeObjectURL(snapshot.objectUrl);
      return;
    }

    if (sheetSrcObjectUrlRef.current) {
      URL.revokeObjectURL(sheetSrcObjectUrlRef.current);
    }
    sheetSrcObjectUrlRef.current = snapshot.objectUrl;
    sheetSourceMediaIdRef.current = targetMediaId;
    setSheetImg(snapshot.image);
    setSheetName(targetSheetName);
    setSheetMeta(null);
    if (sheetPreviewUrl) {
      URL.revokeObjectURL(sheetPreviewUrl);
      setSheetPreviewUrl(null);
    }
  };

  const handleProcessSheet = async () => {
    if (!isValidImageSource(sheetImg)) {
      sheetSourceMediaIdRef.current = null;
      setSheetImg(null);
      setSheetMeta(null);
      setSheetPreviewUrl(null);
      return;
    }
    sheetAbortRef.current?.abort();
    const ctrl = new AbortController();
    sheetAbortRef.current = ctrl;
    setModalNotice(null);
    setSheetBusy(true);
    let cutoutSkipped = false;
    let wasClamped = false;
    const isActiveMediaSheet = Boolean(
      activeMedia &&
        sheetSourceMediaIdRef.current === activeMedia.id &&
        activeMedia.width === sheetImg.naturalWidth &&
        activeMedia.height === sheetImg.naturalHeight
    );

    try {
      const result = await processSpriteSheet(
        sheetImg,
        Math.max(1, Math.min(32, sheetCols)),
        Math.max(1, Math.min(32, sheetRows)),
        Math.max(0, Math.min(16, sheetPadding)),
        config,
        sanitizeExportFilename(`${sheetName}.png`, 'spritesheet', 'png'),
        ctrl.signal,
        modules,
        {
          mapCutoutToSource: isActiveMediaSheet,
          onCutoutBrushSkipped: () => {
            cutoutSkipped = true;
          },
          onClamped: () => {
            wasClamped = true;
          },
        }
      );
      if (ctrl.signal.aborted) {
        result.sheetCanvas.width = 0;
        result.sheetCanvas.height = 0;
        return;
      }
      if (sheetOutCanvasRef.current) {
        sheetOutCanvasRef.current.width = 0;
        sheetOutCanvasRef.current.height = 0;
      }
      sheetOutCanvasRef.current = result.sheetCanvas;
      setSheetMeta(result.metadata);

      const blob = await new Promise<Blob | null>((res) =>
        result.sheetCanvas.toBlob(res, 'image/png')
      );
      if (blob && !ctrl.signal.aborted) {
        if (sheetPreviewUrl) URL.revokeObjectURL(sheetPreviewUrl);
        setSheetPreviewUrl(URL.createObjectURL(blob));
      }

      const notices: string[] = [];
      if (cutoutSkipped) notices.push(t.gameDevModal.cutoutBrushUnmappedNotice);
      if (wasClamped) notices.push(t.viewport.exportClampedNotice);
      if (notices.length > 0 && !ctrl.signal.aborted) {
        setModalNotice({ type: 'info', text: notices.join(' ') });
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      const isDimLimit = err instanceof Error && /dimension|limit/i.test(err.message);
      setModalNotice({
        type: 'error',
        text: isDimLimit ? t.viewport.imageDimensionTooLarge : t.viewport.loadError,
      });
    } finally {
      if (sheetAbortRef.current === ctrl) {
        sheetAbortRef.current = null;
      }
      setSheetBusy(false);
    }
  };

  const handleDownloadSheetPng = async () => {
    if (!sheetOutCanvasRef.current) return;
    setModalNotice(null);
    try {
      const blob = await new Promise<Blob | null>((res) =>
        sheetOutCanvasRef.current?.toBlob(res, 'image/png')
      );
      if (blob) {
        await adapter.saveBlob(
          blob,
          sanitizeExportFilename(`${sheetName}-retro`, 'spritesheet', 'png')
        );
      }
    } catch {
      setModalNotice({ type: 'error', text: t.viewport.exportFailed });
    }
  };

  const handleDownloadSheetJson = async () => {
    if (!sheetMeta) return;
    setModalNotice(null);
    try {
      await adapter.saveText(
        JSON.stringify(sheetMeta, null, 2),
        sanitizeExportFilename(`${sheetName}-retro`, 'spritesheet', 'json'),
        'application/json;charset=utf-8'
      );
    } catch {
      setModalNotice({ type: 'error', text: t.viewport.exportFailed });
    }
  };

  // Shader Code
  const shaderCode =
    shaderEngine === 'godot' ? generateGodotShader(config) : generateUnityHlslShader(config);
  const showDiffusionShaderNote = isDiffusionAlgorithm(config.ditherAlgorithm);

  const handleCopyShader = async () => {
    const ok = await adapter.copyToClipboard(shaderCode);
    if (ok) {
      setCopiedShader(true);
      if (copiedTimerRef.current !== null) {
        window.clearTimeout(copiedTimerRef.current);
      }
      copiedTimerRef.current = window.setTimeout(() => {
        copiedTimerRef.current = null;
        setCopiedShader(false);
      }, 1800);
    }
  };

  const handleDownloadShader = async () => {
    setModalNotice(null);
    try {
      const ext = shaderEngine === 'godot' ? 'gdshader' : 'hlsl';
      await adapter.saveText(shaderCode, sanitizeExportFilename('retro_dither', 'retro_dither', ext));
    } catch {
      setModalNotice({ type: 'error', text: t.viewport.exportFailed });
    }
  };

  // Batch handlers
  const handleAddBatchFiles = async () => {
    setModalNotice(null);
    const files = await adapter.pickMultipleFiles('image/png,image/jpeg,image/webp');
    if (files.length === 0) return;

    const added: BatchQueueItem[] = [];
    let skipped = 0;
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const check = await validateImageFile(file);
      if (check.ok === false) {
        skipped++;
        continue;
      }
      added.push({
        id: `batch-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
        file,
        name: file.name,
        sizeBytes: file.size,
        status: 'queued',
      });
    }

    if (added.length > 0) {
      setBatchQueue((prev) => [...prev, ...added]);
    }
    if (skipped > 0) {
      setModalNotice({ type: 'error', text: t.gameDevModal.batch.skippedInvalidNotice });
    }
  };

  const handleStartBatch = async () => {
    if (batchQueue.length === 0 || batchRunning) return;
    const ctrl = new AbortController();
    batchAbortRef.current = ctrl;
    setModalNotice(null);
    setBatchRunning(true);

    let cutoutSkipped = false;
    let clampedCount = 0;

    try {
      await runBatchProcess(
        batchQueue.filter((item) => item.status !== 'done'),
        config,
        exportFormat,
        exportScale,
        (id, patch) => {
          setBatchQueue((prev) =>
            prev.map((item) => (item.id === id ? { ...item, ...patch } : item))
          );
        },
        ctrl.signal,
        modules,
        {
          onCutoutBrushSkipped: () => {
            cutoutSkipped = true;
          },
          onClamped: () => {
            clampedCount += 1;
          },
        }
      );

      const notices: string[] = [];
      if (cutoutSkipped) notices.push(t.gameDevModal.cutoutBrushUnmappedNotice);
      if (clampedCount > 0) notices.push(t.viewport.exportClampedNotice);
      if (notices.length > 0) {
        setModalNotice({ type: 'info', text: notices.join(' ') });
      }
    } finally {
      setBatchRunning(false);
      batchAbortRef.current = null;
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'var(--scrim)' }}
      role="dialog"
      aria-modal="true"
      aria-label={t.gameDevModal.title}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="w-full max-w-4xl max-h-[90dvh] rounded border flex flex-col overflow-hidden shadow-2xl"
        style={{
          backgroundColor: 'var(--bg-panel)',
          borderColor: 'var(--border-strong)',
          color: 'var(--text-primary)',
        }}
      >
        {/* Header */}
        <div
          className="h-12 px-4 border-b flex items-center justify-between gap-4 shrink-0"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <span className="text-sm font-semibold">{t.gameDevModal.title}</span>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.gameDevModal.close}
            className="p-1.5 rounded border cursor-pointer"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-secondary)',
            }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Sub-Tabs */}
        <div
          className="px-4 py-2 border-b flex items-center gap-1.5 shrink-0"
          style={{
            backgroundColor: 'var(--bg-canvas)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          {(
            [
              ['spritesheet', t.gameDevModal.tabs.spritesheet, Grid],
              ['shader', t.gameDevModal.tabs.shader, Code2],
              ['batch', t.gameDevModal.tabs.batch, Layers],
            ] as const
          ).map(([id, label, Icon]) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded border transition-colors whitespace-nowrap cursor-pointer"
                style={{
                  backgroundColor: active ? 'var(--bg-panel)' : 'transparent',
                  borderColor: active ? 'var(--accent)' : 'transparent',
                  color: active ? 'var(--text-primary)' : 'var(--text-secondary)',
                }}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" style={{ color: active ? 'var(--accent)' : undefined }} />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-4 min-h-0">
          {modalNotice && (
            <div
              role="alert"
              className="mb-3 px-3 py-2 rounded border text-xs flex items-center justify-between gap-2"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: modalNotice.type === 'error' ? 'var(--danger)' : 'var(--accent)',
                color: 'var(--text-primary)',
              }}
            >
              <span>{modalNotice.text}</span>
              <button
                type="button"
                onClick={() => setModalNotice(null)}
                className="cursor-pointer shrink-0"
                style={{ color: 'var(--text-muted)' }}
              >
                ×
              </button>
            </div>
          )}

          {/* TAB 1: SPRITE SHEET SLICER / PACKER */}
          {tab === 'spritesheet' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-3">
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={handlePickSpriteSheet}
                    className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium rounded border cursor-pointer"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-strong)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    <Upload className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                    <span>{t.gameDevModal.spritesheet.loadSheet}</span>
                  </button>

                  {activeMedia && (
                    <button
                      type="button"
                      onClick={handleUseActivePhoto}
                      className="w-full px-3 py-1.5 text-xs rounded border cursor-pointer"
                      style={{
                        backgroundColor: 'var(--bg-canvas)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-secondary)',
                      }}
                    >
                      {t.gameDevModal.spritesheet.useActivePhoto}
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <label className="block space-y-1">
                    <span className="block text-[11px]" style={{ color: 'var(--text-muted)' }}>
                      {t.gameDevModal.spritesheet.columns}
                    </span>
                    <input
                      type="number"
                      min={1}
                      max={32}
                      value={sheetCols}
                      onChange={(e) =>
                        setSheetCols(Math.max(1, Math.min(32, Number(e.target.value) || 1)))
                      }
                      className="w-full px-2 py-1 text-xs font-mono-tabular rounded border outline-none"
                      style={{
                        backgroundColor: 'var(--bg-canvas)',
                        borderColor: 'var(--border-subtle)',
                      }}
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="block text-[11px]" style={{ color: 'var(--text-muted)' }}>
                      {t.gameDevModal.spritesheet.rows}
                    </span>
                    <input
                      type="number"
                      min={1}
                      max={32}
                      value={sheetRows}
                      onChange={(e) =>
                        setSheetRows(Math.max(1, Math.min(32, Number(e.target.value) || 1)))
                      }
                      className="w-full px-2 py-1 text-xs font-mono-tabular rounded border outline-none"
                      style={{
                        backgroundColor: 'var(--bg-canvas)',
                        borderColor: 'var(--border-subtle)',
                      }}
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="block text-[11px]" style={{ color: 'var(--text-muted)' }}>
                      {t.gameDevModal.spritesheet.padding}
                    </span>
                    <input
                      type="number"
                      min={0}
                      max={16}
                      value={sheetPadding}
                      onChange={(e) =>
                        setSheetPadding(Math.max(0, Math.min(16, Number(e.target.value) || 0)))
                      }
                      className="w-full px-2 py-1 text-xs font-mono-tabular rounded border outline-none"
                      style={{
                        backgroundColor: 'var(--bg-canvas)',
                        borderColor: 'var(--border-subtle)',
                      }}
                    />
                  </label>
                </div>

                <button
                  type="button"
                  disabled={!validSheetImg || sheetBusy}
                  onClick={handleProcessSheet}
                  className="w-full px-3 py-2 text-xs font-semibold rounded cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                  style={{
                    backgroundColor: 'var(--accent)',
                    color: 'var(--accent-fg)',
                  }}
                >
                  {sheetBusy
                    ? t.gameDevModal.spritesheet.processing
                    : t.gameDevModal.spritesheet.processButton}
                </button>

                {sheetMeta && (
                  <div className="space-y-2 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                    <div className="text-xs font-mono-tabular" style={{ color: 'var(--text-secondary)' }}>
                      {sheetMeta.meta.frameCount} {t.gameDevModal.spritesheet.metaSummary} ·{' '}
                      {sheetMeta.meta.frameWidth}×{sheetMeta.meta.frameHeight} px
                    </div>
                    <button
                      type="button"
                      onClick={handleDownloadSheetPng}
                      className="w-full flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs rounded border cursor-pointer"
                      style={{
                        backgroundColor: 'var(--bg-elevated)',
                        borderColor: 'var(--border-strong)',
                      }}
                    >
                      <Download className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                      <span>{t.gameDevModal.spritesheet.downloadPng}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadSheetJson}
                      className="w-full flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs rounded border cursor-pointer"
                      style={{
                        backgroundColor: 'var(--bg-elevated)',
                        borderColor: 'var(--border-strong)',
                      }}
                    >
                      <Download className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                      <span>{t.gameDevModal.spritesheet.downloadJson}</span>
                    </button>
                  </div>
                )}

                <p className="text-[11px] leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                  {t.gameDevModal.spritesheet.emptyHint}
                </p>
              </div>

              {/* Sprite Sheet Preview Stage */}
              <div
                className="md:col-span-2 min-h-[280px] rounded border viewport-grid-bg flex items-center justify-center p-4 overflow-auto"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                {sheetPreviewUrl ? (
                  <img
                    src={sheetPreviewUrl}
                    alt={sheetName}
                    referrerPolicy="no-referrer"
                    className="max-w-full max-h-[400px] object-contain pixelated-canvas border"
                    style={{ borderColor: 'var(--border-strong)' }}
                  />
                ) : validSheetImg ? (
                  <div className="relative inline-block">
                    <img
                      src={validSheetImg.src}
                      alt={sheetName}
                      referrerPolicy="no-referrer"
                      className="max-w-full max-h-[380px] object-contain border"
                      style={{ borderColor: 'var(--border-strong)' }}
                    />
                    <div
                      className="absolute inset-0 pointer-events-none grid"
                      style={{
                        gridTemplateColumns: `repeat(${sheetCols}, minmax(0, 1fr))`,
                        gridTemplateRows: `repeat(${sheetRows}, minmax(0, 1fr))`,
                      }}
                    >
                      {Array.from({ length: sheetCols * sheetRows }).map((_, idx) => (
                        <div
                          key={idx}
                          className="border"
                          style={{ borderColor: 'var(--accent)' }}
                        />
                      ))}
                    </div>
                  </div>
                ) : (
                  <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                    {t.gameDevModal.spritesheet.emptyHint}
                  </span>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: SHADER CODE EXPORTER */}
          {tab === 'shader' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div
                  className="flex items-center p-0.5 rounded border"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setShaderEngine('godot')}
                    className="px-3 py-1 text-xs font-medium rounded-sm cursor-pointer"
                    style={{
                      backgroundColor:
                        shaderEngine === 'godot' ? 'var(--bg-elevated)' : 'transparent',
                      color:
                        shaderEngine === 'godot' ? 'var(--text-primary)' : 'var(--text-secondary)',
                    }}
                  >
                    {t.gameDevModal.shader.engineGodot}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShaderEngine('unity')}
                    className="px-3 py-1 text-xs font-medium rounded-sm cursor-pointer"
                    style={{
                      backgroundColor:
                        shaderEngine === 'unity' ? 'var(--bg-elevated)' : 'transparent',
                      color:
                        shaderEngine === 'unity' ? 'var(--text-primary)' : 'var(--text-secondary)',
                    }}
                  >
                    {t.gameDevModal.shader.engineUnity}
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopyShader}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded border cursor-pointer"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-strong)',
                    }}
                  >
                    {copiedShader ? (
                      <Check className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                    ) : (
                      <Copy className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                    )}
                    <span>
                      {copiedShader
                        ? t.gameDevModal.shader.copied
                        : t.gameDevModal.shader.copyCode}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={handleDownloadShader}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded cursor-pointer"
                    style={{
                      backgroundColor: 'var(--accent)',
                      color: 'var(--accent-fg)',
                    }}
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{t.gameDevModal.shader.downloadFile}</span>
                  </button>
                </div>
              </div>

              {showDiffusionShaderNote && (
                <div
                  className="px-3 py-2 text-xs rounded border"
                  style={{
                    backgroundColor: 'var(--accent-soft)',
                    borderColor: 'var(--accent)',
                    color: 'var(--text-primary)',
                  }}
                >
                  {t.gameDevModal.shader.diffusionNote}
                </div>
              )}

              <pre
                className="p-3.5 rounded border text-xs font-mono-tabular overflow-auto max-h-[420px] leading-relaxed select-text"
                style={{
                  backgroundColor: 'var(--bg-viewport)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                <code>{shaderCode}</code>
              </pre>
            </div>
          )}

          {/* TAB 3: BATCH PROCESSING */}
          {tab === 'batch' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={batchRunning}
                    onClick={handleAddBatchFiles}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded border cursor-pointer disabled:opacity-50"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-strong)',
                    }}
                  >
                    <Plus className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                    <span>{t.gameDevModal.batch.addFiles}</span>
                  </button>

                  {batchQueue.length > 0 && !batchRunning && (
                    <button
                      type="button"
                      onClick={() => setBatchQueue([])}
                      className="flex items-center gap-1.5 px-3 py-1.5 text-xs rounded border cursor-pointer"
                      style={{
                        backgroundColor: 'var(--bg-canvas)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-secondary)',
                      }}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{t.gameDevModal.batch.clearDone}</span>
                    </button>
                  )}
                </div>

                {batchRunning ? (
                  <button
                    type="button"
                    onClick={() => batchAbortRef.current?.abort()}
                    className="px-3.5 py-1.5 text-xs font-semibold rounded border cursor-pointer"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--danger)',
                      color: 'var(--danger)',
                    }}
                  >
                    {t.gameDevModal.batch.cancelBatch}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={batchQueue.filter((i) => i.status !== 'done').length === 0}
                    onClick={handleStartBatch}
                    className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                    style={{
                      backgroundColor: 'var(--accent)',
                      color: 'var(--accent-fg)',
                    }}
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{t.gameDevModal.batch.startBatch}</span>
                  </button>
                )}
              </div>

              {batchQueue.length === 0 ? (
                <div
                  className="py-12 px-4 rounded border text-center text-xs"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-muted)',
                  }}
                >
                  {t.gameDevModal.batch.emptyHint}
                </div>
              ) : (
                <div
                  className="rounded border overflow-hidden"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <table className="w-full text-xs text-left border-collapse">
                    <thead>
                      <tr
                        className="border-b"
                        style={{
                          backgroundColor: 'var(--bg-canvas)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--text-muted)',
                        }}
                      >
                        <th className="px-3 py-2 font-medium">{t.gameDevModal.batch.colFile}</th>
                        <th className="px-3 py-2 font-medium text-right">
                          {t.gameDevModal.batch.colSize}
                        </th>
                        <th className="px-3 py-2 font-medium text-right">
                          {t.gameDevModal.batch.colStatus}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                      {batchQueue.map((item) => (
                        <tr key={item.id}>
                          <td className="px-3 py-2 font-mono-tabular truncate max-w-[260px]">
                            {item.name}
                          </td>
                          <td
                            className="px-3 py-2 font-mono-tabular text-right"
                            style={{ color: 'var(--text-secondary)' }}
                          >
                            {(item.sizeBytes / 1024).toFixed(1)} KB
                          </td>
                          <td
                            className="px-3 py-2 font-mono-tabular text-right"
                            style={{
                              color:
                                item.status === 'done'
                                  ? 'var(--accent)'
                                  : item.status === 'error'
                                    ? 'var(--danger)'
                                    : item.status === 'cancelled'
                                      ? 'var(--text-muted)'
                                      : 'var(--text-primary)',
                            }}
                          >
                            {t.gameDevModal.batch.statuses[item.status]}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
