// ============================================
// FABRIC.JS CANVAS SETUP
// ============================================

import { fabric } from 'fabric';
import { Annotation, Point, LineStyle, ShapeStyle, TextStyle } from '@/types';
import { generateId } from '@/lib/utils/helpers';

// Configurações globais do Fabric
fabric.Object.prototype.transparentCorners = false;
fabric.Object.prototype.cornerColor = '#3b82f6';
fabric.Object.prototype.cornerStyle = 'circle';
fabric.Object.prototype.cornerSize = 8;
fabric.Object.prototype.borderColor = '#3b82f6';
fabric.Object.prototype.borderScaleFactor = 2;

export interface CanvasConfig {
  /** Largura em viewport coords (CSS px), sem multiplicar por DPR */
  width: number;
  /** Altura em viewport coords (CSS px), sem multiplicar por DPR */
  height: number;
  backgroundColor?: string;
  selection?: boolean;
}

export class AnnotationCanvas {
  private canvas: fabric.Canvas;
  private isDrawing: boolean = false;
  private drawingObject: fabric.Object | null = null;
  private startPoint: Point | null = null;

  constructor(canvasElement: HTMLCanvasElement, config: CanvasConfig) {
    this.canvas = new fabric.Canvas(canvasElement, {
      width: config.width,
      height: config.height,
      backgroundColor: config.backgroundColor || 'transparent',
      selection: config.selection ?? true,
      preserveObjectStacking: true,
      renderOnAddRemove: true,
      // O Fabric gerencia o backing store (device px) quando enableRetinaScaling=true.
      // As coordenadas de interação continuam em CSS px.
      enableRetinaScaling: true,
    });

    this.setupEventListeners();
  }

  /**
   * Configura os event listeners do canvas
   */
  private setupEventListeners(): void {
    this.canvas.on('selection:created', this.handleSelectionChange.bind(this));
    this.canvas.on('selection:updated', this.handleSelectionChange.bind(this));
    this.canvas.on('selection:cleared', this.handleSelectionChange.bind(this));
  }

  private handleSelectionChange(e: fabric.IEvent): void {
    // Emite evento customizado para o React
    const event = new CustomEvent('canvas:selection', {
      detail: {
        selected: this.canvas.getActiveObjects(),
      },
    });
    document.dispatchEvent(event);
  }

  // ========================================
  // FERRAMENTAS DE DESENHO
  // ========================================

  /**
   * Inicia o modo de desenho de linha
   */
  startLineDrawing(style: LineStyle): void {
    this.canvas.isDrawingMode = false;
    this.canvas.selection = false;
    this.canvas.defaultCursor = 'crosshair';

    const onMouseDown = (opt: fabric.IEvent) => {
      if (!opt.pointer) return;
      this.isDrawing = true;
      this.startPoint = { x: opt.pointer.x, y: opt.pointer.y };

      const line = new fabric.Line(
        [this.startPoint.x, this.startPoint.y, this.startPoint.x, this.startPoint.y],
        {
          stroke: style.color,
          strokeWidth: style.width,
          opacity: style.opacity,
          strokeDashArray: style.dashArray,
          selectable: false,
          evented: false,
        }
      );

      this.drawingObject = line;
      this.canvas.add(line);
    };

    const onMouseMove = (opt: fabric.IEvent) => {
      if (!this.isDrawing || !this.drawingObject || !opt.pointer) return;

      const line = this.drawingObject as fabric.Line;
      line.set({
        x2: opt.pointer.x,
        y2: opt.pointer.y,
      });
      this.canvas.renderAll();
    };

    const onMouseUp = () => {
      if (!this.isDrawing || !this.drawingObject) return;

      this.isDrawing = false;
      this.drawingObject.set({
        selectable: true,
        evented: true,
      });
      this.drawingObject.setCoords();

      // Adiciona ID customizado
      (this.drawingObject as any).annotationId = generateId();
      (this.drawingObject as any).annotationType = 'line';

      this.drawingObject = null;
      this.startPoint = null;

      // Remove listeners temporários
      this.canvas.off('mouse:down', onMouseDown);
      this.canvas.off('mouse:move', onMouseMove);
      this.canvas.off('mouse:up', onMouseUp);

      // Restaura estado
      this.canvas.selection = true;
      this.canvas.defaultCursor = 'default';

      this.emitChange();
    };

    this.canvas.on('mouse:down', onMouseDown);
    this.canvas.on('mouse:move', onMouseMove);
    this.canvas.on('mouse:up', onMouseUp);
  }

