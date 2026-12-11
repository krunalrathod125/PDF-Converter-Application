const fs = require('fs');
const path = require('path');
const { Document, Packer, Paragraph, TextRun, HeadingLevel, PageBreak } = require('docx');
const { resolveRegisteredFile } = require('../../utils/fileManager');
const { AppError } = require('../../utils/errorHandler');

function groupTextItemsIntoParagraphs(items) {
  if (!Array.isArray(items) || items.length === 0) return [];

  // Sort top-to-bottom (higher Y first in PDF coordinates), then left-to-right
  const sorted = [...items]
    .filter((it) => it.str && it.str.trim().length > 0)
    .sort((a, b) => {
      const yA = a.transform?.[5] ?? 0;
      const yB = b.transform?.[5] ?? 0;
      if (Math.abs(yB - yA) > 4) return yB - yA;
      return (a.transform?.[4] ?? 0) - (b.transform?.[4] ?? 0);
    });

  const lines = [];
  for (const item of sorted) {
    const y = item.transform?.[5] ?? 0;
    const fontSize = Math.abs(item.transform?.[0] ?? item.height ?? 11) || 11;
    const lastLine = lines[lines.length - 1];
    if (lastLine && Math.abs(lastLine.y - y) <= Math.max(4, fontSize * 0.45)) {
      lastLine.parts.push(item.str);
      lastLine.maxFont = Math.max(lastLine.maxFont, fontSize);
    } else {
      lines.push({ y, maxFont: fontSize, parts: [item.str] });
    }
  }

  // Determine median body font size
  const sizes = lines.map((l) => l.maxFont).sort((a, b) => a - b);
  const medianFont = sizes[Math.floor(sizes.length / 2)] || 11;

  // Merge adjacent lines into paragraphs when Y-gap is normal
  const paragraphs = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const text = line.parts.join(' ').replace(/\s+/g, ' ').trim();
    if (!text) continue;

    const isHeading = line.maxFont >= medianFont * 1.28 && text.length < 120;
    const prev = paragraphs[paragraphs.length - 1];
    const gap = i > 0 ? Math.abs(lines[i - 1].y - line.y) : 999;

    if (!isHeading && prev && !prev.isHeading && gap < line.maxFont * 1.65) {
      prev.text += ` ${text}`;
    } else {
      paragraphs.push({ text, isHeading, fontSize: line.maxFont });
    }
  }

  return paragraphs;
}

async function pdfToWord({ fileId, outputPath, onProgress, token }) {
  if (!outputPath) {
    throw new AppError('Please select an output destination.', 'NO_OUTPUT');
  }

  const info = resolveRegisteredFile(fileId, 'pdf');
  onProgress?.(10, `Reading ${info.name}...`);

  const pdfBytes = new Uint8Array(fs.readFileSync(info.path));
  const pdfjsLib = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const loadingTask = pdfjsLib.getDocument({
    data: pdfBytes,
    useSystemFonts: true,
    disableFontFace: true,
  });

  const pdfDoc = await loadingTask.promise;
  const numPages = pdfDoc.numPages;
  const docChildren = [];

  for (let p = 1; p <= numPages; p++) {
    if (token?.cancelled) throw new AppError('Operation was cancelled.', 'CANCELLED');
    onProgress?.(Math.round((p / numPages) * 80), `Extracting text from page ${p} of ${numPages}...`);

    const page = await pdfDoc.getPage(p);
    const content = await page.getTextContent();
    const paras = groupTextItemsIntoParagraphs(content.items);

    if (paras.length === 0) {
      docChildren.push(
        new Paragraph({
          children: [new TextRun({ text: `[Page ${p} contains no extractable text]`, italics: true })],
        })
      );
    } else {
      for (const para of paras) {
        docChildren.push(
          new Paragraph({
            heading: para.isHeading ? HeadingLevel.HEADING_2 : undefined,
            spacing: { after: 140 },
            children: [
              new TextRun({
                text: para.text,
                bold: para.isHeading,
                size: para.isHeading ? 28 : 22,
              }),
            ],
          })
        );
      }
    }

    if (p < numPages) {
      docChildren.push(new Paragraph({ children: [new PageBreak()] }));
    }
  }

  onProgress?.(90, 'Generating DOCX document...');
  const doc = new Document({
    sections: [{ children: docChildren }],
  });

  const buffer = await Packer.toBuffer(doc);
  fs.writeFileSync(outputPath, buffer);

  const stat = fs.statSync(outputPath);
  return {
    outputPath,
    outputName: path.basename(outputPath),
    outputSize: stat.size,
    inputSize: info.size,
    pageCount: numPages,
  };
}

module.exports = { pdfToWord };
