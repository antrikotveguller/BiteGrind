import { useRef, useState } from 'react';
import { Download } from 'lucide-react';
import { AboutContactModal } from './components/AboutContactModal';
import { BiteGrindMark } from './components/BiteGrindMark';
import { CanvasViewport } from './components/CanvasViewport';
import { GameDevTab, GameDevToolsModal } from './components/GameDevToolsModal';
import { DockToolId, InspectorPanel } from './components/InspectorPanel';
import { SettingsModal } from './components/SettingsModal';
import { ShortcutsModal } from './components/ShortcutsModal';
import { SocialLinks } from './components/SocialLinks';
import { SplashScreen } from './components/SplashScreen';
import { TopBar } from './components/TopBar';
import { TutorialModal, TutorialTab } from './components/TutorialModal';
import { useMediaWorkspace } from './hooks/useMediaWorkspace';
import { usePWAInstall } from './hooks/usePWAInstall';
import { I18nProvider, useI18n } from './i18n';
import { ThemeProvider } from './themes/ThemeContext';

function WorkbenchShell() {
  const { t } = useI18n();
  const pwa = usePWAInstall(t.footer.updatePrompt);
  const workspaceBoundsRef = useRef<HTMLDivElement | null>(null);
  const [gameDevModal, setGameDevModal] = useState<{ open: boolean; tab: GameDevTab }>({
    open: false,
    tab: 'spritesheet',
  });
  const [tutorialModal, setTutorialModal] = useState<{ open: boolean; tab: TutorialTab }>({
    open: false,
    tab: 'overview',
  });
  const [aboutOpen, setAboutOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [showSplash, setShowSplash] = useState(true);
  const [splashKey, setSplashKey] = useState(0);
  const [activeTool, setActiveTool] = useState<DockToolId | null>(null);
  const [toolMinimized, setToolMinimized] = useState(false);

  const isOverlayBeforeShortcuts =
    settingsOpen || aboutOpen || tutorialModal.open || gameDevModal.open || showSplash;

  const handleEscapeToolWindow = () => {
    if (activeTool !== null && !toolMinimized) {
      setActiveTool(null);
      setToolMinimized(false);
      return true;
    }
    return false;
  };

  const ws = useMediaWorkspace({
    isModalOpen: isOverlayBeforeShortcuts,
    onEscapeToolWindow: handleEscapeToolWindow,
  });

  const handleReplaySplash = () => {
    setSplashKey((k) => k + 1);
    setShowSplash(true);
  };

  const handleTutorialQuickInspect = (action: 'split' | 'tile-2x2' | 'mask') => {
    const applyAction = () => {
      if (action === 'mask') {
        ws.setMaskConfig((prev) => ({ ...prev, enabled: true, showOverlay: true }));
        ws.setViewport((prev) => ({
          ...prev,
          isMaskBrushActive: true,
          isCutoutBrushActive: false,
          isCutoutPickerActive: false,
          isEyedropperActive: false,
          isPanToolActive: false,
          showCropOverlay: false,
        }));
      } else {
        ws.setViewport((prev) => ({
          ...prev,
          compareMode: action,
        }));
      }
    };

    if (!ws.media) {
      ws.loadSamplePhoto(ws.selectedSampleScene);
      requestAnimationFrame(applyAction);
    } else {
      applyAction();
    }
  };

  return (
    <div
      className="h-[100dvh] w-full max-w-full flex flex-col overflow-hidden"
      style={{
        backgroundColor: 'var(--bg-canvas)',
        color: 'var(--text-primary)',
      }}
    >
      <TopBar
        stats={ws.stats}
        hasMedia={Boolean(ws.media)}
        settingsOpen={settingsOpen}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenShortcuts={() => ws.setShortcutsOpen(true)}
        onOpenTutorial={() => setTutorialModal({ open: true, tab: 'overview' })}
        onOpenAbout={() => setAboutOpen(true)}
        onReplaySplash={handleReplaySplash}
      />

      <div className="flex-1 flex flex-col min-h-0 min-w-0 overflow-hidden">
        {/* Unobstructed 2D Canvas Stage & Floating Tool Bounds */}
        <div
          ref={workspaceBoundsRef}
          className="relative flex-1 flex flex-row min-w-0 min-h-0 overflow-hidden"
        >
          <main className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
            <CanvasViewport
              media={ws.media}
              displayWidth={ws.displayWidth}
              displayHeight={ws.displayHeight}
              viewport={ws.viewport}
              onViewportChange={ws.setViewport}
              fitSignal={ws.fitSignal}
              crop={ws.crop}
              cropPreset={ws.cropPreset}
              cropShape={ws.cropShape}
              resize={ws.resize}
              cutout={ws.cutout}
              previewCropped={ws.config.previewCropped}
              onCropChange={ws.setCrop}
              onDisablePreviewCropped={() =>
                ws.setConfig((prev) => ({ ...prev, previewCropped: false }))
              }
              maskConfig={ws.maskConfig}
              onMaskConfigChange={ws.setMaskConfig}
              onPaintMaskStroke={ws.paintMaskStroke}
              onPaintCutoutStroke={ws.paintCutoutStroke}
              onToggleCutoutBrush={ws.toggleCutoutBrush}
              onCutoutColorPick={ws.pickCutoutColorFromCanvas}
              onToggleEyedropper={ws.toggleEyedropper}
              onEyedropperPick={ws.pickColorFromCanvas}
              onBeginGestureTransaction={ws.beginGestureTransaction}
              onEndGestureCoalescing={ws.endGestureCoalescing}
              canUndo={ws.canUndo}
              canRedo={ws.canRedo}
              onUndo={ws.undo}
              onRedo={ws.redo}
              processedCanvasRef={ws.processedCanvasRef}
              originalCanvasRef={ws.originalCanvasRef}
              maskOverlayCanvasRef={ws.maskOverlayCanvasRef}
              stats={ws.stats}
              onSelectFiles={ws.handleSelectFiles}
              onGenerateSample={() => ws.loadSamplePhoto(ws.selectedSampleScene)}
              onUnloadMedia={ws.unloadMedia}
              errorMessage={ws.errorMessage}
              onDismissError={ws.dismissError}
              warningMessage={ws.warningMessage}
              onDismissWarning={ws.dismissWarning}
              isExporting={ws.isExporting}
            />
          </main>
        </div>

        {/* Bottom Tool Dock + Floating Window Portal */}
        <InspectorPanel
          workspaceBoundsRef={workspaceBoundsRef}
          activeTool={activeTool}
          minimized={toolMinimized}
          onActiveToolChange={setActiveTool}
          onMinimizedChange={setToolMinimized}
          media={ws.media}
          selectedSampleScene={ws.selectedSampleScene}
          onSelectSampleScene={ws.loadSamplePhoto}
          onSelectFiles={ws.handleSelectFiles}
          onUnloadMedia={ws.unloadMedia}
          allPresets={ws.allPresets}
          activePresetId={ws.activePresetId}
          presetFeedback={ws.presetFeedback}
          onDismissPresetFeedback={ws.dismissPresetFeedback}
          onApplyPreset={ws.applyPreset}
          onSaveNewPreset={ws.saveNewPreset}
          onOverwritePreset={ws.overwritePreset}
          onRenamePreset={ws.renamePreset}
          onDeletePreset={ws.deletePreset}
          onExportPresetJson={ws.exportPresetJson}
          onImportPresetFile={ws.importPresetFile}
          maskConfig={ws.maskConfig}
          isMaskBrushActive={ws.viewport.isMaskBrushActive}
          onToggleMaskBrush={() => {
            const next = !ws.viewport.isMaskBrushActive;
            if (next) {
              ws.setMaskConfig((prev) => ({ ...prev, enabled: true, showOverlay: true }));
            }
            ws.setViewport((prev) => ({
              ...prev,
              isMaskBrushActive: next,
              isCutoutBrushActive: next ? false : prev.isCutoutBrushActive,
              isCutoutPickerActive: next ? false : prev.isCutoutPickerActive,
              isEyedropperActive: next ? false : prev.isEyedropperActive,
              isPanToolActive: next ? false : prev.isPanToolActive,
              showCropOverlay: next ? false : prev.showCropOverlay,
            }));
          }}
          onMaskConfigChange={ws.setMaskConfig}
          onInvertMaskBuffer={ws.invertMaskBuffer}
          onClearMask={ws.clearMask}
          customWeightMapName={ws.customWeightMap?.name ?? null}
          onLoadWeightMapFile={ws.loadWeightMapFile}
          onClearWeightMap={ws.clearWeightMap}
          crop={ws.crop}
          cropPreset={ws.cropPreset}
          cropShape={ws.cropShape}
          showCropOverlay={ws.viewport.showCropOverlay}
          onToggleCropOverlay={() => {
            if (!ws.viewport.showCropOverlay && ws.config.previewCropped) {
              ws.setConfig((prev) => ({ ...prev, previewCropped: false }));
            }
            ws.setViewport((prev) => ({
              ...prev,
              showCropOverlay: !prev.showCropOverlay,
              isMaskBrushActive: !prev.showCropOverlay ? false : prev.isMaskBrushActive,
              isCutoutBrushActive: !prev.showCropOverlay ? false : prev.isCutoutBrushActive,
              isCutoutPickerActive: !prev.showCropOverlay ? false : prev.isCutoutPickerActive,
              isEyedropperActive: !prev.showCropOverlay ? false : prev.isEyedropperActive,
            }));
          }}
          onCropChange={ws.setCrop}
          onCropPresetChange={ws.applyCropPreset}
          onCropShapeChange={ws.setCropShape}
          onResetCrop={ws.resetCrop}
          resize={ws.resize}
          onResizeChange={ws.setResize}
          onResetResize={ws.resetResize}
          cutout={ws.cutout}
          isCutoutBrushActive={ws.viewport.isCutoutBrushActive}
          isCutoutPickerActive={ws.viewport.isCutoutPickerActive}
          onCutoutChange={ws.setCutout}
          onToggleCutoutBrush={ws.toggleCutoutBrush}
          onToggleCutoutPicker={ws.toggleCutoutPicker}
          onInvertCutoutMask={ws.invertCutoutMask}
          onClearCutoutMask={ws.clearCutoutMask}
          onResetCutout={ws.resetCutout}
          adjustments={ws.adjustments}
          onAdjustmentsChange={ws.setAdjustments}
          onResetAdjustments={ws.resetAdjustments}
          config={ws.config}
          activeBackend={ws.stats.backend}
          isDiffusionActive={ws.isDiffusionActive}
          onConfigChange={ws.setConfig}
          onResetPreProcess={ws.resetPreProcess}
          onResetDither={ws.resetDither}
          onResetPostFx={ws.resetPostFx}
          onSelectPalettePreset={ws.selectPalettePreset}
          onExtractPalette={ws.extractPaletteFromActiveMedia}
          selectedPaletteIndex={ws.selectedPaletteIndex}
          onSelectPaletteIndex={ws.setSelectedPaletteIndex}
          isEyedropperActive={ws.viewport.isEyedropperActive}
          onToggleEyedropper={ws.toggleEyedropper}
          onUpdatePaletteColor={ws.updateCustomPaletteColor}
          onAddPaletteColor={ws.addCustomPaletteColor}
          onRemovePaletteColor={ws.removeCustomPaletteColor}
          onMovePaletteColor={ws.moveCustomPaletteColor}
          onGeneratePaletteShade={ws.generateCustomPaletteShade}
          onCopyPaletteToCustom={ws.copyPaletteToCustom}
          exportFormat={ws.exportFormat}
          exportScale={ws.exportScale}
          exportFilename={ws.exportFilename}
          isExporting={ws.isExporting}
          onExportFormatChange={ws.setExportFormat}
          onExportScaleChange={ws.setExportScale}
          onExportFilenameChange={ws.setExportFilename}
          onExportImageOrFrame={ws.exportImageOrFrame}
        />
      </div>

      {/* Subtle Bottom Footer: About & Contact + Monochrome Social Icons */}
      <footer
        className="shrink-0 border-t text-[11px] select-none overflow-hidden safe-area-bottom safe-area-x"
        style={{
          backgroundColor: 'var(--bg-canvas)',
          borderColor: 'var(--border-subtle)',
          color: 'var(--text-muted)',
        }}
      >
        <div className="landscape-compact-footer h-7 px-2.5 sm:px-3 flex items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => setAboutOpen(true)}
              className="flex items-center gap-1.5 rounded px-1 py-0.5 transition-colors hover:text-[color:var(--text-primary)] cursor-pointer min-w-0"
            >
              <BiteGrindMark size={13} variant="header" className="shrink-0 opacity-85" />
              <span className="truncate">{t.footer.aboutContact}</span>
            </button>
            <span aria-hidden="true" className="hidden sm:inline opacity-40">
              ·
            </span>
            <span className="hidden sm:inline truncate opacity-80">{t.splash.developerCredit}</span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {pwa.isOffline && (
              <span
                className="px-1.5 py-0.5 rounded border text-[10px] font-mono-tabular whitespace-nowrap"
                style={{
                  backgroundColor: 'var(--accent-soft)',
                  borderColor: 'var(--border-strong)',
                  color: 'var(--accent)',
                }}
              >
                {t.footer.offlineNotice}
              </span>
            )}

            {pwa.canInstall && (
              <button
                type="button"
                onClick={pwa.promptInstall}
                className="flex items-center gap-1 px-1.5 py-0.5 rounded border text-[10px] font-medium whitespace-nowrap cursor-pointer transition-colors hover:border-[color:var(--border-strong)]"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                <Download className="w-2.5 h-2.5 shrink-0" style={{ color: 'var(--accent)' }} />
                <span>{t.footer.installApp}</span>
              </button>
            )}

            <span
              className="hidden md:inline-block px-1.5 py-0.5 rounded border text-[10px] font-mono-tabular whitespace-nowrap opacity-80"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-secondary)',
              }}
            >
              {t.footer.runtimeLabel[pwa.platform]}
            </span>

            <button
              type="button"
              onClick={() => setTutorialModal({ open: true, tab: 'legal' })}
              title={t.footer.legalTooltip}
              className="hidden lg:inline-flex items-center px-1.5 py-0.5 rounded border text-[10px] whitespace-nowrap transition-colors hover:text-[color:var(--text-primary)] hover:border-[color:var(--border-strong)] cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-secondary)',
              }}
            >
              {t.footer.legalBadge}
            </button>

            <SocialLinks variant="compact" iconSize={13} />
          </div>
        </div>
      </footer>

      <GameDevToolsModal
        open={gameDevModal.open}
        initialTab={gameDevModal.tab}
        onClose={() => setGameDevModal((prev) => ({ ...prev, open: false }))}
        config={ws.config}
        maskConfig={ws.maskConfig}
        modules={{
          cropShape: ws.cropShape,
          resize: ws.resize,
          cutout: ws.cutout,
          cutoutBuffer: ws.cutoutBuffer,
          adjustments: ws.adjustments,
        }}
        activeMedia={ws.media}
        exportFormat={ws.exportFormat}
        exportScale={ws.exportScale}
      />

      <ShortcutsModal
        open={ws.shortcutsOpen}
        onClose={() => ws.setShortcutsOpen(false)}
        onOpenTutorial={() => setTutorialModal({ open: true, tab: 'overview' })}
      />

      <TutorialModal
        open={tutorialModal.open}
        initialTab={tutorialModal.tab}
        onClose={() => setTutorialModal((prev) => ({ ...prev, open: false }))}
        onLoadSamplePhoto={() => ws.loadSamplePhoto(ws.selectedSampleScene)}
        onQuickInspect={handleTutorialQuickInspect}
        onOpenGameDevTool={(tab) => setGameDevModal({ open: true, tab })}
        onReplaySplash={handleReplaySplash}
      />

      <AboutContactModal
        open={aboutOpen}
        onClose={() => setAboutOpen(false)}
        onReplaySplash={handleReplaySplash}
        runtimePlatform={pwa.platform}
        canInstallPwa={pwa.canInstall}
        showIosInstallHint={pwa.showIOSHint}
        onInstallPwa={pwa.promptInstall}
      />

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        config={ws.config}
        stats={ws.stats}
        onConfigChange={ws.setConfig}
        onReleaseCache={ws.releaseWorkingCache}
        onOpenGameDevTool={(tab) => setGameDevModal({ open: true, tab })}
      />

      <SplashScreen
        key={splashKey}
        visible={showSplash}
        onFinish={() => setShowSplash(false)}
      />
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <I18nProvider>
        <WorkbenchShell />
      </I18nProvider>
    </ThemeProvider>
  );
}