  /**
   * Inicia o modo de desenho de seta
   */
  startArrowDrawing(style: LineStyle): void {
    this.canvas.isDrawingMode = false;
    this.canvas.selection = false;
    this.canvas.defaultCursor = 'crosshair';

    const onMouseDown = (opt: fabric.IEvent) => {
      if (!opt.pointer) return;
      this.isDrawing = true;
      this.startPoint = { x: opt.pointer.x, y: opt.pointer.y };

      // Cria grupo de seta (linha + triângulo)
      const line = new fabric.Line(
        [this.startPoint.x, this.startPoint.y, this.startPoint.x, this.startPoint.y],
        {
          stroke: style.color,
          strokeWidth: style.width,
          opacity: style.opacity,
        }
      );

      const triangle = new fabric.Triangle({
        width: 15,
        height: 15,
        fill: style.color,
        opacity: style.opacity,
        left: this.startPoint.x,
        top: this.startPoint.y,
        originX: 'center',
        originY: 'center',
      });

      const group = new fabric.Group([line, triangle], {
        selectable: false,
        evented: false,
      });

      this.drawingObject = group;
      this.canvas.add(group);
    };

    const onMouseMove = (opt: fabric.IEvent) => {
      if (!this.isDrawing || !this.drawingObject || !opt.pointer || !this.startPoint) return;

      const group = this.drawingObject as fabric.Group;
      const objects = group.getObjects();
      const line = objects[0] as fabric.Line;
      const triangle = objects[1] as fabric.Triangle;

      // Atualiza linha
      group.remove(line);
      const newLine = new fabric.Line(
        [this.startPoint.x, this.startPoint.y, opt.pointer.x, opt.pointer.y],
        {
          stroke: line.stroke as string,
          strokeWidth: line.strokeWidth,
          opacity: line.opacity,
        }
      );
      group.addWithUpdate(newLine);

      // Atualiza posição e rotação do triângulo
      const angle = Math.atan2(
        opt.pointer.y - this.startPoint.y,
        opt.pointer.x - this.startPoint.x
      ) * (180 / Math.PI) + 90;

      triangle.set({
        left: opt.pointer.x - this.startPoint.x,
        top: opt.pointer.y - this.startPoint.y,
        angle: angle,
      });

      group.setCoords();
      this.canvas.renderAll();
    };

    const onMouseUp = () => {
      if (!this.isDrawing || !this.drawingObject) return;

      this.isDrawing = false;
      this.drawingObject.set({
        selectable: true,
        evented: true,
      });
      this.drawingObject.setCoords();

      (this.drawingObject as any).annotationId = generateId();
      (this.drawingObject as any).annotationType = 'arrow';

      this.drawingObject = null;
      this.startPoint = null;

      this.canvas.off('mouse:down', onMouseDown);
      this.canvas.off('mouse:move', onMouseMove);
      this.canvas.off('mouse:up', onMouseUp);

      this.canvas.selection = true;
      this.canvas.defaultCursor = 'default';

      this.emitChange();
    };

    this.canvas.on('mouse:down', onMouseDown);
    this.canvas.on('mouse:move', onMouseMove);
    this.canvas.on('mouse:up', onMouseUp);
  }

