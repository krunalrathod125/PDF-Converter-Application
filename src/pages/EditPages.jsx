import React, { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import {
  LayoutGrid,
  Trash2,
  RotateCw,
  ArrowLeft,
  ArrowRight,
  Save,
  Loader2,
} from 'lucide-react';
import ToolHeader from '../components/tools/ToolHeader';
import UploadArea from '../components/common/UploadArea';
import FileCard from '../components/common/FileCard';
import ProgressBar from '../components/common/ProgressBar';
import ConversionResult from '../components/tools/ConversionResult';
import { useJobs } from '../context/JobContext';
import { useToast } from '../context/ToastContext';
import { loadPdfFromFileId, renderPageToDataUrl } from '../utils/pdfjsSetup';

export default function EditPages() {
  const location = useLocation();
  const { jobs, runJob } = useJobs();
  const { toast } = useToast();

  const [file, setFile] = useState(location.state?.preloadedFiles?.[0] || null);
  const [pages, setPages] = useState([]); // [{ id, originalPage, rotate, thumb }]
  const [loadingThumbs, setLoadingThumbs] = useState(false);
  const [activeJobId, setActiveJobId] = useState(null);
  const [result, setResult] = useState(null);

  useEffect(() => {
    let active = true;
    if (!file) {
      setPages([]);
      return;
    }

    setLoadingThumbs(true);
    loadPdfFromFileId(file.fileId)
      .then(async (doc) => {
        if (!active) return;
        const initial = Array.from({ length: doc.numPages }, (_, i) => ({
          id: `p-${i + 1}`,
          originalPage: i + 1,
          rotate: 0,
          thumb: null,
        }));
        setPages(initial);
        setLoadingThumbs(false);

        const maxThumbs = Math.min(doc.numPages, 60);
        for (let p = 1; p <= maxThumbs; p++) {
          if (!active) break;
          try {
            const url = await renderPageToDataUrl(doc, p, 0.28);
            if (active) {
              setPages((prev) =>
                prev.map((item) => (item.originalPage === p ? { ...item, thumb: url } : item))
              );
            }
          } catch {
            // ignore
          }
        }
      })
      .catch((err) => {
        if (active) {
          setLoadingThumbs(false);
          toast.error(err?.message || 'Failed to load PDF pages.');
        }
      });

    return () => {
      active = false;
    };
  }, [file, toast]);

  const movePage = (index, delta) => {
    const target = index + delta;
    if (target < 0 || target >= pages.length) return;
    setPages((prev) => {
      const next = [...prev];
      const [item] = next.splice(index, 1);
      next.splice(target, 0, item);
      return next;
    });
  };

  const rotatePage = (index) => {
    setPages((prev) =>
      prev.map((p, i) => (i === index ? { ...p, rotate: (p.rotate + 90) % 360 } : p))
    );
  };

  const deletePage = (index) => {
    if (pages.length <= 1) {
      toast.warning('A PDF must keep at least 1 page.');
      return;
    }
    setPages((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSave = async () => {
    if (!file || !pages.length) return;
    const baseName = file.name.replace(/\.pdf$/i, '');
    const saveRes = await window.electronAPI.selectSavePath({
      title: 'Save Modified PDF',
      defaultPath: `${baseName}_edited.pdf`,
      filters: [{ name: 'PDF Document', extensions: ['pdf'] }],
    });
    if (saveRes.canceled || !saveRes.filePath) return;

    const jobId = crypto.randomUUID();
    setActiveJobId(jobId);
    setResult(null);

    const res = await runJob('edit-pages', {
      jobId,
      fileId: file.fileId,
      outputPath: saveRes.filePath,
      pagePlan: pages.map((p) => ({ originalPage: p.originalPage, rotate: p.rotate })),
    });

    if (res.ok) {
      setResult(res);
      toast.success('Modified PDF saved successfully!');
    } else {
      toast.error(res.error || 'Failed to save PDF.');
    }
  };

  const currentJob = activeJobId ? jobs[activeJobId] : null;
  const isProcessing = currentJob?.status === 'processing' || currentJob?.status === 'waiting';

  return (
    <div className="space-y-6 pb-8">
      <ToolHeader
        title="Delete & Rearrange Pages"
        description="Reorder, rotate individual pages, or remove unwanted pages from your PDF."
        icon="LayoutGrid"
        accent="from-fuchsia-500 to-purple-600"
      />

      {result ? (
        <ConversionResult
          result={result}
          extraInfo={`Saved ${result.pageCount} page(s)`}
          onReset={() => {
            setFile(null);
            setPages([]);
            setResult(null);
            setActiveJobId(null);
          }}
        />
      ) : !file ? (
        <UploadArea
          allowedCategory="pdf"
          multiple={false}
          title="Drop a PDF file to organize pages"
          subtitle="Delete, reorder, or rotate individual pages"
          acceptLabel="PDF"
          onFilesSelected={(files) => {
            setFile(files[0]);
            setResult(null);
          }}
        />
      ) : (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex-1">
              <FileCard file={file} onRemove={() => setFile(null)} />
            </div>
            <button
              type="button"
              disabled={isProcessing || pages.length === 0}
              onClick={handleSave}
              className="px-6 py-3 rounded-xl text-sm font-semibold bg-[#635BFF] text-white hover:bg-[#5249e5] disabled:opacity-50 inline-flex items-center justify-center gap-2 shadow-sm shrink-0 transition-colors"
            >
              <Save className="w-4 h-4" />
              {isProcessing ? 'Saving...' : `Save PDF (${pages.length} pages)`}
            </button>
          </div>

          {isProcessing && (
            <div className="p-4 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)]">
              <ProgressBar progress={currentJob.progress} label={currentJob.message} />
            </div>
          )}

          {loadingThumbs ? (
            <div className="flex items-center justify-center py-12 gap-2 text-sm text-[var(--color-muted)]">
              <Loader2 className="w-5 h-5 animate-spin text-[#635BFF]" />
              Loading page thumbnails...
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
              {pages.map((p, idx) => (
                <div
                  key={p.id}
                  className="p-3 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)] flex flex-col items-center gap-2.5 shadow-xs"
                >
                  <div className="w-full aspect-[3/4] rounded-xl bg-white border border-slate-200 dark:border-slate-700 overflow-hidden flex items-center justify-center">
                    {p.thumb ? (
                      <img
                        src={p.thumb}
                        alt={`Page ${p.originalPage}`}
                        className="max-w-full max-h-full object-contain transition-transform duration-200"
                        style={{ transform: `rotate(${p.rotate}deg)` }}
                      />
                    ) : (
                      <div className="w-full h-full bg-slate-100 dark:bg-slate-800 animate-pulse" />
                    )}
                  </div>

                  <p className="text-xs font-semibold text-[var(--color-text)]">
                    Page {idx + 1}{' '}
                    <span className="font-normal text-[var(--color-muted)]">
                      (orig #{p.originalPage})
                    </span>
                  </p>

                  <div className="flex items-center justify-center gap-1 w-full">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => movePage(idx, -1)}
                      className="p-1.5 rounded-lg border border-[var(--color-border)] text-[var(--color-muted)] hover:text-[var(--color-text)] disabled:opacity-30"
                      title="Move left"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === pages.length - 1}
                      onClick={() => movePage(idx, 1)}
                      className="p-1.5 rounded-lg border border-[var(--color-border)] text-[var(--color-muted)] hover:text-[var(--color-text)] disabled:opacity-30"
                      title="Move right"
                    >
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => rotatePage(idx)}
                      className="p-1.5 rounded-lg border border-[var(--color-border)] text-[var(--color-muted)] hover:text-[#635BFF]"
                      title="Rotate 90°"
                    >
                      <RotateCw className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deletePage(idx)}
                      className="p-1.5 rounded-lg border border-[var(--color-border)] text-[var(--color-muted)] hover:text-[#E5484D]"
                      title="Delete page"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
