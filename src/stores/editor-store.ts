// ============================================
// STORE DO EDITOR
// ============================================

import { create } from 'zustand';
import { subscribeWithSelector } from 'zustand/middleware';
import {
  ToolType,
  Annotation,
  Calibration,
  LineStyle,
  ShapeStyle,
  TextStyle,
  MeasurementStyle,
  Point,
  PageAnnotations,
  Project,
  Stamp,
} from '@/types';

// ============================================
// VALORES INICIAIS
// ============================================

const DEFAULT_LINE_STYLE: LineStyle = {
  color: '#ef4444',
  width: 2,
  opacity: 1,
};

const DEFAULT_SHAPE_STYLE: ShapeStyle = {
  color: '#ef4444',
  width: 2,
  opacity: 1,
  fill: 'transparent',
  fillOpacity: 0.2,
};

const DEFAULT_TEXT_STYLE: TextStyle = {
  fontFamily: 'Inter',
  fontSize: 14,
  fontWeight: 'bold',
  fontStyle: 'normal',
  color: '#1f2937',
  backgroundColor: '#ffffff',
  backgroundPadding: 4,
  borderColor: '#d1d5db',
  borderWidth: 1,
  borderRadius: 2,
};

const DEFAULT_MEASUREMENT_COLORS = ['#2563eb', '#ef4444']; // Azul e Vermelho

const DEFAULT_MEASUREMENT_STYLE: MeasurementStyle = {
  color: DEFAULT_MEASUREMENT_COLORS[0],
  width: 2,
  opacity: 1,
  labelFontSize: 12,
  labelColor: '#1f2937',
  labelBackgroundColor: '#ffffff',
  labelPosition: 'top',
  showEndpoints: true,
  endpointSize: 6,
};

// ============================================
// TIPOS DO STORE
// ============================================

interface HistoryEntry {
  annotations: Annotation[];
  timestamp: number;
}

interface EditorState {
  // Projeto
  project: Project | null;
  isLoading: boolean;
  isSaving: boolean;
  hasUnsavedChanges: boolean;
  lastSavedAt: Date | null;

  // Visualização do PDF
  currentPage: number;
  totalPages: number;
  zoom: number;
  rotation: number;
  isPanning: boolean;
  panOffset: Point;

  // Ferramenta atual
  activeTool: ToolType;
  previousTool: ToolType;

  // Seleção
  selectedAnnotationIds: string[];
  hoveredAnnotationId: string | null;

  // Anotações da página atual
  annotations: Annotation[];

  // Carimbo selecionado
  selectedStamp: Stamp | null;

  // Calibração
  calibration: Calibration | null;
  isCalibrating: boolean;
  calibrationLine: { start: Point; end: Point } | null;

  // Estilos atuais
  currentLineStyle: LineStyle;
  currentShapeStyle: ShapeStyle;
  currentTextStyle: TextStyle;
  currentMeasurementStyle: MeasurementStyle;

  // Cores alternadas para medidas
  measurementColors: string[];
  currentMeasurementColorIndex: number;

  // Histórico
  history: HistoryEntry[];
  historyIndex: number;
  maxHistorySize: number;

  // UI
  showRulers: boolean;
  showGrid: boolean;
  snapToGrid: boolean;
  gridSize: number;
  showMinimap: boolean;
  sidebarCollapsed: boolean;

  // Modals
  isCalibrationModalOpen: boolean;
  isExportModalOpen: boolean;
  isStampEditorOpen: boolean;
  stampToEdit: Stamp | null;
}

