import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { GripHorizontal, LocateFixed, Minus, RotateCcw, X } from 'lucide-react';
import { useI18n } from '../../i18n';
import { InspectorEmbeddedProvider } from './InspectorShared';

interface FloatingRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

type ResizeDirection = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw';

interface FloatingToolWindowProps {
  title: string;
  statusHint?: string;
  icon?: React.ReactNode;
  boundsRef: React.RefObject<HTMLDivElement | null>;
  minimized?: boolean;
  onResetTool?: () => void;
  resetToolTitle?: string;
  onMinimize: () => void;
  onClose: () => void;
  children: React.ReactNode;
}

const STAGE_MARGIN = 8;

function getStageDimensions(boundsEl: HTMLDivElement | null) {
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
  if (boundsEl) {
    const r = boundsEl.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) {
      return { stageW: r.width, stageH: r.height, vw, vh };
    }
  }
  return {
    stageW: vw,
    stageH: Math.max(240, vh - 120),
    vw,
    vh,
  };
}

function getBoundsLimits(boundsEl: HTMLDivElement | null) {
  const { stageW, stageH, vw, vh } = getStageDimensions(boundsEl);
  const availW = Math.max(200, stageW - STAGE_MARGIN * 2);
  const availH = Math.max(180, stageH - STAGE_MARGIN * 2);
  const minW = Math.min(280, availW);
  const minH = Math.min(220, availH);
  const maxW = Math.max(minW, Math.min(Math.floor(vw * 0.9), availW));
  const maxH = Math.max(minH, Math.min(Math.floor(vh * 0.75), availH));
  return { stageW, stageH, minW, minH, maxW, maxH };
}

function clampFloatingRect(rect: FloatingRect, boundsEl: HTMLDivElement | null): FloatingRect {
  const { stageW, stageH, minW, minH, maxW, maxH } = getBoundsLimits(boundsEl);
  const width = Math.round(Math.max(minW, Math.min(maxW, rect.width)));
  const height = Math.round(Math.max(minH, Math.min(maxH, rect.height)));
  const maxX = Math.max(STAGE_MARGIN, stageW - width - STAGE_MARGIN);
  const maxY = Math.max(STAGE_MARGIN, stageH - height - STAGE_MARGIN);
  const x = Math.round(Math.max(STAGE_MARGIN, Math.min(maxX, rect.x)));
  const y = Math.round(Math.max(STAGE_MARGIN, Math.min(maxY, rect.y)));
  return { x, y, width, height };
}

function computeDefaultRect(boundsEl: HTMLDivElement | null): FloatingRect {
  const { stageW, stageH, minW, minH, maxW, maxH } = getBoundsLimits(boundsEl);
  const isCompact = stageW < 640;
  const targetW = isCompact
    ? Math.min(stageW - STAGE_MARGIN * 2, maxW)
    : Math.min(344, maxW);
  const targetH = isCompact
    ? Math.min(Math.round(stageH * 0.56), maxH)
    : Math.min(396, maxH);
  const width = Math.max(minW, Math.min(maxW, targetW));
  const height = Math.max(minH, Math.min(maxH, targetH));
  const x = isCompact
    ? Math.max(STAGE_MARGIN, Math.round((stageW - width) / 2))
    : Math.max(STAGE_MARGIN, stageW - width - 16);
  const y = Math.max(STAGE_MARGIN, stageH - height - 16);
  return clampFloatingRect({ x, y, width, height }, boundsEl);
}

