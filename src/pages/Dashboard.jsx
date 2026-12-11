import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Clock, ExternalLink, Sparkles } from 'lucide-react';
import { TOOLS_CATALOG } from '../utils/toolsCatalog';
import ToolCard from '../components/tools/ToolCard';
import UploadArea from '../components/common/UploadArea';
import { formatBytes, formatDate } from '../utils/formatters';

export default function Dashboard() {
  const navigate = useNavigate();
  const [recentHistory, setRecentHistory] = useState([]);

  useEffect(() => {
    window.electronAPI?.getHistory?.({ limit: 5 }).then((res) => {
      if (res?.ok && Array.isArray(res.items)) {
        setRecentHistory(res.items);
      }
    });
  }, []);

  const dashboardTools = TOOLS_CATALOG.filter((t) => t.dashboardOrder <= 12).sort(
    (a, b) => a.dashboardOrder - b.dashboardOrder
  );

  const handleQuickDrop = (files) => {
    if (!files?.length) return;
    const first = files[0];
    const ext = (first.ext || '').toLowerCase();

    if (['.jpg', '.jpeg', '.png', '.webp'].includes(ext)) {
      navigate('/tools/image-to-pdf', { state: { preloadedFiles: files } });
    } else if (['.docx', '.doc'].includes(ext)) {
      navigate('/tools/word-to-pdf', { state: { preloadedFiles: files } });
    } else if (['.xlsx', '.xls'].includes(ext)) {
      navigate('/tools/excel-to-pdf', { state: { preloadedFiles: files } });
    } else if (['.pptx', '.ppt'].includes(ext)) {
      navigate('/tools/powerpoint-to-pdf', { state: { preloadedFiles: files } });
    } else if (ext === '.pdf') {
      navigate(files.length > 1 ? '/tools/merge-pdf' : '/tools/compress-pdf', {
        state: { preloadedFiles: files },
      });
    }
  };

  return (
    <div className="space-y-8 pb-8">
      {/* Hero / Welcome Section */}
      <section className="rounded-3xl bg-gradient-to-br from-[#635BFF]/10 via-[#4776E6]/5 to-transparent border border-[var(--color-border)] p-6 md:p-8">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="max-w-xl">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-100/80 dark:bg-indigo-500/20 text-[#635BFF] dark:text-indigo-300 text-xs font-semibold mb-3">
              <Sparkles className="w-3.5 h-3.5" />
              All-in-One Offline PDF Suite
            </div>
            <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-[var(--color-text)]">
              Everything you need to work with PDFs
            </h1>
            <p className="mt-2 text-sm md:text-base text-[var(--color-muted)]">
              Convert, organize, edit and manage your PDF files in one place.
            </p>
          </div>

          <div className="w-full lg:w-96 shrink-0">
            <UploadArea
              multiple
              compact
              title="Quick Drop Any File"
              subtitle="PDF, Images, Word, Excel, or PowerPoint"
              onFilesSelected={handleQuickDrop}
            />
          </div>
        </div>
      </section>

      {/* Primary 12 Tool Cards */}
      <section>
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-lg font-bold text-[var(--color-text)]">Frequently Used Tools</h2>
            <p className="text-xs text-[var(--color-muted)]">
              Select a tool below to start processing files locally
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/tools')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#635BFF] hover:underline"
          >
            View All {TOOLS_CATALOG.length} Tools
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {dashboardTools.map((tool) => (
            <ToolCard key={tool.id} tool={tool} />
          ))}
        </div>
      </section>

      {/* Recent Conversions */}
      <section>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold text-[var(--color-text)] flex items-center gap-2">
            <Clock className="w-4 h-4 text-[#635BFF]" />
            Recent Conversions
          </h2>
          {recentHistory.length > 0 && (
            <button
              type="button"
              onClick={() => navigate('/history')}
              className="text-sm font-semibold text-[#635BFF] hover:underline"
            >
              View Full History
            </button>
          )}
        </div>

        {recentHistory.length === 0 ? (
          <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 text-center text-sm text-[var(--color-muted)]">
            No conversions yet. Pick any tool above to process your first document.
          </div>
        ) : (
          <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] divide-y divide-[var(--color-border)] overflow-hidden">
            {recentHistory.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-4 px-5 py-3.5 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[var(--color-text)] truncate">
                    {item.output_name || item.input_name}
                  </p>
                  <p className="text-xs text-[var(--color-muted)]">
                    {item.conversion_type} • {formatBytes(item.output_size || item.input_size)} •{' '}
                    {formatDate(item.created_at)}
                  </p>
                </div>
                {item.output_path && item.status === 'completed' && (
                  <button
                    type="button"
                    onClick={() => window.electronAPI?.openPath?.(item.output_path)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-[#635BFF] bg-indigo-50 dark:bg-indigo-500/15 hover:bg-indigo-100 dark:hover:bg-indigo-500/25 transition-colors shrink-0"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Open
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
