const fs = require('fs');
const path = require('path');
const { AppError } = require('./errorHandler');

const MAX_FILE_SIZE_BYTES = 500 * 1024 * 1024; // 500 MB

const ALLOWED_EXTENSIONS = {
  pdf: ['.pdf'],
  image: ['.jpg', '.jpeg', '.png', '.webp'],
  word: ['.docx', '.doc'],
  excel: ['.xlsx', '.xls'],
  powerpoint: ['.pptx', '.ppt'],
};

function isSafePath(targetPath) {
  if (typeof targetPath !== 'string' || !targetPath.trim()) return false;
  if (targetPath.includes('\0')) return false;
  const resolved = path.resolve(targetPath);
  return path.isAbsolute(resolved);
}

function readMagicBytes(filePath, length = 8) {
  const fd = fs.openSync(filePath, 'r');
  try {
    const buffer = Buffer.alloc(length);
    const bytesRead = fs.readSync(fd, buffer, 0, length, 0);
    return buffer.subarray(0, bytesRead);
  } finally {
    fs.closeSync(fd);
  }
}

function validateMagicSignature(filePath, ext) {
  const header = readMagicBytes(filePath, 12);
  if (header.length === 0) {
    throw new AppError('The selected file is empty (0 bytes).', 'EMPTY_FILE');
  }

  if (ext === '.pdf') {
    const str = header.toString('ascii', 0, Math.min(header.length, 8));
    if (!str.startsWith('%PDF-')) {
      throw new AppError(
        'Invalid PDF file. The file header does not match a valid PDF document.',
        'INVALID_PDF'
      );
    }
    return;
  }

  if (ext === '.png') {
    const pngSig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    if (header.length < 8 || !header.subarray(0, 8).equals(pngSig)) {
      throw new AppError('Invalid PNG image file.', 'INVALID_IMAGE');
    }
    return;
  }

  if (ext === '.jpg' || ext === '.jpeg') {
    if (header.length < 3 || header[0] !== 0xff || header[1] !== 0xd8 || header[2] !== 0xff) {
      throw new AppError('Invalid JPEG image file.', 'INVALID_IMAGE');
    }
    return;
  }

  if (ext === '.webp') {
    const riff = header.toString('ascii', 0, 4);
    const webp = header.toString('ascii', 8, 12);
    if (riff !== 'RIFF' || webp !== 'WEBP') {
      throw new AppError('Invalid WebP image file.', 'INVALID_IMAGE');
    }
    return;
  }

  if (['.docx', '.xlsx', '.pptx'].includes(ext)) {
    // OOXML files are ZIP archives starting with PK\x03\x04
    if (header.length < 2 || header[0] !== 0x50 || header[1] !== 0x4b) {
      throw new AppError(`Invalid ${ext.toUpperCase()} document file.`, 'INVALID_OFFICE');
    }
    return;
  }

  if (['.doc', '.xls', '.ppt'].includes(ext)) {
    // Legacy OLE2 compound document: D0 CF 11 E0 A1 B1 1A E1
    const oleSig = Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]);
    if (header.length < 8 || !header.subarray(0, 8).equals(oleSig)) {
      throw new AppError(`Invalid ${ext.toUpperCase()} document file.`, 'INVALID_OFFICE');
    }
  }
}

function validateInputFile(filePath, allowedCategoryOrExts) {
  if (!isSafePath(filePath)) {
    throw new AppError('Invalid file path.', 'INVALID_PATH');
  }

  const resolved = path.resolve(filePath);
  if (!fs.existsSync(resolved)) {
    throw new AppError(`File not found: ${path.basename(resolved)}`, 'ENOENT');
  }

  const stat = fs.statSync(resolved);
  if (!stat.isFile()) {
    throw new AppError('Selected path is not a file.', 'NOT_A_FILE');
  }

  if (stat.size === 0) {
    throw new AppError(`File is empty: ${path.basename(resolved)}`, 'EMPTY_FILE');
  }

  if (stat.size > MAX_FILE_SIZE_BYTES) {
    throw new AppError(
      `File exceeds the maximum supported size of 500 MB: ${path.basename(resolved)}`,
      'FILE_TOO_LARGE'
    );
  }

  const ext = path.extname(resolved).toLowerCase();
  let allowedExts = [];
  if (Array.isArray(allowedCategoryOrExts)) {
    allowedExts = allowedCategoryOrExts.map((e) => e.toLowerCase());
  } else if (typeof allowedCategoryOrExts === 'string' && ALLOWED_EXTENSIONS[allowedCategoryOrExts]) {
    allowedExts = ALLOWED_EXTENSIONS[allowedCategoryOrExts];
  }

  if (allowedExts.length > 0 && !allowedExts.includes(ext)) {
    throw new AppError(
      `Unsupported file extension "${ext}". Allowed: ${allowedExts.join(', ')}`,
      'INVALID_EXTENSION'
    );
  }

  validateMagicSignature(resolved, ext);

  return {
    path: resolved,
    name: path.basename(resolved),
    ext,
    size: stat.size,
  };
}

function validateOutputDirectory(dirPath) {
  if (!isSafePath(dirPath)) {
    throw new AppError('Invalid output directory path.', 'INVALID_PATH');
  }
  const resolved = path.resolve(dirPath);
  if (!fs.existsSync(resolved)) {
    throw new AppError('Selected output folder does not exist.', 'ENOENT');
  }
  const stat = fs.statSync(resolved);
  if (!stat.isDirectory()) {
    throw new AppError('Selected output destination is not a folder.', 'NOT_A_DIR');
  }
  // Verify write permission
  fs.accessSync(resolved, fs.constants.W_OK);
  return resolved;
}

function sanitizeFileName(name) {
  return String(name || 'output')
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, '_')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 180) || 'output';
}

module.exports = {
  MAX_FILE_SIZE_BYTES,
  ALLOWED_EXTENSIONS,
  isSafePath,
  validateInputFile,
  validateOutputDirectory,
  sanitizeFileName,
};
