# Sistema de Coordenadas e Medições

Este documento descreve o sistema de coordenadas usado no Template Fácil para garantir
medições precisas em PDFs odontológicos.

## Visão Geral

O Template Fácil usa um sistema de medição **geométrica**, calculando distâncias
diretamente a partir das coordenadas do PDF sem necessidade de calibração manual.

### Princípio Fundamental

PDFs usam **pontos** (pt) como unidade nativa:
- **72 pontos = 1 polegada = 25.4 mm**
- Conversão: `mm = pt × 25.4 ÷ 72`

Como as coordenadas dos objetos Fabric.js correspondem aos pontos do PDF,
as medições são geometricamente precisas por definição.

## Espaços de Coordenadas

O sistema trabalha com três espaços de coordenadas:

### 1. PDF Space (pontos)

- **Unidade**: Pontos PDF (72pt = 1 inch)
- **Origem**: Canto inferior esquerdo (padrão PDF)
- **Uso**: Armazenamento e exportação de anotações
- **Independente de**: Zoom, DPR, rotação de tela

```
┌────────────────────────┐
│                    ▲   │
│                    │   │
│                    y   │
│                        │
│  (0,0) ────────x───►   │
└────────────────────────┘
     Origem PDF
```

### 2. Viewport Space (CSS pixels)

- **Unidade**: Pixels CSS
- **Origem**: Canto superior esquerdo
- **Uso**: Interação do usuário, Fabric.js
- **Afetado por**: Scale/zoom do viewport

```
  (0,0) ────────x───►
┌────────────────────────┐
│                        │
│  y                     │
│  │                     │
│  ▼                     │
│                        │
└────────────────────────┘
     Origem Viewport
```

### 3. Device Space (pixels físicos)

- **Unidade**: Pixels do dispositivo
- **Fórmula**: `viewport × devicePixelRatio`
- **Uso**: Renderização em alta resolução (Retina)
- **Transparente para**: O usuário e a lógica de anotações

## Fluxo de Coordenadas

### Ao Desenhar

```
Clique do usuário
      │
      ▼
  Mouse Event (CSS px)
      │
      ▼
  canvas.getPointer()
      │  (Fabric.js transforma com zoom inverso)
      ▼
  Coordenadas Fabric (≈ PDF pt em scale=1)
      │
      ▼
  Armazenamento
```

### Ao Renderizar

```
Coordenadas armazenadas (PDF pt)
      │
      ▼
  Objeto Fabric.js
      │  (Fabric.js aplica zoom via setZoom)
      ▼
  Renderização no Canvas CSS
      │  (Canvas 2D aplica DPR)
      ▼
  Pixels físicos na tela
```

### Ao Medir

```
Ponto inicial (x1, y1) em coords Fabric
Ponto final   (x2, y2) em coords Fabric
      │
      ▼
  Distância em pt = √[(x2-x1)² + (y2-y1)²]
      │
      ▼
  Distância em mm = pt × 25.4 ÷ 72
```

## Implementação

### Configuração do Canvas PDF (renderer.ts)

```typescript
// Viewport define o espaço CSS
const viewport = page.getViewport({ scale, rotation });

// Canvas backing store para renderização nítida
canvas.width = viewport.width * devicePixelRatio;
canvas.height = viewport.height * devicePixelRatio;

// Tamanho CSS para interação
canvas.style.width = `${viewport.width}px`;
canvas.style.height = `${viewport.height}px`;

// Escala o contexto para comandos usarem coords CSS
context.scale(devicePixelRatio, devicePixelRatio);
```

### Configuração do Fabric.js (AnnotationCanvas.tsx)

```typescript
// Canvas Fabric usa dimensões originais do PDF (scale=1)
const canvas = new fabric.Canvas(el, {
  width: pageInfo.originalWidth,   // PDF pt
  height: pageInfo.originalHeight, // PDF pt
});

// Zoom é aplicado via transformação, não mudando coords
canvas.setZoom(zoom);

// Dimensões CSS refletem o zoom
canvas.setWidth(originalWidth * zoom);
canvas.setHeight(originalHeight * zoom);
```

