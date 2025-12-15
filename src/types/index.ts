// ============================================
// TIPOS PRINCIPAIS DO TEMPLATE FÁCIL
// ============================================
//
// SISTEMA DE COORDENADAS:
// =======================
//
// As anotações são persistidas em PONTOS PDF (pt).
// - 72 pt = 1 polegada = 25.4 mm
// - Independente de zoom/DPR do display
//
// O editor usa 3 espaços de coordenadas:
// 1) Viewport (CSS px): espaço de interação (Fabric) e render (canvas.style.*)
// 2) Backing store (device px): canvas.width/height (viewport * devicePixelRatio)
// 3) PDF (pt): espaço do PDF, usado para persistência/exportação
//
// Conversões corretas devem usar o PageViewport do PDF.js:
// - viewport.convertToPdfPoint(x, y)          (viewport CSS px -> PDF pt)
// - viewport.convertToViewportPoint(pdfX, pdfY) (PDF pt -> viewport CSS px)
//
// Para converter para mm: mm = pt * 25.4 / 72
// Para converter de mm: pt = mm * 72 / 25.4
//

// --- Usuário ---
export interface User {
  uid: string;
  email: string;
  displayName: string | null;
  photoURL: string | null;
  subscription: SubscriptionTier;
  storageUsed: number; // em bytes
  createdAt: Date;
  updatedAt: Date;
  settings: UserSettings;
  onboardingCompleted: boolean;
  language: 'pt-BR' | 'en';
}

export interface UserSettings {
  theme: 'light' | 'dark' | 'system';
  defaultTool: ToolType;
  measurementUnit: 'mm' | 'cm';
  showRulers: boolean;
  autoSave: boolean;
  autoSaveInterval: number; // segundos
}

export type SubscriptionTier = 'free' | 'pro' | 'clinic';

export interface SubscriptionLimits {
  maxProjects: number; // -1 para ilimitado
  maxStorageBytes: number;
  maxStamps: number;
  hasWatermark: boolean;
  retentionDays: number; // -1 para ilimitado
}

export const SUBSCRIPTION_LIMITS: Record<SubscriptionTier, SubscriptionLimits> = {
  free: {
    maxProjects: 10,
    maxStorageBytes: 500 * 1024 * 1024, // 500MB
    maxStamps: 10,
    hasWatermark: true,
    retentionDays: 30,
  },
  pro: {
    maxProjects: -1,
    maxStorageBytes: 2 * 1024 * 1024 * 1024, // 2GB
    maxStamps: -1,
    hasWatermark: false,
    retentionDays: -1,
  },
  clinic: {
    maxProjects: -1,
    maxStorageBytes: 10 * 1024 * 1024 * 1024, // 10GB
    maxStamps: -1,
    hasWatermark: false,
    retentionDays: -1,
  },
};

// --- Projeto ---
export interface Project {
  id: string;
  userId: string;
  name: string;
  description?: string;
  
  // PDF Original
  originalPdfUrl: string;
  originalPdfName: string;
  originalPdfSize: number; // bytes
  pageCount: number;
  
  // Calibração
  calibration: Calibration | null;
  
  // Anotações por página
  pages: PageAnnotations[];
  
  // Thumbnail
  thumbnailUrl?: string;
  
  // Integração RadiLaudo
  radiLaudoExamId?: string;
  radiLaudoReportId?: string;
  
  // Export
  exportedPdfUrl?: string;
  lastExportedAt?: Date;
  
  // Controle
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date; // soft delete para plano free
}

/**
 * Anotações de uma página do PDF.
 */
export interface PageAnnotations {
  /** Número da página (1-indexed) */
  pageNumber: number;
  /**
   * Largura da página em pontos PDF (pt).
   */
  width: number;
  /**
   * Altura da página em pontos PDF (pt).
   */
  height: number;
  /**
   * Sistema de coordenadas usado em `annotations`.
   * - 'top-left': pt com origem topo-esquerda (legado/Fabric).
   * - 'pdf': pt com origem inferior-esquerda (PDF).
   */
  coordinateSystem?: 'top-left' | 'pdf';
  /** Lista de anotações com coordenadas em pontos PDF */
  annotations: Annotation[];
}

