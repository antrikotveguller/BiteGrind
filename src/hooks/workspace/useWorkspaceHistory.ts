import { useCallback, useMemo, useRef, useState } from 'react';
import { EffectMaskSnapshot, MaskBuffer } from '../../engine/masking';
import { CutoutMaskBuffer, CutoutMaskSnapshot } from '../../engine/modules';
import {
  AdjustmentsConfig,
  CropPresetId,
  CropRect,
  CropShapeConfig,
  CutoutConfig,
  MaskConfig,
  PipelineConfig,
  ResizeCanvasConfig,
} from '../../types/media';

export interface WorkspaceSnapshot {
  crop: CropRect;
  cropPreset: CropPresetId;
  cropShape: CropShapeConfig;
  resize: ResizeCanvasConfig;
  cutout: CutoutConfig;
  cutoutMask: CutoutMaskSnapshot | null;
  adjustments: AdjustmentsConfig;
  config: PipelineConfig;
  maskConfig: MaskConfig;
  effectMask: EffectMaskSnapshot | null;
}

const MAX_HISTORY_ENTRIES = 25;
const MAX_HISTORY_BYTES = 48 * 1024 * 1024;
const COALESCE_WINDOW_MS = 450;

function estimateSnapshotBytes(snap: WorkspaceSnapshot): number {
  let bytes = 4096;
  if (snap.cutoutMask) {
    bytes += snap.cutoutMask.eraseData.byteLength + snap.cutoutMask.restoreData.byteLength;
  }
  if (snap.effectMask) {
    bytes += snap.effectMask.alphaData.byteLength;
  }
  return bytes;
}

function enforceHistoryBudget(
  past: WorkspaceSnapshot[],
  future: WorkspaceSnapshot[],
  prioritize: 'past' | 'future'
): void {
  while (past.length > MAX_HISTORY_ENTRIES) {
    past.shift();
  }
  while (future.length > MAX_HISTORY_ENTRIES) {
    future.shift();
  }

  let totalBytes = 0;
  for (const s of past) totalBytes += estimateSnapshotBytes(s);
  for (const s of future) totalBytes += estimateSnapshotBytes(s);

  while (totalBytes > MAX_HISTORY_BYTES) {
    if (prioritize === 'past') {
      if (future.length > 0) {
        totalBytes -= estimateSnapshotBytes(future.shift()!);
      } else if (past.length > 1) {
        totalBytes -= estimateSnapshotBytes(past.shift()!);
      } else {
        break;
      }
    } else {
      if (past.length > 0) {
        totalBytes -= estimateSnapshotBytes(past.shift()!);
      } else if (future.length > 1) {
        totalBytes -= estimateSnapshotBytes(future.shift()!);
      } else {
        break;
      }
    }
  }
}

function cloneSnapshotData(
  snap: WorkspaceSnapshot,
  cutoutMask: CutoutMaskSnapshot | null,
  effectMask: EffectMaskSnapshot | null
): WorkspaceSnapshot {
  return {
    crop: { ...snap.crop },
    cropPreset: snap.cropPreset,
    cropShape: { ...snap.cropShape },
    resize: { ...snap.resize },
    cutout: {
      ...snap.cutout,
      keySeed: snap.cutout.keySeed ? { ...snap.cutout.keySeed } : null,
    },
    cutoutMask,
    adjustments: { ...snap.adjustments },
    config: {
      ...snap.config,
      paletteColors: [...snap.config.paletteColors],
      postFx: { ...snap.config.postFx },
      weightMap: { ...snap.config.weightMap },
    },
    maskConfig: { ...snap.maskConfig },
    effectMask,
  };
}

interface UseWorkspaceHistoryParams {
  getCurrentSnapshot: () => WorkspaceSnapshot;
  applySnapshot: (snap: WorkspaceSnapshot) => void;
  cutoutBufferRef: React.MutableRefObject<CutoutMaskBuffer | null>;
  maskBufferRef: React.MutableRefObject<MaskBuffer | null>;
}

