// ============================================
// PDF.JS RENDERER
// ============================================
//
// Este módulo gerencia a renderização de PDFs usando PDF.js.
//
// IMPORTANTE - SISTEMA DE COORDENADAS:
// =====================================
//
// O PDF.js usa três espaços de coordenadas:
//
// 1. PDF Space (pt): Coordenadas nativas do PDF em pontos (72pt = 1 inch)
//    - Origem no canto INFERIOR esquerdo
//    - Independente de zoom/rotação
//    - Usado para persistência
//
// 2. Viewport Space (CSS px): Coordenadas transformadas pelo viewport
//    - Origem no canto SUPERIOR esquerdo
//    - Afetado por scale e rotation
//    - Espaço de interação do usuário
//
// 3. Canvas Space (device px): Pixels físicos do canvas
//    - viewport * devicePixelRatio
//    - Usado apenas para renderização nítida
//
// O viewport fornece métodos para conversão:
// - convertToPdfPoint(vpX, vpY) → [pdfX, pdfY]
// - convertToViewportPoint(pdfX, pdfY) → [vpX, vpY]
//

import * as pdfjsLib from 'pdfjs-dist';
import type { PageViewport } from 'pdfjs-dist';

// Configurar worker do PDF.js - usando unpkg que tem todas as versões
if (typeof window !== 'undefined') {
  pdfjsLib.GlobalWorkerOptions.workerSrc = `//unpkg.com/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.mjs`;
}

export interface PDFPageInfo {
  pageNumber: number;
  /** Largura do viewport em CSS pixels (afetada por scale) */
  width: number;
  /** Altura do viewport em CSS pixels (afetada por scale) */
  height: number;
  /** Largura original do PDF em pontos (scale=1) */
  originalWidth: number;
  /** Altura original do PDF em pontos (scale=1) */
  originalHeight: number;
  /** Fator de escala/zoom aplicado */
  scale: number;
  /** Rotação aplicada (0, 90, 180, 270) */
  rotation: number;
  /**
   * O viewport PDF.js para conversão de coordenadas.
   * Use viewport.convertToPdfPoint(x, y) para converter viewport → PDF
   * Use viewport.convertToViewportPoint(x, y) para converter PDF → viewport
   */
  viewport: PageViewport;
}

export interface PDFDocumentInfo {
  numPages: number;
  fingerprint: string;
  metadata: any;
}

export class PDFRenderer {
  private pdfDoc: pdfjsLib.PDFDocumentProxy | null = null;
  private currentPage: pdfjsLib.PDFPageProxy | null = null;
  private renderTask: pdfjsLib.RenderTask | null = null;

  /**
   * Carrega um documento PDF a partir de uma URL
   */
  async loadDocument(url: string): Promise<PDFDocumentInfo> {
    try {
      const loadingTask = pdfjsLib.getDocument({
        url,
        cMapUrl: `https://unpkg.com/pdfjs-dist@${pdfjsLib.version}/cmaps/`,
        cMapPacked: true,
      });

      this.pdfDoc = await loadingTask.promise;

      const metadata = await this.pdfDoc.getMetadata().catch(() => null);

      return {
        numPages: this.pdfDoc.numPages,
        fingerprint: this.pdfDoc.fingerprints[0] || '',
        metadata,
      };
    } catch (error) {
      console.error('Erro ao carregar PDF:', error);
      throw new Error('Não foi possível carregar o PDF');
    }
  }

  /**
   * Carrega um documento PDF a partir de um ArrayBuffer
   */
  async loadDocumentFromBuffer(buffer: ArrayBuffer): Promise<PDFDocumentInfo> {
    try {
      const loadingTask = pdfjsLib.getDocument({
        data: buffer,
        cMapUrl: `https://unpkg.com/pdfjs-dist@${pdfjsLib.version}/cmaps/`,
        cMapPacked: true,
      });

      this.pdfDoc = await loadingTask.promise;

      const metadata = await this.pdfDoc.getMetadata().catch(() => null);

      return {
        numPages: this.pdfDoc.numPages,
        fingerprint: this.pdfDoc.fingerprints[0] || '',
        metadata,
      };
    } catch (error) {
      console.error('Erro ao carregar PDF:', error);
      throw new Error('Não foi possível carregar o PDF');
    }
  }

