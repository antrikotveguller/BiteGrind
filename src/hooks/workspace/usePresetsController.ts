import { Dispatch, MutableRefObject, SetStateAction, useCallback, useMemo, useState } from 'react';
import {
  applyPresetToConfig,
  BUILTIN_PRESETS,
  createPresetFromConfig,
  loadUserPresets,
  parseAndValidatePresetJson,
  sanitizePresetName,
  saveUserPresets,
  serializePresetJson,
} from '../../engine/presets';
import { TranslationSchema } from '../../i18n/types';
import { MediaServiceAdapter } from '../../services/mediaAdapter';
import { CompareMode, CropPresetId, PipelineConfig, PresetProfile, ViewportState } from '../../types/media';
import { MAX_USER_PRESETS, sanitizeExportFilename, validatePresetFile } from '../../utils/security';

interface UsePresetsControllerParams {
  t: TranslationSchema;
  adapter: MediaServiceAdapter;
  configRef: MutableRefObject<PipelineConfig>;
  cropPreset: CropPresetId;
  compareMode: CompareMode;
  setConfig: Dispatch<SetStateAction<PipelineConfig>>;
  setViewport: Dispatch<SetStateAction<ViewportState>>;
  setSelectedPaletteIndex: Dispatch<SetStateAction<number>>;
  applyCropPreset?: (preset: CropPresetId) => void;
}