interface EditorActions {
  setProject: (project: Project | null) => void;
  setIsLoading: (loading: boolean) => void;
  setIsSaving: (saving: boolean) => void;
  markAsSaved: () => void;
  markAsUnsaved: () => void;
  setCurrentPage: (page: number) => void;
  nextPage: () => void;
  previousPage: () => void;
  setTotalPages: (total: number) => void;
  setZoom: (zoom: number) => void;
  zoomIn: () => void;
  zoomOut: () => void;
  resetZoom: () => void;
  setRotation: (rotation: number) => void;
  rotateClockwise: () => void;
  rotateCounterClockwise: () => void;
  setIsPanning: (panning: boolean) => void;
  setPanOffset: (offset: Point) => void;
  resetPan: () => void;
  setActiveTool: (tool: ToolType) => void;
  setPreviousTool: () => void;
  selectAnnotation: (id: string, addToSelection?: boolean) => void;
  deselectAnnotation: (id: string) => void;
  selectAll: () => void;
  deselectAll: () => void;
  setHoveredAnnotation: (id: string | null) => void;
  setAnnotations: (annotations: Annotation[]) => void;
  addAnnotation: (annotation: Annotation) => void;
  updateAnnotation: (id: string, updates: Partial<Omit<Annotation, 'type'>>) => void;
  deleteAnnotation: (id: string) => void;
  deleteSelectedAnnotations: () => void;
  duplicateSelectedAnnotations: () => void;
  bringToFront: (id: string) => void;
  sendToBack: (id: string) => void;
  setSelectedStamp: (stamp: Stamp | null) => void;
  setCalibration: (calibration: Calibration | null) => void;
  startCalibration: () => void;
  cancelCalibration: () => void;
  setCalibrationLine: (line: { start: Point; end: Point } | null) => void;
  finishCalibration: (pixelSpacing: number, referenceDescription?: string) => void;
  setCurrentLineStyle: (style: Partial<LineStyle>) => void;
  setCurrentShapeStyle: (style: Partial<ShapeStyle>) => void;
  setCurrentTextStyle: (style: Partial<TextStyle>) => void;
  setCurrentMeasurementStyle: (style: Partial<MeasurementStyle>) => void;
  setMeasurementColors: (colors: string[]) => void;
  getNextMeasurementColor: () => string;
  undo: () => void;
  redo: () => void;
  saveToHistory: () => void;
  clearHistory: () => void;
  toggleRulers: () => void;
  toggleGrid: () => void;
  toggleSnapToGrid: () => void;
  setGridSize: (size: number) => void;
  toggleMinimap: () => void;
  toggleSidebar: () => void;
  openCalibrationModal: () => void;
  closeCalibrationModal: () => void;
  openExportModal: () => void;
  closeExportModal: () => void;
  openStampEditor: (stamp?: Stamp) => void;
  closeStampEditor: () => void;
  resetEditor: () => void;
}

const initialState: EditorState = {
  project: null,
  isLoading: false,
  isSaving: false,
  hasUnsavedChanges: false,
  lastSavedAt: null,
  currentPage: 1,
  totalPages: 0,
  zoom: 1,
  rotation: 0,
  isPanning: false,
  panOffset: { x: 0, y: 0 },
  activeTool: 'select',
  previousTool: 'select',
  selectedAnnotationIds: [],
  hoveredAnnotationId: null,
  annotations: [],
  selectedStamp: null,
  calibration: null,
  isCalibrating: false,
  calibrationLine: null,
  currentLineStyle: DEFAULT_LINE_STYLE,
  currentShapeStyle: DEFAULT_SHAPE_STYLE,
  currentTextStyle: DEFAULT_TEXT_STYLE,
  currentMeasurementStyle: DEFAULT_MEASUREMENT_STYLE,
  measurementColors: DEFAULT_MEASUREMENT_COLORS,
  currentMeasurementColorIndex: 0,
  history: [],
  historyIndex: -1,
  maxHistorySize: 50,
  showRulers: true,
  showGrid: false,
  snapToGrid: false,
  gridSize: 10,
  showMinimap: false,
  sidebarCollapsed: false,
  isCalibrationModalOpen: false,
  isExportModalOpen: false,
  isStampEditorOpen: false,
  stampToEdit: null,
};

function convertPointTopLeftToPdf(point: Point, pageHeight: number): Point {
  return { x: point.x, y: pageHeight - point.y };
}

