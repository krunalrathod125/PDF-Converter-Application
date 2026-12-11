const { app, BrowserWindow, Menu } = require('electron');
const path = require('path');
const { initDatabase } = require('./database/database');
const { registerFileHandlers } = require('./ipc/fileHandlers');
const { registerSettingsHandlers } = require('./ipc/settingsHandlers');
const { registerPdfHandlers } = require('./ipc/pdfHandlers');
const { registerAuthHandlers } = require('./ipc/authHandlers');
const { clearAllTempFiles } = require('./utils/fileManager');

let mainWindow = null;

function createWindow() {
  const iconPath = path.join(__dirname, '..', 'resources', 'icon.png');

  mainWindow = new BrowserWindow({
    width: 1320,
    height: 860,
    minWidth: 360,
    minHeight: 540,
    title: 'PDF Converter Pro',
    icon: iconPath,
    backgroundColor: '#F7F8FC',
    show: false,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      preload: path.join(__dirname, 'preload.js'),
    },
  });

  // Remove default application menu for a clean desktop app look
  Menu.setApplicationMenu(null);

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  // Prevent navigation to external URLs
  mainWindow.webContents.on('will-navigate', (event, url) => {
    const isDevLocal = url.startsWith('http://127.0.0.1:5173');
    const isLocalFile = url.startsWith('file://');
    if (!isDevLocal && !isLocalFile) {
      event.preventDefault();
    }
  });

  mainWindow.webContents.setWindowOpenHandler(() => {
    return { action: 'deny' };
  });

  const isDev = !app.isPackaged && process.env.NODE_ENV !== 'production';
  if (isDev) {
    mainWindow.loadURL('http://127.0.0.1:5173');
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(async () => {
  await initDatabase(app.getPath('userData'));

  const getMainWindow = () => mainWindow;
  registerAuthHandlers();
  registerFileHandlers(getMainWindow);
  registerSettingsHandlers();
  registerPdfHandlers(getMainWindow);

  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  clearAllTempFiles();
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