// --- Anotações ---
export type AnnotationType = 
  | 'line' 
  | 'arrow' 
  | 'circle' 
  | 'rectangle' 
  | 'ellipse'
  | 'freehand' 
  | 'text' 
  | 'measurement' 
  | 'angle'
  | 'stamp';

export interface BaseAnnotation {
  id: string;
  type: AnnotationType;
  pageNumber: number;
  createdAt: Date;
  updatedAt: Date;
  locked: boolean;
  visible: boolean;
}

export interface LineAnnotation extends BaseAnnotation {
  type: 'line';
  startPoint: Point;
  endPoint: Point;
  style: LineStyle;
}

export interface ArrowAnnotation extends BaseAnnotation {
  type: 'arrow';
  startPoint: Point;
  endPoint: Point;
  style: LineStyle;
  arrowHead: 'single' | 'double';
  arrowSize: number;
}

export interface CircleAnnotation extends BaseAnnotation {
  type: 'circle';
  center: Point;
  radius: number;
  style: ShapeStyle;
}

export interface RectangleAnnotation extends BaseAnnotation {
  type: 'rectangle';
  topLeft: Point;
  width: number;
  height: number;
  style: ShapeStyle;
}

export interface EllipseAnnotation extends BaseAnnotation {
  type: 'ellipse';
  center: Point;
  radiusX: number;
  radiusY: number;
  style: ShapeStyle;
}

export interface FreehandAnnotation extends BaseAnnotation {
  type: 'freehand';
  points: Point[];
  style: LineStyle;
}

export interface TextAnnotation extends BaseAnnotation {
  type: 'text';
  position: Point;
  text: string;
  style: TextStyle;
}

export interface MeasurementAnnotation extends BaseAnnotation {
  type: 'measurement';
  startPoint: Point;
  endPoint: Point;
  valueInMm: number;
  displayLabel: string;
  style: MeasurementStyle;
  /** Posição customizada do label em PDF pt. Se não definida, usa labelPosition do style */
  labelOffset?: Point;
}

export interface AngleAnnotation extends BaseAnnotation {
  type: 'angle';
  vertex: Point;
  startPoint: Point;
  endPoint: Point;
  angleInDegrees: number;
  displayLabel: string;
  style: MeasurementStyle;
}

export interface StampAnnotation extends BaseAnnotation {
  type: 'stamp';
  stampId: string;
  position: Point;
  scale: number;
  rotation: number;
  customText?: string; // se o carimbo permitir edição
  customStyle?: Partial<StampStyle>;
}

export type Annotation = 
  | LineAnnotation 
  | ArrowAnnotation 
  | CircleAnnotation 
  | RectangleAnnotation
  | EllipseAnnotation
  | FreehandAnnotation 
  | TextAnnotation 
  | MeasurementAnnotation 
  | AngleAnnotation
  | StampAnnotation;

// --- Estilos ---
/**
 * Ponto 2D.
 *
 * Para anotações persistidas, `x/y` representam pontos PDF (pt).
 * Para UI, converta entre PDF pt e viewport (CSS px) usando o PageViewport do PDF.js.
 *
 * - 72 pt = 1 polegada = 25.4 mm
 * - Para converter para mm: mm = pt * 25.4 / 72
 */
export interface Point {
  /** Coordenada X em pontos PDF */
  x: number;
  /** Coordenada Y em pontos PDF */
  y: number;
}

export interface LineStyle {
  color: string;
  width: number;
  opacity: number;
  dashArray?: number[]; // para linhas tracejadas
}

export interface ShapeStyle extends LineStyle {
  fill: string;
  fillOpacity: number;
}

export interface TextStyle {
  fontFamily: string;
  fontSize: number;
  fontWeight: 'normal' | 'bold';
  fontStyle: 'normal' | 'italic';
  color: string;
  backgroundColor?: string;
  backgroundPadding?: number;
  borderColor?: string;
  borderWidth?: number;
  borderRadius?: number;
}