export function FloatingToolWindow({
  title,
  statusHint,
  icon,
  boundsRef,
  minimized = false,
  onResetTool,
  resetToolTitle,
  onMinimize,
  onClose,
  children,
}: FloatingToolWindowProps) {
  const { t } = useI18n();
  const [rect, setRect] = useState<FloatingRect>(() => computeDefaultRect(boundsRef.current));
  const [interacting, setInteracting] = useState(false);
  const rectRef = useRef<FloatingRect>(rect);
  rectRef.current = rect;

  const hasPositionedRef = useRef(false);
  const activeInteractionCleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      activeInteractionCleanupRef.current?.();
      activeInteractionCleanupRef.current = null;
    };
  }, []);

  useLayoutEffect(() => {
    if (!hasPositionedRef.current) {
      hasPositionedRef.current = true;
      setRect(computeDefaultRect(boundsRef.current));
    } else if (!minimized) {
      setRect((prev) => clampFloatingRect(prev, boundsRef.current));
    }
  }, [boundsRef, minimized]);

  useEffect(() => {
    const syncToBounds = () => {
      setRect((prev) => clampFloatingRect(prev, boundsRef.current));
    };

    window.addEventListener('resize', syncToBounds);
    let observer: ResizeObserver | null = null;
    if (boundsRef.current && typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(syncToBounds);
      observer.observe(boundsRef.current);
    }

    return () => {
      window.removeEventListener('resize', syncToBounds);
      observer?.disconnect();
    };
  }, [boundsRef]);

  const handleResetPosition = useCallback(() => {
    setRect(computeDefaultRect(boundsRef.current));
  }, [boundsRef]);

  const handleDragStart = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    if ((e.target as HTMLElement).closest('button')) return;
    e.preventDefault();

    activeInteractionCleanupRef.current?.();

    const startClientX = e.clientX;
    const startClientY = e.clientY;
    const startRect = rectRef.current;
    setInteracting(true);

    const onMove = (ev: PointerEvent) => {
      const dx = ev.clientX - startClientX;
      const dy = ev.clientY - startClientY;
      setRect(
        clampFloatingRect(
          {
            ...startRect,
            x: startRect.x + dx,
            y: startRect.y + dy,
          },
          boundsRef.current
        )
      );
    };

    const cleanup = () => {
      setInteracting(false);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', cleanup);
      window.removeEventListener('pointercancel', cleanup);
      if (activeInteractionCleanupRef.current === cleanup) {
        activeInteractionCleanupRef.current = null;
      }
    };

    activeInteractionCleanupRef.current = cleanup;
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', cleanup);
    window.addEventListener('pointercancel', cleanup);
  };

  const handleResizeStart = (dir: ResizeDirection, e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();

    activeInteractionCleanupRef.current?.();

    const startClientX = e.clientX;
    const startClientY = e.clientY;
    const startRect = rectRef.current;
    setInteracting(true);

    const onMove = (ev: PointerEvent) => {
      const dx = ev.clientX - startClientX;
      const dy = ev.clientY - startClientY;
      const { stageW, stageH, minW, minH, maxW, maxH } = getBoundsLimits(boundsRef.current);

      let nextX = startRect.x;
      let nextY = startRect.y;
      let nextW = startRect.width;
      let nextH = startRect.height;

      if (dir.includes('e')) {
        const maxRightW = Math.min(maxW, stageW - STAGE_MARGIN - startRect.x);
        nextW = Math.max(minW, Math.min(maxRightW, startRect.width + dx));
      } else if (dir.includes('w')) {
        const anchorRight = startRect.x + startRect.width;
        const maxLeftW = Math.min(maxW, anchorRight - STAGE_MARGIN);
        nextW = Math.max(minW, Math.min(maxLeftW, startRect.width - dx));
        nextX = anchorRight - nextW;
      }

      if (dir.includes('s')) {
        const maxBottomH = Math.min(maxH, stageH - STAGE_MARGIN - startRect.y);
        nextH = Math.max(minH, Math.min(maxBottomH, startRect.height + dy));
      } else if (dir.includes('n')) {
        const anchorBottom = startRect.y + startRect.height;
        const maxTopH = Math.min(maxH, anchorBottom - STAGE_MARGIN);
        nextH = Math.max(minH, Math.min(maxTopH, startRect.height - dy));
        nextY = anchorBottom - nextH;
      }

      setRect(
        clampFloatingRect(
          { x: nextX, y: nextY, width: nextW, height: nextH },
          boundsRef.current
        )
      );
    };

    const cleanup = () => {
      setInteracting(false);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', cleanup);
      window.removeEventListener('pointercancel', cleanup);
      if (activeInteractionCleanupRef.current === cleanup) {
        activeInteractionCleanupRef.current = null;
      }
    };

    activeInteractionCleanupRef.current = cleanup;
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', cleanup);
    window.addEventListener('pointercancel', cleanup);
  };

  return (
    <section
      role="dialog"
      aria-label={title}
      aria-hidden={minimized}
      className="absolute z-30 flex flex-col rounded-lg border floating-palette-shadow overflow-hidden select-none transition-[border-color] duration-150"
      style={{
        display: minimized ? 'none' : undefined,
        left: `${rect.x}px`,
        top: `${rect.y}px`,
        width: `${rect.width}px`,
        height: `${rect.height}px`,
        backgroundColor: 'var(--bg-panel)',
        borderColor: interacting ? 'var(--accent)' : 'var(--border-strong)',
      }}
    >
      {/* Draggable Precision Title Bar */}
      <div
        onPointerDown={handleDragStart}
        className="h-10 coarse:h-11 shrink-0 px-3 flex items-center justify-between gap-2 border-b cursor-grab active:cursor-grabbing touch-none"
        style={{
          backgroundColor: 'var(--bg-elevated)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="flex items-center gap-2 min-w-0">
          <GripHorizontal
            className="w-3.5 h-3.5 shrink-0 opacity-60"
            style={{ color: 'var(--text-muted)' }}
          />
          {icon && (
            <span
              className="w-6 h-6 rounded-md flex items-center justify-center shrink-0 border"
              style={{
                backgroundColor: 'var(--accent-soft)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              {icon}
            </span>
          )}
          <span
            className="text-xs font-semibold tracking-wide truncate"
            style={{ color: 'var(--text-primary)' }}
          >
            {title}
          </span>
          {statusHint && (
            <span
              className="text-[11px] font-medium shrink-0"
              style={{ color: 'var(--accent)' }}
            >
              · {statusHint}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {onResetTool && (
            <button
              type="button"
              onClick={onResetTool}
              title={resetToolTitle ?? t.inspector.floating.resetTool}
              aria-label={resetToolTitle ?? t.inspector.floating.resetTool}
              className="min-w-[28px] min-h-[28px] coarse:min-w-[44px] coarse:min-h-[44px] flex items-center justify-center p-1.5 coarse:p-2 rounded-md border transition-colors cursor-pointer hover:border-[color:var(--border-strong)] hover:text-[color:var(--text-primary)]"
              style={{
                backgroundColor: 'var(--bg-panel)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-secondary)',
              }}
            >
              <RotateCcw className="w-3 h-3" />
            </button>
          )}

          <button
            type="button"
            onClick={handleResetPosition}
            title={t.inspector.floating.resetPosition}
            aria-label={t.inspector.floating.resetPosition}
            className="min-w-[28px] min-h-[28px] coarse:min-w-[44px] coarse:min-h-[44px] flex items-center justify-center p-1.5 coarse:p-2 rounded-md border transition-colors cursor-pointer hover:border-[color:var(--border-strong)] hover:text-[color:var(--text-primary)]"
            style={{
              backgroundColor: 'var(--bg-panel)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-secondary)',
            }}
          >
            <LocateFixed className="w-3 h-3" />
          </button>

          <button
            type="button"
            onClick={onMinimize}
            title={t.inspector.floating.minimize}
            aria-label={t.inspector.floating.minimize}
            className="min-w-[28px] min-h-[28px] coarse:min-w-[44px] coarse:min-h-[44px] flex items-center justify-center p-1.5 coarse:p-2 rounded-md border transition-colors cursor-pointer hover:border-[color:var(--border-strong)] hover:text-[color:var(--text-primary)]"
            style={{
              backgroundColor: 'var(--bg-panel)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-secondary)',
            }}
          >
            <Minus className="w-3 h-3" />
          </button>

          <button
            type="button"
            onClick={onClose}
            title={t.inspector.floating.close}
            aria-label={t.inspector.floating.close}
            className="min-w-[28px] min-h-[28px] coarse:min-w-[44px] coarse:min-h-[44px] flex items-center justify-center p-1.5 coarse:p-2 rounded-md border transition-colors cursor-pointer hover:border-[color:var(--border-strong)] hover:text-[color:var(--text-primary)]"
            style={{
              backgroundColor: 'var(--bg-panel)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-secondary)',
            }}
          >
            <X className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* Scrollable Tool Content */}
      <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden select-text">
        <InspectorEmbeddedProvider value={true}>{children}</InspectorEmbeddedProvider>
      </div>

      {/* Edge Resize Handles */}
      <div
        onPointerDown={(e) => handleResizeStart('n', e)}
        className="absolute z-10 top-0 left-3 right-3 h-1.5 coarse:pointer-events-none cursor-ns-resize touch-none"
      />
      <div
        onPointerDown={(e) => handleResizeStart('s', e)}
        className="absolute z-10 bottom-0 left-3 right-3 h-1.5 coarse:h-3 cursor-ns-resize touch-none"
      />
      <div
        onPointerDown={(e) => handleResizeStart('w', e)}
        className="absolute z-10 left-0 top-3 bottom-3 w-1.5 coarse:w-3 cursor-ew-resize touch-none"
      />
      <div
        onPointerDown={(e) => handleResizeStart('e', e)}
        className="absolute z-10 right-0 top-3 coarse:top-12 bottom-3 w-1.5 coarse:w-3 cursor-ew-resize touch-none"
      />

      {/* Corner Resize Handles */}
      <div
        onPointerDown={(e) => handleResizeStart('nw', e)}
        className="absolute z-20 top-0 left-0 w-3 h-3 coarse:w-5 coarse:h-5 cursor-nwse-resize touch-none"
      />
      <div
        onPointerDown={(e) => handleResizeStart('ne', e)}
        className="absolute z-20 top-0 right-0 w-3 h-3 coarse:w-3 coarse:h-3 coarse:pointer-events-none cursor-nesw-resize touch-none"
      />
      <div
        onPointerDown={(e) => handleResizeStart('sw', e)}
        className="absolute z-20 bottom-0 left-0 w-3 h-3 coarse:w-5 coarse:h-5 cursor-nesw-resize touch-none"
      />
      <div
        onPointerDown={(e) => handleResizeStart('se', e)}
        title={t.inspector.floating.resizeHandle}
        aria-label={t.inspector.floating.resizeHandle}
        className="absolute z-20 bottom-0 right-0 w-4 h-4 coarse:w-5 coarse:h-5 cursor-nwse-resize touch-none flex items-end justify-end p-1 opacity-75 hover:opacity-100 transition-opacity"
      >
        <svg
          width="10"
          height="10"
          viewBox="0 0 10 10"
          fill="none"
          aria-hidden="true"
          style={{ color: 'var(--text-muted)' }}
        >
          <path d="M9 1L1 9M9 5L5 9" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" />
        </svg>
      </div>
    </section>
  );
}
