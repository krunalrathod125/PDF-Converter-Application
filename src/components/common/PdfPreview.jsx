import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Minimize2,
  PanelLeft,
  Scan,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import { loadPdfFromFileId, renderPageToDataUrl } from '../../utils/pdfjsSetup';

export default function PdfPreview({
  fileId,
  fileName = 'Document.pdf',
  initialPage = 1,
  onPageCountLoaded,
  className = '',
}) {
  const [pdfDoc, setPdfDoc] = useState(null);
  const [numPages, setNumPages] = useState(0);
  const [currentPage, setCurrentPage] = useState(initialPage);
  const [pageInput, setPageInput] = useState(String(initialPage));
  const [zoom, setZoom] = useState(1.0);
  const [fitMode, setFitMode] = useState('width'); // 'width' | 'page' | 'custom'
  const [showThumbnails, setShowThumbnails] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 640 : true
  );
  const [thumbnails, setThumbnails] = useState({});
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const canvasRef = useRef(null);
  const containerRef = useRef(null);
  const renderTaskRef = useRef(null);

  useEffect(() => {
    let active = true;
    if (!fileId) {
      setPdfDoc(null);
      setNumPages(0);
      setThumbnails({});
      return;
    }

    setLoading(true);
    setError('');
    setThumbnails({});

    loadPdfFromFileId(fileId)
      .then((doc) => {
        if (!active) {
          doc.destroy?.();
          return;
        }
        setPdfDoc(doc);
        setNumPages(doc.numPages);
        setCurrentPage(1);
        setPageInput('1');
        onPageCountLoaded?.(doc.numPages);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(err?.message || 'Unable to preview this PDF.');
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [fileId, onPageCountLoaded]);

  const renderCurrentPage = useCallback(async () => {
    if (!pdfDoc || !canvasRef.current || !containerRef.current) return;

    try {
      if (renderTaskRef.current) {
        renderTaskRef.current.cancel();
      }
    } catch {
      // ignore cancel
    }

    try {
      const page = await pdfDoc.getPage(currentPage);
      const baseViewport = page.getViewport({ scale: 1 });
      const availWidth = Math.max(200, containerRef.current.clientWidth - 48);
      const availHeight = Math.max(200, containerRef.current.clientHeight - 48);

      let targetScale = zoom;
      if (fitMode === 'width') {
        targetScale = availWidth / baseViewport.width;
      } else if (fitMode === 'page') {
        targetScale = Math.min(availWidth / baseViewport.width, availHeight / baseViewport.height);
      }
      targetScale = Math.min(Math.max(targetScale, 0.25), 3.0);

      const dpr = window.devicePixelRatio || 1;
      const viewport = page.getViewport({ scale: targetScale * dpr });
      const canvas = canvasRef.current;
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      canvas.style.width = `${Math.floor(viewport.width / dpr)}px`;
      canvas.style.height = `${Math.floor(viewport.height / dpr)}px`;

      const ctx = canvas.getContext('2d');
      const task = page.render({ canvasContext: ctx, viewport });
      renderTaskRef.current = task;
      await task.promise;
    } catch (err) {
      if (err?.name !== 'RenderingCancelledException') {
        // ignore cancelled render
      }
    }
  }, [pdfDoc, currentPage, zoom, fitMode, isFullscreen]);

  useEffect(() => {
    renderCurrentPage();
  }, [renderCurrentPage]);

  // Lazy-load thumbnails for visible range
  useEffect(() => {
    if (!pdfDoc || !showThumbnails) return;
    let cancelled = false;
    const maxThumbs = Math.min(numPages, 40);

    (async () => {
      for (let p = 1; p <= maxThumbs; p++) {
        if (cancelled) break;
        if (thumbnails[p]) continue;
        try {
          const url = await renderPageToDataUrl(pdfDoc, p, 0.22);
          if (!cancelled) {
            setThumbnails((prev) => ({ ...prev, [p]: url }));
          }
        } catch {
          // ignore
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [pdfDoc, numPages, showThumbnails]);

  const goToPage = (page) => {
    const clamped = Math.min(Math.max(1, page), numPages || 1);
    setCurrentPage(clamped);
    setPageInput(String(clamped));
  };

  if (!fileId) return null;

  const wrapperClasses = isFullscreen
    ? 'fixed inset-0 z-50 flex flex-col bg-[var(--color-bg)]'
    : `flex flex-col rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] overflow-hidden ${className}`;

  return (
    <div className={wrapperClasses}>
      {/* Toolbar */}
      <div className="min-h-12 px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-border)] bg-[var(--color-surface)] shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => setShowThumbnails((s) => !s)}
            className={`p-1.5 rounded-lg transition-colors ${
              showThumbnails
                ? 'bg-indigo-50 dark:bg-indigo-500/15 text-[#635BFF]'
                : 'text-[var(--color-muted)] hover:text-[var(--color-text)]'
            }`}
            title="Toggle thumbnails"
          >
            <PanelLeft className="w-4 h-4" />
          </button>
          <span className="text-xs font-medium text-[var(--color-text)] truncate max-w-[160px]">
            {fileName}
          </span>
        </div>

        {/* Page Navigation */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={currentPage <= 1}
            onClick={() => goToPage(currentPage - 1)}
            className="p-1.5 rounded-lg text-[var(--color-muted)] hover:text-[var(--color-text)] disabled:opacity-35"
            title="Previous page"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              goToPage(parseInt(pageInput, 10) || 1);
            }}
            className="flex items-center gap-1 text-xs"
          >
            <input
              type="text"
              value={pageInput}
              onChange={(e) => setPageInput(e.target.value)}
              onBlur={() => goToPage(parseInt(pageInput, 10) || currentPage)}
              className="w-10 text-center py-1 rounded-md bg-[var(--color-bg)] border border-[var(--color-border)] text-[var(--color-text)]"
            />
            <span className="text-[var(--color-muted)]">/ {numPages || 0}</span>
          </form>
          <button
            type="button"
            disabled={currentPage >= numPages}
            onClick={() => goToPage(currentPage + 1)}
            className="p-1.5 rounded-lg text-[var(--color-muted)] hover:text-[var(--color-text)] disabled:opacity-35"
            title="Next page"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* Zoom & Fullscreen */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => {
              setFitMode('custom');
              setZoom((z) => Math.max(0.3, Number((z - 0.15).toFixed(2))));
            }}
            className="p-1.5 rounded-lg text-[var(--color-muted)] hover:text-[var(--color-text)]"
            title="Zoom out"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setFitMode((m) => (m === 'width' ? 'page' : 'width'))}
            className="px-2 py-1 rounded-lg text-xs font-medium text-[var(--color-muted)] hover:text-[var(--color-text)] hover:bg-slate-100 dark:hover:bg-slate-800"
            title="Toggle Fit Width / Fit Page"
          >
            <span className="inline-flex items-center gap-1">
              <Scan className="w-3.5 h-3.5" />
              {fitMode === 'width' ? 'Fit Width' : fitMode === 'page' ? 'Fit Page' : `${Math.round(zoom * 100)}%`}
            </span>
          </button>
          <button
            type="button"
            onClick={() => {
              setFitMode('custom');
              setZoom((z) => Math.min(2.5, Number((z + 0.15).toFixed(2))));
            }}
            className="p-1.5 rounded-lg text-[var(--color-muted)] hover:text-[var(--color-text)]"
            title="Zoom in"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setIsFullscreen((f) => !f)}
            className="p-1.5 rounded-lg text-[var(--color-muted)] hover:text-[var(--color-text)]"
            title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen preview'}
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 flex min-h-0" style={{ minHeight: isFullscreen ? undefined : '420px' }}>
        {showThumbnails && numPages > 0 && (
          <div className="w-32 shrink-0 border-r border-[var(--color-border)] bg-[var(--color-bg)] overflow-y-auto p-2 space-y-2">
            {Array.from({ length: numPages }, (_, i) => i + 1).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => goToPage(p)}
                className={`w-full p-1.5 rounded-xl border transition-all flex flex-col items-center gap-1 ${
                  currentPage === p
                    ? 'border-[#635BFF] bg-indigo-50/70 dark:bg-indigo-500/15'
                    : 'border-transparent hover:border-[var(--color-border)]'
                }`}
              >
                {thumbnails[p] ? (
                  <img
                    src={thumbnails[p]}
                    alt={`Page ${p}`}
                    className="w-full rounded-md shadow-xs bg-white"
                  />
                ) : (
                  <div className="w-full h-24 rounded-md bg-slate-200/70 dark:bg-slate-800 animate-pulse" />
                )}
                <span className="text-[11px] font-medium text-[var(--color-muted)]">{p}</span>
              </button>
            ))}
          </div>
        )}

        <div
          ref={containerRef}
          className="flex-1 overflow-auto bg-slate-100/80 dark:bg-[#0b0e16] flex items-start justify-center p-6"
        >
          {loading ? (
            <div className="flex flex-col items-center justify-center my-auto gap-2 text-[var(--color-muted)]">
              <Loader2 className="w-6 h-6 animate-spin text-[#635BFF]" />
              <span className="text-sm">Rendering PDF preview...</span>
            </div>
          ) : error ? (
            <div className="flex flex-col items-center justify-center my-auto gap-2 text-center max-w-sm">
              <AlertCircle className="w-7 h-7 text-[#E5484D]" />
              <p className="text-sm font-medium text-[var(--color-text)]">{error}</p>
            </div>
          ) : (
            <canvas ref={canvasRef} className="shadow-lg rounded-sm bg-white" />
          )}
        </div>
      </div>
    </div>
  );
}
