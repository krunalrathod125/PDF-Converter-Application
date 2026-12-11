const crypto = require('crypto');
const { Pool } = require('pg');

let pool = null;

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

function getPoolConfig(overrides = {}) {
  if (overrides.connectionString || process.env.DATABASE_URL) {
    return {
      connectionString: overrides.connectionString || process.env.DATABASE_URL,
      ssl: process.env.PGSSL === 'true' ? { rejectUnauthorized: false } : false,
    };
  }

  return {
    host: overrides.host || process.env.PGHOST || '127.0.0.1',
    port: Number(overrides.port || process.env.PGPORT || 5432),
    user: overrides.user || process.env.PGUSER || 'postgres',
    password: overrides.password !== undefined ? overrides.password : (process.env.PGPASSWORD || 'postgres'),
    database: overrides.database || process.env.PGDATABASE || 'pdf_converter_auth',
    ssl: process.env.PGSSL === 'true' ? { rejectUnauthorized: false } : false,
  };
}

async function ensureDatabaseExists(cfg) {
  if (cfg.connectionString || !cfg.database) return;

  const adminPool = new Pool({
    host: cfg.host,
    port: cfg.port,
    user: cfg.user,
    password: cfg.password,
    database: 'postgres',
    ssl: cfg.ssl,
  });

  try {
    const check = await adminPool.query('SELECT 1 FROM pg_database WHERE datname = $1', [cfg.database]);
    if (check.rowCount === 0) {
      const safeName = cfg.database.replace(/"/g, '""');
      await adminPool.query(`CREATE DATABASE "${safeName}"`);
      console.log(`[AUTH] Created PostgreSQL database "${cfg.database}".`);
    }
  } finally {
    await adminPool.end();
  }
}

function getPool() {
  if (!pool) {
    throw new Error('PostgreSQL auth pool is not initialized.');
  }
  return pool;
}

async function initAuthDb(overrides = {}) {
  if (pool) return pool;

  const cfg = getPoolConfig(overrides);
  await ensureDatabaseExists(cfg);

  pool = new Pool(cfg);
  await pool.query('SELECT 1');

  await pool.query(`
    CREATE TABLE IF NOT EXISTS admins (
      id INTEGER PRIMARY KEY,
      username TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      last_login_at TIMESTAMPTZ
    );
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS authorized_devices (
      id SERIAL PRIMARY KEY,
      user_name TEXT NOT NULL,
      serial_number TEXT UNIQUE NOT NULL,
      is_active BOOLEAN NOT NULL DEFAULT TRUE,
      notes TEXT DEFAULT '',
      last_seen_at TIMESTAMPTZ,
      last_ip TEXT,
      app_version TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS auth_logs (
      id SERIAL PRIMARY KEY,
      serial_number TEXT NOT NULL,
      hostname TEXT DEFAULT '',
      status TEXT NOT NULL,
      ip_address TEXT DEFAULT '',
      attempted_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  const existingAdmin = await pool.query('SELECT id FROM admins LIMIT 1');
  if (existingAdmin.rowCount === 0) {
    const username = (process.env.ADMIN_USERNAME || 'admin').trim();
    const password = process.env.ADMIN_PASSWORD || 'admin123';
    await pool.query(
      'INSERT INTO admins (id, username, password_hash) VALUES (1, $1, $2) ON CONFLICT (id) DO NOTHING',
      [username, hashPassword(password)]
    );
    if (!process.env.ADMIN_PASSWORD) {
      console.warn('[AUTH] Seeded default admin profile (username: "admin", password: "admin123"). Please change this password in the Web Admin Dashboard.');
    }
  }

  return pool;
}

async function closeAuthDb() {
  if (pool) {
    await pool.end();
    pool = null;
  }
}

async function verifyAdminCredentials(username, password) {
  const db = getPool();
  const cleanUser = String(username || '').trim();
  const res = await db.query('SELECT * FROM admins WHERE username = $1', [cleanUser]);
  const admin = res.rows[0];
  if (!admin) return null;
  if (!verifyPassword(password, admin.password_hash)) return null;

  const now = new Date().toISOString();
  await db.query('UPDATE admins SET last_login_at = $1 WHERE id = $2', [now, admin.id]);
  return { id: admin.id, username: admin.username, lastLoginAt: now };
}

async function updateAdminPassword(adminId, currentPassword, newPassword) {
  const db = getPool();
  const res = await db.query('SELECT * FROM admins WHERE id = $1', [adminId]);
  const admin = res.rows[0];
  if (!admin) return { ok: false, error: 'Admin profile not found.' };
  if (!verifyPassword(currentPassword, admin.password_hash)) {
    return { ok: false, error: 'Current password is incorrect.' };
  }
  if (!newPassword || String(newPassword).length < 6) {
    return { ok: false, error: 'New password must be at least 6 characters.' };
  }
  await db.query('UPDATE admins SET password_hash = $1 WHERE id = $2', [hashPassword(newPassword), adminId]);
  return { ok: true };
}

async function verifyDeviceAccess({ serialNumber, hostname = '', appVersion = '', ipAddress = '' }) {
  const db = getPool();
  const normalized = normalizeSerial(serialNumber);
  const safeHost = String(hostname).slice(0, 120);
  const safeIp = String(ipAddress).slice(0, 64);

  if (!normalized) {
    await db.query(
      'INSERT INTO auth_logs (serial_number, hostname, status, ip_address) VALUES ($1, $2, $3, $4)',
      ['EMPTY', safeHost, 'DENIED_NOT_FOUND', safeIp]
    );
    return {
      authorized: false,
      code: 'NOT_REGISTERED',
      message: 'No hard drive serial number was provided by this device.',
    };
  }

  const res = await db.query('SELECT * FROM authorized_devices WHERE serial_number = $1', [normalized]);
  const device = res.rows[0];

  if (!device) {
    await db.query(
      'INSERT INTO auth_logs (serial_number, hostname, status, ip_address) VALUES ($1, $2, $3, $4)',
      [normalized, safeHost, 'DENIED_NOT_FOUND', safeIp]
    );
    return {
      authorized: false,
      code: 'NOT_REGISTERED',
      serialNumber: normalized,
      message: 'This device is not registered. Contact your administrator to authorize this serial number.',
    };
  }

  if (!device.is_active) {
    await db.query(
      'INSERT INTO auth_logs (serial_number, hostname, status, ip_address) VALUES ($1, $2, $3, $4)',
      [normalized, safeHost, 'DENIED_INACTIVE', safeIp]
    );
    return {
      authorized: false,
      code: 'INACTIVE',
      serialNumber: normalized,
      userName: device.user_name,
      message: 'Access for this device has been disabled by the administrator.',
    };
  }

  await db.query(
    'UPDATE authorized_devices SET last_seen_at = NOW(), last_ip = $1, app_version = $2, updated_at = NOW() WHERE id = $3',
    [safeIp, String(appVersion).slice(0, 32), device.id]
  );
  await db.query(
    'INSERT INTO auth_logs (serial_number, hostname, status, ip_address) VALUES ($1, $2, $3, $4)',
    [normalized, safeHost, 'ALLOWED', safeIp]
  );

  return {
    authorized: true,
    code: 'ALLOWED',
    serialNumber: normalized,
    userName: device.user_name,
    message: 'Device authorized.',
  };
}

async function listDevices({ search = '', status = 'all' } = {}) {
  const db = getPool();
  const conditions = [];
  const params = [];

  const q = String(search || '').trim();
  if (q) {
    params.push(`%${q}%`);
    const idx = params.length;
    conditions.push(`(user_name ILIKE $${idx} OR serial_number ILIKE $${idx} OR notes ILIKE $${idx})`);
  }

  if (status === 'active') {
    conditions.push('is_active = TRUE');
  } else if (status === 'inactive') {
    conditions.push('is_active = FALSE');
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const res = await db.query(`SELECT * FROM authorized_devices ${whereClause} ORDER BY id DESC`, params);
  return res.rows;
}

async function createDevice({ userName, serialNumber, isActive = true, notes = '' }) {
  const db = getPool();
  const cleanName = String(userName || '').trim();
  const normalized = normalizeSerial(serialNumber);

  if (!cleanName) throw new Error('User / Device Name is required.');
  if (!normalized) throw new Error('Hard Drive Serial Number is required.');

  const existing = await db.query('SELECT id FROM authorized_devices WHERE serial_number = $1', [normalized]);
  if (existing.rowCount > 0) {
    throw new Error(`Serial number "${normalized}" is already registered.`);
  }

  const res = await db.query(
    `INSERT INTO authorized_devices (user_name, serial_number, is_active, notes)
     VALUES ($1, $2, $3, $4)
     RETURNING *`,
    [cleanName, normalized, Boolean(isActive), String(notes || '').trim()]
  );

  return res.rows[0];
}

async function updateDevice(id, updates = {}) {
  const db = getPool();
  const deviceId = Number(id);
  const existingRes = await db.query('SELECT * FROM authorized_devices WHERE id = $1', [deviceId]);
  const existing = existingRes.rows[0];
  if (!existing) throw new Error('Device not found.');

  const userName = updates.userName !== undefined ? String(updates.userName).trim() : existing.user_name;
  const serialNumber = updates.serialNumber !== undefined ? normalizeSerial(updates.serialNumber) : existing.serial_number;
  const isActive = updates.isActive !== undefined ? Boolean(updates.isActive) : existing.is_active;
  const notes = updates.notes !== undefined ? String(updates.notes).trim() : existing.notes;

  if (!userName) throw new Error('User / Device Name cannot be empty.');
  if (!serialNumber) throw new Error('Hard Drive Serial Number cannot be empty.');

  const duplicate = await db.query(
    'SELECT id FROM authorized_devices WHERE serial_number = $1 AND id != $2',
    [serialNumber, deviceId]
  );
  if (duplicate.rowCount > 0) {
    throw new Error(`Another device already uses serial number "${serialNumber}".`);
  }

  const res = await db.query(
    `UPDATE authorized_devices
     SET user_name = $1, serial_number = $2, is_active = $3, notes = $4, updated_at = NOW()
     WHERE id = $5
     RETURNING *`,
    [userName, serialNumber, isActive, notes, deviceId]
  );

  return res.rows[0];
}

async function deleteDevice(id) {
  const db = getPool();
  const deviceId = Number(id);
  const res = await db.query('DELETE FROM authorized_devices WHERE id = $1 RETURNING id', [deviceId]);
  if (res.rowCount === 0) throw new Error('Device not found.');
  return { deleted: true, id: deviceId };
}

async function listAuthLogs(limit = 50) {
  const db = getPool();
  const safeLimit = Math.min(Math.max(Number(limit) || 50, 1), 200);
  const res = await db.query('SELECT * FROM auth_logs ORDER BY id DESC LIMIT $1', [safeLimit]);
  return res.rows;
}

async function getDashboardStats() {
  const db = getPool();
  const res = await db.query(`
    SELECT
      (SELECT COUNT(*)::int FROM authorized_devices) AS total_devices,
      (SELECT COUNT(*)::int FROM authorized_devices WHERE is_active = TRUE) AS active_devices,
      (SELECT COUNT(*)::int FROM authorized_devices WHERE is_active = FALSE) AS inactive_devices,
      (SELECT COUNT(*)::int FROM auth_logs WHERE status != 'ALLOWED') AS denied_attempts
  `);
  const row = res.rows[0] || {};
  return {
    totalDevices: Number(row.total_devices || 0),
    activeDevices: Number(row.active_devices || 0),
    inactiveDevices: Number(row.inactive_devices || 0),
    deniedAttempts: Number(row.denied_attempts || 0),
  };
}

module.exports = {
  initAuthDb,
  closeAuthDb,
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
