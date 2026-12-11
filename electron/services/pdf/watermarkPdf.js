const fs = require('fs');
const path = require('path');
const { PDFDocument, StandardFonts, rgb, degrees } = require('pdf-lib');
const { resolveRegisteredFile } = require('../../utils/fileManager');
const { AppError } = require('../../utils/errorHandler');

function hexToRgb(hex) {
  const clean = String(hex || '#635BFF').replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return rgb(0.39, 0.36, 1);
  return rgb(((num >> 16) & 255) / 255, ((num >> 8) & 255) / 255, (num & 255) / 255);
}

async function watermarkPdf({
  fileId,
  outputPath,
  text = 'CONFIDENTIAL',
  fontSize = 48,
  color = '#635BFF',
  opacity = 0.25,
  rotation = 45,
  position = 'center', // 'center' | 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right'
  scope = 'all',
  selectedPages = [],
  onProgress,
  token,
}) {
  if (!text || !text.trim()) {
    throw new AppError('Please enter watermark text.', 'NO_TEXT');
  }
  if (!outputPath) {
    throw new AppError('Please select an output destination.', 'NO_OUTPUT');
  }

  const info = resolveRegisteredFile(fileId, 'pdf');
  const bytes = fs.readFileSync(info.path);
  const pdfDoc = await PDFDocument.load(bytes);
  const font = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const pages = pdfDoc.getPages();

  const targetSet =
    scope === 'selected' ? new Set(selectedPages.map((p) => Number(p) - 1)) : null;

  const textColor = hexToRgb(color);
  const clampedOpacity = Math.min(1, Math.max(0.05, Number(opacity) || 0.25));
  const size = Math.min(180, Math.max(8, Number(fontSize) || 48));
  const rotDeg = Number(rotation) || 0;

  for (let i = 0; i < pages.length; i++) {
    if (token?.cancelled) throw new AppError('Operation was cancelled.', 'CANCELLED');
    if (targetSet && !targetSet.has(i)) continue;

    onProgress?.(Math.round(((i + 1) / pages.length) * 90), `Watermarking page ${i + 1}...`);
    const page = pages[i];
    const { width, height } = page.getSize();
    const textWidth = font.widthOfTextAtSize(text, size);
    const textHeight = font.heightAtSize(size);
    const pad = 40;

    let x = (width - textWidth) / 2;
    let y = (height - textHeight) / 2;

    if (position === 'top-left') {
      x = pad;
      y = height - textHeight - pad;
    } else if (position === 'top-right') {
      x = Math.max(pad, width - textWidth - pad);
      y = height - textHeight - pad;
    } else if (position === 'bottom-left') {
      x = pad;
      y = pad;
    } else if (position === 'bottom-right') {
      x = Math.max(pad, width - textWidth - pad);
      y = pad;
    }

    page.drawText(text, {
      x,
      y,
      size,
      font,
      color: textColor,
      opacity: clampedOpacity,
      rotate: degrees(rotDeg),
    });
  }

  onProgress?.(95, 'Saving watermarked PDF...');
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

module.exports = { watermarkPdf };
