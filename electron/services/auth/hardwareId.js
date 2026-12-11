const { execFile } = require('child_process');

let cachedSerial = null;

function normalizeSerial(raw) {
  return String(raw || '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '');
}

function runPowerShell(command) {
  return new Promise((resolve) => {
    execFile(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', command],
      { timeout: 5000, windowsHide: true },
      (err, stdout) => {
        if (err || !stdout) return resolve('');
        resolve(normalizeSerial(stdout));
      }
    );
  });
}

async function getHardDriveSerialNumber() {
  if (cachedSerial) return cachedSerial;

  if (process.platform !== 'win32') {
    return '';
  }

  const commands = [
    "(Get-CimInstance Win32_PhysicalMedia | Where-Object { $_.SerialNumber -and $_.SerialNumber.Trim() -ne '' } | Select-Object -First 1 -ExpandProperty SerialNumber)",
    "(Get-PhysicalDisk | Where-Object { $_.SerialNumber -and $_.SerialNumber.Trim() -ne '' } | Select-Object -First 1 -ExpandProperty SerialNumber)",
    "(Get-CimInstance Win32_DiskDrive | Where-Object { $_.SerialNumber -and $_.SerialNumber.Trim() -ne '' } | Select-Object -First 1 -ExpandProperty SerialNumber)",
  ];

  for (const cmd of commands) {
    const serial = await runPowerShell(cmd);
    if (serial) {
      cachedSerial = serial;
      return serial;
    }
  }

  return '';
}

module.exports = {
  getHardDriveSerialNumber,
  normalizeSerial,
};
