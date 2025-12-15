// ============================================
// PDF EXPORTER - Exporta PDF com anotações
// ============================================
//
// SISTEMA DE COORDENADAS:
// =======================
//
// Persistência: as anotações devem estar em pontos PDF (pt).
// - 72 pt = 1 polegada = 25.4 mm
// - Independente de zoom/DPR do display
//
// UI: o Fabric opera em viewport coords (CSS px). Para salvar/editar corretamente,
// converta viewport → PDF usando o PageViewport do PDF.js (convertToPdfPoint / convertToViewportPoint).
//
// Exportação: o pdf-lib usa coordenadas PDF (origem inferior-esquerda).
// No Template Fácil, as anotações ainda são mantidas em pt com origem topo-esquerda (legado),
// então exportamos invertendo o eixo Y: yPdf = pageHeight - yTopLeft.
//
// pageData.width/height devem representar as dimensões reais da página em pt.
// scaleX/scaleY são mantidos para compatibilidade com dados antigos.
//

import { PDFDocument, rgb, StandardFonts, PDFPage, degrees } from 'pdf-lib';
import {
  Annotation,
  LineAnnotation,
  ArrowAnnotation,
  CircleAnnotation,
  RectangleAnnotation,
  TextAnnotation,
  MeasurementAnnotation,
  StampAnnotation,
  PageAnnotations,
} from '@/types';

interface ExportOptions {
  addWatermark: boolean;
  watermarkText?: string;
  quality?: 'low' | 'medium' | 'high';
}

// Converte cor hex para RGB (0-1)
function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  if (result) {
    return {
      r: parseInt(result[1], 16) / 255,
      g: parseInt(result[2], 16) / 255,
      b: parseInt(result[3], 16) / 255,
    };
  }
  return { r: 0, g: 0, b: 0 };
}

export class PDFExporter {
  private pdfDoc: PDFDocument | null = null;
  private originalPdfBytes: Uint8Array | null = null;

  /**
   * Carrega o PDF original
   */
  async loadPdf(pdfUrl: string): Promise<void> {
    const response = await fetch(pdfUrl);
    const arrayBuffer = await response.arrayBuffer();
    this.originalPdfBytes = new Uint8Array(arrayBuffer);
    this.pdfDoc = await PDFDocument.load(this.originalPdfBytes);
  }

  /**
   * Carrega o PDF a partir de bytes
   */
  async loadPdfFromBytes(bytes: Uint8Array): Promise<void> {
    this.originalPdfBytes = bytes;
    this.pdfDoc = await PDFDocument.load(bytes);
  }

  /**
   * Adiciona anotações ao PDF
   */
  async addAnnotations(
    pagesAnnotations: PageAnnotations[],
    options: ExportOptions
  ): Promise<Uint8Array> {
    if (!this.pdfDoc) {
      throw new Error('PDF não carregado');
    }

    const pages = this.pdfDoc.getPages();
    const font = await this.pdfDoc.embedFont(StandardFonts.Helvetica);
    const fontBold = await this.pdfDoc.embedFont(StandardFonts.HelveticaBold);

    for (const pageData of pagesAnnotations) {
      const pageIndex = pageData.pageNumber - 1;
      if (pageIndex < 0 || pageIndex >= pages.length) continue;

      const page = pages[pageIndex];
      const { width: pageWidth, height: pageHeight } = page.getSize();
      const coordinateSystem = pageData.coordinateSystem ?? 'top-left';

      // IMPORTANTE: Escala para converter coordenadas do canvas para PDF
      //
      // Com o novo sistema de coordenadas:
      // - pageData.width/height = dimensões originais do PDF (em pt)
      // - pageWidth/pageHeight = dimensões reais da página PDF (em pt)
      //
      // Idealmente, scaleX e scaleY devem ser 1.0 quando as anotações
      // foram criadas corretamente no espaço do PDF (scale=1).
      //
      // A escala ainda é calculada para compatibilidade com dados antigos
      // ou casos onde o viewport tinha escala diferente.
      const scaleX = pageWidth / pageData.width;
      const scaleY = pageHeight / pageData.height;

      // Log para debug (remover em produção)
      if (Math.abs(scaleX - 1) > 0.01 || Math.abs(scaleY - 1) > 0.01) {
        console.warn(
          `[PDFExporter] Escala não-unitária detectada na página ${pageData.pageNumber}:`,
          `scaleX=${scaleX.toFixed(3)}, scaleY=${scaleY.toFixed(3)}`,
          `\nIsto pode indicar que as anotações foram criadas em um viewport com escala diferente.`
        );
      }

      for (const annotation of pageData.annotations) {
        await this.drawAnnotation(
          page,
          annotation,
          scaleX,
          scaleY,
          pageHeight,
          font,
          fontBold,
          coordinateSystem
        );
      }
    }

    // Adiciona marca d'água se necessário
    if (options.addWatermark) {
      await this.addWatermark(options.watermarkText || 'Template Fácil - Versão Gratuita');
    }

    return await this.pdfDoc.save();
  }

