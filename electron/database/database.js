const fs = require('fs');
const path = require('path');
const initSqlJs = require('sql.js');

let db = null;
let dbFilePath = null;

async function initDatabase(userDataPath) {
  if (db) return db;

  const SQL = await initSqlJs({
    locateFile: (file) => path.join(path.dirname(require.resolve('sql.js')), file),
  });

  dbFilePath = path.join(userDataPath, 'pdf-converter-pro.sqlite');
  if (fs.existsSync(dbFilePath)) {
    try {
      const buffer = fs.readFileSync(dbFilePath);
      db = new SQL.Database(buffer);
    } catch {
      db = new SQL.Database();
    }
  } else {
    db = new SQL.Database();
  }

  db.run(`
    CREATE TABLE IF NOT EXISTS conversion_history (
      id TEXT PRIMARY KEY,
      input_name TEXT NOT NULL,
      output_name TEXT NOT NULL,
      conversion_type TEXT NOT NULL,
      input_size INTEGER DEFAULT 0,
      output_size INTEGER DEFAULT 0,
      status TEXT NOT NULL,
      output_path TEXT,
      error_message TEXT,
      created_at TEXT NOT NULL
    );
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);

  saveDatabase();
  return db;
}

function saveDatabase() {
  if (!db || !dbFilePath) return;
  const data = db.export();
  const buffer = Buffer.from(data);
  const tmpPath = `${dbFilePath}.tmp`;
  fs.writeFileSync(tmpPath, buffer);
  fs.renameSync(tmpPath, dbFilePath);
}

function getDb() {
  if (!db) {
    throw new Error('Database has not been initialized.');
  }
  return db;
}

function runQuery(sql, params = []) {
  const database = getDb();
  database.run(sql, params);
  saveDatabase();
}

function queryAll(sql, params = []) {
  const database = getDb();
  const stmt = database.prepare(sql);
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

module.exports = {
  initDatabase,
  saveDatabase,
  getDb,
  runQuery,
  queryAll,
  queryGet,
};