export function usePresetsController({
  t,
  adapter,
  configRef,
  cropPreset,
  compareMode,
  setConfig,
  setViewport,
  setSelectedPaletteIndex,
  applyCropPreset,
}: UsePresetsControllerParams) {
  const [userPresets, setUserPresets] = useState<PresetProfile[]>(() => loadUserPresets());
  const [activePresetId, setActivePresetId] = useState<string | null>(null);
  const [presetFeedback, setPresetFeedback] = useState<{
    type: 'error' | 'info';
    text: string;
  } | null>(null);

  const allPresets = useMemo<PresetProfile[]>(
    () => [
      ...BUILTIN_PRESETS.map((bp) => ({
        ...bp,
        name: t.inspector.presets.builtinNames[bp.id] ?? bp.name,
      })),
      ...userPresets,
    ],
    [t.inspector.presets.builtinNames, userPresets]
  );

  const applyPreset = useCallback(
    (preset: PresetProfile) => {
      setActivePresetId(preset.id);
      setSelectedPaletteIndex(0);
      setConfig((prev) => applyPresetToConfig(prev, preset));
      if (preset.defaults?.cropPreset) {
        applyCropPreset?.(preset.defaults.cropPreset);
      }
      if (preset.defaults?.compareMode || preset.paletteId === 'none') {
        const cm = preset.defaults?.compareMode;
        setViewport((prev) => ({
          ...prev,
          ...(cm ? { compareMode: cm } : {}),
          ...(preset.paletteId === 'none' ? { isEyedropperActive: false } : {}),
        }));
      }
      setPresetFeedback(null);
    },
    [applyCropPreset, setConfig, setSelectedPaletteIndex, setViewport]
  );

  const saveNewPreset = useCallback(
    (name: string) => {
      const created = createPresetFromConfig(name, configRef.current, {
        cropPreset,
        compareMode,
      });
      const next = [created, ...userPresets].slice(0, MAX_USER_PRESETS);
      if (!saveUserPresets(next)) {
        setPresetFeedback({ type: 'error', text: t.inspector.presets.storageQuotaError });
        return;
      }
      setUserPresets(next);
      setActivePresetId(created.id);
      setPresetFeedback(null);
    },
    [compareMode, configRef, cropPreset, t.inspector.presets.storageQuotaError, userPresets]
  );

  const overwritePreset = useCallback(
    (id: string) => {
      if (!userPresets.some((p) => p.id === id && !p.builtin)) return;
      const next = userPresets.map((p) => {
        if (p.id !== id || p.builtin) return p;
        const updated = createPresetFromConfig(p.name, configRef.current, p.defaults);
        return { ...updated, id: p.id, createdAt: p.createdAt };
      });
      if (!saveUserPresets(next)) {
        setPresetFeedback({ type: 'error', text: t.inspector.presets.storageQuotaError });
        return;
      }
      setUserPresets(next);
      setPresetFeedback(null);
    },
    [configRef, t.inspector.presets.storageQuotaError, userPresets]
  );

  const renamePreset = useCallback(
    (id: string, nextName: string) => {
      const sanitized = sanitizePresetName(nextName);
      if (!sanitized) return;
      if (!userPresets.some((p) => p.id === id && !p.builtin)) return;
      const next = userPresets.map((p) =>
        p.id === id && !p.builtin
          ? { ...p, name: sanitized, updatedAt: new Date().toISOString() }
          : p
      );
      if (!saveUserPresets(next)) {
        setPresetFeedback({ type: 'error', text: t.inspector.presets.storageQuotaError });
        return;
      }
      setUserPresets(next);
    },
    [t.inspector.presets.storageQuotaError, userPresets]
  );

  const deletePreset = useCallback(
    (id: string) => {
      const next = userPresets.filter((p) => p.id !== id || p.builtin);
      if (next.length === userPresets.length) return;
      if (!saveUserPresets(next)) {
        setPresetFeedback({ type: 'error', text: t.inspector.presets.storageQuotaError });
        return;
      }
      setUserPresets(next);
      setActivePresetId((curr) => (curr === id ? null : curr));
      setPresetFeedback(null);
    },
    [t.inspector.presets.storageQuotaError, userPresets]
  );

  const exportPresetJson = useCallback(
    async (preset: PresetProfile) => {
      try {
        const json = serializePresetJson(preset);
        const blob = new Blob([json], { type: 'application/json' });
        const rawSlug = preset.name
          .toLowerCase()
          .replace(/[^a-z0-9]+/gi, '-')
          .replace(/^-|-$/g, '');
        const safeName = sanitizeExportFilename(rawSlug || 'preset', 'preset', 'json');
        await adapter.saveBlob(blob, safeName);
      } catch {
        setPresetFeedback({ type: 'error', text: t.viewport.exportFailed });
      }
    },
    [adapter, t.viewport.exportFailed]
  );

  const importPresetFile = useCallback(
    async (file: File) => {
      const check = validatePresetFile(file);
      if (check.ok === false) {
        setPresetFeedback({
          type: 'error',
          text:
            check.errorCode === 'file-too-large'
              ? t.inspector.presets.fileTooLargeError
              : t.inspector.presets.invalidJsonError,
        });
        return;
      }

      try {
        const text = await file.text();
        const res = parseAndValidatePresetJson(text);
        if (res.ok === false) {
          setPresetFeedback({
            type: 'error',
            text:
              res.errorCode === 'file-too-large'
                ? t.inspector.presets.fileTooLargeError
                : res.errorCode === 'invalid-json'
                  ? t.inspector.presets.invalidJsonError
                  : t.inspector.presets.invalidSchemaError,
          });
          return;
        }
        const imported: PresetProfile = {
          ...res.preset,
          id: `preset-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        };
        const next = [imported, ...userPresets].slice(0, MAX_USER_PRESETS);
        if (!saveUserPresets(next)) {
          setPresetFeedback({ type: 'error', text: t.inspector.presets.storageQuotaError });
          return;
        }
        setUserPresets(next);
        applyPreset(imported);
        setPresetFeedback({ type: 'info', text: t.inspector.presets.importedNotice });
      } catch {
        setPresetFeedback({ type: 'error', text: t.inspector.presets.invalidJsonError });
      }
    },
    [
      applyPreset,
      t.inspector.presets.fileTooLargeError,
      t.inspector.presets.importedNotice,
      t.inspector.presets.invalidJsonError,
      t.inspector.presets.invalidSchemaError,
      t.inspector.presets.storageQuotaError,
      userPresets,
    ]
  );

  return {
    allPresets,
    activePresetId,
    presetFeedback,
    dismissPresetFeedback: useCallback(() => setPresetFeedback(null), []),
    applyPreset,
    saveNewPreset,
    overwritePreset,
    renamePreset,
    deletePreset,
    exportPresetJson,
    importPresetFile,
  };
}
