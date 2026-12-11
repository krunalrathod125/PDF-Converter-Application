const fs = require('fs');
const path = require('path');
const { PDFDocument, degrees } = require('pdf-lib');
const { resolveRegisteredFile } = require('../../utils/fileManager');
const { AppError } = require('../../utils/errorHandler');

async function rotatePdf({
  fileId,
  outputPath,
  angle = 90, // 90, -90 (270), 180
  scope = 'all', // 'all' | 'selected'
  selectedPages = [], // 1-based
  onProgress,
  token,
}) {
  if (!outputPath) {
    throw new AppError('Please select an output destination.', 'NO_OUTPUT');
  }
  const info = resolveRegisteredFile(fileId, 'pdf');
  onProgress?.(20, `Loading ${info.name}...`);

  const bytes = fs.readFileSync(info.path);
  const pdfDoc = await PDFDocument.load(bytes);
  const pages = pdfDoc.getPages();
  const targetSet =
    scope === 'selected' ? new Set(selectedPages.map((p) => Number(p) - 1)) : null;

  if (scope === 'selected' && (!targetSet || targetSet.size === 0)) {
    throw new AppError('Please select at least one page to rotate.', 'NO_PAGES');
  }

  for (let i = 0; i < pages.length; i++) {
    if (token?.cancelled) throw new AppError('Operation was cancelled.', 'CANCELLED');
    if (!targetSet || targetSet.has(i)) {
      const page = pages[i];
      const current = page.getRotation().angle || 0;
      page.setRotation(degrees((current + Number(angle) + 360) % 360));
    }
  }

  onProgress?.(85, 'Saving rotated PDF...');
  const outBytes = await pdfDoc.save();
  fs.writeFileSync(outputPath, outBytes);

  const stat = fs.statSync(outputPath);
  return {
    outputPath,
    outputName: path.basename(outputPath),
    outputSize: stat.size,
    inputSize: info.size,
    pageCount: pages.length,
  };
}

module.exports = { rotatePdf };
