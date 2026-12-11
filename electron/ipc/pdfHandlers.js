const { ipcMain } = require('electron');
const crypto = require('crypto');
const { execFile } = require('child_process');
const fs = require('fs');
const path = require('path');
const { formatAppError } = require('../utils/errorHandler');
const { addHistoryRecord } = require('../services/history/historyService');
const { loadSettings } = require('./settingsHandlers');
const { isDeviceAuthorized } = require('./authHandlers');

const { imageToPdf } = require('../services/pdf/imageToPdf');
const { mergePdf } = require('../services/pdf/mergePdf');
const { splitPdf } = require('../services/pdf/splitPdf');
const { rotatePdf } = require('../services/pdf/rotatePdf');
const { saveRenderedPdfImages } = require('../services/pdf/pdfToImage');
const { compressPdf } = require('../services/pdf/compressPdf');
const { watermarkPdf } = require('../services/pdf/watermarkPdf');
const { addPageNumbers } = require('../services/pdf/pageNumbers');
const { editPdfPages } = require('../services/pdf/deletePages');
const { protectPdf } = require('../services/pdf/protectPdf');
const { wordToPdf } = require('../services/office/wordToPdf');
const { excelToPdf } = require('../services/office/excelToPdf');
const { pptToPdf } = require('../services/office/pptToPdf');
const { pdfToWord } = require('../services/office/pdfToWord');

const activeJobs = new Map();

// Simple controlled concurrency queue (max 2 concurrent jobs)
const MAX_CONCURRENT = 2;
let runningCount = 0;
const pendingQueue = [];

function runWithQueue(fn) {
  return new Promise((resolve, reject) => {
    const task = async () => {
      runningCount += 1;
      try {
        resolve(await fn());
      } catch (err) {
        reject(err);
      } finally {
        runningCount -= 1;
        if (pendingQueue.length > 0) {
          const next = pendingQueue.shift();
          next();
        }
      }
    };

    if (runningCount < MAX_CONCURRENT) {
      task();
    } else {
      pendingQueue.push(task);
    }
  });
}

function findExecutable(names, commonPaths = []) {
  for (const p of commonPaths) {
    if (fs.existsSync(p)) return Promise.resolve(p);
  }
  return new Promise((resolve) => {
    const cmd = process.platform === 'win32' ? 'where' : 'which';
    let idx = 0;
    const tryNext = () => {
      if (idx >= names.length) return resolve(null);
      const name = names[idx++];
      execFile(cmd, [name], { timeout: 3000 }, (err, stdout) => {
        if (!err && stdout && stdout.trim()) {
          const firstLine = stdout.trim().split(/\r?\n/)[0];
          if (fs.existsSync(firstLine)) return resolve(firstLine);
        }
        tryNext();
      });
    };
    tryNext();
  });
}

async function detectLibreOffice() {
  const winPaths = [
    'C:\\Program Files\\LibreOffice\\program\\soffice.exe',
    'C:\\Program Files (x86)\\LibreOffice\\program\\soffice.exe',
  ];
  return findExecutable(['soffice', 'libreoffice'], winPaths);
}

async function detectGhostscript() {
  const winPaths = [];
  for (const base of ['C:\\Program Files\\gs', 'C:\\Program Files (x86)\\gs']) {
    if (fs.existsSync(base)) {
      try {
        const dirs = fs.readdirSync(base).sort().reverse();
        for (const d of dirs) {
          winPaths.push(path.join(base, d, 'bin', 'gswin64c.exe'));
          winPaths.push(path.join(base, d, 'bin', 'gswin32c.exe'));
        }
      } catch {
        // ignore
      }
    }
  }
  return findExecutable(['gswin64c', 'gswin32c', 'gs'], winPaths);
}

const JOB_LABELS = {
  'image-to-pdf': 'Image to PDF',
  'pdf-to-image': 'PDF to Image',
  'word-to-pdf': 'Word to PDF',
  'excel-to-pdf': 'Excel to PDF',
  'powerpoint-to-pdf': 'PowerPoint to PDF',
  'pdf-to-word': 'PDF to Word',
  'merge-pdf': 'Merge PDF',
  'split-pdf': 'Split PDF',
  'compress-pdf': 'Compress PDF',
  'rotate-pdf': 'Rotate PDF',
  'watermark-pdf': 'Watermark PDF',
  'page-numbers': 'Page Numbers',
  'protect-pdf': 'Protect / Unlock PDF',
  'edit-pages': 'Edit Pages',
};

function recordHistorySafe(entry) {
  try {
    const settings = loadSettings();
    if (settings.saveHistory !== false) {
      addHistoryRecord(entry);
    }
  } catch {
    // ignore history logging errors
  }
}

