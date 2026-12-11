const fs = require('fs');
const path = require('path');
const { PDFDocument } = require('pdf-lib');
const { resolveRegisteredFile, getUniqueOutputPath } = require('../../utils/fileManager');
const { validateOutputDirectory } = require('../../utils/fileValidation');
const { AppError } = require('../../utils/errorHandler');

function parsePageRanges(rangeStr, maxPages) {
  const groups = [];
  const parts = String(rangeStr || '')
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);

  for (const part of parts) {
    if (part.includes('-')) {
      const [startStr, endStr] = part.split('-').map((s) => s.trim());
      const start = parseInt(startStr, 10);
      const end = parseInt(endStr, 10);
      if (Number.isNaN(start) || Number.isNaN(end) || start < 1 || end > maxPages || start > end) {
        throw new AppError(`Invalid page range "${part}". Document has ${maxPages} pages.`, 'INVALID_RANGE');
      }
      const pages = [];
      for (let p = start; p <= end; p++) pages.push(p - 1);
      groups.push({ label: `pages_${start}-${end}`, indices: pages });
    } else {
      const page = parseInt(part, 10);
      if (Number.isNaN(page) || page < 1 || page > maxPages) {
        throw new AppError(`Invalid page number "${part}". Document has ${maxPages} pages.`, 'INVALID_RANGE');
      }
      groups.push({ label: `page_${page}`, indices: [page - 1] });
    }
  }

  if (groups.length === 0) {
    throw new AppError('Please specify valid page numbers or ranges (e.g. 1-3, 5).', 'INVALID_RANGE');
  }
  return groups;
}

async function splitPdf({
  fileId,
  outputDir,
  mode = 'every', // 'every' | 'extract' | 'ranges' | 'equal'
  selectedPages = [], // 1-based page numbers for 'extract'
  rangesText = '',
  groupSize = 2,
  onProgress,
  token,
}) {
  const info = resolveRegisteredFile(fileId, 'pdf');
  const validDir = validateOutputDirectory(outputDir);
  const baseName = path.basename(info.name, path.extname(info.name));

  const bytes = fs.readFileSync(info.path);
  const srcPdf = await PDFDocument.load(bytes);
  const totalPages = srcPdf.getPageCount();

  let jobs = [];
  if (mode === 'every') {
    jobs = Array.from({ length: totalPages }, (_, i) => ({
      label: `page_${i + 1}`,
      indices: [i],
    }));
  } else if (mode === 'extract') {
    const uniqueSorted = [...new Set(selectedPages.map(Number))]
      .filter((p) => p >= 1 && p <= totalPages)
      .sort((a, b) => a - b);
    if (uniqueSorted.length === 0) {
      throw new AppError('Please select at least one page to extract.', 'NO_PAGES');
    }
    jobs = [{ label: 'extracted', indices: uniqueSorted.map((p) => p - 1) }];
  } else if (mode === 'ranges') {
    jobs = parsePageRanges(rangesText, totalPages);
  } else if (mode === 'equal') {
    const size = Math.max(1, parseInt(groupSize, 10) || 2);
    for (let i = 0; i < totalPages; i += size) {
      const indices = [];
      for (let j = i; j < Math.min(i + size, totalPages); j++) {
        indices.push(j);
      }
      jobs.push({ label: `part_${Math.floor(i / size) + 1}`, indices });
    }
  } else {
    throw new AppError(`Unknown split mode: ${mode}`, 'INVALID_MODE');
  }

  const outputFiles = [];
  let totalOutputSize = 0;

  for (let i = 0; i < jobs.length; i++) {
    if (token?.cancelled) throw new AppError('Operation was cancelled.', 'CANCELLED');
    const job = jobs[i];
    onProgress?.(Math.round(((i + 0.5) / jobs.length) * 95), `Creating ${job.label}...`);

    const outPdf = await PDFDocument.create();
    const copied = await outPdf.copyPages(srcPdf, job.indices);
    copied.forEach((p) => outPdf.addPage(p));
    const outBytes = await outPdf.save();

    const outPath = getUniqueOutputPath(validDir, `${baseName}_${job.label}`, '.pdf');
    fs.writeFileSync(outPath, outBytes);
    const stat = fs.statSync(outPath);
    totalOutputSize += stat.size;
    outputFiles.push({
      path: outPath,
      name: path.basename(outPath),
      size: stat.size,
      pageCount: job.indices.length,
    });
  }

  return {
    outputPath: outputFiles[0]?.path || validDir,
    outputName: outputFiles.length === 1 ? outputFiles[0].name : `${outputFiles.length} PDF files`,
    outputSize: totalOutputSize,
    inputSize: info.size,
    outputFiles,
  };
}

module.exports = { splitPdf };
