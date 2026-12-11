const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const { loadEnv } = require('../electron/utils/loadEnv');

loadEnv(path.resolve(__dirname, '..', '.env'));
const {
  initAuthDb,
  verifyAdminCredentials,
  updateAdminPassword,
  verifyDeviceAccess,
  listDevices,
  createDevice,
  updateDevice,
  deleteDevice,
  listAuthLogs,
  getDashboardStats,
} = require('./authDb');

const DEFAULT_PORT = Number(process.env.AUTH_PORT || process.env.PORT) || 4000;
const COOKIE_NAME = 'pdf_admin_session';
const SESSION_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

function getSessionSecret() {
  if (process.env.SESSION_SECRET) return process.env.SESSION_SECRET;
  const secretPath = path.join(__dirname, 'data', '.session_secret');
  try {
    if (fs.existsSync(secretPath)) {
      return fs.readFileSync(secretPath, 'utf8').trim();
    }
    const dir = path.dirname(secretPath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    const generated = crypto.randomBytes(32).toString('hex');
    fs.writeFileSync(secretPath, generated, 'utf8');
    return generated;
  } catch {
    return crypto.randomBytes(32).toString('hex');
  }
}

const SESSION_SECRET = getSessionSecret();

function signToken(payload) {
  const data = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(data).digest('base64url');
  return `${data}.${sig}`;
}

function verifyToken(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const [data, sig] = token.split('.');
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(data).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf8'));
    if (!parsed.exp || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

function parseCookies(req) {
  const header = req.headers.cookie || '';
  const cookies = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx > 0) {
      const k = part.slice(0, idx).trim();
      const v = part.slice(idx + 1).trim();
      cookies[k] = decodeURIComponent(v);
    }
  }
  return cookies;
}

function getClientIp(req) {
  const forwarded = req.headers['x-forwarded-for'];
  let ip = forwarded ? String(forwarded).split(',')[0].trim() : req.socket?.remoteAddress || 'unknown';
  if (ip.startsWith('::ffff:')) ip = ip.slice(7);
  else if (ip === '::1') ip = '127.0.0.1';
  return ip;
}

function readJsonBody(req, maxBytes = 64 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(new Error('Request body too large.'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (chunks.length === 0) return resolve({});
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(new Error('Invalid JSON payload.'));
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, statusCode, data, extraHeaders = {}) {
  const body = JSON.stringify(data);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...extraHeaders,
  });
  res.end(body);
}

function getAuthenticatedAdmin(req) {
  const cookies = parseCookies(req);
  const token = cookies[COOKIE_NAME];
  return verifyToken(token);
}

function getLanIps() {
  const nets = os.networkInterfaces();
  const ips = [];
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === 'IPv4' && !net.internal) ips.push(net.address);
    }
  }
  return ips;
}

