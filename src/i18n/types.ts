import { ThemeId } from '../themes/themes';
import {
  CompareMode,
  CropShapeType,
  DitherAlgorithmId,
  DitherBackend,
  MaskTarget,
  PaletteCategoryId,
  PaletteId,
  WeightMapMode,
  WorkingResolutionCap,
} from '../types/media';

export type LocaleCode = 'tr' | 'en' | 'de' | 'es' | 'fr' | 'ja';

export interface LocaleMeta {
  code: LocaleCode;
  nativeName: string;
  shortLabel: string;
  ready: boolean;
}

export interface TranslationSchema {
  app: {
    title: string;
    subtitle: string;
  };
  splash: {
    developerCredit: string;
    skipHint: string;
    replayTooltip: string;
    replayButton: string;
  };
  footer: {
    aboutContact: string;
    openProfile: string;
    runtimeLabel: {
      web: string;
      pwa: string;
      tauri: string;
      electron: string;
    };
    offlineNotice: string;
    updatePrompt: string;
    installApp: string;
    iosInstallHint: string;
    legalBadge: string;
    legalTooltip: string;
  };
  aboutModal: {
    buttonLabel: string;
    buttonTooltip: string;
    modalTitle: string;
    modalSubtitle: string;
    close: string;
    developerName: string;
    developerRole: string;
    metaBirthLabel: string;
    metaBirthValue: string;
    metaEducationLabel: string;
    metaEducationValue: string;
    bioTitle: string;
    bioParagraphs: string[];
    disciplinesTitle: string;
    disciplines: Array<{
      title: string;
      detail: string;
    }>;
    linksTitle: string;
    linksSubtitle: string;
    thanksTitle: string;
    thanksBody: string;
    otherProjectsNote: string;
  };
  status: {
    idle: string;
    loading: string;
    ready: string;
    exporting: string;
    error: string;
    msUnit: string;
    noMedia: string;
    workingResLabel: string;
    cacheWarm: string;
    workerActive: string;
    backends: Record<DitherBackend, string>;
  };
  themes: Record<ThemeId, { name: string; description: string }>;
  themeMenu: {
    label: string;
  };
  languageMenu: {
    label: string;
  };
  settingsModal: {
    buttonLabel: string;
    buttonTooltip: string;
    modalTitle: string;
    modalSubtitle: string;
    close: string;
    languageTitle: string;
    themeTitle: string;
    performanceTitle: string;
    backendLabel: string;
    cacheStatusLabel: string;
    cacheCold: string;
    workerIdle: string;
    workingResMetricLabel: string;
    renderTimeLabel: string;
    clearCacheButton: string;
    cacheClearedNote: string;
  };
  shortcuts: {
    buttonTooltip: string;
    modalTitle: string;
    close: string;
    items: Array<{ keys: string; description: string }>;
  };
  tutorial: {
    buttonLabel: string;
    buttonTooltip: string;
    modalTitle: string;
    modalSubtitle: string;
    close: string;
    openFullGuide: string;
    tabs: {
      overview: string;
      workflow: string;
      shortcuts: string;
      tips: string;
      legal: string;
    };
    overview: {
      aboutTitle: string;
      aboutBadge: string;
      aboutParagraphs: string[];
      useCasesTitle: string;
      useCases: Array<{
        title: string;
        body: string;
      }>;
      pipelineTitle: string;
      pipelineSteps: Array<{
        label: string;
        detail: string;
      }>;
      privacyTitle: string;
      privacyBody: string;
      goToWorkflow: string;
      trySamplePhoto: string;
    };
    workflow: {
      stepPrefix: string;
      prevStep: string;
      nextStep: string;
      proTipLabel: string;
      actions: {
        openPhotoSample: string;
        enableSplitView: string;
        enableTileView: string;
        enableMaskBrush: string;
        openSpriteSheetTool: string;
        openShaderTool: string;
      };
      steps: Array<{
        id: 'load' | 'crop-preprocess' | 'dither-fx' | 'inspect-mask' | 'export';
        title: string;
        summary: string;
        details: string[];
        proTip: string;
      }>;
    };
    shortcuts: {
      intro: string;
      focusNote: string;
      colKey: string;
      colAction: string;
      items: Array<{ keys: string; description: string }>;
    };
    tips: {
      intro: string;
      items: Array<{
        title: string;
        body: string;
      }>;
    };
    legal: {
      title: string;
      copyButton: string;
      copied: string;
      privacyHeading: string;
      privacySections: Array<{
        title: string;
        bullets: string[];
      }>;
      termsHeading: string;
      termsSections: Array<{
        title: string;
        bullets: string[];
      }>;
      imprintNote: string;
    };
  };
  viewport: {
    dropTitlePhoto: string;
    dropHintPhoto: string;
    dropActive: string;
    selectFile: string;
    generateSample: string;
    zoomIn: string;
    zoomOut: string;
    fitScreen: string;
    actualSize: string;
    panTool: string;
    cropOverlay: string;
    maskBrushTool: string;
    cutoutBrushTool: string;
    undo: string;
    redo: string;
    tileGuides: string;
    compareModes: Record<CompareMode, string>;
    splitLabelOriginal: string;
    splitLabelProcessed: string;
    unloadMedia: string;
    unsupportedFile: string;
    loadError: string;
    exportFailed: string;
    emptyOrCorruptFile: string;
    fileTooLargeImage: string;
    imageDimensionTooLarge: string;
    imageDownscaledNotice: string;
    exportClampedNotice: string;
    workerMemoryGuardNotice: string;
    renderError: string;
  };
  inspector: {
    title: string;
    tabs: {
      dither: string;
      mask: string;
      export: string;
    };
    actions: {
      advancedTools: string;
      activeIndicator: string;
    };
    dock: {
      ariaLabel: string;
      scrollLeft: string;
      scrollRight: string;
      groups: {
        sourceTransform: string;
        cropShape: string;
        cutout: string;
        colorTone: string;
        ditherRetro: string;
        maskFx: string;
        exportLabel: string;
      };
      mediaSource: string;
      crop: string;
      cutout: string;
      resize: string;
      adjustments: string;
      presets: string;
      ditherEngine: string;
      paletteSystem: string;
      masking: string;
      weightMap: string;
      postFx: string;
      export: string;
    };
    floating: {
      resetTool: string;
      resetPosition: string;
      minimize: string;
      close: string;
      resizeHandle: string;
    };
    sections: {
      presets: string;
      mediaSource: string;
      ditherEngine: string;
      paletteSystem: string;
      masking: string;
      weightMap: string;
      postFx: string;
      preProcess: string;
      crop: string;
      cutout: string;
      resize: string;
      adjustments: string;
      performance: string;
      gameDevTools: string;
      export: string;
    };
    presets: {
      searchPlaceholder: string;
      newNamePlaceholder: string;
      saveNew: string;
      overwrite: string;
      rename: string;
      delete: string;
      exportJson: string;
      importJson: string;
      builtinTag: string;
      noMatches: string;
      invalidJsonError: string;
      invalidSchemaError: string;
      fileTooLargeError: string;
      storageQuotaError: string;
      importedNotice: string;
      builtinNames: Record<string, string>;
    };
    media: {
      uploadButton: string;
      sampleHeading: string;
      scenes: {
        'dither-sphere': string;
        'smpte-grid': string;
        'isometric-arch': string;
      };
      metaName: string;
      metaDimensions: string;
      metaCropSize: string;
      clearMedia: string;
    };
    dither: {
      algorithmLabel: string;
      groupOrdered: string;
      groupDiffusion: string;
      algorithms: Record<DitherAlgorithmId, string>;
      strengthLabel: string;
      serpentineLabel: string;
      thresholdLabel: string;
      resetDither: string;
    };
    palette: {
      categoryLabel: string;
      allCategories: string;
      categories: Record<PaletteCategoryId, string>;
      presetLabel: string;
      presets: Record<PaletteId, string>;
      extractHeading: string;
      extractButton: string;
      editorHeading: string;
      addColor: string;
      removeColor: string;
      copyToCustom: string;
      colorCountSuffix: string;
      eyedropperTool: string;
      eyedropperActiveHint: string;
      moveEarlier: string;
      moveLater: string;
      addDarkShade: string;
      addLightShade: string;
      selectedColorLabel: string;
      shadesHeading: string;
    };
    masking: {
      enableLabel: string;
      paintMode: string;
      eraseMode: string;
      targetLabel: string;
      targets: Record<MaskTarget, string>;
      brushSize: string;
      hardness: string;
      strength: string;
      showOverlay: string;
      invertToggle: string;
      invertBuffer: string;
      clearMask: string;
      hint: string;
    };
    weightMap: {
      enableLabel: string;
      loadMap: string;
      clearMap: string;
      noMapLoaded: string;
      modeLabel: string;
      modes: Record<WeightMapMode, string>;
      strengthLabel: string;
      invertLabel: string;
    };
    postFx: {
      masterToggle: string;
      scanlinesLabel: string;
      scanlineIntensity: string;
      scanlineSpacing: string;
      bloomLabel: string;
      bloomIntensity: string;
      bloomThreshold: string;
      grainLabel: string;
      grainIntensity: string;
      aberrationLabel: string;
      aberrationOffset: string;
      resetFx: string;
    };
      crop: {
      toggleOverlay: string;
      previewCropped: string;
      aspectLabel: string;
      coordinatesToggle: string;
      presets: {
        free: string;
        original: string;
        '1:1': string;
        '4:3': string;
        '16:9': string;
        '9:16': string;
        '4:5': string;
      };
      xLabel: string;
      yLabel: string;
      wLabel: string;
      hLabel: string;
      shapeLabel: string;
      shapes: Record<CropShapeType, string>;
      cornerRadius: string;
      polygonSides: string;
      starInnerRatio: string;
      shapeFeather: string;
      resetCrop: string;
    };
    cutout: {
      enableLabel: string;
      keyingEnable: string;
      pickFromCanvas: string;
      pickButton: string;
      toleranceLabel: string;
      featherLabel: string;
      contiguousLabel: string;
      brushToggle: string;
      eraseMode: string;
      restoreMode: string;
      brushSize: string;
      hardness: string;
      invertStrokes: string;
      clearStrokes: string;
      resetCutout: string;
    };
    resize: {
      enableLabel: string;
      widthLabel: string;
      heightLabel: string;
      lockAspect: string;
      scaleLabel: string;
      resampleLabel: string;
      resampleModes: {
        smooth: string;
        nearest: string;
      };
      transformGroup: string;
      rotationLabel: string;
      flipH: string;
      flipV: string;
      frameGroup: string;
      paddingLabel: string;
      paddingModes: {
        transparent: string;
        color: string;
      };
      borderLabel: string;
      outputSizeLabel: string;
      clampedLimitHint: string;
      resetResize: string;
    };
    adjustments: {
      quickHeading: string;
      autoLevel: string;
      autoContrast: string;
      sharpen: string;
      blur: string;
      noiseReduction: string;
      vignette: string;
      grain: string;
      pixelate: string;
      filtersGroup: string;
      fineToneGroup: string;
      vintageModes: {
        sepia: string;
        antique: string;
        fade: string;
      };
      edgeModes: {
        edge: string;
        emboss: string;
      };
      brightness: string;
      contrast: string;
      saturation: string;
      exposure: string;
      gamma: string;
      shadows: string;
      highlights: string;
      resetAdjustments: string;
    };
    performance: {
      workingResLabel: string;
      workingResCaps: Record<WorkingResolutionCap, string>;
      optimizationNote: string;
    };
    gameDev: {
      openSpriteSheet: string;
      openShaderExport: string;
      openBatch: string;
      runtimeDesktop: string;
      runtimeBrowser: string;
    };
    export: {
      formatLabel: string;
      scaleLabel: string;
      filenameLabel: string;
      exportImage: string;
      noMediaDisabled: string;
      clampedLimitHint: string;
    };
    preProcess: {
      pixelScale: string;
      nearestNeighbor: string;
      brightness: string;
      contrast: string;
      grayscale: string;
      reset: string;
    };
  };
  gameDevModal: {
    title: string;
    close: string;
    tabs: {
      spritesheet: string;
      shader: string;
      batch: string;
    };
    spritesheet: {
      loadSheet: string;
      useActivePhoto: string;
      columns: string;
      rows: string;
      padding: string;
      processButton: string;
      processing: string;
      downloadPng: string;
      downloadJson: string;
      emptyHint: string;
      metaSummary: string;
    };
    shader: {
      engineGodot: string;
      engineUnity: string;
      copyCode: string;
      copied: string;
      downloadFile: string;
      diffusionNote: string;
    };
    batch: {
      addFiles: string;
      clearDone: string;
      startBatch: string;
      cancelBatch: string;
      emptyHint: string;
      colFile: string;
      colSize: string;
      colStatus: string;
      statuses: {
        queued: string;
        processing: string;
        done: string;
        error: string;
      };
      skippedInvalidNotice: string;
    };
    cutoutBrushUnmappedNotice: string;
    spriteEdgeDroppedNotice: string;
    clampedFilesLabel: string;
    effectMaskSkippedNotice: string;
    weightMapSkippedNotice: string;
  };
}
