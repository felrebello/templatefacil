// ============================================
// PDF UNITS CONVERSION UTILITIES
// ============================================
//
// Este módulo fornece funções para conversão precisa entre
// diferentes sistemas de coordenadas usados no Template Fácil.
//
// SISTEMAS DE COORDENADAS:
// ========================
//
// 1. PDF Points (pt)
//    - Unidade nativa do PDF
//    - 72 pontos = 1 polegada
//    - Independente de zoom/DPR
//    - Usado para persistência e exportação
//
// 2. CSS Pixels (viewport coords)
//    - Espaço de interação do usuário
//    - Retornado por canvas.getPointer() no Fabric.js
//    - Depende do scale/zoom aplicado ao viewport
//    - canvas.style.width/height define este espaço
//
// 3. Device Pixels (backing store)
//    - Pixels físicos do dispositivo
//    - canvas.width/height * devicePixelRatio
//    - Usado internamente para renderização nítida
//    - Usuário NÃO interage neste espaço
//
// FLUXO DE CONVERSÃO:
// ===================
//
// Desenho:   CSS px → PDF pt (para armazenar)
// Render:    PDF pt → CSS px (para exibir no Fabric)
// Exportar:  PDF pt → PDF pt (direto, sem conversão)
// Medição:   Calcular distância em PDF pt, converter para mm
//

import type { PageViewport } from 'pdfjs-dist';

// ============================================
// CONSTANTES
// ============================================

/**
 * Pontos PDF por polegada (constante do padrão PDF)
 */
export const PDF_POINTS_PER_INCH = 72;

/**
 * Milímetros por polegada
 */
export const MM_PER_INCH = 25.4;

/**
 * Fator de conversão: pt para mm
 * 1 pt = 25.4 / 72 mm ≈ 0.3528 mm
 */
export const PT_TO_MM = MM_PER_INCH / PDF_POINTS_PER_INCH;

/**
 * Fator de conversão: mm para pt
 * 1 mm = 72 / 25.4 pt ≈ 2.8346 pt
 */
export const MM_TO_PT = PDF_POINTS_PER_INCH / MM_PER_INCH;

// ============================================
// CONVERSÕES DE UNIDADES FÍSICAS
// ============================================

/**
 * Converte pontos PDF para milímetros
 * @param pt - Valor em pontos PDF
 * @returns Valor em milímetros
 */
export function ptToMm(pt: number): number {
  return pt * PT_TO_MM;
}

/**
 * Converte milímetros para pontos PDF
 * @param mm - Valor em milímetros
 * @returns Valor em pontos PDF
 */
export function mmToPt(mm: number): number {
  return mm * MM_TO_PT;
}

/**
 * Converte pontos PDF para centímetros
 * @param pt - Valor em pontos PDF
 * @returns Valor em centímetros
 */
export function ptToCm(pt: number): number {
  return ptToMm(pt) / 10;
}

/**
 * Converte centímetros para pontos PDF
 * @param cm - Valor em centímetros
 * @returns Valor em pontos PDF
 */
export function cmToPt(cm: number): number {
  return mmToPt(cm * 10);
}

/**
 * Converte pontos PDF para polegadas
 * @param pt - Valor em pontos PDF
 * @returns Valor em polegadas
 */
export function ptToInches(pt: number): number {
  return pt / PDF_POINTS_PER_INCH;
}

/**
 * Converte polegadas para pontos PDF
 * @param inches - Valor em polegadas
 * @returns Valor em pontos PDF
 */
export function inchesToPt(inches: number): number {
  return inches * PDF_POINTS_PER_INCH;
}

// ============================================
// CONVERSÕES DE COORDENADAS VIEWPORT ↔ PDF
// ============================================

/**
 * Interface para ponto 2D
 */
export interface Point2D {
  x: number;
  y: number;
}

/**
 * Converte um ponto do espaço de viewport (CSS px) para espaço PDF (pt)
 *
 * @param viewportPoint - Ponto em coordenadas CSS do viewport
 * @param viewport - O viewport PDF.js com transformação
 * @returns Ponto em coordenadas PDF (pontos)
 *
 * @example
 * ```ts
 * const pdfPoint = viewportPointToPdfPoint(
 *   { x: mouseX, y: mouseY },
 *   pdfJsViewport
 * );
 * console.log(`PDF coords: ${pdfPoint.x}pt, ${pdfPoint.y}pt`);
 * ```
 */