  /**
   * Inicia o modo de desenho de círculo
   */
  startCircleDrawing(style: ShapeStyle): void {
    this.canvas.isDrawingMode = false;
    this.canvas.selection = false;
    this.canvas.defaultCursor = 'crosshair';

    const onMouseDown = (opt: fabric.IEvent) => {
      if (!opt.pointer) return;
      this.isDrawing = true;
      this.startPoint = { x: opt.pointer.x, y: opt.pointer.y };

      const circle = new fabric.Circle({
        left: this.startPoint.x,
        top: this.startPoint.y,
        radius: 0,
        stroke: style.color,
        strokeWidth: style.width,
        fill: style.fill === 'transparent' ? '' : style.fill,
        opacity: style.opacity,
        originX: 'center',
        originY: 'center',
        selectable: false,
        evented: false,
      });

      this.drawingObject = circle;
      this.canvas.add(circle);
    };

    const onMouseMove = (opt: fabric.IEvent) => {
      if (!this.isDrawing || !this.drawingObject || !opt.pointer || !this.startPoint) return;

      const circle = this.drawingObject as fabric.Circle;
      const radius = Math.sqrt(
        Math.pow(opt.pointer.x - this.startPoint.x, 2) +
        Math.pow(opt.pointer.y - this.startPoint.y, 2)
      );

      circle.set({ radius });
      this.canvas.renderAll();
    };

    const onMouseUp = () => {
      if (!this.isDrawing || !this.drawingObject) return;

      this.isDrawing = false;
      this.drawingObject.set({
        selectable: true,
        evented: true,
      });
      this.drawingObject.setCoords();

      (this.drawingObject as any).annotationId = generateId();
      (this.drawingObject as any).annotationType = 'circle';

      this.drawingObject = null;
      this.startPoint = null;

      this.canvas.off('mouse:down', onMouseDown);
      this.canvas.off('mouse:move', onMouseMove);
      this.canvas.off('mouse:up', onMouseUp);

      this.canvas.selection = true;
      this.canvas.defaultCursor = 'default';

      this.emitChange();
    };

    this.canvas.on('mouse:down', onMouseDown);
    this.canvas.on('mouse:move', onMouseMove);
    this.canvas.on('mouse:up', onMouseUp);
  }

  /**
   * Inicia o modo de desenho de retângulo
   */
  startRectangleDrawing(style: ShapeStyle): void {
    this.canvas.isDrawingMode = false;
    this.canvas.selection = false;
    this.canvas.defaultCursor = 'crosshair';

    const onMouseDown = (opt: fabric.IEvent) => {
      if (!opt.pointer) return;
      this.isDrawing = true;
      this.startPoint = { x: opt.pointer.x, y: opt.pointer.y };

      const rect = new fabric.Rect({
        left: this.startPoint.x,
        top: this.startPoint.y,
        width: 0,
        height: 0,
        stroke: style.color,
        strokeWidth: style.width,
        fill: style.fill === 'transparent' ? '' : style.fill,
        opacity: style.opacity,
        selectable: false,
        evented: false,
      });

      this.drawingObject = rect;
      this.canvas.add(rect);
    };

    const onMouseMove = (opt: fabric.IEvent) => {
      if (!this.isDrawing || !this.drawingObject || !opt.pointer || !this.startPoint) return;

      const rect = this.drawingObject as fabric.Rect;
      const width = opt.pointer.x - this.startPoint.x;
      const height = opt.pointer.y - this.startPoint.y;

      rect.set({
        width: Math.abs(width),
        height: Math.abs(height),
        left: width < 0 ? opt.pointer.x : this.startPoint.x,
        top: height < 0 ? opt.pointer.y : this.startPoint.y,
      });

      this.canvas.renderAll();
    };

    const onMouseUp = () => {
      if (!this.isDrawing || !this.drawingObject) return;

      this.isDrawing = false;
      this.drawingObject.set({
        selectable: true,
        evented: true,
      });
      this.drawingObject.setCoords();

      (this.drawingObject as any).annotationId = generateId();
      (this.drawingObject as any).annotationType = 'rectangle';

      this.drawingObject = null;
      this.startPoint = null;

      this.canvas.off('mouse:down', onMouseDown);
      this.canvas.off('mouse:move', onMouseMove);
      this.canvas.off('mouse:up', onMouseUp);

      this.canvas.selection = true;
      this.canvas.defaultCursor = 'default';

      this.emitChange();
    };

    this.canvas.on('mouse:down', onMouseDown);
    this.canvas.on('mouse:move', onMouseMove);
    this.canvas.on('mouse:up', onMouseUp);
  }

  /**
   * Adiciona texto
   */
  addText(text: string, position: Point, style: TextStyle): void {
    const textObj = new fabric.IText(text, {
      left: position.x,
      top: position.y,
      fontFamily: style.fontFamily,
      fontSize: style.fontSize,
      fontWeight: style.fontWeight,
      fontStyle: style.fontStyle,
      fill: style.color,
      backgroundColor: style.backgroundColor,
      padding: style.backgroundPadding,
    });

    (textObj as any).annotationId = generateId();
    (textObj as any).annotationType = 'text';

    this.canvas.add(textObj);
    this.canvas.setActiveObject(textObj);
    textObj.enterEditing();
    this.canvas.renderAll();
  }