  /**
   * Desenha uma anotação específica
   */
  private async drawAnnotation(
    page: PDFPage,
    annotation: Annotation,
    scaleX: number,
    scaleY: number,
    pageHeight: number,
    font: any,
    fontBold: any,
    coordinateSystem: 'top-left' | 'pdf'
  ): Promise<void> {
    // Função auxiliar para converter Y para o sistema do pdf-lib (origem inferior-esquerda).
    const convertY =
      coordinateSystem === 'pdf'
        ? (y: number) => y * scaleY
        : (y: number) => pageHeight - y * scaleY;

    switch (annotation.type) {
      case 'line':
        await this.drawLine(page, annotation as LineAnnotation, scaleX, scaleY, convertY);
        break;
      case 'arrow':
        await this.drawArrow(page, annotation as ArrowAnnotation, scaleX, scaleY, convertY);
        break;
      case 'circle':
        await this.drawCircle(page, annotation as CircleAnnotation, scaleX, scaleY, convertY);
        break;
      case 'rectangle':
        await this.drawRectangle(
          page,
          annotation as RectangleAnnotation,
          scaleX,
          scaleY,
          convertY,
          coordinateSystem
        );
        break;
      case 'text':
        await this.drawText(page, annotation as TextAnnotation, scaleX, scaleY, convertY, font, fontBold);
        break;
      case 'measurement':
        await this.drawMeasurement(page, annotation as MeasurementAnnotation, scaleX, scaleY, convertY, font);
        break;
      case 'stamp':
        await this.drawStamp(page, annotation as StampAnnotation, scaleX, scaleY, convertY, fontBold);
        break;
    }
  }

  /**
   * Desenha linha
   */
  private async drawLine(
    page: PDFPage,
    annotation: LineAnnotation,
    scaleX: number,
    scaleY: number,
    convertY: (y: number) => number
  ): Promise<void> {
    const color = hexToRgb(annotation.style.color);

    page.drawLine({
      start: {
        x: annotation.startPoint.x * scaleX,
        y: convertY(annotation.startPoint.y),
      },
      end: {
        x: annotation.endPoint.x * scaleX,
        y: convertY(annotation.endPoint.y),
      },
      thickness: annotation.style.width,
      color: rgb(color.r, color.g, color.b),
      opacity: annotation.style.opacity,
    });
  }

  /**
   * Desenha seta
   */
  private async drawArrow(
    page: PDFPage,
    annotation: ArrowAnnotation,
    scaleX: number,
    scaleY: number,
    convertY: (y: number) => number
  ): Promise<void> {
    const color = hexToRgb(annotation.style.color);
    const startX = annotation.startPoint.x * scaleX;
    const startY = convertY(annotation.startPoint.y);
    const endX = annotation.endPoint.x * scaleX;
    const endY = convertY(annotation.endPoint.y);

    // Linha principal
    page.drawLine({
      start: { x: startX, y: startY },
      end: { x: endX, y: endY },
      thickness: annotation.style.width,
      color: rgb(color.r, color.g, color.b),
      opacity: annotation.style.opacity,
    });

    // Ponta da seta
    const angle = Math.atan2(endY - startY, endX - startX);
    const arrowSize = annotation.arrowSize || 10;
    const arrowAngle = Math.PI / 6; // 30 graus

    const arrow1X = endX - arrowSize * Math.cos(angle - arrowAngle);
    const arrow1Y = endY - arrowSize * Math.sin(angle - arrowAngle);
    const arrow2X = endX - arrowSize * Math.cos(angle + arrowAngle);
    const arrow2Y = endY - arrowSize * Math.sin(angle + arrowAngle);

    page.drawLine({
      start: { x: endX, y: endY },
      end: { x: arrow1X, y: arrow1Y },
      thickness: annotation.style.width,
      color: rgb(color.r, color.g, color.b),
      opacity: annotation.style.opacity,
    });

    page.drawLine({
      start: { x: endX, y: endY },
      end: { x: arrow2X, y: arrow2Y },
      thickness: annotation.style.width,
      color: rgb(color.r, color.g, color.b),
      opacity: annotation.style.opacity,
    });
  }

