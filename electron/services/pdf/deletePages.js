const fs = require('fs');
const path = require('path');
const { PDFDocument, degrees } = require('pdf-lib');
const { resolveRegisteredFile } = require('../../utils/fileManager');
const { AppError } = require('../../utils/errorHandler');

/**
 * Reorder, rotate, and delete pages in a single pass.
 * pagePlan: [{ originalPage: 1-based number, rotate: 0|90|180|270 }]
 */
async function editPdfPages({
  fileId,
  outputPath,
  pagePlan = [],
  onProgress,
  token,
}) {
  if (!outputPath) {
    throw new AppError('Please select an output destination.', 'NO_OUTPUT');
  }
  if (!Array.isArray(pagePlan) || pagePlan.length === 0) {
    throw new AppError('A PDF must have at least one remaining page.', 'NO_PAGES');
  }

  const info = resolveRegisteredFile(fileId, 'pdf');
  onProgress?.(25, `Loading ${info.name}...`);

  const bytes = fs.readFileSync(info.path);
  const srcPdf = await PDFDocument.load(bytes);
  const totalPages = srcPdf.getPageCount();

  const outPdf = await PDFDocument.create();
  const indicesToCopy = pagePlan.map((p) => {
    const idx = Number(p.originalPage) - 1;
    if (idx < 0 || idx >= totalPages) {
      throw new AppError(`Invalid page number: ${p.originalPage}`, 'INVALID_PAGE');
    }
    return idx;
  });

  const copiedPages = await outPdf.copyPages(srcPdf, indicesToCopy);
  for (let i = 0; i < copiedPages.length; i++) {
    if (token?.cancelled) throw new AppError('Operation was cancelled.', 'CANCELLED');
    const page = copiedPages[i];
    const extraRot = Number(pagePlan[i].rotate) || 0;
    if (extraRot !== 0) {
      const current = page.getRotation().angle || 0;
      page.setRotation(degrees((current + extraRot + 360) % 360));
    }
    outPdf.addPage(page);
  }

  onProgress?.(90, 'Saving modified PDF...');
  const outBytes = await outPdf.save();
  fs.writeFileSync(outputPath, outBytes);

  const stat = fs.statSync(outputPath);
  return {
    outputPath,
    outputName: path.basename(outputPath),
    outputSize: stat.size,
    inputSize: info.size,
    pageCount: outPdf.getPageCount(),
  };
}

module.exports = { editPdfPages };
