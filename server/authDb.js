const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const initSqlJs = require('sql.js');

let db = null;
let dbFilePath = null;

function normalizeSerial(serial) {
  return String(serial || '').trim().toUpperCase().replace(/\s+/g, '');
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password, storedHash) {
  const parts = String(storedHash || '').split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(String(password), salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

function saveDatabase() {
  if (!db || !dbFilePath) return;
  const dir = path.dirname(dbFilePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const data = db.export();
  const buffer = Buffer.from(data);
  const tmpPath = `${dbFilePath}.tmp`;
  fs.writeFileSync(tmpPath, buffer);
  fs.renameSync(tmpPath, dbFilePath);
}

function queryAll(sql, params = []) {
  if (!db) throw new Error('Auth database is not initialized.');
  const stmt = db.prepare(sql);
  stmt.bind(params);
  const rows = [];
  while (stmt.step()) {
    rows.push(stmt.getAsObject());
  }
  stmt.free();
  return rows;
}

function queryGet(sql, params = []) {
  const rows = queryAll(sql, params);
  return rows.length > 0 ? rows[0] : null;
}

function runQuery(sql, params = []) {
  if (!db) throw new Error('Auth database is not initialized.');
  db.run(sql, params);
  saveDatabase();
}

async function initAuthDb(customPath = null) {
  if (db) return db;

  const SQL = await initSqlJs({
    locateFile: (file) => path.join(path.dirname(require.resolve('sql.js')), file),
  });

  dbFilePath = customPath || process.env.AUTH_DB_PATH || path.join(__dirname, 'data', 'auth.sqlite');
  const dir = path.dirname(dbFilePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  if (fs.existsSync(dbFilePath)) {
    const buffer = fs.readFileSync(dbFilePath);
    db = new SQL.Database(buffer);
  } else {
    db = new SQL.Database();
  }

  db.run(`
    CREATE TABLE IF NOT EXISTS admins (
      id INTEGER PRIMARY KEY,
      username TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL,
      last_login_at TEXT
    );
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS authorized_devices (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_name TEXT NOT NULL,
      serial_number TEXT UNIQUE NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 1,
      notes TEXT DEFAULT '',
      last_seen_at TEXT,
      last_ip TEXT,
      app_version TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS auth_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      serial_number TEXT NOT NULL,
      hostname TEXT DEFAULT '',
      status TEXT NOT NULL,
      ip_address TEXT DEFAULT '',
      attempted_at TEXT NOT NULL
    );
  `);

  // Seed single admin profile if none exists
  const existingAdmin = queryGet('SELECT id FROM admins LIMIT 1');
  if (!existingAdmin) {
    const username = (process.env.ADMIN_USERNAME || 'admin').trim();
    const password = process.env.ADMIN_PASSWORD || 'admin123';
    const now = new Date().toISOString();
    db.run(
      'INSERT INTO admins (id, username, password_hash, created_at) VALUES (1, ?, ?, ?)',
      [username, hashPassword(password), now]
    );
    if (!process.env.ADMIN_PASSWORD) {
      console.warn('[AUTH] Seeded default admin profile (username: "admin", password: "admin123"). Please change this password in the Web Admin Dashboard.');
    }
  }

  saveDatabase();
  return db;
}

function verifyAdminCredentials(username, password) {
  const cleanUser = String(username || '').trim();
  const admin = queryGet('SELECT * FROM admins WHERE username = ?', [cleanUser]);
  if (!admin) return null;
  if (!verifyPassword(password, admin.password_hash)) return null;

  const now = new Date().toISOString();
  runQuery('UPDATE admins SET last_login_at = ? WHERE id = ?', [now, admin.id]);
  return { id: admin.id, username: admin.username, lastLoginAt: now };
}

function updateAdminPassword(adminId, currentPassword, newPassword) {
  const admin = queryGet('SELECT * FROM admins WHERE id = ?', [adminId]);
  if (!admin) return { ok: false, error: 'Admin profile not found.' };
  if (!verifyPassword(currentPassword, admin.password_hash)) {
    return { ok: false, error: 'Current password is incorrect.' };
  }
  if (!newPassword || String(newPassword).length < 6) {
    return { ok: false, error: 'New password must be at least 6 characters.' };
  }
  runQuery('UPDATE admins SET password_hash = ? WHERE id = ?', [hashPassword(newPassword), adminId]);
  return { ok: true };
}

function verifyDeviceAccess({ serialNumber, hostname = '', appVersion = '', ipAddress = '' }) {
  const normalized = normalizeSerial(serialNumber);
  const now = new Date().toISOString();

  if (!normalized) {
    runQuery(
      'INSERT INTO auth_logs (serial_number, hostname, status, ip_address, attempted_at) VALUES (?, ?, ?, ?, ?)',
      ['EMPTY', String(hostname).slice(0, 120), 'DENIED_NOT_FOUND', String(ipAddress).slice(0, 64), now]
    );
    return {
      authorized: false,
      code: 'NOT_REGISTERED',
      message: 'No hard drive serial number was provided by this device.',
    };
  }

  const device = queryGet('SELECT * FROM authorized_devices WHERE serial_number = ?', [normalized]);

  if (!device) {
    runQuery(
      'INSERT INTO auth_logs (serial_number, hostname, status, ip_address, attempted_at) VALUES (?, ?, ?, ?, ?)',
      [normalized, String(hostname).slice(0, 120), 'DENIED_NOT_FOUND', String(ipAddress).slice(0, 64), now]
    );
    return {
      authorized: false,
      code: 'NOT_REGISTERED',
      serialNumber: normalized,
      message: 'This device is not registered. Contact your administrator to authorize this serial number.',
    };
  }

  if (Number(device.is_active) !== 1) {
    runQuery(
      'INSERT INTO auth_logs (serial_number, hostname, status, ip_address, attempted_at) VALUES (?, ?, ?, ?, ?)',
      [normalized, String(hostname).slice(0, 120), 'DENIED_INACTIVE', String(ipAddress).slice(0, 64), now]
    );
    return {
      authorized: false,
      code: 'INACTIVE',
      serialNumber: normalized,
      userName: device.user_name,
      message: 'Access for this device has been disabled by the administrator.',
    };
  }

  runQuery(
    'UPDATE authorized_devices SET last_seen_at = ?, last_ip = ?, app_version = ?, updated_at = ? WHERE id = ?',
    [now, String(ipAddress).slice(0, 64), String(appVersion).slice(0, 32), now, device.id]
  );
  runQuery(
    'INSERT INTO auth_logs (serial_number, hostname, status, ip_address, attempted_at) VALUES (?, ?, ?, ?, ?)',
    [normalized, String(hostname).slice(0, 120), 'ALLOWED', String(ipAddress).slice(0, 64), now]
  );

  return {
    authorized: true,
    code: 'ALLOWED',
    serialNumber: normalized,
    userName: device.user_name,
    message: 'Device authorized.',
  };
}

function listDevices({ search = '', status = 'all' } = {}) {
  const conditions = [];
  const params = [];

  const q = String(search || '').trim().toLowerCase();
  if (q) {
    conditions.push('(LOWER(user_name) LIKE ? OR LOWER(serial_number) LIKE ? OR LOWER(notes) LIKE ?)');
    params.push(`%${q}%`, `%${q}%`, `%${q}%`);
  }

  if (status === 'active') {
    conditions.push('is_active = 1');
  } else if (status === 'inactive') {
    conditions.push('is_active = 0');
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  return queryAll(`SELECT * FROM authorized_devices ${whereClause} ORDER BY id DESC`, params);
}

function createDevice({ userName, serialNumber, isActive = true, notes = '' }) {
  const cleanName = String(userName || '').trim();
  const normalized = normalizeSerial(serialNumber);

  if (!cleanName) throw new Error('User / Device Name is required.');
  if (!normalized) throw new Error('Hard Drive Serial Number is required.');

  const existing = queryGet('SELECT id FROM authorized_devices WHERE serial_number = ?', [normalized]);
  if (existing) {
    throw new Error(`Serial number "${normalized}" is already registered.`);
  }

  const now = new Date().toISOString();
  runQuery(
    `INSERT INTO authorized_devices (user_name, serial_number, is_active, notes, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [cleanName, normalized, isActive ? 1 : 0, String(notes || '').trim(), now, now]
  );

  return queryGet('SELECT * FROM authorized_devices WHERE serial_number = ?', [normalized]);
}

function updateDevice(id, updates = {}) {
  const deviceId = Number(id);
  const existing = queryGet('SELECT * FROM authorized_devices WHERE id = ?', [deviceId]);
  if (!existing) throw new Error('Device not found.');

  const userName = updates.userName !== undefined ? String(updates.userName).trim() : existing.user_name;
  const serialNumber = updates.serialNumber !== undefined ? normalizeSerial(updates.serialNumber) : existing.serial_number;
  const isActive = updates.isActive !== undefined ? (updates.isActive ? 1 : 0) : existing.is_active;
  const notes = updates.notes !== undefined ? String(updates.notes).trim() : existing.notes;

  if (!userName) throw new Error('User / Device Name cannot be empty.');
  if (!serialNumber) throw new Error('Hard Drive Serial Number cannot be empty.');

  const duplicate = queryGet('SELECT id FROM authorized_devices WHERE serial_number = ? AND id != ?', [serialNumber, deviceId]);
  if (duplicate) {
    throw new Error(`Another device already uses serial number "${serialNumber}".`);
  }

  const now = new Date().toISOString();
  runQuery(
    `UPDATE authorized_devices
     SET user_name = ?, serial_number = ?, is_active = ?, notes = ?, updated_at = ?
     WHERE id = ?`,
    [userName, serialNumber, isActive, notes, now, deviceId]
  );

  return queryGet('SELECT * FROM authorized_devices WHERE id = ?', [deviceId]);
}

function deleteDevice(id) {
  const deviceId = Number(id);
  const existing = queryGet('SELECT id FROM authorized_devices WHERE id = ?', [deviceId]);
  if (!existing) throw new Error('Device not found.');
  runQuery('DELETE FROM authorized_devices WHERE id = ?', [deviceId]);
  return { deleted: true, id: deviceId };
}

function listAuthLogs(limit = 50) {
  const safeLimit = Math.min(Math.max(Number(limit) || 50, 1), 200);
  return queryAll(`SELECT * FROM auth_logs ORDER BY id DESC LIMIT ?`, [safeLimit]);
}

function getDashboardStats() {
  const totalRow = queryGet('SELECT COUNT(*) as count FROM authorized_devices');
  const activeRow = queryGet('SELECT COUNT(*) as count FROM authorized_devices WHERE is_active = 1');
  const inactiveRow = queryGet('SELECT COUNT(*) as count FROM authorized_devices WHERE is_active = 0');
  const deniedRow = queryGet("SELECT COUNT(*) as count FROM auth_logs WHERE status != 'ALLOWED'");

  return {
    totalDevices: Number(totalRow?.count || 0),
    activeDevices: Number(activeRow?.count || 0),
    inactiveDevices: Number(inactiveRow?.count || 0),
    deniedAttempts: Number(deniedRow?.count || 0),
  };
}

module.exports = {
  initAuthDb,
  normalizeSerial,
  verifyAdminCredentials,
  updateAdminPassword,
  verifyDeviceAccess,
  listDevices,
  createDevice,
  updateDevice,
  deleteDevice,
  listAuthLogs,
  getDashboardStats,
};
