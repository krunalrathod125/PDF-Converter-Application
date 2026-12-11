export function formatBytes(bytes, decimals = 2) {
  const num = Number(bytes);
  if (!num || num <= 0) return '0 B';
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(num) / Math.log(k));
  return `${parseFloat((num / Math.pow(k, i)).toFixed(dm))} ${sizes[i]}`;
}

export function formatDate(isoString) {
  if (!isoString) return '';
  try {
    const date = new Date(isoString);
    return date.toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return isoString;
  }
}

export function getExtensionLabel(nameOrExt) {
  const str = String(nameOrExt || '');
  const idx = str.lastIndexOf('.');
  const ext = idx >= 0 ? str.slice(idx + 1) : str;
  return ext.toUpperCase() || 'FILE';
}