### Cálculo de Medição

```typescript
function calculateMeasurement(start: Point, end: Point): string {
  // Coordenadas já estão em PDF pt (scale=1)
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const distancePt = Math.sqrt(dx * dx + dy * dy);

  // Conversão geométrica direta
  const mm = distancePt * (25.4 / 72);

  return `${mm.toFixed(2)} mm`;
}
```

### Exportação para PDF (exporter.ts)

```typescript
// Coordenadas das anotações já estão em PDF pt
// Apenas invertemos o eixo Y
const convertY = (y: number) => pageHeight - (y * scaleY);

// scaleX e scaleY devem ser ~1.0 com o novo sistema
const scaleX = pageWidth / annotationData.width;
const scaleY = pageHeight / annotationData.height;
```

## Validação

### Teste de Precisão

1. Abra um PDF com régua conhecida (ex: i-Dixel / Morita X800)
2. Use a ferramenta de medição para medir 10mm na régua
3. O resultado deve ser **10.00 ± 0.1 mm**

### Teste de Invariância

O mesmo resultado deve ser obtido com:
- Browser zoom: 80%, 100%, 125%, 175%
- devicePixelRatio: 1 e 2 (telas Retina)
- Diferentes tamanhos de janela

### Teste de Impressão

1. Exporte o PDF com anotações
2. Imprima em escala 100%
3. Meça com régua física
4. A medida deve corresponder ao valor exibido

## Utilitários Disponíveis

O módulo `src/lib/pdf/units.ts` fornece:

```typescript
// Conversões de unidades
ptToMm(pt: number): number
mmToPt(mm: number): number
ptToCm(pt: number): number
cmToPt(cm: number): number

// Conversões de coordenadas (com viewport PDF.js)
viewportPointToPdfPoint(point, viewport): Point2D
pdfPointToViewportPoint(point, viewport): Point2D

// Cálculo de medições
calculateMeasurementMm(p1, p2, viewport): number
calculateMeasurementMmSimple(p1, p2, scale): number
calculateAngleDegrees(vertex, p1, p2): number

// Formatação
formatMm(mm, decimals): string
formatAngle(degrees, decimals): string

// Debug
getCoordinateSystemInfo(viewport, dpr): object
```

## Migração de Calibração Manual

Projetos antigos com calibração manual continuam funcionando.
O novo sistema é mais preciso e não requer configuração.

### Comparação

| Aspecto | Calibração Manual | Medição Geométrica |
|---------|-------------------|-------------------|
| Setup | Requer desenhar linha de referência | Automático |
| Precisão | Depende do usuário | Geométrica (exata) |
| Zoom | Pode precisar recalibrar | Invariante |
| DPR | Pode afetar | Invariante |
| Impressão | Pode divergir | Consistente |

## Troubleshooting

### Medição incorreta

1. **Verifique as dimensões do viewport**: `pageInfo.originalWidth/Height`
   deve corresponder às dimensões do PDF em pontos.

2. **Verifique o scale no console**:
   ```typescript
   console.log(getCoordinateSystemInfo(viewport, devicePixelRatio));
   ```

3. **Verifique se scaleX/Y são ~1.0** na exportação.

### Anotações deslocadas

1. O canvas Fabric deve usar `originalWidth/Height` (scale=1).
2. O zoom deve ser aplicado via `setZoom()`, não mudando dimensões base.
3. Verifique se não há transformações CSS adicionais no container.

## Referências

- [PDF Reference 1.7](https://opensource.adobe.com/dc-acrobat-sdk-docs/pdfstandards/PDF32000_2008.pdf) - Seção sobre unidades
- [PDF.js Viewport](https://mozilla.github.io/pdf.js/api/draft/module-pdfjsLib-PDFPageProxy.html#getViewport)
- [Fabric.js Zoom](http://fabricjs.com/fabric-intro-part-5#pan_zoom)