  /**
   * Renderiza uma página do PDF em um canvas
   */
  async renderPage(
    pageNumber: number,
    canvas: HTMLCanvasElement,
    scale: number = 1,
    rotation: number = 0
  ): Promise<PDFPageInfo> {
    if (!this.pdfDoc) {
      throw new Error('Documento PDF não carregado');
    }

    if (pageNumber < 1 || pageNumber > this.pdfDoc.numPages) {
      throw new Error('Número de página inválido');
    }

    // Cancela renderização anterior se existir
    if (this.renderTask) {
      this.renderTask.cancel();
      this.renderTask = null;
    }

    try {
      // Obtém a página
      this.currentPage = await this.pdfDoc.getPage(pageNumber);

      // Calcula viewport com rotação
      // IMPORTANTE: Este viewport define o espaço de coordenadas CSS
      // onde o usuário interage. As coordenadas de anotação devem usar
      // este viewport para conversão correta.
      const viewport = this.currentPage.getViewport({
        scale,
        rotation,
      });

      // Viewport original (scale=1) para referência de dimensões do PDF
      // Nota: Usamos a mesma rotação para que as dimensões correspondam ao viewport atual.
      // Isso é importante porque as anotações são desenhadas no viewport rotacionado.
      const originalViewport = this.currentPage.getViewport({ scale: 1, rotation });

      // Configura o canvas
      const context = canvas.getContext('2d');
      if (!context) {
        throw new Error('Não foi possível obter contexto 2D do canvas');
      }

      // IMPORTANTE: Gerenciamento de DPR (Device Pixel Ratio)
      // =====================================================
      //
      // O canvas tem dois sistemas de dimensões:
      // 1. CSS size (style.width/height): Define o espaço de interação
      // 2. Backing store (width/height): Define a resolução de renderização
      //
      // Para telas retina, multiplicamos o backing store pelo DPR
      // e aplicamos uma transformação de escala no contexto.
      // Isso resulta em renderização nítida sem afetar coordenadas do usuário.
      //
      // O Fabric.js overlay DEVE operar no espaço CSS, não no backing store.
      //
      const outputScale = window.devicePixelRatio || 1;

      // Backing store: resolução física para renderização nítida
      canvas.width = Math.ceil(viewport.width * outputScale);
      canvas.height = Math.ceil(viewport.height * outputScale);

      // CSS size: espaço de interação do usuário (coordenadas de viewport)
      canvas.style.width = `${viewport.width}px`;
      canvas.style.height = `${viewport.height}px`;

      // Aplica escala DPR ao contexto para que comandos de desenho
      // usem coordenadas CSS enquanto renderizam em alta resolução
      context.setTransform(outputScale, 0, 0, outputScale, 0, 0);

      // Renderiza a página do PDF
      this.renderTask = this.currentPage.render({
        canvasContext: context,
        viewport,
      });

      await this.renderTask.promise;

      return {
        pageNumber,
        width: viewport.width,
        height: viewport.height,
        originalWidth: originalViewport.width,
        originalHeight: originalViewport.height,
        scale,
        rotation,
        viewport, // Expõe o viewport para conversão de coordenadas
      };
    } catch (error: any) {
      if (error.name === 'RenderingCancelledException') {
        // Renderização cancelada, não é um erro
        throw error;
      }
      console.error('Erro ao renderizar página:', error);
      throw new Error('Não foi possível renderizar a página');
    }
  }

  /**
   * Renderiza uma página para um Blob de imagem (para thumbnail)
   */
  async renderPageToBlob(
    pageNumber: number,
    maxWidth: number = 300,
    format: 'png' | 'jpeg' = 'png',
    quality: number = 0.8
  ): Promise<Blob> {
    if (!this.pdfDoc) {
      throw new Error('Documento PDF não carregado');
    }

    const page = await this.pdfDoc.getPage(pageNumber);
    const viewport = page.getViewport({ scale: 1 });

    // Calcula escala para caber na largura máxima
    const scale = maxWidth / viewport.width;
    const scaledViewport = page.getViewport({ scale });

    // Cria canvas temporário
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d')!;

    canvas.width = scaledViewport.width;
    canvas.height = scaledViewport.height;

    await page.render({
      canvasContext: context,
      viewport: scaledViewport,
    }).promise;

    return new Promise((resolve, reject) => {
      canvas.toBlob(
        (blob) => {
          if (blob) {
            resolve(blob);
          } else {
            reject(new Error('Falha ao criar blob'));
          }
        },
        `image/${format}`,
        quality
      );
    });
  }

  /**
   * Obtém o número total de páginas
   */
  getPageCount(): number {
    return this.pdfDoc?.numPages || 0;
  }

  /**
   * Obtém informações de uma página
   */
  async getPageInfo(pageNumber: number): Promise<{ width: number; height: number }> {
    if (!this.pdfDoc) {
      throw new Error('Documento PDF não carregado');
    }

    const page = await this.pdfDoc.getPage(pageNumber);
    const viewport = page.getViewport({ scale: 1 });

    return {
      width: viewport.width,
      height: viewport.height,
    };
  }

  /**
   * Extrai texto de uma página (para busca)
   */
  async getPageText(pageNumber: number): Promise<string> {
    if (!this.pdfDoc) {
      throw new Error('Documento PDF não carregado');
    }

    const page = await this.pdfDoc.getPage(pageNumber);
    const textContent = await page.getTextContent();

    return textContent.items
      .map((item: any) => item.str)
      .join(' ');
  }

  /**
   * Destrói o documento e libera recursos
   */
  async destroy(): Promise<void> {
    if (this.renderTask) {
      this.renderTask.cancel();
      this.renderTask = null;
    }

    if (this.pdfDoc) {
      await this.pdfDoc.destroy();
      this.pdfDoc = null;
    }

    this.currentPage = null;
  }
}

// Singleton para uso global
let pdfRendererInstance: PDFRenderer | null = null;

export function getPDFRenderer(): PDFRenderer {
  if (!pdfRendererInstance) {
    pdfRendererInstance = new PDFRenderer();
  }
  return pdfRendererInstance;
}

export function createPDFRenderer(): PDFRenderer {
  return new PDFRenderer();
}
