const fs = require('fs');
const path = require('path');
const { PDFDocument, StandardFonts, rgb } = require('pdf-lib');
const { resolveRegisteredFile } = require('../../utils/fileManager');
const { AppError } = require('../../utils/errorHandler');

function hexToRgb(hex) {
  const clean = String(hex || '#172033').replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return rgb(0.1, 0.12, 0.2);
  return rgb(((num >> 16) & 255) / 255, ((num >> 8) & 255) / 255, (num & 255) / 255);
}

async function addPageNumbers({
  fileId,
  outputPath,
  position = 'bottom-center', // bottom-left | bottom-center | bottom-right | top-left | top-center | top-right
  fontSize = 12,
  color = '#172033',
  startFromPage = 1, // 1-based PDF page to begin numbering
  startNumber = 1,   // Starting displayed number
  format = 'number', // 'number' | 'page_n' | 'n_of_total' | 'page_n_of_total'
  onProgress,
  token,
}) {
  if (!outputPath) {
    throw new AppError('Please select an output destination.', 'NO_OUTPUT');
  }

  const info = resolveRegisteredFile(fileId, 'pdf');
  const bytes = fs.readFileSync(info.path);
  const pdfDoc = await PDFDocument.load(bytes);
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const pages = pdfDoc.getPages();

  const totalPages = pages.length;
  const startIdx = Math.max(0, (Number(startFromPage) || 1) - 1);
  const firstNum = Number(startNumber) || 1;
  const size = Math.min(48, Math.max(8, Number(fontSize) || 12));
  const textColor = hexToRgb(color);
  const margin = 28;

  for (let i = startIdx; i < totalPages; i++) {
    if (token?.cancelled) throw new AppError('Operation was cancelled.', 'CANCELLED');
    onProgress?.(Math.round(((i + 1) / totalPages) * 90), `Numbering page ${i + 1}...`);

    const page = pages[i];
    const { width, height } = page.getSize();
    const displayNum = firstNum + (i - startIdx);
    const displayTotal = firstNum + (totalPages - 1 - startIdx);

    let label = String(displayNum);
    if (format === 'page_n') label = `Page ${displayNum}`;
    else if (format === 'n_of_total') label = `${displayNum} / ${displayTotal}`;
    else if (format === 'page_n_of_total') label = `Page ${displayNum} of ${displayTotal}`;

    const textWidth = font.widthOfTextAtSize(label, size);
    let x = (width - textWidth) / 2;
    let y = margin;

    if (position.includes('left')) x = margin;
    else if (position.includes('right')) x = Math.max(margin, width - textWidth - margin);

    if (position.startsWith('top')) y = height - margin - size;

    page.drawText(label, { x, y, size, font, color: textColor });
  }

  onProgress?.(95, 'Saving numbered PDF...');
  const outBytes = await pdfDoc.save();
  fs.writeFileSync(outputPath, outBytes);

  const stat = fs.statSync(outputPath);
  return {
    outputPath,
    outputName: path.basename(outputPath),
    outputSize: stat.size,
    inputSize: info.size,
    pageCount: totalPages,
  };
}

module.exports = { addPageNumbers };
