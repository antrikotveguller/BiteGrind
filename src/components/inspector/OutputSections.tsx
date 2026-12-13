import { Code2, Download, Grid, Layers } from 'lucide-react';
import { computeResizeDimensions } from '../../engine/modules';
import { useI18n } from '../../i18n';
import { getMediaAdapter } from '../../services/mediaAdapter';
import {
  LoadedMedia,
  ResizeCanvasConfig,
} from '../../types/media';
import { GameDevTab } from '../GameDevToolsModal';
import { CollapsibleSection } from './InspectorShared';

interface GameDevToolsSectionProps {
  onOpenGameDevTool: (tab: GameDevTab) => void;
  embedded?: boolean;
}

export function GameDevToolsSection({ onOpenGameDevTool, embedded = false }: GameDevToolsSectionProps) {
  const { t } = useI18n();
  const adapter = getMediaAdapter();
  const content = (
    <div className="space-y-1.5">
      <button
        type="button"
        onClick={() => onOpenGameDevTool('spritesheet')}
        className="w-full flex items-center gap-2 px-2.5 py-2 text-xs font-medium rounded border transition-colors cursor-pointer"
        style={{
          backgroundColor: 'var(--bg-canvas)',
          borderColor: 'var(--border-subtle)',
          color: 'var(--text-primary)',
        }}
      >
        <Grid className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
        <span className="truncate">{t.inspector.gameDev.openSpriteSheet}</span>
      </button>

      <button
        type="button"
        onClick={() => onOpenGameDevTool('shader')}
        className="w-full flex items-center gap-2 px-2.5 py-2 text-xs font-medium rounded border transition-colors cursor-pointer"
        style={{
          backgroundColor: 'var(--bg-canvas)',
          borderColor: 'var(--border-subtle)',
          color: 'var(--text-primary)',
        }}
      >
        <Code2 className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
        <span className="truncate">{t.inspector.gameDev.openShaderExport}</span>
      </button>

      <button
        type="button"
        onClick={() => onOpenGameDevTool('batch')}
        className="w-full flex items-center gap-2 px-2.5 py-2 text-xs font-medium rounded border transition-colors cursor-pointer"
        style={{
          backgroundColor: 'var(--bg-canvas)',
          borderColor: 'var(--border-subtle)',
          color: 'var(--text-primary)',
        }}
      >
        <Layers className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
        <span className="truncate">{t.inspector.gameDev.openBatch}</span>
      </button>

      <div className="pt-1 text-[11px] font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
        {adapter.isDesktopRuntime()
          ? t.inspector.gameDev.runtimeDesktop
          : t.inspector.gameDev.runtimeBrowser}
      </div>
    </div>
  );

  if (embedded) {
    return content;
  }

  return (
    <CollapsibleSection title={t.inspector.sections.gameDevTools} defaultOpen={false}>
      {content}
    </CollapsibleSection>
  );
}

interface ExportSectionProps {
  media: LoadedMedia | null;
  cropPixelW: number;
  cropPixelH: number;
  resize: ResizeCanvasConfig;
  exportFormat: 'png' | 'webp' | 'jpeg';
  exportScale: 1 | 2;
  exportFilename: string;
  isExporting: boolean;
  onExportFormatChange: (fmt: 'png' | 'webp' | 'jpeg') => void;
  onExportScaleChange: (scale: 1 | 2) => void;
  onExportFilenameChange: (name: string) => void;
  onExportImageOrFrame: () => void;
  isOpen?: boolean;
  onToggle?: () => void;
}

export function ExportSection({
  media,
  cropPixelW,
  cropPixelH,
  resize,
  exportFormat,
  exportScale,
  exportFilename,
  isExporting,
  onExportFormatChange,
  onExportScaleChange,
  onExportFilenameChange,
  onExportImageOrFrame,
  isOpen,
  onToggle,
}: ExportSectionProps) {
  const { t } = useI18n();
  const baseDims =
    media && cropPixelW > 0 && cropPixelH > 0
      ? computeResizeDimensions(cropPixelW, cropPixelH, resize)
      : null;
  const maxBaseDim = baseDims ? Math.max(baseDims.outW, baseDims.outH) : 0;
  const willClampExport = Boolean(
    baseDims && (baseDims.wasClamped || (exportScale > 1 && maxBaseDim * exportScale > 4096))
  );
  const effectiveScale =
    baseDims && maxBaseDim > 0 ? Math.min(exportScale, 4096 / maxBaseDim) : exportScale;
  const finalExportW = baseDims ? Math.max(1, Math.round(baseDims.outW * effectiveScale)) : 0;
  const finalExportH = baseDims ? Math.max(1, Math.round(baseDims.outH * effectiveScale)) : 0;

  return (
    <CollapsibleSection
      title={t.inspector.sections.export}
      defaultOpen={true}
      isOpen={isOpen}
      onToggle={onToggle}
    >
      <div className="grid grid-cols-2 gap-2">
        <label className="block space-y-1">
          <span className="block text-[11px]" style={{ color: 'var(--text-muted)' }}>
            {t.inspector.export.formatLabel}
          </span>
          <select
            value={exportFormat}
            onChange={(e) => onExportFormatChange(e.target.value as 'png' | 'webp' | 'jpeg')}
            className="w-full px-2 py-1.5 text-xs font-mono-tabular rounded border outline-none cursor-pointer"
            style={{
              backgroundColor: 'var(--bg-canvas)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            <option value="png">PNG</option>
            <option value="webp">WebP</option>
            <option value="jpeg">JPEG</option>
          </select>
        </label>

        <label className="block space-y-1">
          <span className="block text-[11px]" style={{ color: 'var(--text-muted)' }}>
            {t.inspector.export.scaleLabel}
          </span>
          <select
            value={exportScale}
            onChange={(e) => onExportScaleChange(Number(e.target.value) as 1 | 2)}
            className="w-full px-2 py-1.5 text-xs font-mono-tabular rounded border outline-none cursor-pointer"
            style={{
              backgroundColor: 'var(--bg-canvas)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            <option value={1}>1×</option>
            <option value={2}>2×</option>
          </select>
        </label>
      </div>

      <label className="block space-y-1">
        <span className="block text-[11px]" style={{ color: 'var(--text-muted)' }}>
          {t.inspector.export.filenameLabel}
        </span>
        <input
          type="text"
          value={exportFilename}
          onChange={(e) => onExportFilenameChange(e.target.value)}
          className="w-full px-2.5 py-1.5 text-xs font-mono-tabular rounded border outline-none"
          style={{
            backgroundColor: 'var(--bg-canvas)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-primary)',
          }}
        />
      </label>

      <button
        type="button"
        disabled={!media || isExporting}
        onClick={onExportImageOrFrame}
        className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold rounded transition-colors whitespace-nowrap cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
        style={{
          backgroundColor: 'var(--accent)',
          color: 'var(--accent-fg)',
        }}
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span>{t.inspector.export.exportImage}</span>
      </button>

      {media && willClampExport && (
        <p className="text-[11px] leading-snug font-mono-tabular" style={{ color: 'var(--accent)' }}>
          {t.inspector.export.clampedLimitHint} ({finalExportW}×{finalExportH} px)
        </p>
      )}

      {!media && (
        <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
          {t.inspector.export.noMediaDisabled}
        </p>
      )}
    </CollapsibleSection>
  );
}