function registerPdfHandlers(getMainWindow) {
  ipcMain.handle('pdf:capabilities', async () => {
    const [libreOfficePath, ghostscriptPath] = await Promise.all([
      detectLibreOffice(),
      detectGhostscript(),
    ]);
    return {
      libreOffice: { available: Boolean(libreOfficePath), path: libreOfficePath },
      ghostscript: { available: Boolean(ghostscriptPath), path: ghostscriptPath },
    };
  });

  ipcMain.handle('pdf:cancelJob', async (_event, jobId) => {
    const job = activeJobs.get(jobId);
    if (job) {
      job.cancelled = true;
      if (typeof job.abort === 'function') job.abort();
      return { ok: true, cancelled: true };
    }
    return { ok: false, cancelled: false };
  });

  ipcMain.handle('pdf:saveRenderedImages', async (_event, payload) => {
    if (!isDeviceAuthorized()) {
      return { ok: false, error: 'Unauthorized device. Please restart and verify your license.' };
    }
    try {
      const result = await saveRenderedPdfImages(payload);
      recordHistorySafe({
        inputName: payload.baseName || 'Document.pdf',
        outputName: result.outputName,
        conversionType: 'PDF to Image',
        inputSize: payload.inputSize || 0,
        outputSize: result.outputSize || 0,
        status: 'completed',
        outputPath: result.outputPath,
      });
      return { ok: true, ...result };
    } catch (err) {
      return { ok: false, error: formatAppError(err) };
    }
  });

  ipcMain.handle('pdf:runJob', async (_event, { jobType, payload = {} }) => {
    if (!isDeviceAuthorized()) {
      return { ok: false, error: 'Unauthorized device. Please restart and verify your license.' };
    }
    const jobId = payload.jobId || crypto.randomUUID();
    const token = { cancelled: false, abort: null };
    activeJobs.set(jobId, token);

    const sendProgress = (status, progress = null, message = '') => {
      const win = getMainWindow();
      if (win && !win.isDestroyed()) {
        win.webContents.send('job:progress', { jobId, jobType, status, progress, message });
      }
    };

    try {
      const result = await runWithQueue(async () => {
        if (token.cancelled) throw new Error('Operation was cancelled.');
        sendProgress('processing', null, 'Your PDF is being processed...');
        const onProgress = (pct, msg) => sendProgress('processing', pct, msg);

        switch (jobType) {
          case 'image-to-pdf':
            return imageToPdf({ ...payload, onProgress, token });
          case 'merge-pdf':
            return mergePdf({ ...payload, onProgress, token });
          case 'split-pdf':
            return splitPdf({ ...payload, onProgress, token });
          case 'rotate-pdf':
            return rotatePdf({ ...payload, onProgress, token });
          case 'compress-pdf': {
            const ghostscriptPath = await detectGhostscript();
            return compressPdf({ ...payload, ghostscriptPath, onProgress, token });
          }
          case 'watermark-pdf':
            return watermarkPdf({ ...payload, onProgress, token });
          case 'page-numbers':
            return addPageNumbers({ ...payload, onProgress, token });
          case 'edit-pages':
            return editPdfPages({ ...payload, onProgress, token });
          case 'protect-pdf':
            return protectPdf({ ...payload, onProgress, token });
          case 'word-to-pdf': {
            const libreOfficePath = await detectLibreOffice();
            return wordToPdf({ ...payload, libreOfficePath, onProgress, token });
          }
          case 'excel-to-pdf': {
            const libreOfficePath = await detectLibreOffice();
            return excelToPdf({ ...payload, libreOfficePath, onProgress, token });
          }
          case 'powerpoint-to-pdf': {
            const libreOfficePath = await detectLibreOffice();
            return pptToPdf({ ...payload, libreOfficePath, onProgress, token });
          }
          case 'pdf-to-word':
            return pdfToWord({ ...payload, onProgress, token });
          default:
            throw new Error(`Unsupported job type: ${jobType}`);
        }
      });

      if (!result.notReduced) {
        recordHistorySafe({
          id: jobId,
          inputName: payload.outputPath ? path.basename(payload.outputPath) : JOB_LABELS[jobType] || jobType,
          outputName: result.outputName || '',
          conversionType: JOB_LABELS[jobType] || jobType,
          inputSize: result.inputSize || 0,
          outputSize: result.outputSize || 0,
          status: 'completed',
          outputPath: result.outputPath || '',
        });
      }

      sendProgress('completed', 100, result.message || 'Conversion completed successfully.');
      return { ok: true, jobId, ...result };
    } catch (err) {
      const message = formatAppError(err);
      const status = token.cancelled ? 'cancelled' : 'failed';
      sendProgress(status, null, message);

      recordHistorySafe({
        id: jobId,
        inputName: payload.outputPath ? path.basename(payload.outputPath) : JOB_LABELS[jobType] || jobType,
        outputName: '',
        conversionType: JOB_LABELS[jobType] || jobType,
        inputSize: 0,
        outputSize: 0,
        status,
        outputPath: '',
        errorMessage: message,
      });

      return { ok: false, jobId, cancelled: token.cancelled, error: message };
    } finally {
      activeJobs.delete(jobId);
    }
  });
}

module.exports = {
  registerPdfHandlers,
  detectLibreOffice,
  detectGhostscript,
  activeJobs,
};