  /**
   * Desenha círculo
   */
  private async drawCircle(
    page: PDFPage,
    annotation: CircleAnnotation,
    scaleX: number,
    scaleY: number,
    convertY: (y: number) => number
  ): Promise<void> {
    const borderColor = hexToRgb(annotation.style.color);
    const fillColor = annotation.style.fill !== 'transparent'
      ? hexToRgb(annotation.style.fill)
      : null;

    page.drawEllipse({
      x: annotation.center.x * scaleX,
      y: convertY(annotation.center.y),
      xScale: annotation.radius * scaleX,
      yScale: annotation.radius * scaleY,
      borderColor: rgb(borderColor.r, borderColor.g, borderColor.b),
      borderWidth: annotation.style.width,
      borderOpacity: annotation.style.opacity,
      color: fillColor ? rgb(fillColor.r, fillColor.g, fillColor.b) : undefined,
      opacity: fillColor ? annotation.style.fillOpacity : undefined,
    });
  }

  /**
   * Desenha retângulo
   */
  private async drawRectangle(
    page: PDFPage,
    annotation: RectangleAnnotation,
    scaleX: number,
    scaleY: number,
    convertY: (y: number) => number,
    coordinateSystem: 'top-left' | 'pdf'
  ): Promise<void> {
    const borderColor = hexToRgb(annotation.style.color);
    const fillColor = annotation.style.fill !== 'transparent'
      ? hexToRgb(annotation.style.fill)
      : null;

    const bottomYSource =
      coordinateSystem === 'pdf'
        ? annotation.topLeft.y - annotation.height
        : annotation.topLeft.y + annotation.height;

    page.drawRectangle({
      x: annotation.topLeft.x * scaleX,
      y: convertY(bottomYSource),
      width: annotation.width * scaleX,
      height: annotation.height * scaleY,
      borderColor: rgb(borderColor.r, borderColor.g, borderColor.b),
      borderWidth: annotation.style.width,
      borderOpacity: annotation.style.opacity,
      color: fillColor ? rgb(fillColor.r, fillColor.g, fillColor.b) : undefined,
      opacity: fillColor ? annotation.style.fillOpacity : undefined,
    });
  }

  /**
   * Desenha texto
   */
  private async drawText(
    page: PDFPage,
    annotation: TextAnnotation,
    scaleX: number,
    scaleY: number,
    convertY: (y: number) => number,
    font: any,
    fontBold: any
  ): Promise<void> {
    const color = hexToRgb(annotation.style.color);
    const selectedFont = annotation.style.fontWeight === 'bold' ? fontBold : font;
    const fontSize = annotation.style.fontSize * Math.min(scaleX, scaleY);

    // Background
    if (annotation.style.backgroundColor) {
      const bgColor = hexToRgb(annotation.style.backgroundColor);
      const textWidth = selectedFont.widthOfTextAtSize(annotation.text, fontSize);
      const padding = (annotation.style.backgroundPadding || 4) * scaleX;

      page.drawRectangle({
        x: annotation.position.x * scaleX - padding,
        y: convertY(annotation.position.y) - fontSize - padding,
        width: textWidth + padding * 2,
        height: fontSize + padding * 2,
        color: rgb(bgColor.r, bgColor.g, bgColor.b),
        borderColor: annotation.style.borderColor
          ? rgb(
              hexToRgb(annotation.style.borderColor).r,
              hexToRgb(annotation.style.borderColor).g,
              hexToRgb(annotation.style.borderColor).b
            )
          : undefined,
        borderWidth: annotation.style.borderWidth,
      });
    }

    page.drawText(annotation.text, {
      x: annotation.position.x * scaleX,
      y: convertY(annotation.position.y) - fontSize,
      size: fontSize,
      font: selectedFont,
      color: rgb(color.r, color.g, color.b),
    });
  }

