const { ipcMain, app } = require('electron');
const path = require('path');
const fs = require('fs');
const { queryAll, runQuery } = require('../database/database');
const { getHistory, deleteHistoryRecord, clearHistory } = require('../services/history/historyService');
const { formatAppError } = require('../utils/errorHandler');

function getDefaultSettings() {
  let defaultOutputDir = '';
  try {
    defaultOutputDir = path.join(app.getPath('documents'), 'PDF Converter Pro');
    if (!fs.existsSync(defaultOutputDir)) {
      fs.mkdirSync(defaultOutputDir, { recursive: true });
    }
  } catch {
    defaultOutputDir = app.getPath('downloads');
  }

  return {
    theme: 'system', // 'light' | 'dark' | 'system'
    defaultOutputDir,
    defaultImageFormat: 'png',
    defaultImageQuality: 90,
    defaultPageSize: 'A4',
    defaultOrientation: 'portrait',
    saveHistory: true,
    maxRecentFiles: 10,
  };
}

function loadSettings() {
  const defaults = getDefaultSettings();
  try {
    const rows = queryAll('SELECT key, value FROM settings');
    const stored = {};
    for (const row of rows) {
      try {
        stored[row.key] = JSON.parse(row.value);
      } catch {
        stored[row.key] = row.value;
      }
    }
    return { ...defaults, ...stored };
  } catch {
    return defaults;
  }
}

function saveSettings(partial) {
  const current = loadSettings();
  const updated = { ...current, ...partial };
  for (const [key, value] of Object.entries(updated)) {
    runQuery(
      'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
      [key, JSON.stringify(value)]
    );
  }
  return updated;
}

function registerSettingsHandlers() {
  ipcMain.handle('settings:get', async () => {
    return { ok: true, settings: loadSettings() };
  });

  ipcMain.handle('settings:update', async (_event, partial) => {
    try {
      const settings = saveSettings(partial || {});
      return { ok: true, settings };
    } catch (err) {
      return { ok: false, error: formatAppError(err) };
    }
  });

  ipcMain.handle('settings:appInfo', async () => {
    return {
      name: 'PDF Converter Pro',
      version: app.getVersion(),
      electron: process.versions.electron,
      node: process.versions.node,
      platform: process.platform,
    };
  });

  ipcMain.handle('history:list', async (_event, filters = {}) => {
    try {
      return { ok: true, items: getHistory(filters) };
    } catch (err) {
      return { ok: false, items: [], error: formatAppError(err) };
    }
  });

  ipcMain.handle('history:delete', async (_event, id) => {
    try {
      return { ok: true, ...deleteHistoryRecord(id) };
    } catch (err) {
      return { ok: false, error: formatAppError(err) };
    }
  });

  ipcMain.handle('history:clear', async () => {
    try {
      return { ok: true, ...clearHistory() };
    } catch (err) {
      return { ok: false, error: formatAppError(err) };
    }
  });
}

module.exports = {
  registerSettingsHandlers,
  loadSettings,
  saveSettings,
};
