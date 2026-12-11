import React from 'react';
import { CheckCircle2, FolderOpen, ExternalLink, RotateCcw } from 'lucide-react';
import { formatBytes } from '../../utils/formatters';

export default function ConversionResult({
  result,
  onReset,
  extraInfo = null,
}) {
  if (!result) return null;

  const outputFiles = Array.isArray(result.outputFiles)
    ? result.outputFiles
    : result.outputPath
    ? [{ path: result.outputPath, name: result.outputName, size: result.outputSize }]
    : [];

  const handleOpenFile = (filePath) => {
    window.electronAPI?.openPath?.(filePath);
  };

  const handleShowFolder = (filePath) => {
    window.electronAPI?.showInFolder?.(filePath);
  };

  return (
    <div className="rounded-2xl border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/70 dark:bg-emerald-950/30 p-6">
      <div className="flex items-start gap-4">
        <div className="w-11 h-11 rounded-2xl bg-[#16A36A] text-white flex items-center justify-center shrink-0 shadow-sm">
          <CheckCircle2 className="w-6 h-6" />
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="text-lg font-semibold text-[var(--color-text)]">
            {result.message || 'Conversion completed successfully.'}
          </h3>
          {extraInfo && <div className="mt-1.5 text-sm text-[var(--color-muted)]">{extraInfo}</div>}

          {outputFiles.length > 0 && (
            <div className="mt-4 space-y-2">
              {outputFiles.slice(0, 6).map((f, idx) => (
                <div
                  key={f.path || idx}
                  className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-[var(--color-surface)] border border-[var(--color-border)]"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[var(--color-text)] truncate">
                      {f.name || f.path}
                    </p>
                    {f.size > 0 && (
                      <p className="text-xs text-[var(--color-muted)]">{formatBytes(f.size)}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleOpenFile(f.path)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#635BFF] text-white hover:bg-[#5249e5] transition-colors"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Open
                    </button>
                    <button
                      type="button"
                      onClick={() => handleShowFolder(f.path)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-[var(--color-border)] text-[var(--color-text)] hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                    >
                      <FolderOpen className="w-3.5 h-3.5" />
                      Folder
                    </button>
                  </div>
                </div>
              ))}
              {outputFiles.length > 6 && (
                <div className="flex items-center justify-between pt-1">
                  <p className="text-xs text-[var(--color-muted)]">
                    +{outputFiles.length - 6} more files saved in the output folder.
                  </p>
                  <button
                    type="button"
                    onClick={() => handleShowFolder(outputFiles[0].path)}
                    className="text-xs font-semibold text-[#635BFF] hover:underline"
                  >
                    Open Output Folder
                  </button>
                </div>
              )}
            </div>
          )}

          {onReset && (
            <div className="mt-5">
              <button
                type="button"
                onClick={onReset}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)] hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <RotateCcw className="w-4 h-4" />
                Process Another File
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
