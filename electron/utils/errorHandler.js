/**
 * Maps internal and system errors to clear, user-friendly messages.
 */
function formatAppError(err, fallback = 'An unexpected error occurred while processing the file.') {
  if (!err) return fallback;

  const msg = typeof err === 'string' ? err : err.message || '';
  const code = err.code || '';

  if (err.userMessage) {
    return err.userMessage;
  }

  if (code === 'ENOENT') {
    return 'The selected file or output folder could not be found.';
  }
  if (code === 'EACCES' || code === 'EPERM') {
    return 'Permission denied. Please check that the file is not open in another program and that you have write access.';
  }
  if (code === 'ENOSPC') {
    return 'Insufficient disk space to save the output file.';
  }
  if (/password|encrypted|decrypt/i.test(msg)) {
    return 'Unable to process this file. The document is password protected or the password is incorrect.';
  }
  if (/corrupt|invalid pdf|no pdf header|failed to parse|xref|trailer/i.test(msg)) {
    return 'Unable to process this file. The document may be corrupted or not a valid PDF.';
  }
  if (/libreoffice/i.test(msg)) {
    return msg;
  }
  if (/cancelled|aborted/i.test(msg)) {
    return 'Operation was cancelled.';
  }

  return msg || fallback;
}

class AppError extends Error {
  constructor(userMessage, code = 'APP_ERROR', cause = null) {
    super(userMessage);
    this.name = 'AppError';
    this.userMessage = userMessage;
    this.code = code;
    this.cause = cause;
  }
}

module.exports = {
  formatAppError,
  AppError,
};
