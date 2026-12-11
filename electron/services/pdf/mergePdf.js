const fs = require('fs');
const path = require('path');
const { PDFDocument } = require('pdf-lib');
const { resolveRegisteredFile } = require('../../utils/fileManager');
const { AppError } = require('../../utils/errorHandler');

async function mergePdf({ fileIds = [], outputPath, onProgress, token }) {
  if (!Array.isArray(fileIds) || fileIds.length < 2) {
    throw new AppError('Please select at least 2 PDF files to merge.', 'MIN_FILES');
  }
  if (!outputPath) {
    throw new AppError('Please select an output destination.', 'NO_OUTPUT');
  }

  const mergedPdf = await PDFDocument.create();
  let totalInputSize = 0;

  for (let i = 0; i < fileIds.length; i++) {
    if (token?.cancelled) throw new AppError('Operation was cancelled.', 'CANCELLED');

    const info = resolveRegisteredFile(fileIds[i], 'pdf');
    totalInputSize += info.size;
    onProgress?.(Math.round(((i + 0.2) / fileIds.length) * 90), `Merging ${info.name}...`);

    const bytes = fs.readFileSync(info.path);
    const srcPdf = await PDFDocument.load(bytes);
    const indices = srcPdf.getPageIndices();
    const copiedPages = await mergedPdf.copyPages(srcPdf, indices);
    for (const page of copiedPages) {
      mergedPdf.addPage(page);
    }
  }

  onProgress?.(95, 'Writing merged PDF...');
  const mergedBytes = await mergedPdf.save();
  fs.writeFileSync(outputPath, mergedBytes);

  const stat = fs.statSync(outputPath);
  return {
    outputPath,
    outputName: path.basename(outputPath),
    outputSize: stat.size,
    inputSize: totalInputSize,
    pageCount: mergedPdf.getPageCount(),
  };
}

module.exports = { mergePdf };