function normalizeAnnotationToPdf(annotation: Annotation, pageHeight: number): Annotation {
  switch (annotation.type) {
    case 'line':
    case 'arrow':
    case 'measurement':
      return {
        ...annotation,
        startPoint: convertPointTopLeftToPdf((annotation as any).startPoint, pageHeight),
        endPoint: convertPointTopLeftToPdf((annotation as any).endPoint, pageHeight),
      } as any;
    case 'circle':
      return {
        ...annotation,
        center: convertPointTopLeftToPdf((annotation as any).center, pageHeight),
      } as any;
    case 'rectangle':
      return {
        ...annotation,
        topLeft: convertPointTopLeftToPdf((annotation as any).topLeft, pageHeight),
      } as any;
    case 'ellipse':
      return {
        ...annotation,
        center: convertPointTopLeftToPdf((annotation as any).center, pageHeight),
      } as any;
    case 'freehand':
      return {
        ...annotation,
        points: ((annotation as any).points || []).map((p: Point) => convertPointTopLeftToPdf(p, pageHeight)),
      } as any;
    case 'text':
      return {
        ...annotation,
        position: convertPointTopLeftToPdf((annotation as any).position, pageHeight),
      } as any;
    case 'angle':
      return {
        ...annotation,
        vertex: convertPointTopLeftToPdf((annotation as any).vertex, pageHeight),
        startPoint: convertPointTopLeftToPdf((annotation as any).startPoint, pageHeight),
        endPoint: convertPointTopLeftToPdf((annotation as any).endPoint, pageHeight),
      } as any;
    case 'stamp':
      return {
        ...annotation,
        position: convertPointTopLeftToPdf((annotation as any).position, pageHeight),
      } as any;
    default:
      return annotation;
  }
}

function normalizePageAnnotationsToPdf(page: PageAnnotations): PageAnnotations {
  const system = page.coordinateSystem ?? 'top-left';
  if (system === 'pdf') return page;
  if (!page.height || page.height <= 0) return page;
  return {
    ...page,
    coordinateSystem: 'pdf',
    annotations: (page.annotations || []).map((a) => normalizeAnnotationToPdf(a, page.height)),
  };
}

function normalizeProjectToPdf(project: Project): Project {
  return {
    ...project,
    pages: (project.pages || []).map(normalizePageAnnotationsToPdf),
  };
}

function upsertProjectPage(project: Project, pageNumber: number, annotations: Annotation[]): Project {
  const pages = project.pages || [];
  const index = pages.findIndex((p) => p.pageNumber === pageNumber);
  const existing = index >= 0 ? pages[index] : undefined;
  const nextPage: PageAnnotations = {
    pageNumber,
    width: existing?.width ?? 0,
    height: existing?.height ?? 0,
    coordinateSystem: existing?.coordinateSystem ?? 'pdf',
    annotations,
  };

  const nextPages =
    index >= 0 ? pages.map((p, i) => (i === index ? nextPage : p)) : [...pages, nextPage];

  return { ...project, pages: nextPages };
}

// ============================================
// STORE
// ============================================

