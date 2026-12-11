const crypto = require('crypto');
const { runQuery, queryAll } = require('../../database/database');

function addHistoryRecord({
  id,
  inputName,
  outputName,
  conversionType,
  inputSize = 0,
  outputSize = 0,
  status = 'completed',
  outputPath = '',
  errorMessage = '',
}) {
  const recordId = id || crypto.randomUUID();
  const createdAt = new Date().toISOString();

  runQuery(
    `INSERT INTO conversion_history (
      id, input_name, output_name, conversion_type,
      input_size, output_size, status, output_path, error_message, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      recordId,
      String(inputName || 'Unknown'),
      String(outputName || ''),
      String(conversionType || 'unknown'),
      Number(inputSize) || 0,
      Number(outputSize) || 0,
      String(status),
      String(outputPath || ''),
      String(errorMessage || ''),
      createdAt,
    ]
  );

  return {
    id: recordId,
    input_name: inputName,
    output_name: outputName,
    conversion_type: conversionType,
    input_size: inputSize,
    output_size: outputSize,
    status,
    output_path: outputPath,
    error_message: errorMessage,
    created_at: createdAt,
  };
}

function getHistory({ search = '', type = '', limit = 100 } = {}) {
  const conditions = [];
  const params = [];

  if (search && search.trim()) {
    conditions.push('(input_name LIKE ? OR output_name LIKE ? OR conversion_type LIKE ?)');
    const term = `%${search.trim()}%`;
    params.push(term, term, term);
  }

  if (type && type !== 'all') {
    conditions.push('conversion_type = ?');
    params.push(type);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const safeLimit = Math.min(Math.max(Number(limit) || 100, 1), 500);

  return queryAll(
    `SELECT * FROM conversion_history ${whereClause} ORDER BY datetime(created_at) DESC LIMIT ?`,
    [...params, safeLimit]
  );
}

function deleteHistoryRecord(id) {
  runQuery('DELETE FROM conversion_history WHERE id = ?', [id]);
  return { deleted: true, id };
}

function clearHistory() {
  runQuery('DELETE FROM conversion_history');
  return { cleared: true };
}

module.exports = {
  addHistoryRecord,
  getHistory,
  deleteHistoryRecord,
  clearHistory,
};
