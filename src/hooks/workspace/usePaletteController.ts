import { Dispatch, MutableRefObject, SetStateAction, useCallback } from 'react';
import { FramePipeline } from '../../engine/framePipeline';
import { generateShadeHex, getBuiltinPaletteColors, normalizeHex } from '../../engine/palettes';
import { CropRect, LoadedMedia, PaletteId, PipelineConfig, ViewportState } from '../../types/media';

interface UsePaletteControllerParams {
  mediaRef: MutableRefObject<LoadedMedia | null>;
  pipelineRef: MutableRefObject<FramePipeline | null>;
  configRef: MutableRefObject<PipelineConfig>;
  cropRef: MutableRefObject<CropRect>;
  viewportRef: MutableRefObject<ViewportState>;
  selectedPaletteIndexRef: MutableRefObject<number>;
  getActiveFrameSource: (timeOverride?: number) => CanvasImageSource | null;
  setConfig: Dispatch<SetStateAction<PipelineConfig>>;
  setViewport: Dispatch<SetStateAction<ViewportState>>;
  setSelectedPaletteIndex: Dispatch<SetStateAction<number>>;
}

export function usePaletteController({
  mediaRef,
  pipelineRef,
  configRef,
  cropRef,
  viewportRef,
  selectedPaletteIndexRef,
  getActiveFrameSource,
  setConfig,
  setViewport,
  setSelectedPaletteIndex,
}: UsePaletteControllerParams) {
  const selectPalettePreset = useCallback(
    (paletteId: PaletteId) => {
      setSelectedPaletteIndex(0);
      setConfig((prev) => {
        if (paletteId === 'none') {
          return { ...prev, paletteId: 'none' };
        }
        if (paletteId === 'custom' || paletteId === 'extracted') {
          return {
            ...prev,
            paletteId,
            paletteColors:
              prev.paletteColors.length >= 2
                ? prev.paletteColors
                : getBuiltinPaletteColors('espresso-2bit'),
          };
        }
        return {
          ...prev,
          paletteId,
          paletteColors: getBuiltinPaletteColors(paletteId),
        };
      });
      if (paletteId === 'none') {
        setViewport((prev) => ({ ...prev, isEyedropperActive: false }));
      }
    },
    [setConfig, setSelectedPaletteIndex, setViewport]
  );

  const extractPaletteFromActiveMedia = useCallback(() => {
    const m = mediaRef.current;
    const pipeline = pipelineRef.current;
    if (!m || !pipeline) return;
    const source = getActiveFrameSource();
    if (!source) return;

    const extracted = pipeline.extractPalette(
      source,
      m.width,
      m.height,
      cropRef.current,
      configRef.current.extractColorCount
    );
    setSelectedPaletteIndex(0);
    setConfig((prev) => ({
      ...prev,
      paletteId: 'extracted',
      paletteColors: extracted,
    }));
  }, [configRef, cropRef, getActiveFrameSource, mediaRef, pipelineRef, setConfig, setSelectedPaletteIndex]);

  const updateCustomPaletteColor = useCallback(
    (index: number, hex: string) => {
      const norm = normalizeHex(hex);
      setConfig((prev) => {
        const next = [...prev.paletteColors];
        if (index < 0 || index >= next.length) return prev;
        next[index] = norm;
        return { ...prev, paletteId: 'custom', paletteColors: next };
      });
    },
    [setConfig]
  );

  const addCustomPaletteColor = useCallback(() => {
    const cur = configRef.current;
    const baseColors =
      cur.paletteId === 'none' || cur.paletteColors.length < 2
        ? getBuiltinPaletteColors('espresso-2bit')
        : cur.paletteColors;
    if (baseColors.length >= 32) return;
    const nextIdx = baseColors.length;

    setConfig((prev) => {
      const prevBase =
        prev.paletteId === 'none' || prev.paletteColors.length < 2
          ? getBuiltinPaletteColors('espresso-2bit')
          : prev.paletteColors;
      if (prevBase.length >= 32) return prev;
      return {
        ...prev,
        paletteId: 'custom',
        paletteColors: [...prevBase, '#C87D55'],
      };
    });
    setSelectedPaletteIndex(nextIdx);
  }, [configRef, setConfig, setSelectedPaletteIndex]);

  const removeCustomPaletteColor = useCallback(
    (index: number) => {
      const cur = configRef.current;
      if (cur.paletteColors.length <= 2 || index < 0 || index >= cur.paletteColors.length) return;
      const nextLen = cur.paletteColors.length - 1;

      setConfig((prev) => {
        if (prev.paletteColors.length <= 2) return prev;
        const nextColors = prev.paletteColors.filter((_, idx) => idx !== index);
        return {
          ...prev,
          paletteId: 'custom',
          paletteColors: nextColors,
        };
      });
      setSelectedPaletteIndex((prevIdx) => {
        if (prevIdx > index) return prevIdx - 1;
        return Math.max(0, Math.min(prevIdx, nextLen - 1));
      });
    },
    [configRef, setConfig, setSelectedPaletteIndex]
  );

  const moveCustomPaletteColor = useCallback(
    (index: number, delta: -1 | 1) => {
      const curLen = configRef.current.paletteColors.length;
      const target = index + delta;
      if (index < 0 || index >= curLen || target < 0 || target >= curLen) return;

      setConfig((prev) => {
        const tIdx = index + delta;
        if (
          index < 0 ||
          index >= prev.paletteColors.length ||
          tIdx < 0 ||
          tIdx >= prev.paletteColors.length
        ) {
          return prev;
        }
        const next = [...prev.paletteColors];
        const temp = next[index];
        next[index] = next[tIdx];
        next[tIdx] = temp;
        return {
          ...prev,
          paletteId: 'custom',
          paletteColors: next,
        };
      });
      setSelectedPaletteIndex((cur) => {
        if (cur === index) return target;
        if (cur === target) return index;
        return cur;
      });
    },
    [configRef, setConfig, setSelectedPaletteIndex]
  );

  const generateCustomPaletteShade = useCallback(
    (index: number, direction: 'dark' | 'light') => {
      const cur = configRef.current;
      if (cur.paletteColors.length >= 32) return;
      const safeIdx = Math.max(0, Math.min(index, cur.paletteColors.length - 1));
      const insertAt = safeIdx + 1;

      setConfig((prev) => {
        if (prev.paletteColors.length >= 32) return prev;
        const prevSafeIdx = Math.max(0, Math.min(index, prev.paletteColors.length - 1));
        const baseHex = prev.paletteColors[prevSafeIdx] ?? '#888888';
        const shade = generateShadeHex(baseHex, direction);
        const next = [...prev.paletteColors];
        next.splice(prevSafeIdx + 1, 0, shade);
        return {
          ...prev,
          paletteId: 'custom',
          paletteColors: next,
        };
      });
      setSelectedPaletteIndex(insertAt);
    },
    [configRef, setConfig, setSelectedPaletteIndex]
  );

  const toggleEyedropper = useCallback(() => {
    const nextActive = !viewportRef.current.isEyedropperActive;
    setViewport((prev) => ({
      ...prev,
      isEyedropperActive: nextActive,
      isMaskBrushActive: nextActive ? false : prev.isMaskBrushActive,
      isCutoutBrushActive: nextActive ? false : prev.isCutoutBrushActive,
      isCutoutPickerActive: nextActive ? false : prev.isCutoutPickerActive,
      isPanToolActive: nextActive ? false : prev.isPanToolActive,
      showCropOverlay: nextActive ? false : prev.showCropOverlay,
    }));
    if (nextActive) {
      setConfig((cfg) => {
        if (cfg.paletteId === 'custom' || cfg.paletteId === 'extracted') {
          return cfg.paletteColors.length >= 2
            ? cfg
            : { ...cfg, paletteId: 'custom', paletteColors: getBuiltinPaletteColors('espresso-2bit') };
        }
        return {
          ...cfg,
          paletteId: 'custom',
          paletteColors:
            cfg.paletteId === 'none' || cfg.paletteColors.length < 2
              ? getBuiltinPaletteColors('espresso-2bit')
              : [...cfg.paletteColors],
        };
      });
    }
  }, [setConfig, setViewport, viewportRef]);

  const pickColorFromCanvas = useCallback(
    (hex: string) => {
      const norm = normalizeHex(hex);
      const curIdx = selectedPaletteIndexRef.current;
      setConfig((prev) => {
        const baseColors =
          prev.paletteId === 'none' || prev.paletteColors.length < 2
            ? getBuiltinPaletteColors('espresso-2bit')
            : [...prev.paletteColors];
        const idx = Math.max(0, Math.min(curIdx, baseColors.length - 1));
        baseColors[idx] = norm;
        return {
          ...prev,
          paletteId: 'custom',
          paletteColors: baseColors,
        };
      });
    },
    [selectedPaletteIndexRef, setConfig]
  );

  const copyPaletteToCustom = useCallback(() => {
    setSelectedPaletteIndex(0);
    setConfig((prev) => ({
      ...prev,
      paletteId: 'custom',
      paletteColors:
        prev.paletteColors.length >= 2
          ? [...prev.paletteColors]
          : getBuiltinPaletteColors('espresso-2bit'),
    }));
  }, [setConfig, setSelectedPaletteIndex]);

  return {
    selectPalettePreset,
    extractPaletteFromActiveMedia,
    updateCustomPaletteColor,
    addCustomPaletteColor,
    removeCustomPaletteColor,
    moveCustomPaletteColor,
    generateCustomPaletteShade,
    toggleEyedropper,
    pickColorFromCanvas,
    copyPaletteToCustom,
  };
}
