const { loadEnv } = require('./utils/loadEnv');

loadEnv();

// Backend authorization server URL.
// Override at runtime/dev via PDF_AUTH_URL env var, or set your production HTTPS/LAN URL here before running `npm run dist:win`.
const AUTH_API_URL = (process.env.PDF_AUTH_URL || 'http://10.27.5.77:4000').replace(/\/+$/, '');
const AUTH_TIMEOUT_MS = 8000;

module.exports = {
  AUTH_API_URL,
  AUTH_TIMEOUT_MS,
};