  /**
   * Adiciona carimbo
   */
  addStamp(text: string, position: Point, style: any): void {
    // Cria o texto primeiro para obter suas dimensões
    const textObj = new fabric.Text(text, {
      fontSize: style.font.size,
      fontFamily: style.font.family,
      fontWeight: style.font.weight,
      fontStyle: style.font.style,
      fill: style.font.color,
      originX: 'center',
      originY: 'center',
      left: 0,
      top: 0,
    });

    const textWidth = textObj.width || 0;
    const textHeight = textObj.height || 0;

    const objects: fabric.Object[] = [];

    // Background (deve ser criado primeiro para ficar atrás)
    if (style.background?.enabled) {
      const padding = style.background.padding || 8;
      const rect = new fabric.Rect({
        width: textWidth + padding * 2,
        height: textHeight + padding * 2,
        fill: style.background.color,
        rx: style.background.borderRadius || 0,
        ry: style.background.borderRadius || 0,
        opacity: style.background.opacity || 1,
        stroke: style.border?.enabled ? style.border.color : undefined,
        strokeWidth: style.border?.enabled ? style.border.width : 0,
        originX: 'center',
        originY: 'center',
        left: 0,
        top: 0,
      });

      // Adiciona sombra ao retângulo, se habilitada
      if (style.shadow?.enabled) {
        rect.set({
          shadow: new fabric.Shadow({
            color: style.shadow.color || 'rgba(0,0,0,0.1)',
            blur: style.shadow.blur || 4,
            offsetX: style.shadow.offsetX || 0,
            offsetY: style.shadow.offsetY || 2,
          }),
        });
      }

      objects.push(rect);
    }

    // Adiciona o texto
    objects.push(textObj);

    // Cria o grupo com todos os objetos
    const group = new fabric.Group(objects, {
      left: position.x,
      top: position.y,
      originX: 'left',
      originY: 'top',
    });

    (group as any).annotationId = generateId();
    (group as any).annotationType = 'stamp';

    this.canvas.add(group);
    this.canvas.setActiveObject(group);
    this.canvas.renderAll();

    this.emitChange();
  }

  // ========================================
  // UTILITÁRIOS
  // ========================================

  /**
   * Limpa o canvas
   */
  clear(): void {
    this.canvas.clear();
  }

  /**
   * Remove objetos selecionados
   */
  deleteSelected(): void {
    const activeObjects = this.canvas.getActiveObjects();
    if (activeObjects.length > 0) {
      activeObjects.forEach((obj) => this.canvas.remove(obj));
      this.canvas.discardActiveObject();
      this.canvas.renderAll();
      this.emitChange();
    }
  }

  /**
   * Seleciona todos os objetos
   */
  selectAll(): void {
    this.canvas.discardActiveObject();
    const selection = new fabric.ActiveSelection(this.canvas.getObjects(), {
      canvas: this.canvas,
    });
    this.canvas.setActiveObject(selection);
    this.canvas.renderAll();
  }

  /**
   * Deseleciona tudo
   */
  deselectAll(): void {
    this.canvas.discardActiveObject();
    this.canvas.renderAll();
  }

  /**
   * Serializa o canvas para JSON
   */
  toJSON(): any {
    return this.canvas.toJSON(['annotationId', 'annotationType']);
  }

  /**
   * Carrega canvas de JSON
   */
  loadFromJSON(json: any): Promise<void> {
    return new Promise((resolve) => {
      this.canvas.loadFromJSON(json, () => {
        this.canvas.renderAll();
        resolve();
      });
    });
  }

  /**
   * Redimensiona o canvas
   */
  resize(width: number, height: number): void {
    this.canvas.setDimensions({ width, height });
    this.canvas.renderAll();
  }

  /**
   * Define zoom
   */
  setZoom(zoom: number): void {
    this.canvas.setZoom(zoom);
    this.canvas.renderAll();
  }

  /**
   * Obtém o canvas Fabric
   */
  getCanvas(): fabric.Canvas {
    return this.canvas;
  }

  /**
   * Emite evento de mudança
   */
  private emitChange(): void {
    const event = new CustomEvent('canvas:change', {
      detail: {
        objects: this.canvas.getObjects(),
      },
    });
    document.dispatchEvent(event);
  }

  /**
   * Destrói o canvas
   */
  dispose(): void {
    this.canvas.dispose();
  }
}

/**
 * Factory function
 */
export function createAnnotationCanvas(
  canvasElement: HTMLCanvasElement,
  config: CanvasConfig
): AnnotationCanvas {
  return new AnnotationCanvas(canvasElement, config);
}
