import React, { useEffect, useState, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Search,
  Trash2,
  ExternalLink,
  FolderOpen,
  History as HistoryIcon,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import EmptyState from '../components/common/EmptyState';
import ConfirmDialog from '../components/common/ConfirmDialog';
import { useToast } from '../context/ToastContext';
import { formatBytes, formatDate } from '../utils/formatters';

export default function History() {
  const [searchParams] = useSearchParams();
  const isRecentView = searchParams.get('view') === 'recent';
  const { toast } = useToast();

  const [items, setItems] = useState([]);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [confirmClear, setConfirmClear] = useState(false);

  const loadHistory = useCallback(async () => {
    const res = await window.electronAPI?.getHistory?.({
      search,
      type: typeFilter,
      limit: isRecentView ? 15 : 200,
    });
    if (res?.ok) {
      setItems(res.items || []);
    }
  }, [search, typeFilter, isRecentView]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const handleDelete = async (id) => {
    const res = await window.electronAPI?.deleteHistoryItem?.(id);
    if (res?.ok) {
      setItems((prev) => prev.filter((item) => item.id !== id));
      toast.success('History record removed.');
    }
  };

  const handleClearAll = async () => {
    setConfirmClear(false);
    const res = await window.electronAPI?.clearHistory?.();
    if (res?.ok) {
      setItems([]);
      toast.success('Conversion history cleared.');
    }
  };

  const uniqueTypes = [...new Set(items.map((i) => i.conversion_type).filter(Boolean))];

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--color-text)]">
            {isRecentView ? 'Recent Files' : 'Conversion History'}
          </h1>
          <p className="mt-1 text-sm text-[var(--color-muted)]">
            Locally stored metadata of your recent PDF operations. Documents are never copied into
            the database.
          </p>
        </div>

        {items.length > 0 && (
          <button
            type="button"
            onClick={() => setConfirmClear(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-[#E5484D] bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-800 hover:bg-rose-100 transition-colors shrink-0"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear All History
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[var(--color-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by file name or conversion type..."
            className="w-full pl-10 pr-4 py-2 rounded-xl text-sm bg-[var(--color-surface)] border border-[var(--color-border)] text-[var(--color-text)] focus:outline-none focus:border-[#635BFF]"
          />
        </div>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="px-3.5 py-2 rounded-xl text-sm bg-[var(--color-surface)] border border-[var(--color-border)] text-[var(--color-text)]"
        >
          <option value="all">All Operations</option>
          {uniqueTypes.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
      </div>

      {items.length === 0 ? (
        <EmptyState
          icon={HistoryIcon}
          title="No conversion history yet"
          description="Your completed and failed PDF conversions will appear here for quick access."
        />
      ) : (
        <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] overflow-hidden divide-y divide-[var(--color-border)]">
          {items.map((item) => (
            <div
              key={item.id}
              className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
            >
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center gap-2">
                  {item.status === 'completed' ? (
                    <CheckCircle2 className="w-4 h-4 text-[#16A36A] shrink-0" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-[#E5484D] shrink-0" />
                  )}
                  <p className="text-sm font-semibold text-[var(--color-text)] truncate">
                    {item.output_name || item.input_name}
                  </p>
                  <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-indigo-50 dark:bg-indigo-500/15 text-[#635BFF] shrink-0">
                    {item.conversion_type}
                  </span>
                </div>
                <p className="text-xs text-[var(--color-muted)]">
                  {formatDate(item.created_at)}
                  {item.input_size > 0 && ` • Input: ${formatBytes(item.input_size)}`}
                  {item.output_size > 0 && ` • Output: ${formatBytes(item.output_size)}`}
                </p>
                {item.error_message && (
                  <p className="text-xs text-[#E5484D]">{item.error_message}</p>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {item.output_path && item.status === 'completed' && (
                  <>
                    <button
                      type="button"
                      onClick={() => window.electronAPI?.openPath?.(item.output_path)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#635BFF] text-white hover:bg-[#5249e5]"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Open
                    </button>
                    <button
                      type="button"
                      onClick={() => window.electronAPI?.showInFolder?.(item.output_path)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium border border-[var(--color-border)] text-[var(--color-text)] hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <FolderOpen className="w-3.5 h-3.5" />
                      Folder
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => handleDelete(item.id)}
                  className="p-1.5 rounded-lg text-[var(--color-muted)] hover:text-[#E5484D] hover:bg-rose-50 dark:hover:bg-rose-500/10"
                  title="Delete record"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={confirmClear}
        title="Clear Conversion History"
        message="This will permanently delete all conversion history records. Your actual PDF files on disk will not be affected."
        confirmLabel="Clear History"
        destructive
        onConfirm={handleClearAll}
        onCancel={() => setConfirmClear(false)}
      />
    </div>
  );
}