  /**
   * Desenha medição
   */
  private async drawMeasurement(
    page: PDFPage,
    annotation: MeasurementAnnotation,
    scaleX: number,
    scaleY: number,
    convertY: (y: number) => number,
    font: any
  ): Promise<void> {
    const color = hexToRgb(annotation.style.color);
    const startX = annotation.startPoint.x * scaleX;
    const startY = convertY(annotation.startPoint.y);
    const endX = annotation.endPoint.x * scaleX;
    const endY = convertY(annotation.endPoint.y);

    // Linha principal
    page.drawLine({
      start: { x: startX, y: startY },
      end: { x: endX, y: endY },
      thickness: annotation.style.width,
      color: rgb(color.r, color.g, color.b),
    });

    // Endpoints
    if (annotation.style.showEndpoints) {
      const size = annotation.style.endpointSize * Math.min(scaleX, scaleY);
      page.drawCircle({
        x: startX,
        y: startY,
        size: size / 2,
        color: rgb(color.r, color.g, color.b),
      });
      page.drawCircle({
        x: endX,
        y: endY,
        size: size / 2,
        color: rgb(color.r, color.g, color.b),
      });
    }

    // Label
    const midX = (startX + endX) / 2;
    const midY = (startY + endY) / 2;
    const fontSize = annotation.style.labelFontSize * Math.min(scaleX, scaleY);
    const labelColor = hexToRgb(annotation.style.labelColor);
    const bgColor = hexToRgb(annotation.style.labelBackgroundColor);

    const labelWidth = font.widthOfTextAtSize(annotation.displayLabel, fontSize);
    const padding = 4 * Math.min(scaleX, scaleY);

    // Background do label
    page.drawRectangle({
      x: midX - labelWidth / 2 - padding,
      y: midY - fontSize / 2 - padding,
      width: labelWidth + padding * 2,
      height: fontSize + padding * 2,
      color: rgb(bgColor.r, bgColor.g, bgColor.b),
      borderColor: rgb(0.8, 0.8, 0.8),
      borderWidth: 0.5,
    });

    // Texto do label
    page.drawText(annotation.displayLabel, {
      x: midX - labelWidth / 2,
      y: midY - fontSize / 2,
      size: fontSize,
      font,
      color: rgb(labelColor.r, labelColor.g, labelColor.b),
    });
  }

  /**
   * Desenha carimbo
   */
  private async drawStamp(
    page: PDFPage,
    annotation: StampAnnotation,
    scaleX: number,
    scaleY: number,
    convertY: (y: number) => number,
    fontBold: any
  ): Promise<void> {
    // Simplificado - desenha como texto com estilo
    const text = annotation.customText || 'Carimbo';
    const fontSize = 14 * annotation.scale * Math.min(scaleX, scaleY);
    const x = annotation.position.x * scaleX;
    const y = convertY(annotation.position.y);

    // Background
    const textWidth = fontBold.widthOfTextAtSize(text, fontSize);
    const padding = 8 * Math.min(scaleX, scaleY);

    page.drawRectangle({
      x: x - padding,
      y: y - fontSize - padding,
      width: textWidth + padding * 2,
      height: fontSize + padding * 2,
      color: rgb(1, 1, 1),
      borderColor: rgb(0.8, 0.8, 0.8),
      borderWidth: 1,
    });

    page.drawText(text, {
      x: x,
      y: y - fontSize,
      size: fontSize,
      font: fontBold,
      color: rgb(0.1, 0.1, 0.1),
    });
  }

  /**
   * Adiciona marca d'água em todas as páginas
   */
  private async addWatermark(text: string): Promise<void> {
    if (!this.pdfDoc) return;

    const font = await this.pdfDoc.embedFont(StandardFonts.HelveticaBold);
    const pages = this.pdfDoc.getPages();

    for (const page of pages) {
      const { width, height } = page.getSize();
      const fontSize = 40;

      page.drawText(text, {
        x: width / 2 - font.widthOfTextAtSize(text, fontSize) / 2,
        y: height / 2,
        size: fontSize,
        font,
        color: rgb(0.9, 0.9, 0.9),
        opacity: 0.3,
        rotate: degrees(-45),
      });
    }
  }

  /**
   * Obtém o PDF exportado como Blob
   */
  async exportAsBlob(
    pagesAnnotations: PageAnnotations[],
    options: ExportOptions
  ): Promise<Blob> {
    const pdfBytes = await this.addAnnotations(pagesAnnotations, options);
    return new Blob([pdfBytes as BlobPart], { type: 'application/pdf' });
  }

  /**
   * Faz download do PDF
   */
  async downloadPdf(
    pagesAnnotations: PageAnnotations[],
    options: ExportOptions,
    filename: string = 'documento-anotado.pdf'
  ): Promise<void> {
    const blob = await this.exportAsBlob(pagesAnnotations, options);
    const url = URL.createObjectURL(blob);

    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    URL.revokeObjectURL(url);
  }
}

// Factory function
export function createPDFExporter(): PDFExporter {
  return new PDFExporter();
}
