const fs = require('fs');
const path = require('path');
const sharp = require('sharp');
const { getUniqueOutputPath } = require('../../utils/fileManager');
const { validateOutputDirectory } = require('../../utils/fileValidation');
const { AppError } = require('../../utils/errorHandler');

async function saveRenderedPdfImages({
  baseName = 'page',
  outputDir,
  format = 'png', // 'png' | 'jpg'
  quality = 90,
  pages = [], // [{ pageNumber, dataUrl }]
}) {
  const validDir = validateOutputDirectory(outputDir);
  if (!Array.isArray(pages) || pages.length === 0) {
    throw new AppError('No pages were provided to export.', 'NO_PAGES');
  }

  const ext = format === 'jpg' || format === 'jpeg' ? '.jpg' : '.png';
  const clampedQuality = Math.min(100, Math.max(10, Number(quality) || 90));
  const cleanBase = path.basename(baseName, path.extname(baseName)) || 'document';

  const outputFiles = [];
  let totalSize = 0;

  for (const item of pages) {
    const base64Data = String(item.dataUrl || '').replace(/^data:image\/\w+;base64,/, '');
    if (!base64Data) continue;

    const rawBuffer = Buffer.from(base64Data, 'base64');
    const outPath = getUniqueOutputPath(validDir, `${cleanBase}_page_${item.pageNumber}`, ext);

    if (ext === '.jpg') {
      await sharp(rawBuffer)
        .flatten({ background: '#ffffff' })
        .jpeg({ quality: clampedQuality })
        .toFile(outPath);
    } else {
      await sharp(rawBuffer)
        .png({ compressionLevel: 6 })
        .toFile(outPath);
    }

    const stat = fs.statSync(outPath);
    totalSize += stat.size;
    outputFiles.push({
      path: outPath,
      name: path.basename(outPath),
      size: stat.size,
      pageNumber: item.pageNumber,
    });
  }

  return {
    outputPath: outputFiles[0]?.path || validDir,
    outputName: outputFiles.length === 1 ? outputFiles[0].name : `${outputFiles.length} ${ext.slice(1).toUpperCase()} images`,
    outputSize: totalSize,
    outputFiles,
  };
}

module.exports = { saveRenderedPdfImages };
