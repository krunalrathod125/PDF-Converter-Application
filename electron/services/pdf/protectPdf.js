const fs = require('fs');
const path = require('path');
const { PDFDocument } = require('@cantoo/pdf-lib');
const { resolveRegisteredFile } = require('../../utils/fileManager');
const { AppError } = require('../../utils/errorHandler');

async function protectPdf({
  fileId,
  outputPath,
  mode = 'protect', // 'protect' | 'unlock'
  password = '',
  ownerPassword = '',
  onProgress,
  token,
}) {
  if (!outputPath) {
    throw new AppError('Please select an output destination.', 'NO_OUTPUT');
  }
  if (!password) {
    throw new AppError('Please enter a password.', 'NO_PASSWORD');
  }

  const info = resolveRegisteredFile(fileId, 'pdf');
  onProgress?.(25, `Loading ${info.name}...`);
  const bytes = fs.readFileSync(info.path);

  if (token?.cancelled) throw new AppError('Operation was cancelled.', 'CANCELLED');

  if (mode === 'protect') {
    const pdfDoc = await PDFDocument.load(bytes);
    onProgress?.(60, 'Encrypting PDF document...');
    await pdfDoc.encrypt({
      userPassword: password,
      ownerPassword: ownerPassword || password,
      permissions: {
        printing: 'highResolution',
        modifying: false,
        copying: false,
        annotating: false,
        fillingForms: true,
        contentAccessibility: true,
        documentAssembly: false,
      },
    });
    const outBytes = await pdfDoc.save();
    fs.writeFileSync(outputPath, outBytes);
    const stat = fs.statSync(outputPath);
    return {
      outputPath,
      outputName: path.basename(outputPath),
      outputSize: stat.size,
      inputSize: info.size,
      pageCount: pdfDoc.getPageCount(),
    };
  }

  if (mode === 'unlock') {
    onProgress?.(60, 'Decrypting PDF with provided password...');
    let pdfDoc;
    try {
      pdfDoc = await PDFDocument.load(bytes, { password });
    } catch {
      throw new AppError('Incorrect password or unsupported encryption.', 'WRONG_PASSWORD');
    }
    const outBytes = await pdfDoc.save();
    fs.writeFileSync(outputPath, outBytes);
    const stat = fs.statSync(outputPath);
    return {
      outputPath,
      outputName: path.basename(outputPath),
      outputSize: stat.size,
      inputSize: info.size,
      pageCount: pdfDoc.getPageCount(),
    };
  }

  throw new AppError(`Unknown protection mode: ${mode}`, 'INVALID_MODE');
}

module.exports = { protectPdf };