export function viewportPointToPdfPoint(
  viewportPoint: Point2D,
  viewport: PageViewport
): Point2D {
  // PDF.js viewport.convertToPdfPoint converte de coordenadas de viewport
  // para coordenadas PDF (levando em conta scale e rotation)
  const [pdfX, pdfY] = viewport.convertToPdfPoint(viewportPoint.x, viewportPoint.y);
  return { x: pdfX, y: pdfY };
}

/**
 * Converte um ponto do espaço PDF (pt) para espaço de viewport (CSS px)
 *
 * @param pdfPoint - Ponto em coordenadas PDF (pontos)
 * @param viewport - O viewport PDF.js com transformação
 * @returns Ponto em coordenadas CSS do viewport
 *
 * @example
 * ```ts
 * const viewportPoint = pdfPointToViewportPoint(
 *   { x: pdfX, y: pdfY },
 *   pdfJsViewport
 * );
 * fabricObject.set({ left: viewportPoint.x, top: viewportPoint.y });
 * ```
 */
export function pdfPointToViewportPoint(
  pdfPoint: Point2D,
  viewport: PageViewport
): Point2D {
  // PDF.js viewport.convertToViewportPoint converte de coordenadas PDF
  // para coordenadas de viewport
  const [vpX, vpY] = viewport.convertToViewportPoint(pdfPoint.x, pdfPoint.y);
  return { x: vpX, y: vpY };
}

/**
 * Converte distância do viewport (CSS px) para PDF (pt)
 * Nota: Para distâncias, apenas divide pelo scale (rotação não afeta magnitude)
 *
 * @param viewportDistance - Distância em pixels CSS do viewport
 * @param scale - Fator de escala do viewport (zoom)
 * @returns Distância em pontos PDF
 */
export function viewportDistanceToPdfDistance(
  viewportDistance: number,
  scale: number
): number {
  return viewportDistance / scale;
}

/**
 * Converte distância do PDF (pt) para viewport (CSS px)
 *
 * @param pdfDistance - Distância em pontos PDF
 * @param scale - Fator de escala do viewport (zoom)
 * @returns Distância em pixels CSS do viewport
 */
export function pdfDistanceToViewportDistance(
  pdfDistance: number,
  scale: number
): number {
  return pdfDistance * scale;
}

// ============================================
// CÁLCULOS DE MEDIÇÃO
// ============================================

/**
 * Calcula a distância euclidiana entre dois pontos
 * @param p1 - Primeiro ponto
 * @param p2 - Segundo ponto
 * @returns Distância entre os pontos
 */
export function calculateDistance(p1: Point2D, p2: Point2D): number {
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  return Math.sqrt(dx * dx + dy * dy);
}

/**
 * Calcula uma medição em milímetros a partir de dois pontos no viewport
 *
 * FLUXO:
 * 1. Pontos em CSS px (viewport coords)
 * 2. Converte para PDF pt via viewport.convertToPdfPoint
 * 3. Calcula distância em pt
 * 4. Converte pt para mm
 *
 * @param p1Viewport - Primeiro ponto em coordenadas de viewport (CSS px)
 * @param p2Viewport - Segundo ponto em coordenadas de viewport (CSS px)
 * @param viewport - O viewport PDF.js
 * @returns Distância em milímetros
 *
 * @example
 * ```ts
 * const mm = calculateMeasurementMm(
 *   { x: startX, y: startY },
 *   { x: endX, y: endY },
 *   pdfJsViewport
 * );
 * label.text = `${mm.toFixed(2)} mm`;
 * ```
 */
export function calculateMeasurementMm(
  p1Viewport: Point2D,
  p2Viewport: Point2D,
  viewport: PageViewport
): number {
  // Converter pontos do viewport para PDF
  const p1Pdf = viewportPointToPdfPoint(p1Viewport, viewport);
  const p2Pdf = viewportPointToPdfPoint(p2Viewport, viewport);

  // Calcular distância em pontos PDF
  const distancePt = calculateDistance(p1Pdf, p2Pdf);

  // Converter para milímetros
  return ptToMm(distancePt);
}

/**
 * Calcula uma medição em milímetros usando o scale do viewport
 * (versão simplificada quando não temos acesso ao objeto viewport)
 *
 * @param p1Viewport - Primeiro ponto em coordenadas de viewport (CSS px)
 * @param p2Viewport - Segundo ponto em coordenadas de viewport (CSS px)
 * @param scale - Fator de escala/zoom do viewport
 * @returns Distância em milímetros
 */
