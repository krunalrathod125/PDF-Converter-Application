import React from 'react';
import { FileText, Image as ImageIcon, Trash2, ArrowUp, ArrowDown, CheckCircle2, AlertCircle } from 'lucide-react';
import { formatBytes, getExtensionLabel } from '../../utils/formatters';

export default function FileCard({
  file,
  index,
  total,
  reorderable = false,
  onMoveUp,
  onMoveDown,
  onRemove,
  thumbnail = null,
}) {
  const isImage = ['.jpg', '.jpeg', '.png', '.webp'].includes((file.ext || '').toLowerCase());

  return (
    <div className="flex items-center gap-3.5 p-3.5 rounded-xl bg-[var(--color-surface)] border border-[var(--color-border)] hover:border-indigo-300 dark:hover:border-indigo-500/50 transition-colors">
      {thumbnail ? (
        <img
          src={thumbnail}
          alt={file.name}
          className="w-12 h-12 rounded-lg object-cover border border-[var(--color-border)] shrink-0"
        />
      ) : (
        <div className="w-11 h-11 rounded-xl bg-indigo-50 dark:bg-indigo-500/15 text-[#635BFF] flex items-center justify-center shrink-0">
          {isImage ? <ImageIcon className="w-5 h-5" /> : <FileText className="w-5 h-5" />}
        </div>
      )}

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className="text-sm font-medium text-[var(--color-text)] truncate">{file.name}</p>
          <span className="px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide rounded-md bg-slate-100 dark:bg-slate-800 text-[var(--color-muted)] shrink-0">
            {getExtensionLabel(file.ext || file.name)}
          </span>
        </div>
        <div className="mt-0.5 flex items-center gap-3 text-xs text-[var(--color-muted)]">
          <span>{formatBytes(file.size)}</span>
          {file.status === 'completed' && (
            <span className="inline-flex items-center gap-1 text-[#16A36A] font-medium">
              <CheckCircle2 className="w-3.5 h-3.5" /> Done
            </span>
          )}
          {file.status === 'error' && (
            <span className="inline-flex items-center gap-1 text-[#E5484D] font-medium">
              <AlertCircle className="w-3.5 h-3.5" /> Error
            </span>
          )}
        </div>
      </div>

      <div className="flex items-center gap-1 shrink-0">
        {reorderable && (
          <>
            <button
              type="button"
              disabled={index === 0}
              onClick={() => onMoveUp?.(index)}
              className="p-1.5 rounded-lg text-[var(--color-muted)] hover:text-[var(--color-text)] hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 disabled:pointer-events-none transition-colors"
              title="Move up"
            >
              <ArrowUp className="w-4 h-4" />
            </button>
            <button
              type="button"
              disabled={index === total - 1}
              onClick={() => onMoveDown?.(index)}
              className="p-1.5 rounded-lg text-[var(--color-muted)] hover:text-[var(--color-text)] hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 disabled:pointer-events-none transition-colors"
              title="Move down"
            >
              <ArrowDown className="w-4 h-4" />
            </button>
          </>
        )}
        {onRemove && (
          <button
            type="button"
            onClick={() => onRemove(file.fileId)}
            className="p-1.5 rounded-lg text-[var(--color-muted)] hover:text-[#E5484D] hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors"
            title="Remove file"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
}