export type LabelPosition = 'top' | 'center' | 'bottom';

export interface MeasurementStyle extends LineStyle {
  labelFontSize: number;
  labelColor: string;
  labelBackgroundColor: string;
  labelPosition: LabelPosition;
  showEndpoints: boolean;
  endpointSize: number;
}

// --- Carimbos ---
export interface Stamp {
  id: string;
  userId: string;
  organizationId?: string; // para plano clinic
  
  name: string;
  category: StampCategory;
  
  content: StampContent;
  style: StampStyle;
  
  isEditable: boolean; // permite editar texto ao aplicar
  isShared: boolean; // visível para org
  isDefault: boolean; // carimbo padrão do sistema
  
  displayOrder: number;
  
  createdAt: Date;
  updatedAt: Date;
}

export type StampCategory = 
  | 'findings' // achados
  | 'anatomy' // estruturas anatômicas
  | 'measurements' // medidas padrão
  | 'signatures' // assinaturas
  | 'symbols' // símbolos
  | 'custom'; // personalizados

export interface StampContent {
  type: 'text' | 'image' | 'composite';
  text?: string;
  imageUrl?: string;
  imageWidth?: number;
  imageHeight?: number;
}

export interface StampStyle {
  font: {
    family: string;
    size: number;
    color: string;
    weight: 'normal' | 'bold';
    style: 'normal' | 'italic';
  };
  background: {
    enabled: boolean;
    color: string;
    padding: number;
    borderRadius: number;
    opacity: number;
  };
  border: {
    enabled: boolean;
    color: string;
    width: number;
  };
  shadow: {
    enabled: boolean;
    color: string;
    blur: number;
    offsetX: number;
    offsetY: number;
  };
}

// --- Calibração ---
/**
 * @deprecated A calibração manual não é mais necessária.
 *
 * Com o novo sistema de coordenadas, as medições são calculadas
 * geometricamente a partir das coordenadas do PDF:
 * - Coordenadas Fabric = pontos PDF (72 pt = 1 inch)
 * - mm = pt * 25.4 / 72
 *
 * Esta interface é mantida para compatibilidade com dados legados.
 */
export interface Calibration {
  method: 'manual' | 'preset' | 'dicom';
  /**
   * @deprecated Não é mais usado para cálculo de medições.
   * Mantido apenas para compatibilidade.
   */
  pixelSpacing: number; // mm por pixel
  unit: 'mm' | 'cm';
  presetId?: string;
  referenceDescription?: string;
  calibratedAt: Date;
  calibratedBy: string; // userId
}

export interface CalibrationPreset {
  id: string;
  userId: string;
  organizationId?: string;
  
  name: string;
  equipmentType: EquipmentType;
  equipmentBrand?: string;
  equipmentModel?: string;
  
  pixelSpacing: number;
  notes?: string;
  
  isShared: boolean;
  
  createdAt: Date;
  updatedAt: Date;
}

export type EquipmentType = 
  | 'cbct' 
  | 'panoramic' 
  | 'periapical' 
  | 'cephalometric'
  | 'other';

// --- Ferramentas do Editor ---
export type ToolType = 
  | 'select'
  | 'pan'
  | 'line'
  | 'arrow'
  | 'circle'
  | 'rectangle'
  | 'ellipse'
  | 'freehand'
  | 'text'
  | 'measurement'
  | 'angle'
  | 'stamp'
  | 'eraser'
  | 'calibrate';

export interface Tool {
  type: ToolType;
  name: string;
  nameEn: string;
  icon: string;
  shortcut?: string;
  category: 'navigation' | 'drawing' | 'measurement' | 'annotation' | 'utility';
}

// --- API ---
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
  };
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
}

// --- Storage ---
export interface StorageUsage {
  used: number;
  limit: number;
  percentage: number;
  projectsCount: number;
}

// --- Onboarding ---
export interface OnboardingStep {
  id: string;
  title: string;
  titleEn: string;
  description: string;
  descriptionEn: string;
  element?: string; // CSS selector
  position?: 'top' | 'bottom' | 'left' | 'right';
}