export const useEditorStore = create<EditorState & EditorActions>()(
  subscribeWithSelector((set, get) => ({
    ...initialState,

    // Projeto
    setProject: (project) => {
      const normalizedProject = project ? normalizeProjectToPdf(project) : null;
      set({
        project: normalizedProject,
        calibration: normalizedProject?.calibration || null,
        annotations: normalizedProject?.pages.find(p => p.pageNumber === 1)?.annotations || [],
        totalPages: normalizedProject?.pageCount || 0,
        currentPage: 1,
        selectedAnnotationIds: [],
      });
    },
    setIsLoading: (isLoading) => set({ isLoading }),
    setIsSaving: (isSaving) => set({ isSaving }),
    markAsSaved: () => set({ hasUnsavedChanges: false, lastSavedAt: new Date() }),
    markAsUnsaved: () => set({ hasUnsavedChanges: true }),

    // Navegação
    setCurrentPage: (page) => {
      const { project, totalPages } = get();
      if (page < 1 || page > totalPages) return;
      const pageData = project?.pages.find(p => p.pageNumber === page);
      set({
        currentPage: page,
        annotations: pageData?.annotations || [],
        selectedAnnotationIds: [],
      });
    },
    nextPage: () => {
      const { currentPage, totalPages, setCurrentPage } = get();
      if (currentPage < totalPages) setCurrentPage(currentPage + 1);
    },
    previousPage: () => {
      const { currentPage, setCurrentPage } = get();
      if (currentPage > 1) setCurrentPage(currentPage - 1);
    },
    setTotalPages: (total) => set({ totalPages: total }),

    // Zoom
    setZoom: (zoom) => set({ zoom: Math.max(0.1, Math.min(5, zoom)) }),
    zoomIn: () => set((s) => ({ zoom: Math.min(5, s.zoom * 1.25) })),
    zoomOut: () => set((s) => ({ zoom: Math.max(0.1, s.zoom / 1.25) })),
    resetZoom: () => set({ zoom: 1, panOffset: { x: 0, y: 0 } }),

    // Rotação
    setRotation: (rotation) => set({ rotation: rotation % 360 }),
    rotateClockwise: () => set((s) => ({ rotation: (s.rotation + 90) % 360 })),
    rotateCounterClockwise: () => set((s) => ({ rotation: (s.rotation - 90 + 360) % 360 })),

    // Pan
    setIsPanning: (isPanning) => set({ isPanning }),
    setPanOffset: (panOffset) => set({ panOffset }),
    resetPan: () => set({ panOffset: { x: 0, y: 0 } }),

    // Ferramentas
    setActiveTool: (tool) => {
      const { activeTool } = get();
      set({
        previousTool: activeTool,
        activeTool: tool,
        selectedStamp: tool !== 'stamp' ? null : get().selectedStamp,
      });
    },
    setPreviousTool: () => get().setActiveTool(get().previousTool),

    // Seleção
    selectAnnotation: (id, addToSelection = false) => {
      set((s) => ({
        selectedAnnotationIds: addToSelection ? [...s.selectedAnnotationIds, id] : [id],
      }));
    },
    deselectAnnotation: (id) => {
      set((s) => ({
        selectedAnnotationIds: s.selectedAnnotationIds.filter((i) => i !== id),
      }));
    },
    selectAll: () => set((s) => ({ selectedAnnotationIds: s.annotations.map((a) => a.id) })),
    deselectAll: () => set({ selectedAnnotationIds: [] }),
    setHoveredAnnotation: (id) => set({ hoveredAnnotationId: id }),

    // Anotações
    setAnnotations: (annotations) => {
      set((s) => ({
        annotations,
        project: s.project ? upsertProjectPage(s.project, s.currentPage, annotations) : s.project,
      }));
      get().markAsUnsaved();
    },
    addAnnotation: (annotation) => {
      get().saveToHistory();
      set((s) => {
        const nextAnnotations = [...s.annotations, annotation];
        return {
          annotations: nextAnnotations,
          project: s.project ? upsertProjectPage(s.project, s.currentPage, nextAnnotations) : s.project,
        };
      });
      get().markAsUnsaved();
    },
    updateAnnotation: (id, updates) => {
      get().saveToHistory();
      set((s) => {
        const nextAnnotations = s.annotations.map((a) =>
          a.id === id ? ({ ...a, ...updates, type: a.type, updatedAt: new Date() } as Annotation) : a
        );
        return {
          annotations: nextAnnotations,
          project: s.project ? upsertProjectPage(s.project, s.currentPage, nextAnnotations) : s.project,
        };
      });
      get().markAsUnsaved();
    },
    deleteAnnotation: (id) => {
      get().saveToHistory();
      set((s) => {
        const nextAnnotations = s.annotations.filter((a) => a.id !== id);
        return {
          annotations: nextAnnotations,
          selectedAnnotationIds: s.selectedAnnotationIds.filter((i) => i !== id),
          project: s.project ? upsertProjectPage(s.project, s.currentPage, nextAnnotations) : s.project,
        };
      });
      get().markAsUnsaved();
    },
    deleteSelectedAnnotations: () => {
      const { selectedAnnotationIds } = get();
      if (selectedAnnotationIds.length === 0) return;
      get().saveToHistory();
      set((s) => {
        const nextAnnotations = s.annotations.filter((a) => !selectedAnnotationIds.includes(a.id));
        return {
          annotations: nextAnnotations,
          selectedAnnotationIds: [],
          project: s.project ? upsertProjectPage(s.project, s.currentPage, nextAnnotations) : s.project,
        };
      });
      get().markAsUnsaved();
    },
    duplicateSelectedAnnotations: () => {
      const { selectedAnnotationIds, annotations } = get();
      if (selectedAnnotationIds.length === 0) return;
      get().saveToHistory();
      const newAnnotations = annotations
        .filter((a) => selectedAnnotationIds.includes(a.id))
        .map((a) => ({
          ...a,
          id: `${a.id}-copy-${Date.now()}`,
          createdAt: new Date(),
          updatedAt: new Date(),
        }));
      set((s) => {
        const nextAnnotations = [...s.annotations, ...newAnnotations];
        return {
          annotations: nextAnnotations,
          selectedAnnotationIds: newAnnotations.map((a) => a.id),
          project: s.project ? upsertProjectPage(s.project, s.currentPage, nextAnnotations) : s.project,
        };
      });
      get().markAsUnsaved();
    },
    bringToFront: (id) => {
      set((s) => {
        const ann = s.annotations.find((a) => a.id === id);
        if (!ann) return s;
        const nextAnnotations = [...s.annotations.filter((a) => a.id !== id), ann];
        return {
          annotations: nextAnnotations,
          project: s.project ? upsertProjectPage(s.project, s.currentPage, nextAnnotations) : s.project,
        };
      });
      get().markAsUnsaved();
    },
    sendToBack: (id) => {
      set((s) => {
        const ann = s.annotations.find((a) => a.id === id);
        if (!ann) return s;
        const nextAnnotations = [ann, ...s.annotations.filter((a) => a.id !== id)];
        return {
          annotations: nextAnnotations,
          project: s.project ? upsertProjectPage(s.project, s.currentPage, nextAnnotations) : s.project,
        };
      });
      get().markAsUnsaved();
    },

    // Carimbos
    setSelectedStamp: (stamp) => {
      set({ selectedStamp: stamp });
      if (stamp) get().setActiveTool('stamp');
    },

    // Calibração
    setCalibration: (calibration) => set({ calibration }),
    startCalibration: () => {
      set({ isCalibrating: true, calibrationLine: null, activeTool: 'calibrate' });
    },
    cancelCalibration: () => {
      set({ isCalibrating: false, calibrationLine: null });
      get().setPreviousTool();
    },
    setCalibrationLine: (line) => set({ calibrationLine: line }),
    finishCalibration: (pixelSpacing, referenceDescription) => {
      const calibration: Calibration = {
        method: 'manual',
        pixelSpacing,
        unit: 'mm',
        referenceDescription,
        calibratedAt: new Date(),
        calibratedBy: '',
      };
      set({
        calibration,
        isCalibrating: false,
        calibrationLine: null,
        isCalibrationModalOpen: false,
      });
      get().setPreviousTool();
      get().markAsUnsaved();
    },

    // Estilos
    setCurrentLineStyle: (style) => {
      set((s) => ({ currentLineStyle: { ...s.currentLineStyle, ...style } }));
    },
    setCurrentShapeStyle: (style) => {
      set((s) => ({ currentShapeStyle: { ...s.currentShapeStyle, ...style } }));
    },
    setCurrentTextStyle: (style) => {
      set((s) => ({ currentTextStyle: { ...s.currentTextStyle, ...style } }));
    },
    setCurrentMeasurementStyle: (style) => {
      set((s) => ({ currentMeasurementStyle: { ...s.currentMeasurementStyle, ...style } }));
    },
    setMeasurementColors: (colors) => {
      set({ measurementColors: colors, currentMeasurementColorIndex: 0 });
      // Atualiza a cor atual do estilo de medição para a primeira cor
      const { setCurrentMeasurementStyle } = get();
      setCurrentMeasurementStyle({ color: colors[0] });
    },
    getNextMeasurementColor: () => {
      const { measurementColors, currentMeasurementColorIndex } = get();
      const nextIndex = (currentMeasurementColorIndex + 1) % measurementColors.length;
      const nextColor = measurementColors[nextIndex];
      set({ currentMeasurementColorIndex: nextIndex });
      // Atualiza automaticamente o estilo de medição com a próxima cor
      get().setCurrentMeasurementStyle({ color: nextColor });
      return nextColor;
    },

    // Histórico
    undo: () => {
      const { history, historyIndex } = get();
      if (historyIndex <= 0) return;
      const newIndex = historyIndex - 1;
      set((s) => {
        const nextAnnotations = history[newIndex].annotations;
        return {
          annotations: nextAnnotations,
          historyIndex: newIndex,
          selectedAnnotationIds: [],
          project: s.project ? upsertProjectPage(s.project, s.currentPage, nextAnnotations) : s.project,
        };
      });
      get().markAsUnsaved();
    },
    redo: () => {
      const { history, historyIndex } = get();
      if (historyIndex >= history.length - 1) return;
      const newIndex = historyIndex + 1;
      set((s) => {
        const nextAnnotations = history[newIndex].annotations;
        return {
          annotations: nextAnnotations,
          historyIndex: newIndex,
          selectedAnnotationIds: [],
          project: s.project ? upsertProjectPage(s.project, s.currentPage, nextAnnotations) : s.project,
        };
      });
      get().markAsUnsaved();
    },
    saveToHistory: () => {
      const { annotations, history, historyIndex, maxHistorySize } = get();
      const newHistory = history.slice(0, historyIndex + 1);
      newHistory.push({ annotations: JSON.parse(JSON.stringify(annotations)), timestamp: Date.now() });
      if (newHistory.length > maxHistorySize) newHistory.shift();
      set({ history: newHistory, historyIndex: newHistory.length - 1 });
    },
    clearHistory: () => set({ history: [], historyIndex: -1 }),

    // UI
    toggleRulers: () => set((s) => ({ showRulers: !s.showRulers })),
    toggleGrid: () => set((s) => ({ showGrid: !s.showGrid })),
    toggleSnapToGrid: () => set((s) => ({ snapToGrid: !s.snapToGrid })),
    setGridSize: (size) => set({ gridSize: size }),
    toggleMinimap: () => set((s) => ({ showMinimap: !s.showMinimap })),
    toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),

    // Modals
    openCalibrationModal: () => set({ isCalibrationModalOpen: true }),
    closeCalibrationModal: () => set({ isCalibrationModalOpen: false }),
    openExportModal: () => set({ isExportModalOpen: true }),
    closeExportModal: () => set({ isExportModalOpen: false }),
    openStampEditor: (stamp) => set({ isStampEditorOpen: true, stampToEdit: stamp || null }),
    closeStampEditor: () => set({ isStampEditorOpen: false, stampToEdit: null }),

    // Reset
    resetEditor: () => set(initialState),
  }))
);

// ============================================
// SELECTORS
// ============================================

export const selectSelectedAnnotations = (state: EditorState & EditorActions) =>
  state.annotations.filter((a) => state.selectedAnnotationIds.includes(a.id));

export const selectCanUndo = (state: EditorState & EditorActions) => state.historyIndex > 0;

export const selectCanRedo = (state: EditorState & EditorActions) =>
  state.historyIndex < state.history.length - 1;

export const selectIsCalibrated = (state: EditorState & EditorActions) =>
  state.calibration !== null;

export const selectPixelToMm = (state: EditorState & EditorActions) =>
  state.calibration?.pixelSpacing || 1;
