const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');

const PORT = Number(process.env.PORT) || 8080;
const RELEASE_DIR = path.resolve(__dirname, '..', 'release');

const ALLOWED_FILES = {
  '/download/setup': 'PDF Converter Pro-1.0.0-Setup.exe',
  '/download/portable': 'PDF Converter Pro-1.0.0-Portable.exe',
};

const downloadLogs = [];

function getLanIps() {
  const nets = os.networkInterfaces();
  const ips = [];
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === 'IPv4' && !net.internal) {
        ips.push(net.address);
      }
    }
  }
  return ips;
}

function getClientIp(req) {
  const forwarded = req.headers['x-forwarded-for'];
  let ip = forwarded ? String(forwarded).split(',')[0].trim() : req.socket?.remoteAddress || 'unknown';
  if (ip.startsWith('::ffff:')) {
    ip = ip.slice(7);
  } else if (ip === '::1') {
    ip = '127.0.0.1';
  }
  return ip;
}

function formatBytes(bytes) {
  const mb = bytes / (1024 * 1024);
  return `${mb.toFixed(1)} MB`;
}

function getFileSize(fileName) {
  const full = path.join(RELEASE_DIR, fileName);
  if (!fs.existsSync(full)) return null;
  return fs.statSync(full).size;
}

const server = http.createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];
  const clientIp = getClientIp(req);
  const timestamp = new Date().toLocaleString();

  if (urlPath === '/') {
    console.log(`[${timestamp}] PAGE VISIT  | IP: ${clientIp}`);
    const setupSize = getFileSize(ALLOWED_FILES['/download/setup']);
    const portableSize = getFileSize(ALLOWED_FILES['/download/portable']);

    const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Download PDF Converter Pro</title>
  <style>
    * { box-sizing: border-box; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #F7F8FC; color: #172033; margin: 0; padding: 24px 16px; display: flex; justify-content: center; align-items: flex-start; min-height: 100vh; }
    .card { max-width: 520px; width: 100%; background: #fff; border: 1px solid #E7EAF0; border-radius: 20px; padding: clamp(20px, 5vw, 32px); box-shadow: 0 10px 30px rgba(23,32,51,0.06); }
    h1 { margin: 0 0 8px; font-size: clamp(20px, 4vw, 24px); color: #172033; }
    p { margin: 0 0 24px; color: #7B8496; font-size: 14px; line-height: 1.5; }
    .btn { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 8px; padding: 14px 18px; border-radius: 12px; text-decoration: none; font-weight: 600; font-size: 14px; margin-bottom: 12px; transition: opacity 0.15s; }
    .btn-primary { background: #635BFF; color: #fff; }
    .btn-secondary { background: #F7F8FC; color: #172033; border: 1px solid #E7EAF0; }
    .btn:hover { opacity: 0.9; }
    .size { font-size: 12px; opacity: 0.85; font-weight: 500; }
    .note { margin-top: 20px; font-size: 12px; color: #7B8496; line-height: 1.5; }
  </style>
</head>
<body>
  <div class="card">
    <h1>PDF Converter Pro v1.0.0</h1>
    <p>Offline-first Windows desktop PDF utility. Choose an edition below to download directly from this computer.</p>
    ${
      setupSize
        ? `<a class="btn btn-primary" href="/download/setup"><span>Download Windows Installer (.exe)</span><span class="size">${formatBytes(setupSize)}</span></a>`
        : `<p>Installer not found. Run <code>npm run dist:win</code> first.</p>`
    }
    ${
      portableSize
        ? `<a class="btn btn-secondary" href="/download/portable"><span>Download Portable Edition (.exe)</span><span class="size">${formatBytes(portableSize)}</span></a>`
        : ''
    }
    <div class="note">Your IP: <strong>${clientIp}</strong> &bull; If Windows SmartScreen appears, click <strong>More info</strong> &rarr; <strong>Run anyway</strong>.</div>
  </div>
</body>
</html>`;

    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(html);
    return;
  }

  if (ALLOWED_FILES[urlPath]) {
    const fileName = ALLOWED_FILES[urlPath];
    const filePath = path.join(RELEASE_DIR, fileName);

    if (!fs.existsSync(filePath)) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('File not found.');
      return;
    }

    console.log(`[${timestamp}] DOWNLOAD START | IP: ${clientIp} | File: ${fileName}`);
    const entry = {
      timestamp,
      ip: clientIp,
      file: fileName,
      status: 'started',
    };
    downloadLogs.unshift(entry);
    if (downloadLogs.length > 100) downloadLogs.pop();

    res.on('finish', () => {
      entry.status = 'completed';
      console.log(`[${new Date().toLocaleString()}] DOWNLOAD DONE  | IP: ${clientIp} | File: ${fileName}`);
    });

    const stat = fs.statSync(filePath);
    res.writeHead(200, {
      'Content-Type': 'application/octet-stream',
      'Content-Disposition': `attachment; filename="${fileName}"`,
      'Content-Length': stat.size,
    });
    fs.createReadStream(filePath).pipe(res);
    return;
  }

  if (urlPath === '/logs') {
    const rows = downloadLogs
      .map(
        (d) =>
          `<tr><td>${d.timestamp}</td><td><strong>${d.ip}</strong></td><td>${d.file}</td><td>${d.status}</td></tr>`
      )
      .join('');

    const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Download Logs - PDF Converter Pro</title>
  <style>
    * { box-sizing: border-box; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #F7F8FC; color: #172033; margin: 0; padding: clamp(16px, 4vw, 32px); }
    .wrap { max-width: 820px; margin: 0 auto; background: #fff; border: 1px solid #E7EAF0; border-radius: 16px; padding: clamp(16px, 4vw, 24px); }
    h1 { margin: 0 0 16px; font-size: clamp(18px, 3.5vw, 20px); }
    .table-wrap { width: 100%; overflow-x: auto; }
    table { width: 100%; min-width: 520px; border-collapse: collapse; font-size: 13px; }
    th, td { text-align: left; padding: 10px 12px; border-bottom: 1px solid #E7EAF0; white-space: nowrap; }
    th { color: #7B8496; font-weight: 600; }
  </style>
</head>
<body>
  <div class="wrap">
    <h1>Server Download Logs (${downloadLogs.length})</h1>
    <div class="table-wrap">
      <table>
        <thead><tr><th>Time</th><th>Downloader IP</th><th>File</th><th>Status</th></tr></thead>
        <tbody>${rows || '<tr><td colspan="4">No downloads yet.</td></tr>'}</tbody>
      </table>
    </div>
  </div>
</body>
</html>`;
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(html);
    return;
  }

  res.writeHead(404, { 'Content-Type': 'text/plain' });
  res.end('Not found');
});

function startServer(port) {
  server.once('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.log(`Port ${port} is already in use. Trying port ${port + 1}...`);
      startServer(port + 1);
    } else {
      console.error('Server error:', err.message);
      process.exit(1);
    }
  });

  server.listen(port, '0.0.0.0', () => {
    console.log(`PDF Converter Pro Download Server running!`);
    console.log(`  Local:   http://localhost:${port}`);
    for (const ip of getLanIps()) {
      console.log(`  Network: http://${ip}:${port}`);
    }
    console.log(`  Logs UI: http://localhost:${port}/logs`);
    console.log('');
  });
}

startServer(PORT);
