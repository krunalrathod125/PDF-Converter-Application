const os = require('os');
const { app, ipcMain } = require('electron');
const { AUTH_API_URL, AUTH_TIMEOUT_MS } = require('../config');
const { getHardDriveSerialNumber } = require('../services/auth/hardwareId');

let authorizedState = false;

function isDeviceAuthorized() {
  return authorizedState === true;
}

async function verifyDeviceWithBackend() {
  const serialNumber = await getHardDriveSerialNumber();
  if (!serialNumber) {
    authorizedState = false;
    return {
      authorized: false,
      code: 'SERIAL_READ_FAILED',
      serialNumber: '',
      message: 'Unable to read this computer’s hard drive serial number.',
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), AUTH_TIMEOUT_MS);

  try {
    const response = await fetch(`${AUTH_API_URL}/api/auth/verify-device`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        serialNumber,
        hostname: os.hostname(),
        appVersion: app.getVersion(),
      }),
      signal: controller.signal,
    });

    const data = await response.json().catch(() => ({}));
    if (response.ok && data.authorized === true) {
      authorizedState = true;
      return {
        authorized: true,
        code: 'ALLOWED',
        serialNumber,
        userName: data.userName || '',
        message: data.message || 'Device authorized.',
      };
    }

    authorizedState = false;
    return {
      authorized: false,
      code: data.code || 'DENIED',
      serialNumber,
      message: data.message || 'Authentication failed. This device is not authorized.',
    };
  } catch (err) {
    authorizedState = false;
    const isTimeout = err && err.name === 'AbortError';
    return {
      authorized: false,
      code: 'SERVER_UNREACHABLE',
      serialNumber,
      message: isTimeout
        ? 'Authorization server timed out. Please check your connection and try again.'
        : 'Cannot reach the authorization server. Please check your connection and try again.',
    };
  } finally {
    clearTimeout(timer);
  }
}

function registerAuthHandlers() {
  ipcMain.handle('auth:verify', async () => {
    return verifyDeviceWithBackend();
  });

  ipcMain.handle('auth:quit', () => {
    app.quit();
  });
}

module.exports = {
  isDeviceAuthorized,
  verifyDeviceWithBackend,
  registerAuthHandlers,
};
