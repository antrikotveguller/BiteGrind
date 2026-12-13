import { useMemo, useState } from 'react';
import {
  Check,
  Edit3,
  FileJson,
  Save,
  Search,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { useI18n } from '../../i18n';
import {
  LoadedMedia,
  PresetProfile,
  SampleSceneId,
} from '../../types/media';
import { CollapsibleSection } from './InspectorShared';

interface PresetsSectionProps {
  allPresets: PresetProfile[];
  activePresetId: string | null;
  presetFeedback: { type: 'error' | 'info'; text: string } | null;
  onDismissPresetFeedback: () => void;
  onApplyPreset: (preset: PresetProfile) => void;
  onSaveNewPreset: (name: string) => void;
  onOverwritePreset: (id: string) => void;
  onRenamePreset: (id: string, name: string) => void;
  onDeletePreset: (id: string) => void;
  onExportPresetJson: (preset: PresetProfile) => void;
  onOpenPresetImport: () => void;
  isOpen?: boolean;
  onToggle?: () => void;
  statusHint?: string;
}

export function PresetsSection({
  allPresets,
  activePresetId,
  presetFeedback,
  onDismissPresetFeedback,
  onApplyPreset,
  onSaveNewPreset,
  onOverwritePreset,
  onRenamePreset,
  onDeletePreset,
  onExportPresetJson,
  onOpenPresetImport,
  isOpen,
  onToggle,
  statusHint,
}: PresetsSectionProps) {
  const { t } = useI18n();
  const [presetQuery, setPresetQuery] = useState('');
  const [newPresetName, setNewPresetName] = useState('');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');

  const filteredPresets = useMemo(() => {
    const q = presetQuery.trim().toLowerCase();
    if (!q) return allPresets;
    return allPresets.filter((p) => p.name.toLowerCase().includes(q));
  }, [allPresets, presetQuery]);

  return (
    <CollapsibleSection
      title={t.inspector.sections.presets}
      defaultOpen={false}
      isOpen={isOpen}
      onToggle={onToggle}
      statusHint={statusHint}
    >
      <div className="relative">
        <Search
          className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
          style={{ color: 'var(--text-muted)' }}
        />
        <input
          type="text"
          value={presetQuery}
          onChange={(e) => setPresetQuery(e.target.value)}
          placeholder={t.inspector.presets.searchPlaceholder}
          className="w-full pl-8 pr-2.5 py-1.5 text-xs rounded border outline-none"
          style={{
            backgroundColor: 'var(--bg-canvas)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-primary)',
          }}
        />
      </div>

      <div className="space-y-1 max-h-48 overflow-y-auto pr-0.5">
        {filteredPresets.length === 0 ? (
          <p className="text-[11px] py-1" style={{ color: 'var(--text-muted)' }}>
            {t.inspector.presets.noMatches}
          </p>
        ) : (
          filteredPresets.map((preset) => {
            const isActive = activePresetId === preset.id;
            const isRenaming = renamingId === preset.id;
            return (
              <div
                key={preset.id}
                className="px-2 py-1.5 rounded border flex items-center justify-between gap-1.5"
                style={{
                  backgroundColor: isActive ? 'var(--accent-soft)' : 'var(--bg-canvas)',
                  borderColor: isActive ? 'var(--accent)' : 'var(--border-subtle)',
                }}
              >
                {isRenaming ? (
                  <div className="flex items-center gap-1 flex-1 min-w-0">
                    <input
                      type="text"
                      maxLength={64}
                      value={renameDraft}
                      onChange={(e) => setRenameDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          onRenamePreset(preset.id, renameDraft);
                          setRenamingId(null);
                        } else if (e.key === 'Escape') {
                          e.preventDefault();
                          e.stopPropagation();
                          setRenamingId(null);
                        }
                      }}
                      autoFocus
                      className="flex-1 min-w-0 px-1.5 py-0.5 text-xs rounded border outline-none"
                      style={{
                        backgroundColor: 'var(--bg-panel)',
                        borderColor: 'var(--accent)',
                        color: 'var(--text-primary)',
                      }}
                    />
                    <button
                      type="button"
                      data-compact-action="true"
                      onClick={() => {
                        onRenamePreset(preset.id, renameDraft);
                        setRenamingId(null);
                      }}
                      className="p-1 flex items-center justify-center cursor-pointer"
                      style={{ color: 'var(--accent)' }}
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => onApplyPreset(preset)}
                    className="flex-1 min-w-0 text-left flex items-center gap-1.5 cursor-pointer"
                  >
                    <span
                      className="text-xs font-medium truncate"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {preset.name}
                    </span>
                    {preset.builtin && (
                      <span className="text-[10px] shrink-0" style={{ color: 'var(--text-muted)' }}>
                        · {t.inspector.presets.builtinTag}
                      </span>
                    )}
                  </button>
                )}

                {!isRenaming && (
                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      data-compact-action="true"
                      onClick={() => onExportPresetJson(preset)}
                      title={t.inspector.presets.exportJson}
                      className="p-1 rounded hover:opacity-80 flex items-center justify-center cursor-pointer"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      <FileJson className="w-3 h-3" />
                    </button>
                    {!preset.builtin && (
                      <>
                        <button
                          type="button"
                          data-compact-action="true"
                          onClick={() => onOverwritePreset(preset.id)}
                          title={t.inspector.presets.overwrite}
                          className="p-1 rounded hover:opacity-80 flex items-center justify-center cursor-pointer"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          <Save className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          data-compact-action="true"
                          onClick={() => {
                            setRenamingId(preset.id);
                            setRenameDraft(preset.name);
                          }}
                          title={t.inspector.presets.rename}
                          className="p-1 rounded hover:opacity-80 flex items-center justify-center cursor-pointer"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          <Edit3 className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          data-compact-action="true"
                          onClick={() => onDeletePreset(preset.id)}
                          title={t.inspector.presets.delete}
                          className="p-1 rounded hover:opacity-80 flex items-center justify-center cursor-pointer"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      <div className="flex items-center gap-1.5">
        <input
          type="text"
          maxLength={64}
          value={newPresetName}
          onChange={(e) => setNewPresetName(e.target.value)}
          placeholder={t.inspector.presets.newNamePlaceholder}
          className="flex-1 min-w-0 px-2 py-1.5 text-xs rounded border outline-none"
          style={{
            backgroundColor: 'var(--bg-canvas)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-primary)',
          }}
        />
        <button
          type="button"
          onClick={() => {
            if (!newPresetName.trim()) return;
            onSaveNewPreset(newPresetName);
            setNewPresetName('');
          }}
          disabled={!newPresetName.trim()}
          className="px-2.5 py-1.5 text-xs font-medium rounded border cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed shrink-0"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-strong)',
            color: 'var(--text-primary)',
          }}
        >
          {t.inspector.presets.saveNew}
        </button>
      </div>

      <button
        type="button"
        onClick={onOpenPresetImport}
        className="w-full flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded border cursor-pointer"
        style={{
          backgroundColor: 'var(--bg-canvas)',
          borderColor: 'var(--border-subtle)',
          color: 'var(--text-secondary)',
        }}
      >
        <Upload className="w-3 h-3 shrink-0" style={{ color: 'var(--accent)' }} />
        <span>{t.inspector.presets.importJson}</span>
      </button>

      {presetFeedback && (
        <div
          className="px-2.5 py-1.5 rounded border text-[11px] flex items-center justify-between gap-2"
          style={{
            backgroundColor: 'var(--bg-canvas)',
            borderColor: presetFeedback.type === 'error' ? 'var(--danger)' : 'var(--accent)',
            color: 'var(--text-primary)',
          }}
        >
          <span>{presetFeedback.text}</span>
          <button
            type="button"
            data-compact-action="true"
            onClick={onDismissPresetFeedback}
            className="cursor-pointer shrink-0 px-1"
            style={{ color: 'var(--text-muted)' }}
          >
            ×
          </button>
        </div>
      )}
    </CollapsibleSection>
  );
}

interface MediaSourceSectionProps {
  media: LoadedMedia | null;
  selectedSampleScene: SampleSceneId;
  cropPixelW: number;
  cropPixelH: number;
  onSelectSampleScene: (scene: SampleSceneId) => void;
  onOpenMediaUpload: () => void;
  onUnloadMedia: () => void;
  isOpen?: boolean;
  onToggle?: () => void;
  statusHint?: string;
}

export function MediaSourceSection({
  media,
  selectedSampleScene,
  cropPixelW,
  cropPixelH,
  onSelectSampleScene,
  onOpenMediaUpload,
  onUnloadMedia,
  isOpen,
  onToggle,
  statusHint,
}: MediaSourceSectionProps) {
  const { t } = useI18n();
  return (
    <CollapsibleSection
      title={t.inspector.sections.mediaSource}
      defaultOpen={true}
      isOpen={isOpen}
      onToggle={onToggle}
      statusHint={statusHint}
    >
      <button
        type="button"
        onClick={onOpenMediaUpload}
        className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium rounded border transition-colors whitespace-nowrap cursor-pointer"
        style={{
          backgroundColor: 'var(--bg-elevated)',
          borderColor: 'var(--border-strong)',
          color: 'var(--text-primary)',
        }}
      >
        <Upload className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
        <span>{t.inspector.media.uploadButton}</span>
      </button>

      <div className="space-y-1.5">
        <label
          className="block text-[11px] font-medium"
          style={{ color: 'var(--text-secondary)' }}
        >
          {t.inspector.media.sampleHeading}
        </label>
        <div className="grid grid-cols-1 gap-1">
          {(['dither-sphere', 'smpte-grid', 'isometric-arch'] as SampleSceneId[]).map(
            (sceneId) => {
              const active =
                media?.id === `sample-${sceneId}` || selectedSampleScene === sceneId;
              return (
                <button
                  key={sceneId}
                  type="button"
                  onClick={() => onSelectSampleScene(sceneId)}
                  className="px-2.5 py-1.5 text-xs text-left rounded border flex items-center justify-between transition-colors cursor-pointer"
                  style={{
                    backgroundColor:
                      media?.id === `sample-${sceneId}`
                        ? 'var(--accent-soft)'
                        : 'var(--bg-canvas)',
                    borderColor:
                      media?.id === `sample-${sceneId}`
                        ? 'var(--accent)'
                        : 'var(--border-subtle)',
                    color:
                      media?.id === `sample-${sceneId}` || active
                        ? 'var(--text-primary)'
                        : 'var(--text-secondary)',
                  }}
                >
                  <span className="truncate">{t.inspector.media.scenes[sceneId]}</span>
                  <Sparkles
                    className="w-3 h-3 shrink-0"
                    style={{
                      color:
                        media?.id === `sample-${sceneId}`
                          ? 'var(--accent)'
                          : 'var(--text-muted)',
                    }}
                  />
                </button>
              );
            }
          )}
        </div>
      </div>

      {media && (
        <div
          className="pt-2 border-t space-y-1.5 text-xs"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex items-center justify-between gap-2">
            <span style={{ color: 'var(--text-muted)' }}>{t.inspector.media.metaName}</span>
            <span
              className="font-mono-tabular truncate max-w-[165px]"
              title={media.name}
              style={{ color: 'var(--text-primary)' }}
            >
              {media.name}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span style={{ color: 'var(--text-muted)' }}>{t.inspector.media.metaDimensions}</span>
            <span className="font-mono-tabular" style={{ color: 'var(--text-primary)' }}>
              {media.width}×{media.height}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span style={{ color: 'var(--text-muted)' }}>{t.inspector.media.metaCropSize}</span>
            <span className="font-mono-tabular" style={{ color: 'var(--text-primary)' }}>
              {cropPixelW}×{cropPixelH}
            </span>
          </div>

          <button
            type="button"
            onClick={onUnloadMedia}
            className="w-full mt-2 flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs rounded border transition-colors cursor-pointer"
            style={{
              backgroundColor: 'transparent',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-secondary)',
            }}
          >
            <Trash2 className="w-3 h-3 shrink-0" />
            <span>{t.inspector.media.clearMedia}</span>
          </button>
        </div>
      )}
    </CollapsibleSection>
  );
}
