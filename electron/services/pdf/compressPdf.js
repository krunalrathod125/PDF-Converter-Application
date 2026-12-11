const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');
const { PDFDocument } = require('pdf-lib');
const { resolveRegisteredFile, createJobTempDir, cleanupTempDir } = require('../../utils/fileManager');
const { AppError } = require('../../utils/errorHandler');

const GS_PRESETS = {
  low: '/printer',       // High quality, light compression
  recommended: '/ebook', // Balanced quality & size
  strong: '/screen',     // Maximum compression
};

function runGhostscript(gsPath, inputPath, tempOutPath, preset, token) {
  return new Promise((resolve, reject) => {
    const args = [
      '-sDEVICE=pdfwrite',
      '-dCompatibilityLevel=1.4',
      `-dPDFSETTINGS=${preset}`,
      '-dNOPAUSE',
      '-dQUIET',
      '-dBATCH',
      `-sOutputFile=${tempOutPath}`,
      inputPath,
    ];

    const child = execFile(gsPath, args, { timeout: 120000 }, (err) => {
      if (token?.cancelled) return reject(new AppError('Operation was cancelled.', 'CANCELLED'));
      if (err) return reject(err);
      resolve();
    });

    if (token) {
      token.abort = () => {
        try {
          child.kill('SIGTERM');
        } catch {
          // ignore
        }
      };
    }
  });
}

async function compressPdf({
  fileId,
  outputPath,
  level = 'recommended', // 'low' | 'recommended' | 'strong'
  ghostscriptPath = null,
  onProgress,
  token,
}) {
  if (!outputPath) {
    throw new AppError('Please select an output destination.', 'NO_OUTPUT');
  }
  const info = resolveRegisteredFile(fileId, 'pdf');
  const tempDir = createJobTempDir();
  const tempOut = path.join(tempDir, 'compressed.pdf');

  try {
    let usedEngine = 'pdf-lib';

    if (ghostscriptPath && fs.existsSync(ghostscriptPath)) {
      onProgress?.(null, 'Compressing PDF with Ghostscript...');
      const preset = GS_PRESETS[level] || GS_PRESETS.recommended;
      await runGhostscript(ghostscriptPath, info.path, tempOut, preset, token);
      usedEngine = 'Ghostscript';
    } else {
      onProgress?.(30, 'Optimizing PDF structure...');
      const bytes = fs.readFileSync(info.path);
      const pdfDoc = await PDFDocument.load(bytes);
      // Strip non-essential metadata and use object streams for structural compression
      pdfDoc.setProducer('PDF Converter Pro');
      pdfDoc.setCreator('PDF Converter Pro');
      onProgress?.(75, 'Saving optimized PDF...');
      const outBytes = await pdfDoc.save({
        useObjectStreams: true,
        addDefaultPage: false,
        objectsPerTick: 50,
      });
      fs.writeFileSync(tempOut, outBytes);
    }

    if (token?.cancelled) throw new AppError('Operation was cancelled.', 'CANCELLED');

    const compressedStat = fs.statSync(tempOut);
    const originalSize = info.size;
    const compressedSize = compressedStat.size;

    if (compressedSize >= originalSize) {
      return {
        notReduced: true,
        usedEngine,
        inputSize: originalSize,
        outputSize: originalSize,
        reductionPercent: 0,
        message:
          usedEngine === 'pdf-lib'
            ? 'This PDF is already well-optimized and could not be compressed further without Ghostscript.'
            : 'This PDF is already optimized; compression did not reduce its file size.',
      };
    }

    fs.copyFileSync(tempOut, outputPath);
    const reductionPercent = Number((((originalSize - compressedSize) / originalSize) * 100).toFixed(1));

    return {
      notReduced: false,
      usedEngine,
      outputPath,
      outputName: path.basename(outputPath),
      inputSize: originalSize,
      outputSize: compressedSize,
      reductionPercent,
      message: `PDF compressed by ${reductionPercent}% using ${usedEngine}.`,
    };
  } finally {
    cleanupTempDir(tempDir);
  }
}

module.exports = { compressPdf };
