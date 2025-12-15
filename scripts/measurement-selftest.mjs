import assert from 'node:assert/strict';
import { PDFDocument } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';

function mmToPt(mm) {
  return (mm * 72) / 25.4;
}

function ptToMm(pt) {
  return (pt * 25.4) / 72;
}

async function main() {
  // Cria um PDF simples para obter um PageViewport real do PDF.js em Node.
  const pdfDoc = await PDFDocument.create();
  pdfDoc.addPage([300, 300]); // pt
  const pdfBytes = await pdfDoc.save();

  const loadingTask = pdfjsLib.getDocument({ data: pdfBytes, disableWorker: true });
  const pdf = await loadingTask.promise;
  const page = await pdf.getPage(1);

  // Critério de aceite: medir 10mm deve retornar 10.0 ± 0.1 mm.
  const expectedMm = 10;
  const toleranceMm = 0.1;

  // Pontos em PDF pt (espaço do PDF).
  const p1 = { x: 50, y: 100 };
  const p2 = { x: p1.x + mmToPt(expectedMm), y: p1.y };

  // Escalas usadas para simular browser zoom (80/100/125/175%).
  // No Template Fácil, isso equivale a "viewport.scale" no PageViewport.
  const scales = [0.8, 1, 1.25, 1.75];
  const rotations = [0, 90, 180, 270];

  for (const rotation of rotations) {
    for (const scale of scales) {
      const viewport = page.getViewport({ scale, rotation });

      // PDF pt -> viewport CSS px
      const [vpX1, vpY1] = viewport.convertToViewportPoint(p1.x, p1.y);
      const [vpX2, vpY2] = viewport.convertToViewportPoint(p2.x, p2.y);

      // viewport CSS px -> PDF pt
      const [pdfX1, pdfY1] = viewport.convertToPdfPoint(vpX1, vpY1);
      const [pdfX2, pdfY2] = viewport.convertToPdfPoint(vpX2, vpY2);

      const dPt = Math.hypot(pdfX2 - pdfX1, pdfY2 - pdfY1);
      const measuredMm = ptToMm(dPt);

      assert.ok(
        Math.abs(measuredMm - expectedMm) <= toleranceMm,
        `Falha: scale=${scale} rotation=${rotation} => ${measuredMm.toFixed(4)}mm (esperado ${expectedMm}±${toleranceMm})`
      );
    }
  }

  console.log('OK: conversão viewport↔PDF mantém 10mm em todas as escalas/rotações testadas.');
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});