function createAuthServer() {
  const dashboardPath = path.join(__dirname, 'adminDashboard.html');

  return http.createServer(async (req, res) => {
    const parsedUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    const pathname = parsedUrl.pathname;
    const method = req.method || 'GET';
    const clientIp = getClientIp(req);

    try {
      // Health check
      if (method === 'GET' && pathname === '/health') {
        return sendJson(res, 200, { ok: true });
      }

      // Web-only Admin Dashboard
      if (method === 'GET' && (pathname === '/' || pathname === '/admin')) {
        if (!fs.existsSync(dashboardPath)) {
          res.writeHead(404, { 'Content-Type': 'text/plain' });
          return res.end('Admin dashboard HTML not found.');
        }
        const html = fs.readFileSync(dashboardPath, 'utf8');
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        return res.end(html);
      }

      // Public Desktop App Device Verification
      if (method === 'POST' && pathname === '/api/auth/verify-device') {
        const body = await readJsonBody(req);
        const result = await verifyDeviceAccess({
          serialNumber: body.serialNumber,
          hostname: body.hostname,
          appVersion: body.appVersion,
          ipAddress: clientIp,
        });
        return sendJson(res, result.authorized ? 200 : 403, result);
      }

      // Admin Login
      if (method === 'POST' && pathname === '/api/admin/login') {
        const body = await readJsonBody(req);
        const admin = await verifyAdminCredentials(body.username, body.password);
        if (!admin) {
          return sendJson(res, 401, { error: 'Invalid username or password.' });
        }
        const token = signToken({
          id: admin.id,
          username: admin.username,
          exp: Date.now() + SESSION_TTL_MS,
        });
        const cookieFlags = `${COOKIE_NAME}=${encodeURIComponent(token)}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`;
        return sendJson(res, 200, { ok: true, admin }, { 'Set-Cookie': cookieFlags });
      }

      // Admin Logout
      if (method === 'POST' && pathname === '/api/admin/logout') {
        return sendJson(
          res,
          200,
          { ok: true },
          { 'Set-Cookie': `${COOKIE_NAME}=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0` }
        );
      }

      // All /api/admin/* routes below require a valid admin session
      if (pathname.startsWith('/api/admin/')) {
        const adminSession = getAuthenticatedAdmin(req);
        if (!adminSession) {
          return sendJson(res, 401, { error: 'Admin authentication required.' });
        }

        if (method === 'GET' && pathname === '/api/admin/me') {
          return sendJson(res, 200, {
            authenticated: true,
            admin: { id: adminSession.id, username: adminSession.username },
          });
        }

        if (method === 'POST' && pathname === '/api/admin/change-password') {
          const body = await readJsonBody(req);
          const result = await updateAdminPassword(adminSession.id, body.currentPassword, body.newPassword);
          return sendJson(res, result.ok ? 200 : 400, result);
        }

        if (method === 'GET' && pathname === '/api/admin/stats') {
          return sendJson(res, 200, await getDashboardStats());
        }

        if (method === 'GET' && pathname === '/api/admin/devices') {
          const search = parsedUrl.searchParams.get('search') || '';
          const status = parsedUrl.searchParams.get('status') || 'all';
          return sendJson(res, 200, { devices: await listDevices({ search, status }) });
        }

        if (method === 'POST' && pathname === '/api/admin/devices') {
          const body = await readJsonBody(req);
          const created = await createDevice({
            userName: body.userName,
            serialNumber: body.serialNumber,
            isActive: body.isActive !== false,
            notes: body.notes || '',
          });
          return sendJson(res, 201, { device: created });
        }

        const deviceMatch = pathname.match(/^\/api\/admin\/devices\/(\d+)$/);
        if (deviceMatch) {
          const deviceId = Number(deviceMatch[1]);
          if (method === 'PATCH') {
            const body = await readJsonBody(req);
            const updated = await updateDevice(deviceId, body);
            return sendJson(res, 200, { device: updated });
          }
          if (method === 'DELETE') {
            const deleted = await deleteDevice(deviceId);
            return sendJson(res, 200, deleted);
          }
        }

        if (method === 'GET' && pathname === '/api/admin/logs') {
          const limit = parsedUrl.searchParams.get('limit') || 50;
          return sendJson(res, 200, { logs: await listAuthLogs(limit) });
        }
      }

      return sendJson(res, 404, { error: 'Not found.' });
    } catch (err) {
      return sendJson(res, 400, { error: err.message || 'Bad request.' });
    }
  });
}

async function startAuthServer(port = DEFAULT_PORT, pgConfig = {}) {
  await initAuthDb(pgConfig);
  const server = createAuthServer();
  await new Promise((resolve) => server.listen(port, '0.0.0.0', resolve));
  return server;
}

if (require.main === module) {
  startAuthServer(DEFAULT_PORT)
    .then(() => {
      console.log('');
      console.log('======================================================');
      console.log(' PDF Converter Pro - Auth Server & Web Admin Dashboard');
      console.log('======================================================');
      console.log(` Web Admin (Local):  http://127.0.0.1:${DEFAULT_PORT}/admin`);
      for (const ip of getLanIps()) {
        console.log(` Web Admin (LAN):    http://${ip}:${DEFAULT_PORT}/admin`);
      }
      console.log(` Verify Endpoint:    POST http://127.0.0.1:${DEFAULT_PORT}/api/auth/verify-device`);
      console.log('======================================================');
      console.log('');
    })
    .catch((err) => {
      console.error('Failed to start auth server:', err);
      process.exit(1);
    });
}

module.exports = {
  createAuthServer,
  startAuthServer,
};