export function calculateMeasurementMmSimple(
  p1Viewport: Point2D,
  p2Viewport: Point2D,
  scale: number
): number {
  // Calcular distância em viewport pixels
  const distanceViewport = calculateDistance(p1Viewport, p2Viewport);

  // Converter para pontos PDF (dividir pelo scale)
  const distancePt = distanceViewport / scale;

  // Converter para milímetros
  return ptToMm(distancePt);
}

/**
 * Calcula o ângulo entre três pontos (em graus)
 * @param vertex - Ponto do vértice do ângulo
 * @param p1 - Primeiro ponto (fim de uma das linhas)
 * @param p2 - Segundo ponto (fim da outra linha)
 * @returns Ângulo em graus (0-180)
 */
export function calculateAngleDegrees(
  vertex: Point2D,
  p1: Point2D,
  p2: Point2D
): number {
  const v1 = { x: p1.x - vertex.x, y: p1.y - vertex.y };
  const v2 = { x: p2.x - vertex.x, y: p2.y - vertex.y };

  const mag1 = Math.sqrt(v1.x * v1.x + v1.y * v1.y);
  const mag2 = Math.sqrt(v2.x * v2.x + v2.y * v2.y);

  if (mag1 === 0 || mag2 === 0) return 0;

  const dot = v1.x * v2.x + v1.y * v2.y;
  const cos = Math.max(-1, Math.min(1, dot / (mag1 * mag2)));

  return Math.acos(cos) * (180 / Math.PI);
}

// ============================================
// FORMATAÇÃO DE MEDIDAS
// ============================================

/**
 * Formata uma medida em milímetros para exibição
 * @param mm - Valor em milímetros
 * @param decimals - Número de casas decimais (padrão: 2)
 * @returns String formatada (ex: "12.34 mm")
 */
export function formatMm(mm: number, decimals: number = 2): string {
  return `${mm.toFixed(decimals)} mm`;
}

/**
 * Formata uma medida em centímetros para exibição
 * @param cm - Valor em centímetros
 * @param decimals - Número de casas decimais (padrão: 2)
 * @returns String formatada (ex: "1.23 cm")
 */
export function formatCm(cm: number, decimals: number = 2): string {
  return `${cm.toFixed(decimals)} cm`;
}

/**
 * Formata um ângulo para exibição
 * @param degrees - Valor em graus
 * @param decimals - Número de casas decimais (padrão: 1)
 * @returns String formatada (ex: "45.5°")
 */
export function formatAngle(degrees: number, decimals: number = 1): string {
  return `${degrees.toFixed(decimals)}°`;
}

// ============================================
// UTILIDADES DE DEBUG
// ============================================

/**
 * Retorna informações de debug sobre os sistemas de coordenadas
 * @param viewport - O viewport PDF.js
 * @param dpr - Device Pixel Ratio atual
 * @returns Objeto com informações de debug
 */
export function getCoordinateSystemInfo(
  viewport: PageViewport,
  dpr: number = typeof window !== 'undefined' ? window.devicePixelRatio : 1
) {
  return {
    // Viewport info
    viewportWidth: viewport.width,
    viewportHeight: viewport.height,
    viewportScale: viewport.scale,
    viewportRotation: viewport.rotation,

    // Device info
    devicePixelRatio: dpr,
    backingStoreWidth: viewport.width * dpr,
    backingStoreHeight: viewport.height * dpr,

    // PDF info (escala 1)
    pdfWidth: viewport.width / viewport.scale,
    pdfHeight: viewport.height / viewport.scale,

    // Conversões úteis
    pdfWidthMm: ptToMm(viewport.width / viewport.scale),
    pdfHeightMm: ptToMm(viewport.height / viewport.scale),

    // Explicação
    explanation: `
      O PDF tem ${(viewport.width / viewport.scale).toFixed(0)}pt × ${(viewport.height / viewport.scale).toFixed(0)}pt.
      Com scale=${viewport.scale.toFixed(2)}, o viewport CSS é ${viewport.width.toFixed(0)}px × ${viewport.height.toFixed(0)}px.
      Com DPR=${dpr}, o backing store é ${(viewport.width * dpr).toFixed(0)}px × ${(viewport.height * dpr).toFixed(0)}px.
      Em unidades físicas: ${ptToMm(viewport.width / viewport.scale).toFixed(1)}mm × ${ptToMm(viewport.height / viewport.scale).toFixed(1)}mm.
    `.trim().replace(/\n\s+/g, '\n'),
  };
}
