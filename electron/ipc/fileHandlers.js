const fs = require('fs');
const path = require('path');
const { ipcMain, dialog, shell } = require('electron');
const { registerFile, resolveRegisteredFile, unregisterFile, clearAllTempFiles } = require('../utils/fileManager');
const { validateOutputDirectory, isSafePath } = require('../utils/fileValidation');
const { formatAppError } = require('../utils/errorHandler');
const { isDeviceAuthorized } = require('./authHandlers');

function registerFileHandlers(getMainWindow) {
  ipcMain.handle('files:select', async (_event, options = {}) => {
    if (!isDeviceAuthorized()) {
      return { canceled: true, files: [], errors: [{ file: '', error: 'Unauthorized device.' }] };
    }
    try {
      const win = getMainWindow();
      const filters = Array.isArray(options.filters) && options.filters.length > 0
        ? options.filters
        : [{ name: 'All Supported Files', extensions: ['pdf', 'png', 'jpg', 'jpeg', 'webp', 'docx', 'doc', 'xlsx', 'xls', 'pptx', 'ppt'] }];

      const result = await dialog.showOpenDialog(win, {
        title: options.title || 'Select Files',
        properties: options.multiple ? ['openFile', 'multiSelections'] : ['openFile'],
        filters,
      });

      if (result.canceled || !result.filePaths.length) {
        return { canceled: true, files: [] };
      }

      const files = [];
      const errors = [];
      for (const filePath of result.filePaths) {
        try {
          files.push(registerFile(filePath, options.allowedCategory || null));
        } catch (err) {
          errors.push({ file: path.basename(filePath), error: formatAppError(err) });
        }
      }

      return { canceled: false, files, errors };
    } catch (err) {
      return { canceled: false, files: [], errors: [{ file: '', error: formatAppError(err) }] };
    }
  });

  ipcMain.handle('files:registerDropped', async (_event, { filePaths = [], allowedCategory = null } = {}) => {
    if (!isDeviceAuthorized()) {
      return { files: [], errors: [{ file: '', error: 'Unauthorized device.' }] };
    }
    const files = [];
    const errors = [];
    for (const filePath of filePaths) {
      try {
        files.push(registerFile(filePath, allowedCategory));
      } catch (err) {
        errors.push({ file: path.basename(String(filePath || '')), error: formatAppError(err) });
      }
    }
    return { files, errors };
  });

  ipcMain.handle('files:unregister', async (_event, fileId) => {
    unregisterFile(fileId);
    return { ok: true };
  });

  ipcMain.handle('files:selectFolder', async (_event, options = {}) => {
    try {
      const win = getMainWindow();
      const result = await dialog.showOpenDialog(win, {
        title: options.title || 'Select Output Folder',
        properties: ['openDirectory', 'createDirectory'],
      });
      if (result.canceled || !result.filePaths.length) {
        return { canceled: true, folderPath: null };
      }
      const validDir = validateOutputDirectory(result.filePaths[0]);
      return { canceled: false, folderPath: validDir };
    } catch (err) {
      return { canceled: false, folderPath: null, error: formatAppError(err) };
    }
  });

  ipcMain.handle('files:selectSavePath', async (_event, options = {}) => {
    try {
      const win = getMainWindow();
      const result = await dialog.showSaveDialog(win, {
        title: options.title || 'Save Output File',
        defaultPath: options.defaultPath || 'output.pdf',
        filters: options.filters || [{ name: 'PDF Document', extensions: ['pdf'] }],
      });
      if (result.canceled || !result.filePath) {
        return { canceled: true, filePath: null };
      }
      return { canceled: false, filePath: result.filePath };
    } catch (err) {
      return { canceled: false, filePath: null, error: formatAppError(err) };
    }
  });

  ipcMain.handle('files:readPdfBytes', async (_event, fileIdOrPath) => {
    try {
      const info = resolveRegisteredFile(fileIdOrPath, 'pdf');
      const buffer = fs.readFileSync(info.path);
      return { ok: true, data: new Uint8Array(buffer), name: info.name, size: info.size };
    } catch (err) {
      return { ok: false, error: formatAppError(err) };
    }
  });

  ipcMain.handle('files:readImagePreview', async (_event, fileIdOrPath) => {
    try {
      const info = resolveRegisteredFile(fileIdOrPath, 'image');
      const buffer = fs.readFileSync(info.path);
      const mimeMap = {
        '.png': 'image/png',
        '.jpg': 'image/jpeg',
        '.jpeg': 'image/jpeg',
        '.webp': 'image/webp',
      };
      const mime = mimeMap[info.ext] || 'image/png';
      return { ok: true, dataUrl: `data:${mime};base64,${buffer.toString('base64')}` };
    } catch (err) {
      return { ok: false, error: formatAppError(err) };
    }
  });

  ipcMain.handle('files:openPath', async (_event, targetPath) => {
    try {
      if (!isSafePath(targetPath) || !fs.existsSync(targetPath)) {
        return { ok: false, error: 'File or folder does not exist.' };
      }
      const errMsg = await shell.openPath(targetPath);
      if (errMsg) return { ok: false, error: errMsg };
      return { ok: true };
    } catch (err) {
      return { ok: false, error: formatAppError(err) };
    }
  });

  ipcMain.handle('files:showInFolder', async (_event, targetPath) => {
    try {
      if (!isSafePath(targetPath) || !fs.existsSync(targetPath)) {
        return { ok: false, error: 'File does not exist.' };
      }
      shell.showItemInFolder(targetPath);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: formatAppError(err) };
    }
  });

  ipcMain.handle('files:clearTemp', async () => {
    const freedBytes = clearAllTempFiles();
    return { ok: true, freedBytes };
  });
}

module.exports = { registerFileHandlers };
