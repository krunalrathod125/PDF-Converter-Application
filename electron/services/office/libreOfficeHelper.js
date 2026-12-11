const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');
const { pathToFileURL } = require('url');
const { resolveRegisteredFile, createJobTempDir, cleanupTempDir } = require('../../utils/fileManager');
const { AppError } = require('../../utils/errorHandler');

function runSoffice(sofficePath, inputPath, outDir, profileDir, token) {
  return new Promise((resolve, reject) => {
    const profileUrl = pathToFileURL(profileDir).href;
    const args = [
      `--headless`,
      `-env:UserInstallation=${profileUrl}`,
      `--convert-to`,
      `pdf`,
      `--outdir`,
      outDir,
      inputPath,
    ];

    const child = execFile(sofficePath, args, { timeout: 120000 }, (err, _stdout, stderr) => {
      if (token?.cancelled) {
        return reject(new AppError('Operation was cancelled.', 'CANCELLED'));
      }
      if (err) {
        return reject(
          new AppError(
            `LibreOffice conversion failed: ${stderr || err.message}`,
            'LIBREOFFICE_FAILED',
            err
          )
        );
      }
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

async function convertOfficeToPdf({
  fileId,
  category,
  outputPath,
  libreOfficePath,
  onProgress,
  token,
}) {
  if (!libreOfficePath || !fs.existsSync(libreOfficePath)) {
    throw new AppError(
      'LibreOffice is not installed on this system. Please install LibreOffice (https://www.libreoffice.org/download/download/) and restart PDF Converter Pro to convert Office documents.',
      'LIBREOFFICE_MISSING'
    );
  }
  if (!outputPath) {
    throw new AppError('Please select an output destination.', 'NO_OUTPUT');
  }

  const info = resolveRegisteredFile(fileId, category);
  const tempDir = createJobTempDir();
  const profileDir = path.join(tempDir, 'lo-profile');
  const outDir = path.join(tempDir, 'out');
  fs.mkdirSync(profileDir, { recursive: true });
  fs.mkdirSync(outDir, { recursive: true });

  try {
    onProgress?.(null, `Converting ${info.name} with LibreOffice...`);
    await runSoffice(libreOfficePath, info.path, outDir, profileDir, token);

    const expectedBase = path.basename(info.name, info.ext);
    const producedPdf = path.join(outDir, `${expectedBase}.pdf`);

    if (!fs.existsSync(producedPdf)) {
      const files = fs.readdirSync(outDir).filter((f) => f.toLowerCase().endsWith('.pdf'));
      if (files.length === 0) {
        throw new AppError('LibreOffice did not produce a PDF file.', 'NO_OUTPUT_GENERATED');
      }
      fs.copyFileSync(path.join(outDir, files[0]), outputPath);
    } else {
      fs.copyFileSync(producedPdf, outputPath);
    }

    const stat = fs.statSync(outputPath);
    return {
      outputPath,
      outputName: path.basename(outputPath),
      outputSize: stat.size,
      inputSize: info.size,
    };
  } finally {
    cleanupTempDir(tempDir);
  }
}

module.exports = { convertOfficeToPdf };
