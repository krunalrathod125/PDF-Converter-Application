const fs = require('fs');
const path = require('path');
const { PDFDocument } = require('pdf-lib');
const sharp = require('sharp');
const { resolveRegisteredFile } = require('../../utils/fileManager');
const { AppError } = require('../../utils/errorHandler');

const PAGE_SIZES = {
  A4: { width: 595.28, height: 841.89 },
  Letter: { width: 612, height: 792 },
  Legal: { width: 612, height: 1008 },
};

async function imageToPdf({
  fileIds = [],
  outputPath,
  pageSize = 'A4', // 'A4' | 'Letter' | 'Legal' | 'custom' | 'fit'
  customWidth = 595,
  customHeight = 842,
  orientation = 'portrait', // 'portrait' | 'landscape'
  fitMode = 'contain', // 'contain' | 'cover' | 'original'
  margin = 24,
  quality = 90,
  onProgress,
  token,
}) {
  if (!Array.isArray(fileIds) || fileIds.length === 0) {
    throw new AppError('Please select at least one image file.', 'NO_FILES');
  }
  if (!outputPath) {
    throw new AppError('Please select an output destination.', 'NO_OUTPUT');
  }

  const pdfDoc = await PDFDocument.create();
  let totalInputSize = 0;

  for (let i = 0; i < fileIds.length; i++) {
    if (token?.cancelled) throw new AppError('Operation was cancelled.', 'CANCELLED');

    const fileInfo = resolveRegisteredFile(fileIds[i], 'image');
    totalInputSize += fileInfo.size;
    onProgress?.(Math.round(((i + 0.2) / fileIds.length) * 90), `Processing ${fileInfo.name}...`);

    // Normalize orientation from EXIF and convert WebP / high-res images cleanly
    const imgSharp = sharp(fileInfo.path).rotate();
    const meta = await imgSharp.metadata();

    let embeddedImage;
    const clampedQuality = Math.min(100, Math.max(10, Number(quality) || 90));

    if (fileInfo.ext === '.png' && meta.hasAlpha) {
      const pngBuffer = await imgSharp.png({ quality: clampedQuality }).toBuffer();
      embeddedImage = await pdfDoc.embedPng(pngBuffer);
    } else {
      const jpgBuffer = await imgSharp.jpeg({ quality: clampedQuality }).toBuffer();
      embeddedImage = await pdfDoc.embedJpg(jpgBuffer);
    }

    const imgW = embeddedImage.width;
    const imgH = embeddedImage.height;

    let pageW;
    let pageH;

    if (pageSize === 'fit') {
      pageW = imgW + margin * 2;
      pageH = imgH + margin * 2;
    } else {
      const preset =
        pageSize === 'custom'
          ? { width: Math.max(100, Number(customWidth) || 595), height: Math.max(100, Number(customHeight) || 842) }
          : PAGE_SIZES[pageSize] || PAGE_SIZES.A4;

      if (orientation === 'landscape') {
        pageW = Math.max(preset.width, preset.height);
        pageH = Math.min(preset.width, preset.height);
      } else {
        pageW = Math.min(preset.width, preset.height);
        pageH = Math.max(preset.width, preset.height);
      }
    }

    const page = pdfDoc.addPage([pageW, pageH]);
    const safeMargin = Math.min(Number(margin) || 0, Math.min(pageW, pageH) / 4);
    const availW = Math.max(10, pageW - safeMargin * 2);
    const availH = Math.max(10, pageH - safeMargin * 2);

    let drawW = imgW;
    let drawH = imgH;

    if (fitMode === 'contain') {
      const scale = Math.min(availW / imgW, availH / imgH);
      drawW = imgW * scale;
      drawH = imgH * scale;
    } else if (fitMode === 'cover') {
      const scale = Math.max(availW / imgW, availH / imgH);
      drawW = imgW * scale;
      drawH = imgH * scale;
    } else if (fitMode === 'original') {
      if (imgW > availW || imgH > availH) {
        const scale = Math.min(availW / imgW, availH / imgH);
        drawW = imgW * scale;
        drawH = imgH * scale;
      }
    }

    const x = (pageW - drawW) / 2;
    const y = (pageH - drawH) / 2;

    page.drawImage(embeddedImage, { x, y, width: drawW, height: drawH });
  }

  onProgress?.(95, 'Saving PDF document...');
  const pdfBytes = await pdfDoc.save();
  fs.writeFileSync(outputPath, pdfBytes);

  const stat = fs.statSync(outputPath);
  return {
    outputPath,
    outputName: path.basename(outputPath),
    outputSize: stat.size,
    inputSize: totalInputSize,
    pageCount: pdfDoc.getPageCount(),
  };
}

module.exports = { imageToPdf };
