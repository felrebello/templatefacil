'use client';

import { useEffect, useRef, useCallback, forwardRef, useImperativeHandle } from 'react';
import { fabric } from 'fabric';
import type {
  Annotation,
  AngleAnnotation,
  ArrowAnnotation,
  Calibration,
  CircleAnnotation,
  LineAnnotation,
  MeasurementAnnotation,
  RectangleAnnotation,
  Stamp,
  StampAnnotation,
  TextAnnotation,
} from '@/types';
import type { PageViewport } from 'pdfjs-dist';
import { useEditorStore } from '@/stores/editor-store';
import { generateId } from '@/lib/utils/helpers';
import {
  calculateAngleDegrees,
  pdfPointToViewportPoint,
  ptToMm,
  viewportPointToPdfPoint,
  formatMm,
} from '@/lib/pdf/units';

export type AnnotationTool =
  | 'select'
  | 'pan'
  | 'line'
  | 'arrow'
  | 'circle'
  | 'rectangle'
  | 'text'
  | 'measurement'
  | 'angle'
  | 'stamp'
  | 'calibrate';

export interface CanvasTextStyle {
  fontFamily: string;
  fontSize: number;
  fontWeight: 'normal' | 'bold';
  fontStyle: 'normal' | 'italic';
  underline?: boolean;
  textAlign?: 'left' | 'center' | 'right';
}

export interface CanvasShapeStyle {
  fillEnabled: boolean;
  fillColor: string;
}

interface AnnotationCanvasProps {
  width: number;
  height: number;
  activeTool: AnnotationTool;
  strokeColor: string;
  strokeWidth: number;
  opacity: number;
  zoom: number;
  textStyle?: CanvasTextStyle;
  shapeStyle?: CanvasShapeStyle;
  selectedStamp?: Stamp | null;
  /**
   * @deprecated Calibração não é mais necessária. As medições agora são
   * calculadas geometricamente a partir das coordenadas do PDF.
   */
  calibration?: Calibration | null;
  onCalibrationComplete?: (lengthPx: number) => void;
  onObjectAdded?: (obj: any) => void;
  onObjectModified?: (obj: any) => void;
  onSelectionChange?: (obj: any | null) => void;
  /**
   * O viewport PDF.js atual para conversão precisa de coordenadas.
   * Quando fornecido, as medições usam conversão direta viewport→PDF.
   * Quando não fornecido, usa o scale/zoom para aproximação.
   */
  pdfViewport?: PageViewport | null;
}

export interface AnnotationCanvasRef {
  clear: () => void;
  exportJSON: () => any;
  importJSON: (json: any) => void;
  deleteSelected: () => void;
}

function isTypingTarget(target: EventTarget | null) {
  const el = target as HTMLElement | null;
  if (!el) return false;
  const tag = el.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  return Boolean((el as any).isContentEditable);
}