export function useWorkspaceHistory({
  getCurrentSnapshot,
  applySnapshot,
  cutoutBufferRef,
  maskBufferRef,
}: UseWorkspaceHistoryParams) {
  const pastRef = useRef<WorkspaceSnapshot[]>([]);
  const futureRef = useRef<WorkspaceSnapshot[]>([]);
  const lastCoalesceKeyRef = useRef<string | null>(null);
  const lastPushTimeRef = useRef<number>(0);
  const activeTransactionKeyRef = useRef<string | null>(null);
  const isRestoringRef = useRef<boolean>(false);

  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);

  const syncFlags = useCallback(() => {
    setCanUndo(pastRef.current.length > 0);
    setCanRedo(futureRef.current.length > 0);
  }, []);

  const captureFullSnapshot = useCallback((): WorkspaceSnapshot => {
    const base = getCurrentSnapshot();
    const cutoutSnap = cutoutBufferRef.current?.hasStrokes()
      ? cutoutBufferRef.current.cloneSnapshot()
      : null;
    const effectSnap = maskBufferRef.current?.hasStrokes()
      ? maskBufferRef.current.cloneSnapshot()
      : null;
    return cloneSnapshotData(base, cutoutSnap, effectSnap);
  }, [cutoutBufferRef, getCurrentSnapshot, maskBufferRef]);

  const recordCheckpoint = useCallback(
    (coalesceKey?: string) => {
      if (isRestoringRef.current) return;
      if (activeTransactionKeyRef.current !== null) {
        if (coalesceKey && activeTransactionKeyRef.current === coalesceKey) {
          return;
        }
        activeTransactionKeyRef.current = null;
      }
      const now = Date.now();
      if (
        coalesceKey &&
        lastCoalesceKeyRef.current === coalesceKey &&
        now - lastPushTimeRef.current < COALESCE_WINDOW_MS
      ) {
        lastPushTimeRef.current = now;
        return;
      }

      const snap = captureFullSnapshot();
      const past = pastRef.current;
      past.push(snap);
      futureRef.current = [];
      enforceHistoryBudget(past, futureRef.current, 'past');
      lastCoalesceKeyRef.current = coalesceKey ?? null;
      lastPushTimeRef.current = now;
      syncFlags();
    },
    [captureFullSnapshot, syncFlags]
  );

  const beginTransaction = useCallback(
    (transactionKey: string) => {
      if (isRestoringRef.current) return;
      activeTransactionKeyRef.current = null;
      lastCoalesceKeyRef.current = null;
      lastPushTimeRef.current = 0;
      recordCheckpoint(transactionKey);
      activeTransactionKeyRef.current = transactionKey;
    },
    [recordCheckpoint]
  );

  const endTransaction = useCallback(() => {
    activeTransactionKeyRef.current = null;
    lastCoalesceKeyRef.current = null;
    lastPushTimeRef.current = 0;
  }, []);

  const endGestureCoalescing = useCallback(() => {
    endTransaction();
  }, [endTransaction]);

  const undo = useCallback(() => {
    if (pastRef.current.length === 0) return;
    const target = pastRef.current.pop()!;
    const current = captureFullSnapshot();
    futureRef.current.push(current);
    enforceHistoryBudget(pastRef.current, futureRef.current, 'future');

    isRestoringRef.current = true;
    try {
      cutoutBufferRef.current?.restoreSnapshot(target.cutoutMask);
      maskBufferRef.current?.restoreSnapshot(target.effectMask);
      applySnapshot(target);
    } finally {
      isRestoringRef.current = false;
      activeTransactionKeyRef.current = null;
      lastCoalesceKeyRef.current = null;
      syncFlags();
    }
  }, [applySnapshot, captureFullSnapshot, cutoutBufferRef, maskBufferRef, syncFlags]);

  const redo = useCallback(() => {
    if (futureRef.current.length === 0) return;
    const target = futureRef.current.pop()!;
    const current = captureFullSnapshot();
    pastRef.current.push(current);
    enforceHistoryBudget(pastRef.current, futureRef.current, 'past');

    isRestoringRef.current = true;
    try {
      cutoutBufferRef.current?.restoreSnapshot(target.cutoutMask);
      maskBufferRef.current?.restoreSnapshot(target.effectMask);
      applySnapshot(target);
    } finally {
      isRestoringRef.current = false;
      activeTransactionKeyRef.current = null;
      lastCoalesceKeyRef.current = null;
      syncFlags();
    }
  }, [applySnapshot, captureFullSnapshot, cutoutBufferRef, maskBufferRef, syncFlags]);

  const clearHistory = useCallback(() => {
    pastRef.current = [];
    futureRef.current = [];
    activeTransactionKeyRef.current = null;
    lastCoalesceKeyRef.current = null;
    lastPushTimeRef.current = 0;
    syncFlags();
  }, [syncFlags]);

  return useMemo(
    () => ({
      canUndo,
      canRedo,
      recordCheckpoint,
      beginTransaction,
      endTransaction,
      endGestureCoalescing,
      undo,
      redo,
      clearHistory,
    }),
    [
      canUndo,
      canRedo,
      recordCheckpoint,
      beginTransaction,
      endTransaction,
      endGestureCoalescing,
      undo,
      redo,
      clearHistory,
    ]
  );
}
