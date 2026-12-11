const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const { validateInputFile, sanitizeFileName } = require('./fileValidation');

// In-memory registry mapping opaque fileIds to validated local file paths
const fileRegistry = new Map();

function getTempRoot() {
  const dir = path.join(os.tmpdir(), 'pdf-converter-pro');
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
}

function createJobTempDir(jobId) {
  const safeId = sanitizeFileName(jobId || crypto.randomUUID());
  const dir = path.join(getTempRoot(), safeId);
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function cleanupTempDir(dirPath) {
  try {
    if (dirPath && dirPath.startsWith(getTempRoot()) && fs.existsSync(dirPath)) {
      fs.rmSync(dirPath, { recursive: true, force: true });
    }
  } catch {
    // Ignore cleanup errors
  }
}

function clearAllTempFiles() {
  const root = getTempRoot();
  let freedBytes = 0;
  try {
    if (fs.existsSync(root)) {
      const entries = fs.readdirSync(root, { withFileTypes: true });
      for (const entry of entries) {
        const full = path.join(root, entry.name);
        try {
          const stat = fs.statSync(full);
          freedBytes += stat.size || 0;
          fs.rmSync(full, { recursive: true, force: true });
        } catch {
          // ignore locked temp files
        }
      }
    }
  } catch {
    // ignore
  }
  return freedBytes;
}

function registerFile(filePath, allowedCategoryOrExts) {
  const info = validateInputFile(filePath, allowedCategoryOrExts);
  const fileId = crypto.randomUUID();
  fileRegistry.set(fileId, info);
  return {
    fileId,
    name: info.name,
    ext: info.ext,
    size: info.size,
    path: info.path, // Kept for display in UI; backend resolves via fileId
  };
}

function resolveRegisteredFile(fileIdOrPath, allowedCategoryOrExts) {
  if (typeof fileIdOrPath === 'string' && fileRegistry.has(fileIdOrPath)) {
    const entry = fileRegistry.get(fileIdOrPath);
    return validateInputFile(entry.path, allowedCategoryOrExts);
  }
  return validateInputFile(fileIdOrPath, allowedCategoryOrExts);
}

function unregisterFile(fileId) {
  fileRegistry.delete(fileId);
}

function getUniqueOutputPath(outputDir, baseName, ext) {
  const cleanBase = sanitizeFileName(baseName);
  const cleanExt = ext.startsWith('.') ? ext : `.${ext}`;
  let candidate = path.join(outputDir, `${cleanBase}${cleanExt}`);
  let counter = 1;
  while (fs.existsSync(candidate)) {
    candidate = path.join(outputDir, `${cleanBase} (${counter})${cleanExt}`);
    counter += 1;
  }
  return candidate;
}

module.exports = {
  getTempRoot,
  createJobTempDir,
  cleanupTempDir,
  clearAllTempFiles,
  registerFile,
  resolveRegisteredFile,
  unregisterFile,
  getUniqueOutputPath,
};