function AnnotationCanvasComponent({
  width,
  height,
  activeTool,
  strokeColor,
  strokeWidth,
  opacity,
  zoom,
  textStyle,
  shapeStyle,
  selectedStamp,
  calibration, // @deprecated - mantido para compatibilidade
  onCalibrationComplete,
  onObjectAdded,
  onObjectModified,
  onSelectionChange,
  pdfViewport,
}: AnnotationCanvasProps, ref: React.Ref<AnnotationCanvasRef>) {
  const getNextMeasurementColor = useEditorStore(state => state.getNextMeasurementColor);
  const currentMeasurementStyle = useEditorStore(state => state.currentMeasurementStyle);
  const currentPage = useEditorStore(state => state.currentPage);
  const annotations = useEditorStore(state => state.annotations);
  const addAnnotation = useEditorStore(state => state.addAnnotation);
  const updateAnnotation = useEditorStore(state => state.updateAnnotation);
  const deleteAnnotation = useEditorStore(state => state.deleteAnnotation);

  const onSelectionChangeRef = useRef(onSelectionChange);
  useEffect(() => {
    onSelectionChangeRef.current = onSelectionChange;
  }, [onSelectionChange]);

  const onObjectModifiedRef = useRef(onObjectModified);
  useEffect(() => {
    onObjectModifiedRef.current = onObjectModified;
  }, [onObjectModified]);

  // Guardar o viewport atual em ref (para handlers/eventos do Fabric)
  const pdfViewportRef = useRef<PageViewport | null>(pdfViewport ?? null);
  useEffect(() => {
    pdfViewportRef.current = pdfViewport ?? null;
  }, [pdfViewport]);

  const pendingTextEditIdRef = useRef<string | null>(null);

  const canvasElRef = useRef<HTMLCanvasElement>(null);
  const fabricCanvasRef = useRef<fabric.Canvas | null>(null);
  const isDrawingRef = useRef(false);
  const startPointRef = useRef<{ x: number; y: number } | null>(null);
  const currentShapeRef = useRef<fabric.Object | null>(null);
  const angleVertexRef = useRef<{ x: number; y: number } | null>(null);
  const angleLeg1EndRef = useRef<{ x: number; y: number } | null>(null);
  const angleLeg1LineRef = useRef<fabric.Line | null>(null);
  const isCalibratingRef = useRef(false);
  const calibrationStartRef = useRef<{ x: number; y: number } | null>(null);
  const calibrationLineRef = useRef<fabric.Line | null>(null);
  const currentMeasurementColorRef = useRef<string | null>(null);
  const annotationsRef = useRef<Annotation[]>(annotations);
  const isSyncingFromStoreRef = useRef(false);

  const translateAnnotationByPdfDelta = useCallback(
    (ann: Annotation, dx: number, dy: number) => {
      const t = (p: { x: number; y: number }) => ({ x: p.x + dx, y: p.y + dy });

      switch (ann.type) {
        case 'line':
        case 'arrow':
        case 'measurement': {
          const a = ann as LineAnnotation | ArrowAnnotation | MeasurementAnnotation;
          return { startPoint: t(a.startPoint), endPoint: t(a.endPoint) };
        }
        case 'circle': {
          const a = ann as CircleAnnotation;
          return { center: t(a.center) };
        }
        case 'rectangle': {
          const a = ann as RectangleAnnotation;
          return { topLeft: t(a.topLeft) };
        }
        case 'text': {
          const a = ann as TextAnnotation;
          return { position: t(a.position) };
        }
        case 'angle': {
          const a = ann as AngleAnnotation;
          return { vertex: t(a.vertex), startPoint: t(a.startPoint), endPoint: t(a.endPoint) };
        }
        case 'stamp': {
          const a = ann as StampAnnotation;
          return { position: t(a.position) };
        }
        default:
          return {};
      }
    },
    []
  );

  useEffect(() => {
    annotationsRef.current = annotations;
  }, [annotations]);

  // Expor métodos via ref
  useImperativeHandle(ref, () => ({
    clear: () => {
      fabricCanvasRef.current?.clear();
    },
    exportJSON: () => {
      return fabricCanvasRef.current?.toJSON();
    },
    importJSON: (json: any) => {
      fabricCanvasRef.current?.loadFromJSON(json, () => {
        fabricCanvasRef.current?.renderAll();
      });
    },
    deleteSelected: () => {
      const canvas = fabricCanvasRef.current;
      if (!canvas) return;
      const activeObjects = canvas.getActiveObjects();
      if (activeObjects.length === 0) return;

      const ids = Array.from(
        new Set(
          activeObjects
            .map((obj) => (obj as any).annotationId as string | undefined)
            .filter((id): id is string => Boolean(id))
        )
      );
      if (ids.length === 0) return;

      ids.forEach((id) => deleteAnnotation(id));
      canvas.discardActiveObject();
      canvas.requestRenderAll();
    },
  }));

  // Inicializar Fabric canvas
  useEffect(() => {
    if (!canvasElRef.current) return;

    // Destruir canvas anterior se existir
    if (fabricCanvasRef.current) {
      fabricCanvasRef.current.dispose();
    }

    // IMPORTANTE: Configuração do Fabric.js para medições precisas
    //
    // enableRetinaScaling: false - Desabilita o scaling automático para telas Retina.
    // Isso é crucial porque queremos que as coordenadas dos objetos correspondam
    // diretamente aos pontos PDF (pt), sem multiplicação por devicePixelRatio.
    //
    // O PDF.js já faz o scaling de DPR no canvas de renderização, então o overlay
    // do Fabric deve operar no espaço CSS (viewport), não no espaço de device pixels.
    const canvas = new fabric.Canvas(canvasElRef.current, {
      selection: true,
      preserveObjectStacking: true,
      width: width,
      height: height,
      enableRetinaScaling: false, // Crítico: evita multiplicação por DPR
    });

    fabricCanvasRef.current = canvas;

    // O Fabric cria um wrapper (<div class="canvas-container">) com position: relative.
    // Para sobrepor corretamente o PDF (e receber eventos), precisamos posicionar esse wrapper.
    const wrapperEl = (canvas as any).wrapperEl as HTMLDivElement | undefined;
    if (wrapperEl) {
      wrapperEl.style.position = 'absolute';
      wrapperEl.style.top = '0';
      wrapperEl.style.left = '0';
      wrapperEl.style.zIndex = '5';
    }

    // Event listeners
    canvas.on('selection:created', (e: any) => {
      const selected = e.selected || [];
      onSelectionChangeRef.current?.(selected.length === 1 ? selected[0] : null);
    });

    canvas.on('selection:updated', (e: any) => {
      const selected = e.selected || [];
      onSelectionChangeRef.current?.(selected.length === 1 ? selected[0] : null);
    });

    canvas.on('selection:cleared', () => {
      onSelectionChangeRef.current?.(null);
    });

    canvas.on('object:modified', (e: any) => {
      if (!e.target) return;

      onObjectModifiedRef.current?.(e.target);
      if (isSyncingFromStoreRef.current) return;

      const viewport = pdfViewportRef.current;
      if (!viewport) return;

      const target: any = e.target;
      const targets: fabric.Object[] =
        target?.type === 'activeSelection' && typeof target.getObjects === 'function'
          ? target.getObjects()
          : [e.target];

      for (const obj of targets) {
        const annotationId = (obj as any).annotationId as string | undefined;
        if (!annotationId) continue;

        const lastLeft = Number((obj as any).__lastLeft ?? obj.left ?? 0);
        const lastTop = Number((obj as any).__lastTop ?? obj.top ?? 0);
        const nextLeft = Number(obj.left ?? 0);
        const nextTop = Number(obj.top ?? 0);

        const [oldPdfX, oldPdfY] = viewport.convertToPdfPoint(lastLeft, lastTop);
        const [newPdfX, newPdfY] = viewport.convertToPdfPoint(nextLeft, nextTop);
        const dx = newPdfX - oldPdfX;
        const dy = newPdfY - oldPdfY;

        (obj as any).__lastLeft = nextLeft;
        (obj as any).__lastTop = nextTop;

        // dx/dy podem ser ~0 quando o usuário apenas redimensiona (ex.: carimbo).

        const ann = annotationsRef.current.find((a) => a.id === annotationId);
        if (!ann) continue;

        const updates: Record<string, unknown> = {};
        const hasMoveDelta =
          Number.isFinite(dx) &&
          Number.isFinite(dy) &&
          (Math.abs(dx) >= 1e-9 || Math.abs(dy) >= 1e-9);

        if (hasMoveDelta) {

        // Se é um label de medição, apenas atualizar a posição dele, não mover a linha
        if ((obj as any).isMeasurementLabel && ann.type === 'measurement') {
          const labelPdfPos = viewport.convertToPdfPoint(nextLeft, nextTop);
          // Calcular o offset do label em relação ao ponto médio da linha
          const a = ann as MeasurementAnnotation;
          const midPdfX = (a.startPoint.x + a.endPoint.x) / 2;
          const midPdfY = (a.startPoint.y + a.endPoint.y) / 2;
          const labelOffset = {
            x: labelPdfPos[0] - midPdfX,
            y: labelPdfPos[1] - midPdfY,
          };
          (updates as any).labelOffset = labelOffset;
        } else {
          // Para outros objetos, mover tudo (comportamento normal)
          Object.assign(updates, translateAnnotationByPdfDelta(ann, dx, dy));
        }
        }

        // Redimensionar (carimbo)
        if (ann.type === 'stamp') {
          const rawScaleX = Number((obj as any).scaleX ?? 1);
          const rawScaleY = Number((obj as any).scaleY ?? 1);
          const scaleX = Number.isFinite(rawScaleX) && rawScaleX !== 0 ? rawScaleX : 1;
          const scaleY = Number.isFinite(rawScaleY) && rawScaleY !== 0 ? rawScaleY : 1;
          const uniformScale = (Math.abs(scaleX) + Math.abs(scaleY)) / 2;

          if (Number.isFinite(uniformScale) && Math.abs(uniformScale - 1) > 1e-3) {
            const baseScaleRaw = Number((obj as any).__baseStampScale ?? (ann as any).scale ?? 1);
            const baseScale = Number.isFinite(baseScaleRaw) && baseScaleRaw > 0 ? baseScaleRaw : 1;
            const nextScale = Math.max(0.1, Math.min(10, baseScale * uniformScale));

            if (Math.abs(nextScale - (ann as any).scale) > 1e-6) {
              (updates as any).scale = nextScale;
            }
          }
        }

        if (Object.keys(updates).length === 0) continue;
        updateAnnotation(annotationId, updates as any);
      }
    });

    canvas.on('text:editing:exited', (e: any) => {
      if (isSyncingFromStoreRef.current) return;
      const target: any = e?.target;
      const annotationId = target?.annotationId as string | undefined;
      if (!annotationId) return;
      const ann = annotationsRef.current.find((a) => a.id === annotationId);
      if (!ann || ann.type !== 'text') return;
      updateAnnotation(annotationId, { text: target.text ?? '' } as any);
    });

    return () => {
      canvas.dispose();
      fabricCanvasRef.current = null;
    };
  }, []); // Só inicializa uma vez

  // Guardar o viewport atual em ref (para handlers/eventos do Fabric)
  // Armazenar o zoom atual em uma ref para acesso nos handlers
  const zoomRef = useRef(zoom);
  useEffect(() => {
    zoomRef.current = zoom;
  }, [zoom]);

  // Atualizar dimensões e zoom quando mudarem
  //
  // IMPORTANTE - SISTEMA DE COORDENADAS:
  // =====================================
  //
  // O PDF.js renderiza o canvas com scale=zoom, então:
  // - viewport.width = originalWidth * zoom
  // - viewport.height = originalHeight * zoom
  //
  // O AnnotationCanvas recebe width=originalWidth, height=originalHeight (em pt)
  // e zoom separadamente.
  //
  // Para que as medições sejam precisas, o Fabric.js deve:
  // 1. Ter dimensões visuais = width * zoom (para cobrir o canvas do PDF)
  // 2. Usar setZoom(zoom) para que getPointer() retorne coords em pt (divididas pelo zoom)
  //
  // Assim:
  // SISTEMA DE COORDENADAS SIMPLIFICADO:
  // - O canvas Fabric tem o mesmo tamanho visual que o canvas PDF (width * zoom)
  // - NÃO usamos setZoom() - coordenadas são em viewport space (CSS px)
  // - Para medição: convertemos CSS px para PDF pt usando pdfViewport.convertToPdfPoint()
  //
  useEffect(() => {
    const canvas = fabricCanvasRef.current;
    if (!canvas || !width || !height) return;

    // Canvas Fabric = mesmo tamanho que canvas PDF (em CSS px)
    const visualWidth = width * zoom;
    const visualHeight = height * zoom;

    canvas.setWidth(visualWidth);
    canvas.setHeight(visualHeight);
    canvas.setZoom(1); // Sem transformação de zoom - coordenadas diretas em CSS px

    canvas.calcOffset();
    canvas.requestRenderAll();
  }, [zoom, width, height]);

  const renderStoreAnnotations = useCallback(() => {
    const canvas = fabricCanvasRef.current;
    if (!canvas || !pdfViewport) return;

    isSyncingFromStoreRef.current = true;
    try {
      // Se há um objeto ativo (sendo movido), não limpar o canvas completamente
      // Isso evita que o label desapareça durante o movimento
      const activeObj = canvas.getActiveObject();
      const activeAnnId = activeObj ? (activeObj as any).annotationId : null;
      const hasActiveObject = activeObj && !!activeAnnId;

      if (!hasActiveObject) {
        canvas.discardActiveObject();
        canvas.getObjects().forEach((obj) => canvas.remove(obj));
      } else {
        // Se há objeto ativo, apenas remover os que NÃO fazem parte dessa anotação
        const objsToKeep = canvas
          .getObjects()
          .filter((obj) => (obj as any).annotationId === activeAnnId);

        canvas.getObjects().forEach((obj) => {
          if (!objsToKeep.includes(obj)) {
            canvas.remove(obj);
          }
        });
      }

      const viewportScale = pdfViewport.scale || 1;
      const selectable = activeTool === 'select';

      const applyCommon = (obj: fabric.Object) => {
        const annotationType = (obj as any).annotationType as string | undefined;
        const allowResize = selectable && annotationType === 'stamp';

        obj.set({
          selectable,
          evented: selectable,
          hasControls: allowResize,
          hasBorders: selectable,
          lockRotation: true,
          lockScalingX: !allowResize,
          lockScalingY: !allowResize,
          lockUniScaling: allowResize,
          lockSkewingX: true,
          lockSkewingY: true,
          lockScalingFlip: true,
        } as any);

        if (allowResize && typeof (obj as any).setControlsVisibility === 'function') {
          (obj as any).setControlsVisibility({
            mtr: false,
            ml: false,
            mr: false,
            mt: false,
            mb: false,
          });
        }
        (obj as any).__lastLeft = obj.left ?? 0;
        (obj as any).__lastTop = obj.top ?? 0;
      };

      const addObj = (obj: fabric.Object, ann: Annotation) => {
        (obj as any).annotationId = ann.id;
        (obj as any).annotationType = ann.type;
        applyCommon(obj);
        canvas.add(obj);
      };

      for (const ann of annotations) {
        if (!ann.visible) continue;
        // Pular a anotação que está sendo movida para evitar sobrescrita
        if (ann.id === activeAnnId) continue;

        switch (ann.type) {
          case 'line': {
            const a = ann as LineAnnotation;
            const p1 = pdfPointToViewportPoint(a.startPoint, pdfViewport);
            const p2 = pdfPointToViewportPoint(a.endPoint, pdfViewport);
            const line = new fabric.Line([p1.x, p1.y, p2.x, p2.y], {
              stroke: a.style.color,
              strokeWidth: a.style.width * viewportScale,
              opacity: a.style.opacity,
              selectable,
              evented: selectable,
            });
            addObj(line, ann);
            break;
          }
          case 'arrow': {
            const a = ann as ArrowAnnotation;
            const p1 = pdfPointToViewportPoint(a.startPoint, pdfViewport);
            const p2 = pdfPointToViewportPoint(a.endPoint, pdfViewport);

            const line = new fabric.Line([p1.x, p1.y, p2.x, p2.y], {
              stroke: a.style.color,
              strokeWidth: a.style.width * viewportScale,
              opacity: a.style.opacity,
              selectable: false,
              evented: false,
            });

            const angleRad = Math.atan2(p2.y - p1.y, p2.x - p1.x);
            const headSize = (a.arrowSize || 10) * viewportScale;
            const arrowHead = new fabric.Triangle({
              left: p2.x,
              top: p2.y,
              width: headSize,
              height: headSize,
              fill: a.style.color,
              opacity: a.style.opacity,
              angle: (angleRad * 180 / Math.PI) + 90,
              originX: 'center',
              originY: 'center',
              selectable: false,
              evented: false,
            });

            const group = new fabric.Group([line, arrowHead], {
              selectable,
              evented: selectable,
            });
            addObj(group, ann);
            break;
          }
          case 'circle': {
            const a = ann as CircleAnnotation;
            const center = pdfPointToViewportPoint(a.center, pdfViewport);
            const radius = a.radius * viewportScale;
            const circle = new fabric.Circle({
              left: center.x,
              top: center.y,
              originX: 'center',
              originY: 'center',
              radius,
              stroke: a.style.color,
              strokeWidth: a.style.width * viewportScale,
              opacity: a.style.opacity,
              fill: a.style.fill,
            });
            addObj(circle, ann);
            break;
          }
          case 'rectangle': {
            const a = ann as RectangleAnnotation;
            const topLeftPdf = a.topLeft;
            const bottomRightPdf = { x: a.topLeft.x + a.width, y: a.topLeft.y - a.height };
            const p1 = pdfPointToViewportPoint(topLeftPdf, pdfViewport);
            const p2 = pdfPointToViewportPoint(bottomRightPdf, pdfViewport);
            const left = Math.min(p1.x, p2.x);
            const top = Math.min(p1.y, p2.y);
            const rect = new fabric.Rect({
              left,
              top,
              originX: 'left',
              originY: 'top',
              width: Math.abs(p2.x - p1.x),
              height: Math.abs(p2.y - p1.y),
              stroke: a.style.color,
              strokeWidth: a.style.width * viewportScale,
              opacity: a.style.opacity,
              fill: a.style.fill,
            });
            addObj(rect, ann);
            break;
          }
          case 'text': {
            const a = ann as TextAnnotation;
            const pos = pdfPointToViewportPoint(a.position, pdfViewport);
            const text = new fabric.IText(a.text, {
              left: pos.x,
              top: pos.y,
              originX: 'left',
              originY: 'top',
              fontFamily: a.style.fontFamily,
              fontSize: a.style.fontSize * viewportScale,
              fontWeight: a.style.fontWeight,
              fontStyle: a.style.fontStyle,
              fill: a.style.color,
              backgroundColor: a.style.backgroundColor,
              selectable,
              evented: selectable,
            });
            addObj(text, ann);
            break;
          }
          case 'measurement': {
            const a = ann as MeasurementAnnotation;
            const p1 = pdfPointToViewportPoint(a.startPoint, pdfViewport);
            const p2 = pdfPointToViewportPoint(a.endPoint, pdfViewport);

            // Linha da medição (não selecionável)
            const line = new fabric.Line([p1.x, p1.y, p2.x, p2.y], {
              stroke: a.style.color,
              strokeWidth: a.style.width * viewportScale,
              opacity: a.style.opacity,
              selectable: false,
              evented: false,
            });
            (line as any).annotationId = a.id;
            (line as any).annotationType = 'measurement-line';
            canvas.add(line);

            // Terminadores nas pontas (PERPENDICULARES à linha)
            const dx = p2.x - p1.x;
            const dy = p2.y - p1.y;
            const lineLength = Math.hypot(dx, dy);

            // Vetor perpendicular à linha (normalizado)
            let perpX = 0;
            let perpY = 0;
            if (lineLength > 0) {
              perpX = -dy / lineLength;
              perpY = dx / lineLength;
            }

            const markerSize = 5 * viewportScale;
            const endMarker1 = new fabric.Line(
              [
                p1.x + perpX * markerSize,
                p1.y + perpY * markerSize,
                p1.x - perpX * markerSize,
                p1.y - perpY * markerSize,
              ],
              {
                stroke: a.style.color,
                strokeWidth: a.style.width * viewportScale,
                selectable: false,
                evented: false,
              }
            );
            const endMarker2 = new fabric.Line(
              [
                p2.x + perpX * markerSize,
                p2.y + perpY * markerSize,
                p2.x - perpX * markerSize,
                p2.y - perpY * markerSize,
              ],
              {
                stroke: a.style.color,
                strokeWidth: a.style.width * viewportScale,
                selectable: false,
                evented: false,
              }
            );
            canvas.add(endMarker1);
            canvas.add(endMarker2);

            // Label da medição - SELECIONÁVEL E MOVÍVEL
            const midX = (p1.x + p2.x) / 2;
            const midY = (p1.y + p2.y) / 2;

            // Se houver labelOffset customizado, usar ele. Senão, usar labelPosition do style
            let labelX = midX;
            let labelY = midY;

            if (a.labelOffset) {
              // labelOffset está em PDF pt, converter para viewport
              const offsetViewport = pdfPointToViewportPoint(a.labelOffset, pdfViewport);
              labelX = midX + offsetViewport.x;
              labelY = midY + offsetViewport.y;
            } else {
              // Usar labelPosition padrão do style
              const offset = 15 * viewportScale;
              labelY =
                a.style.labelPosition === 'bottom'
                  ? midY + offset
                  : a.style.labelPosition === 'center'
                    ? midY
                    : midY - offset;
            }

            const label = new fabric.Text(a.displayLabel, {
              left: labelX,
              top: labelY,
              originX: 'center',
              originY: 'center',
              fontFamily: 'Arial',
              fontSize: a.style.labelFontSize * viewportScale,
              fill: a.style.labelColor,
              backgroundColor: a.style.labelBackgroundColor,
              // Label é selecionável e movível quando ferramenta select está ativa
              selectable: selectable,
              evented: selectable,
              hasControls: false,
              lockRotation: true,
              lockScalingX: true,
              lockScalingY: true,
              hasBorders: true,
              borderColor: a.style.color,
            });
            (label as any).annotationId = a.id;
            (label as any).annotationType = 'measurement-label';
            (label as any).isMeasurementLabel = true;
            (label as any).__lastLeft = labelX;
            (label as any).__lastTop = labelY;
            canvas.add(label);

            break;
          }
          case 'angle': {
            const a = ann as AngleAnnotation;
            const v = pdfPointToViewportPoint(a.vertex, pdfViewport);
            const p1 = pdfPointToViewportPoint(a.startPoint, pdfViewport);
            const p2 = pdfPointToViewportPoint(a.endPoint, pdfViewport);

            const l1 = new fabric.Line([v.x, v.y, p1.x, p1.y], {
              stroke: a.style.color,
              strokeWidth: a.style.width * viewportScale,
              opacity: a.style.opacity,
              selectable: false,
              evented: false,
            });
            const l2 = new fabric.Line([v.x, v.y, p2.x, p2.y], {
              stroke: a.style.color,
              strokeWidth: a.style.width * viewportScale,
              opacity: a.style.opacity,
              selectable: false,
              evented: false,
            });
            const label = new fabric.Text(a.displayLabel, {
              left: v.x,
              top: v.y - 18 * viewportScale,
              originX: 'center',
              originY: 'center',
              fontFamily: 'Arial',
              fontSize: a.style.labelFontSize * viewportScale,
              fill: a.style.labelColor,
              backgroundColor: a.style.labelBackgroundColor,
              selectable: false,
              evented: false,
            });

            const group = new fabric.Group([l1, l2, label], { selectable, evented: selectable });
            addObj(group, ann);
            break;
          }
          case 'stamp': {
            const a = ann as StampAnnotation;
            const pos = pdfPointToViewportPoint(a.position, pdfViewport);
            const style = a.customStyle;
            const scaleFactor = viewportScale * (a.scale || 1);

            const padding = (style?.background?.padding ?? 8) * scaleFactor;
            const needsBox = Boolean(style?.background?.enabled || style?.border?.enabled);
            const textLeft = needsBox ? padding : 0;
            const textTop = needsBox ? padding : 0;

            const stampText = a.customText || 'Carimbo';
            const textObj = new fabric.Text(stampText, {
              left: textLeft,
              top: textTop,
              originX: 'left',
              originY: 'top',
              fontFamily: style?.font?.family || 'Inter',
              fontSize: (style?.font?.size || 14) * scaleFactor,
              fontWeight: style?.font?.weight || 'bold',
              fontStyle: style?.font?.style || 'normal',
              fill: style?.font?.color || '#1f2937',
              selectable: false,
              evented: false,
            });

            const textWidth = textObj.width || 0;
            const textHeight = textObj.height || 0;
            const boxWidth = needsBox ? textWidth + padding * 2 : textWidth;
            const boxHeight = needsBox ? textHeight + padding * 2 : textHeight;

            const objects: fabric.Object[] = [];
            if (needsBox) {
              const background = style?.background;
              const border = style?.border;
              const borderRadius = (background?.borderRadius ?? 0) * scaleFactor;
              const borderWidth = (border?.width ?? 0) * scaleFactor;

              objects.push(
                new fabric.Rect({
                  left: 0,
                  top: 0,
                  originX: 'left',
                  originY: 'top',
                  width: boxWidth,
                  height: boxHeight,
                  fill: background?.enabled ? background.color : 'transparent',
                  opacity: background?.enabled ? (background.opacity ?? 1) : 1,
                  rx: borderRadius,
                  ry: borderRadius,
                  stroke: border?.enabled ? border.color : undefined,
                  strokeWidth: border?.enabled ? borderWidth : 0,
                  selectable: false,
                  evented: false,
                })
              );
            }
            objects.push(textObj);

            const group = new fabric.Group(objects, {
              left: pos.x,
              top: pos.y,
              originX: 'center',
              originY: 'center',
              selectable,
              evented: selectable,
            });
            (group as any).__baseStampScale = a.scale || 1;

            const shadow = style?.shadow;
            if (shadow?.enabled) {
              group.set(
                'shadow',
                new fabric.Shadow({
                  color: shadow.color,
                  blur: shadow.blur * scaleFactor,
                  offsetX: shadow.offsetX * scaleFactor,
                  offsetY: shadow.offsetY * scaleFactor,
                })
              );
            }
            addObj(group, ann);
            break;
          }
          default:
            break;
        }
      }

      // Restaurar o objeto ativo após re-render (para evitar que desapareça durante movimento)
      if (hasActiveObject && activeAnnId) {
        const objsForActiveAnn = canvas
          .getObjects()
          .filter((obj) => (obj as any).annotationId === activeAnnId);

        if (objsForActiveAnn.length > 0) {
          // Se há múltiplos objetos (grupo), manter a seleção do grupo
          if (objsForActiveAnn.length === 1) {
            canvas.setActiveObject(objsForActiveAnn[0]);
          } else {
            const group = new fabric.ActiveSelection(objsForActiveAnn, { canvas });
            canvas.setActiveObject(group);
          }
          canvas.renderAll();
        }
      }

      canvas.requestRenderAll();

      const pendingId = pendingTextEditIdRef.current;
      if (pendingId) {
        const obj = canvas.getObjects().find((o) => (o as any).annotationId === pendingId) as
          | fabric.Object
          | undefined;
        if (obj && obj.type === 'i-text') {
          (obj as any).selectable = true;
          (obj as any).evented = true;
          canvas.setActiveObject(obj);
          try {
            (obj as fabric.IText).enterEditing();
            (obj as fabric.IText).selectAll();
          } catch {
            // noop
          }
        }
        pendingTextEditIdRef.current = null;
        canvas.requestRenderAll();
      }
    } finally {
      isSyncingFromStoreRef.current = false;
    }
  }, [activeTool, annotations, pdfViewport]);

  useEffect(() => {
    renderStoreAnnotations();
  }, [renderStoreAnnotations]);

  /**
   * Calcula medição em mm a partir de dois pontos no espaço do Fabric.js.
   *
   * Coordenadas Fabric estão em CSS px (viewport space).
   * Usamos pdfViewport.convertToPdfPoint() para converter para PDF pt.
   */
  const calculateMeasurement = useCallback((
    startPoint: { x: number; y: number },
    endPoint: { x: number; y: number }
  ): string => {
    let distancePt: number;

    if (pdfViewport) {
      // Coordenadas já estão em viewport space (CSS px)
      const [pdfX1, pdfY1] = pdfViewport.convertToPdfPoint(startPoint.x, startPoint.y);
      const [pdfX2, pdfY2] = pdfViewport.convertToPdfPoint(endPoint.x, endPoint.y);

      const dx = pdfX2 - pdfX1;
      const dy = pdfY2 - pdfY1;
      distancePt = Math.sqrt(dx * dx + dy * dy);
    } else {
      // Fallback: dividir pelo zoom para aproximar PDF pt
      const dx = endPoint.x - startPoint.x;
      const dy = endPoint.y - startPoint.y;
      const distancePx = Math.sqrt(dx * dx + dy * dy);
      distancePt = distancePx / zoom;
    }

    // Converter pt para mm: 72pt = 1 inch = 25.4mm
    const PT_TO_MM = 25.4 / 72;
    const mm = distancePt * PT_TO_MM;

    return formatMm(mm, 2);
  }, [pdfViewport, zoom]);

  /**
   * @deprecated Mantido para compatibilidade com código legado.
   * Não é mais necessário usar calibração por régua.
   */
  const calculateMeasurementLegacy = useCallback((pixels: number): string => {
    // Usar conversão geométrica direta
    // pixels aqui são em coords Fabric = PDF pt em scale=1
    const mm = pixels * (25.4 / 72);
    return formatMm(mm, 2);
  }, []);

  // Configurar handlers baseado na ferramenta ativa
  useEffect(() => {
    const canvas = fabricCanvasRef.current;
    if (!canvas) return;

    // Se o usuÇ­rio saiu da ferramenta de Ângulo com um desenho em andamento, limpa o rascunho.
    if (activeTool !== 'angle') {
      if (angleLeg1LineRef.current) {
        canvas.remove(angleLeg1LineRef.current);
        angleLeg1LineRef.current = null;
        canvas.renderAll();
      }
      angleVertexRef.current = null;
      angleLeg1EndRef.current = null;
    }

    // Se saiu do modo calibraÇõÇœo com rascunho, limpa.
    if (activeTool !== 'calibrate') {
      if (calibrationLineRef.current) {
        canvas.remove(calibrationLineRef.current);
        calibrationLineRef.current = null;
        canvas.renderAll();
      }
      isCalibratingRef.current = false;
      calibrationStartRef.current = null;
    }

    // Limpar handlers anteriores
    canvas.off('mouse:down');
    canvas.off('mouse:move');
    canvas.off('mouse:up');

    const commonProps = {
      stroke: strokeColor,
      strokeWidth: strokeWidth,
      opacity: opacity / 100,
      fill: 'transparent',
      selectable: true,
      evented: true,
    };

    if (activeTool === 'select') {
      canvas.selection = true;
      canvas.defaultCursor = 'default';
      canvas.hoverCursor = 'move';
      canvas.forEachObject((obj) => {
        obj.selectable = true;
        obj.evented = true;
      });
      console.log('Modo seleção ativado');
    } else if (activeTool === 'pan') {
      canvas.selection = false;
      canvas.defaultCursor = 'grab';
      canvas.forEachObject((obj) => {
        obj.selectable = false;
        obj.evented = false;
      });
    } else {
      // Modo de desenho
      canvas.selection = false;
      canvas.defaultCursor = 'crosshair';
      canvas.discardActiveObject();
      canvas.forEachObject((obj) => {
        obj.selectable = false;
        obj.evented = false;
      });

      const handleMouseDown = (opt: fabric.IEvent<MouseEvent>) => {
        const pointer = canvas.getPointer(opt.e);

        if (activeTool === 'calibrate') {
          isCalibratingRef.current = true;
          calibrationStartRef.current = { x: pointer.x, y: pointer.y };

          const line = new fabric.Line([pointer.x, pointer.y, pointer.x, pointer.y], {
            stroke: '#0ea5e9',
            strokeWidth: Math.max(2, strokeWidth),
            opacity: 1,
            strokeLineCap: 'round',
            strokeDashArray: [6, 4],
            selectable: false,
            evented: false,
          });

          calibrationLineRef.current = line;
          canvas.add(line);
          canvas.renderAll();
          return;
        }

        if (activeTool === 'stamp') {
          const viewport = pdfViewportRef.current;
          if (viewport && selectedStamp && selectedStamp.content.type === 'text') {
            const stampText = selectedStamp.content.text || selectedStamp.name;
            const pdfPos = viewportPointToPdfPoint({ x: pointer.x, y: pointer.y }, viewport);

            addAnnotation({
              id: generateId(),
              type: 'stamp',
              pageNumber: currentPage,
              createdAt: new Date(),
              updatedAt: new Date(),
              locked: false,
              visible: true,
              stampId: selectedStamp.id,
              position: pdfPos,
              scale: 1,
              rotation: 0,
              customText: stampText,
              customStyle: selectedStamp.style,
            } as any);

            return;
          }

          if (!selectedStamp) {
            console.warn('Nenhum carimbo selecionado');
            return;
          }

          if (selectedStamp.content.type !== 'text') {
            console.warn('Tipo de carimbo ainda não suportado:', selectedStamp.content.type);
            return;
          }

          const stampText = selectedStamp.content.text || selectedStamp.name;
          const style = selectedStamp.style;

          const padding = style.background?.padding ?? 8;
          const needsBox = Boolean(style.background?.enabled || style.border?.enabled);
          const textLeft = needsBox ? padding : 0;
          const textTop = needsBox ? padding : 0;

          const textObj = new fabric.Text(stampText, {
            left: textLeft,
            top: textTop,
            originX: 'left',
            originY: 'top',
            fontSize: style.font.size,
            fontFamily: style.font.family,
            fontWeight: style.font.weight,
            fontStyle: style.font.style,
            fill: style.font.color,
            selectable: false,
            evented: false,
          });

          const textWidth = textObj.width || 0;
          const textHeight = textObj.height || 0;
          const boxWidth = needsBox ? textWidth + padding * 2 : textWidth;
          const boxHeight = needsBox ? textHeight + padding * 2 : textHeight;

          const objects: fabric.Object[] = [];
          if (needsBox) {
            objects.push(
              new fabric.Rect({
                left: 0,
                top: 0,
                originX: 'left',
                originY: 'top',
                width: boxWidth,
                height: boxHeight,
                fill: style.background?.enabled ? style.background.color : 'transparent',
                opacity: style.background?.enabled ? (style.background.opacity ?? 1) : 1,
                rx: style.background?.borderRadius ?? 0,
                ry: style.background?.borderRadius ?? 0,
                stroke: style.border?.enabled ? style.border.color : undefined,
                strokeWidth: style.border?.enabled ? style.border.width : 0,
                selectable: false,
                evented: false,
              })
            );
          }
          objects.push(textObj);

          const group = new fabric.Group(objects, {
            left: pointer.x - boxWidth / 2,
            top: pointer.y - boxHeight / 2,
            selectable: true,
            evented: true,
          });

          if (style.shadow?.enabled) {
            group.set(
              'shadow',
              new fabric.Shadow({
                color: style.shadow.color,
                blur: style.shadow.blur,
                offsetX: style.shadow.offsetX,
                offsetY: style.shadow.offsetY,
              })
            );
          }

          (group as any).stampId = selectedStamp.id;
          (group as any).stampName = selectedStamp.name;
          (group as any).annotationType = 'stamp';

          canvas.add(group);
          canvas.setActiveObject(group);
          canvas.renderAll();
          onObjectAdded?.(group);
          return;
        }

        if (activeTool === 'angle') {
          const vertex = angleVertexRef.current;
          const leg1End = angleLeg1EndRef.current;

          // 1) Primeiro clique define o vÇ¸rtice
          if (!vertex) {
            angleVertexRef.current = { x: pointer.x, y: pointer.y };
            console.log('Ângulo: vÇ¸rtice definido em', pointer.x, pointer.y);
            return;
          }

          // 2) Segundo clique define a primeira perna e desenha uma linha temporÇ­ria
          if (!leg1End) {
            angleLeg1EndRef.current = { x: pointer.x, y: pointer.y };
            const line1 = new fabric.Line([vertex.x, vertex.y, pointer.x, pointer.y], {
              ...commonProps,
              strokeLineCap: 'round',
              selectable: false,
              evented: false,
            });
            canvas.add(line1);
            angleLeg1LineRef.current = line1;
            canvas.renderAll();
            return;
          }

          // 3) Terceiro clique define a segunda perna, calcula o ângulo e agrupa tudo
          const v1 = { x: leg1End.x - vertex.x, y: leg1End.y - vertex.y };
          const v2 = { x: pointer.x - vertex.x, y: pointer.y - vertex.y };
          const mag1 = Math.sqrt(v1.x * v1.x + v1.y * v1.y) || 1;
          const mag2 = Math.sqrt(v2.x * v2.x + v2.y * v2.y) || 1;
          const dot = v1.x * v2.x + v1.y * v2.y;
          const cos = Math.max(-1, Math.min(1, dot / (mag1 * mag2)));
          const angleDeg = (Math.acos(cos) * 180) / Math.PI;

          const viewport = pdfViewportRef.current;
          if (viewport) {
            const vertexPdf = viewportPointToPdfPoint(vertex, viewport);
            const startPdf = viewportPointToPdfPoint(leg1End, viewport);
            const endPdf = viewportPointToPdfPoint({ x: pointer.x, y: pointer.y }, viewport);
            const deg = calculateAngleDegrees(vertexPdf, startPdf, endPdf);

            addAnnotation({
              id: generateId(),
              type: 'angle',
              pageNumber: currentPage,
              createdAt: new Date(),
              updatedAt: new Date(),
              locked: false,
              visible: true,
              vertex: vertexPdf,
              startPoint: startPdf,
              endPoint: endPdf,
              angleInDegrees: deg,
              displayLabel: `${deg.toFixed(1)}\u00B0`,
              style: {
                ...currentMeasurementStyle,
                color: strokeColor,
                opacity: opacity / 100,
              },
            } as any);
          }

          const line2 = new fabric.Line([vertex.x, vertex.y, pointer.x, pointer.y], {
            ...commonProps,
            strokeLineCap: 'round',
            selectable: false,
            evented: false,
          });

          // Posiciona label prÇ³ximo ao bissetor
          const u1 = { x: v1.x / mag1, y: v1.y / mag1 };
          const u2 = { x: v2.x / mag2, y: v2.y / mag2 };
          const bis = { x: u1.x + u2.x, y: u1.y + u2.y };
          const bisMag = Math.sqrt(bis.x * bis.x + bis.y * bis.y) || 1;
          const labelOffset = 26;
          const labelX = vertex.x + (bis.x / bisMag) * labelOffset;
          const labelY = vertex.y + (bis.y / bisMag) * labelOffset;

          const label = new fabric.Text(`${angleDeg.toFixed(1)}°`, {
            left: labelX,
            top: labelY,
            originX: 'center',
            originY: 'center',
            fontSize: 12,
            fontFamily: 'Arial',
            fill: strokeColor,
            backgroundColor: 'rgba(255,255,255,0.9)',
            selectable: false,
            evented: false,
          });

          const line1 = angleLeg1LineRef.current;
          if (line1) {
            canvas.remove(line1);
          }

          const group = new fabric.Group([line1 || new fabric.Line([vertex.x, vertex.y, leg1End.x, leg1End.y], { ...commonProps }), line2, label], {
            selectable: true,
            evented: true,
          });
          (group as any).annotationType = 'angle';

          canvas.add(group);
          canvas.setActiveObject(group);
          canvas.renderAll();
          onObjectAdded?.(group);

          angleVertexRef.current = null;
          angleLeg1EndRef.current = null;
          angleLeg1LineRef.current = null;
          return;
        }

        startPointRef.current = { x: pointer.x, y: pointer.y };
        isDrawingRef.current = true;

        switch (activeTool) {
          case 'line':
          case 'measurement':
          case 'arrow': {
            // Para medições, usar a cor alternada da store e configurações específicas
            let lineColor = strokeColor;
            let lineWidth = strokeWidth;

            if (activeTool === 'measurement') {
              lineColor = getNextMeasurementColor();
              currentMeasurementColorRef.current = lineColor;
              lineWidth = currentMeasurementStyle.width;
            }

            currentShapeRef.current = new fabric.Line(
              [pointer.x, pointer.y, pointer.x, pointer.y],
              {
                ...commonProps,
                stroke: lineColor,
                strokeWidth: lineWidth,
                strokeLineCap: 'round'
              }
            );
            canvas.add(currentShapeRef.current);
            break;
          }

          case 'circle':
            currentShapeRef.current = new fabric.Circle({
              ...commonProps,
              fill: shapeStyle?.fillEnabled ? shapeStyle.fillColor : 'transparent',
              left: pointer.x,
              top: pointer.y,
              radius: 0,
              originX: 'center',
              originY: 'center',
            });
            canvas.add(currentShapeRef.current);
            break;

          case 'rectangle':
            currentShapeRef.current = new fabric.Rect({
              ...commonProps,
              fill: shapeStyle?.fillEnabled ? shapeStyle.fillColor : 'transparent',
              left: pointer.x,
              top: pointer.y,
              width: 0,
              height: 0,
            });
            canvas.add(currentShapeRef.current);
            break;

          case 'text': {
            const viewport = pdfViewportRef.current;
            if (!viewport) break;

            const resolvedTextStyle: CanvasTextStyle = {
              fontFamily: textStyle?.fontFamily || 'Inter',
              fontSize: textStyle?.fontSize || 16,
              fontWeight: textStyle?.fontWeight || 'normal',
              fontStyle: textStyle?.fontStyle || 'normal',
              underline: textStyle?.underline || false,
              textAlign: textStyle?.textAlign || 'left',
            };

            const id = generateId();
            pendingTextEditIdRef.current = id;
            const pdfPos = viewportPointToPdfPoint({ x: pointer.x, y: pointer.y }, viewport);

            addAnnotation({
              id,
              type: 'text',
              pageNumber: currentPage,
              createdAt: new Date(),
              updatedAt: new Date(),
              locked: false,
              visible: true,
              position: pdfPos,
              text: 'Texto',
              style: {
                fontFamily: resolvedTextStyle.fontFamily,
                fontSize: resolvedTextStyle.fontSize,
                fontWeight: resolvedTextStyle.fontWeight,
                fontStyle: resolvedTextStyle.fontStyle,
                color: strokeColor,
              },
            } as any);

            isDrawingRef.current = false;
            startPointRef.current = null;
            currentShapeRef.current = null;
            break;
          }
        }

        canvas.renderAll();
      };

      const handleMouseMove = (opt: fabric.IEvent<MouseEvent>) => {
        if (activeTool === 'calibrate') {
          if (!isCalibratingRef.current || !calibrationLineRef.current) return;
          const pointer = canvas.getPointer(opt.e);
          calibrationLineRef.current.set({ x2: pointer.x, y2: pointer.y });
          canvas.renderAll();
          return;
        }

        if (!isDrawingRef.current || !startPointRef.current || !currentShapeRef.current) return;

        const pointer = canvas.getPointer(opt.e);
        const startX = startPointRef.current.x;
        const startY = startPointRef.current.y;

        switch (activeTool) {
          case 'line':
          case 'arrow':
          case 'measurement':
            (currentShapeRef.current as fabric.Line).set({
              x2: pointer.x,
              y2: pointer.y,
            });
            break;

          case 'circle':
            const radius = Math.sqrt(
              Math.pow(pointer.x - startX, 2) + Math.pow(pointer.y - startY, 2)
            );
            (currentShapeRef.current as fabric.Circle).set({ radius });
            break;

          case 'rectangle':
            const width = pointer.x - startX;
            const height = pointer.y - startY;
            (currentShapeRef.current as fabric.Rect).set({
              width: Math.abs(width),
              height: Math.abs(height),
              left: width > 0 ? startX : pointer.x,
              top: height > 0 ? startY : pointer.y,
            });
            break;
        }

        canvas.renderAll();
      };

      const handleMouseUp = (opt: fabric.IEvent<MouseEvent>) => {
        if (activeTool === 'calibrate') {
          const line = calibrationLineRef.current;

          if (!isCalibratingRef.current || !line) {
            isCalibratingRef.current = false;
            calibrationStartRef.current = null;
            return;
          }

          const x1 = line.x1 ?? 0;
          const y1 = line.y1 ?? 0;
          const x2 = line.x2 ?? x1;
          const y2 = line.y2 ?? y1;
          const length = Math.sqrt(Math.pow(x2 - x1, 2) + Math.pow(y2 - y1, 2));

          canvas.remove(line);
          canvas.renderAll();

          isCalibratingRef.current = false;
          calibrationStartRef.current = null;
          calibrationLineRef.current = null;

          if (length > 1) {
            onCalibrationComplete?.(length);
          }
          return;
        }

        if (!isDrawingRef.current || !currentShapeRef.current) {
          isDrawingRef.current = false;
          return;
        }

        // Para seta, adicionar ponta de seta
        if (activeTool === 'arrow' && currentShapeRef.current instanceof fabric.Line) {
          const line = currentShapeRef.current;
          const x1 = line.x1 || 0;
          const y1 = line.y1 || 0;
          const x2 = line.x2 || 0;
          const y2 = line.y2 || 0;

          const viewport = pdfViewportRef.current;
          if (viewport) {
            const startPdf = viewportPointToPdfPoint({ x: x1, y: y1 }, viewport);
            const endPdf = viewportPointToPdfPoint({ x: x2, y: y2 }, viewport);

            addAnnotation({
              id: generateId(),
              type: 'arrow',
              pageNumber: currentPage,
              createdAt: new Date(),
              updatedAt: new Date(),
              locked: false,
              visible: true,
              startPoint: startPdf,
              endPoint: endPdf,
              style: { color: strokeColor, width: strokeWidth, opacity: opacity / 100 },
              arrowHead: 'single',
              arrowSize: 10,
            } as any);
          }

          const angle = Math.atan2(y2 - y1, x2 - x1);
          const headLength = 12;

          const arrowHead = new fabric.Triangle({
            left: x2,
            top: y2,
            width: headLength,
            height: headLength,
            fill: strokeColor,
            opacity: opacity / 100,
            angle: (angle * 180 / Math.PI) + 90,
            originX: 'center',
            originY: 'center',
            selectable: false,
            evented: false,
          });

          const group = new fabric.Group([line, arrowHead], {
            selectable: true,
            evented: true,
          });

          canvas.remove(line);
          canvas.add(group);
          currentShapeRef.current = group;
        }

        // Para medição, adicionar label
        if (activeTool === 'line' && currentShapeRef.current instanceof fabric.Line) {
          const line = currentShapeRef.current;
          const x1 = line.x1 ?? 0;
          const y1 = line.y1 ?? 0;
          const x2 = line.x2 ?? 0;
          const y2 = line.y2 ?? 0;

          const viewport = pdfViewportRef.current;
          if (viewport) {
            const startPdf = viewportPointToPdfPoint({ x: x1, y: y1 }, viewport);
            const endPdf = viewportPointToPdfPoint({ x: x2, y: y2 }, viewport);
            addAnnotation({
              id: generateId(),
              type: 'line',
              pageNumber: currentPage,
              createdAt: new Date(),
              updatedAt: new Date(),
              locked: false,
              visible: true,
              startPoint: startPdf,
              endPoint: endPdf,
              style: { color: strokeColor, width: strokeWidth, opacity: opacity / 100 },
            } as any);
          }
        }

        if (activeTool === 'measurement' && currentShapeRef.current instanceof fabric.Line) {
          const line = currentShapeRef.current;

          // Coordenadas em CSS px (viewport space)
          const x1 = line.x1 ?? 0;
          const y1 = line.y1 ?? 0;
          const x2 = line.x2 ?? 0;
          const y2 = line.y2 ?? 0;

          // Calcular distância em PDF pt para armazenamento
          let distancePt = 0;
          const viewport = pdfViewportRef.current;
          if (viewport) {
            const [pdfX1, pdfY1] = viewport.convertToPdfPoint(x1, y1);
            const [pdfX2, pdfY2] = viewport.convertToPdfPoint(x2, y2);
            distancePt = Math.hypot(pdfX2 - pdfX1, pdfY2 - pdfY1);
          } else {
            distancePt = Math.hypot(x2 - x1, y2 - y1) / zoom;
          }

          // Calcular valor em mm
          const measuredMm = distancePt * (25.4 / 72);
          const measureText = formatMm(measuredMm, 2);

          // Posição do label
          const midX = (x1 + x2) / 2;
          let labelY = (y1 + y2) / 2;
          const labelOffset = 15;

          switch (currentMeasurementStyle.labelPosition) {
            case 'top':
              labelY = (y1 + y2) / 2 - labelOffset;
              break;
            case 'center':
              labelY = (y1 + y2) / 2;
              break;
            case 'bottom':
              labelY = (y1 + y2) / 2 + labelOffset;
              break;
          }

          // Cor da medição
          const measurementColor = currentMeasurementColorRef.current || strokeColor;

          // Criar label com o texto da medição - SELECIONÁVEL E MOVÍVEL
          const label = new fabric.Text(measureText, {
            left: midX,
            top: labelY,
            fontSize: currentMeasurementStyle.labelFontSize,
            fontFamily: 'Arial',
            fill: currentMeasurementStyle.labelColor,
            backgroundColor: currentMeasurementStyle.labelBackgroundColor,
            originX: 'center',
            originY: 'center',
            selectable: true,
            evented: true,
            lockRotation: true,
            lockScalingX: true,
            lockScalingY: true,
            hasControls: false,
            hasBorders: true,
            borderColor: measurementColor,
          });

          // Marcar como label de medição e inicializar posição para movimento
          (label as any).isMeasurementLabel = true;
          (label as any).measurementValue = measureText;
          (label as any).annotationId = generateId();
          // IMPORTANTE: Inicializar __lastLeft e __lastTop com as mesmas coordenadas do canvas
          // Isso garante que quando o objeto for movido, o delta será calculado corretamente
          (label as any).__lastLeft = label.left ?? midX;
          (label as any).__lastTop = label.top ?? labelY;

          // Criar terminadores nas pontas (PERPENDICULARES à linha)
          // Calcular ângulo da linha
          const dx = x2 - x1;
          const dy = y2 - y1;
          const lineLength = Math.hypot(dx, dy);

          // Vetor perpendicular à linha (normalizado)
          let perpX = 0;
          let perpY = 0;
          if (lineLength > 0) {
            perpX = -dy / lineLength;  // Perpendicular X
            perpY = dx / lineLength;   // Perpendicular Y
          }

          // markerSize escalonado com o zoom (assim como em renderStoreAnnotations)
          const markerSize = 5 * zoomRef.current;
          const endMarker1 = new fabric.Line(
            [
              x1 + perpX * markerSize,
              y1 + perpY * markerSize,
              x1 - perpX * markerSize,
              y1 - perpY * markerSize,
            ],
            {
              stroke: measurementColor,
              strokeWidth: currentMeasurementStyle.width,
              selectable: false,
              evented: false,
            }
          );

          const endMarker2 = new fabric.Line(
            [
              x2 + perpX * markerSize,
              y2 + perpY * markerSize,
              x2 - perpX * markerSize,
              y2 - perpY * markerSize,
            ],
            {
              stroke: measurementColor,
              strokeWidth: currentMeasurementStyle.width,
              selectable: false,
              evented: false,
            }
          );

          // Marcar a linha como medição
          (line as any).annotationType = 'measurement';
          (line as any).measurementColor = measurementColor;

          // Adicionar elementos ao canvas
          canvas.add(endMarker1);
          canvas.add(endMarker2);
          canvas.add(label);

          // Salvar anotação no store
          if (viewport) {
            const startPdf = viewportPointToPdfPoint({ x: x1, y: y1 }, viewport);
            const endPdf = viewportPointToPdfPoint({ x: x2, y: y2 }, viewport);

            addAnnotation({
              id: generateId(),
              type: 'measurement',
              pageNumber: currentPage,
              createdAt: new Date(),
              updatedAt: new Date(),
              locked: false,
              visible: true,
              startPoint: startPdf,
              endPoint: endPdf,
              valueInMm: measuredMm,
              displayLabel: measureText,
              style: {
                ...currentMeasurementStyle,
                color: measurementColor,
                labelColor: measurementColor,
                opacity: opacity / 100,
              },
            } as any);
          }

          // Limpar refs
          currentMeasurementColorRef.current = null;
          currentShapeRef.current = null;
        }

        // Tornar objeto selecionável novamente (exceto para medição que já foi tratada)
        if (activeTool === 'circle' && currentShapeRef.current instanceof fabric.Circle) {
          const viewport = pdfViewportRef.current;
          const centerVp = startPointRef.current;
          const pointer = canvas.getPointer(opt.e);
          if (viewport && centerVp) {
            const centerPdf = viewportPointToPdfPoint(centerVp, viewport);
            const edgePdf = viewportPointToPdfPoint({ x: pointer.x, y: pointer.y }, viewport);
            const radiusPt = Math.hypot(edgePdf.x - centerPdf.x, edgePdf.y - centerPdf.y);

            addAnnotation({
              id: generateId(),
              type: 'circle',
              pageNumber: currentPage,
              createdAt: new Date(),
              updatedAt: new Date(),
              locked: false,
              visible: true,
              center: centerPdf,
              radius: radiusPt,
              style: {
                color: strokeColor,
                width: strokeWidth,
                opacity: opacity / 100,
                fill: shapeStyle?.fillEnabled ? shapeStyle.fillColor : 'transparent',
                fillOpacity: 0.2,
              },
            } as any);
          }
        }

        if (activeTool === 'rectangle' && currentShapeRef.current instanceof fabric.Rect) {
          const viewport = pdfViewportRef.current;
          const startVp = startPointRef.current;
          const pointer = canvas.getPointer(opt.e);
          if (viewport && startVp) {
            const p1Pdf = viewportPointToPdfPoint(startVp, viewport);
            const p2Pdf = viewportPointToPdfPoint({ x: pointer.x, y: pointer.y }, viewport);
            const minX = Math.min(p1Pdf.x, p2Pdf.x);
            const maxX = Math.max(p1Pdf.x, p2Pdf.x);
            const minY = Math.min(p1Pdf.y, p2Pdf.y);
            const maxY = Math.max(p1Pdf.y, p2Pdf.y);

            addAnnotation({
              id: generateId(),
              type: 'rectangle',
              pageNumber: currentPage,
              createdAt: new Date(),
              updatedAt: new Date(),
              locked: false,
              visible: true,
              topLeft: { x: minX, y: maxY },
              width: maxX - minX,
              height: maxY - minY,
              style: {
                color: strokeColor,
                width: strokeWidth,
                opacity: opacity / 100,
                fill: shapeStyle?.fillEnabled ? shapeStyle.fillColor : 'transparent',
                fillOpacity: 0.2,
              },
            } as any);
          }
        }

        if (currentShapeRef.current && activeTool !== 'measurement') {
          currentShapeRef.current.selectable = true;
          currentShapeRef.current.evented = true;
          onObjectAdded?.(currentShapeRef.current);
        }

        isDrawingRef.current = false;
        startPointRef.current = null;
        currentShapeRef.current = null;
        canvas.renderAll();
      };

      canvas.on('mouse:down', handleMouseDown);
      canvas.on('mouse:move', handleMouseMove);
      canvas.on('mouse:up', handleMouseUp);
    }

    canvas.renderAll();

    return () => {
      canvas.off('mouse:down');
      canvas.off('mouse:move');
      canvas.off('mouse:up');
    };
  }, [activeTool, strokeColor, strokeWidth, opacity, zoom, textStyle, shapeStyle, selectedStamp, onCalibrationComplete, onObjectAdded, getNextMeasurementColor, currentMeasurementStyle, addAnnotation, currentPage]);

  // Aplicar estilo do texto no objeto selecionado (quando for um texto)
  useEffect(() => {
    const canvas = fabricCanvasRef.current;
    if (!canvas || !textStyle) return;

    const activeObject: any = canvas.getActiveObject();
    if (!activeObject) return;

    const objType = activeObject.type;
    if (objType !== 'i-text' && objType !== 'textbox') return;

    activeObject.set({
      fontFamily: textStyle.fontFamily,
      fontSize: textStyle.fontSize,
      fontWeight: textStyle.fontWeight,
      fontStyle: textStyle.fontStyle,
      underline: Boolean(textStyle.underline),
      textAlign: textStyle.textAlign,
      fill: strokeColor,
      opacity: opacity / 100,
    });

    canvas.renderAll();

    const annotationId = (activeObject as any).annotationId as string | undefined;
    if (!annotationId) return;
    const ann = annotationsRef.current.find((a) => a.id === annotationId);
    if (!ann || ann.type !== 'text') return;

    updateAnnotation(annotationId, {
      style: {
        ...ann.style,
        fontFamily: textStyle.fontFamily,
        fontSize: textStyle.fontSize,
        fontWeight: textStyle.fontWeight,
        fontStyle: textStyle.fontStyle,
        color: strokeColor,
      },
    } as any);
  }, [opacity, strokeColor, textStyle]);

  // Aplicar fill/stroke no objeto selecionado (quando for círculo/retângulo)
  useEffect(() => {
    const canvas = fabricCanvasRef.current;
    if (!canvas || !shapeStyle) return;

    const activeObject: any = canvas.getActiveObject();
    if (!activeObject) return;

    const objType = activeObject.type;
    if (objType !== 'circle' && objType !== 'rect') return;

    activeObject.set({
      stroke: strokeColor,
      strokeWidth,
      opacity: opacity / 100,
      fill: shapeStyle.fillEnabled ? shapeStyle.fillColor : 'transparent',
    });

    canvas.renderAll();

    const annotationId = (activeObject as any).annotationId as string | undefined;
    if (!annotationId) return;
    const ann = annotationsRef.current.find((a) => a.id === annotationId);
    if (!ann || (ann.type !== 'circle' && ann.type !== 'rectangle')) return;

    updateAnnotation(annotationId, {
      style: {
        ...(ann as any).style,
        color: strokeColor,
        width: strokeWidth,
        opacity: opacity / 100,
        fill: shapeStyle.fillEnabled ? shapeStyle.fillColor : 'transparent',
      },
    } as any);
  }, [opacity, shapeStyle, strokeColor, strokeWidth]);

  // Deletar objeto selecionado com Delete/Backspace
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const canvas = fabricCanvasRef.current;
      if (!canvas) return;

      if ((e.key === 'Delete' || e.key === 'Backspace') && activeTool === 'select') {
        if (isTypingTarget(e.target)) return;
        const activeObject = canvas.getActiveObject();
        // Não deletar se estiver editando texto
        if (activeObject && !((activeObject.type === 'i-text' || activeObject.type === 'textbox') && (activeObject as fabric.IText).isEditing)) {
          const activeObjects = canvas.getActiveObjects();
          const ids = Array.from(
            new Set(
              activeObjects
                .map((obj) => (obj as any).annotationId as string | undefined)
                .filter((id): id is string => Boolean(id))
            )
          );
          if (ids.length === 0) return;
          ids.forEach((id) => deleteAnnotation(id));
          canvas.discardActiveObject();
          canvas.requestRenderAll();
          e.preventDefault();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeTool, deleteAnnotation]);

  return (
    <canvas
      ref={canvasElRef}
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        zIndex: 10,
      }}
    />
  );
}

const AnnotationCanvas = forwardRef(AnnotationCanvasComponent);
export default AnnotationCanvas;
