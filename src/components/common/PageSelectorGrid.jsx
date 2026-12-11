import React, { useEffect, useState } from 'react';
import { Check, Loader2 } from 'lucide-react';
import { loadPdfFromFileId, renderPageToDataUrl } from '../../utils/pdfjsSetup';

export default function PageSelectorGrid({
  fileId,
  selectedPages = [],
  onChange,
  onPageCountLoaded,
  rotations = {},
}) {
  const [numPages, setNumPages] = useState(0);
  const [thumbs, setThumbs] = useState({});
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    if (!fileId) {
      setNumPages(0);
      setThumbs({});
      return;
    }

    setLoading(true);
    setThumbs({});

    loadPdfFromFileId(fileId)
      .then(async (doc) => {
        if (!active) return;
        setNumPages(doc.numPages);
        onPageCountLoaded?.(doc.numPages);
        setLoading(false);

        const maxThumbs = Math.min(doc.numPages, 60);
        for (let p = 1; p <= maxThumbs; p++) {
          if (!active) break;
          try {
            const url = await renderPageToDataUrl(doc, p, 0.28);
            if (active) {
              setThumbs((prev) => ({ ...prev, [p]: url }));
            }
          } catch {
            // ignore
          }
        }
      })
      .catch(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [fileId, onPageCountLoaded]);

  const togglePage = (p) => {
    if (!onChange) return;
    if (selectedPages.includes(p)) {
      onChange(selectedPages.filter((x) => x !== p));
    } else {
      onChange([...selectedPages, p].sort((a, b) => a - b));
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-10 gap-2 text-sm text-[var(--color-muted)]">
        <Loader2 className="w-5 h-5 animate-spin text-[#635BFF]" />
        Loading pages...
      </div>
    );
  }

  if (!numPages) return null;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs">
        <span className="text-[var(--color-muted)]">
          {selectedPages.length} of {numPages} page{numPages > 1 ? 's' : ''} selected
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onChange?.(Array.from({ length: numPages }, (_, i) => i + 1))}
            className="font-semibold text-[#635BFF] hover:underline"
          >
            Select All
          </button>
          <span className="text-[var(--color-border)]">|</span>
          <button
            type="button"
            onClick={() => onChange?.([])}
            className="font-semibold text-[var(--color-muted)] hover:text-[var(--color-text)]"
          >
            Clear
          </button>
        </div>
      </div>

      <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-3 max-h-96 overflow-y-auto p-1">
        {Array.from({ length: numPages }, (_, i) => i + 1).map((p) => {
          const isSelected = selectedPages.includes(p);
          const rot = rotations[p] || 0;
          return (
            <button
              key={p}
              type="button"
              onClick={() => togglePage(p)}
              className={`relative group p-2 rounded-xl border text-center transition-all ${
                isSelected
                  ? 'border-[#635BFF] bg-indigo-50/70 dark:bg-indigo-500/15 ring-2 ring-[#635BFF]/20'
                  : 'border-[var(--color-border)] bg-[var(--color-surface)] hover:border-indigo-300'
              }`}
            >
              <div
                className={`absolute top-2 right-2 w-5 h-5 rounded-full flex items-center justify-center text-white text-xs z-10 transition-colors ${
                  isSelected ? 'bg-[#635BFF]' : 'bg-slate-400/50 group-hover:bg-slate-400'
                }`}
              >
                {isSelected && <Check className="w-3 h-3" />}
              </div>

              <div className="aspect-[3/4] w-full rounded-lg bg-white overflow-hidden flex items-center justify-center border border-slate-200 dark:border-slate-700">
                {thumbs[p] ? (
                  <img
                    src={thumbs[p]}
                    alt={`Page ${p}`}
                    className="max-w-full max-h-full object-contain transition-transform duration-200"
                    style={{ transform: `rotate(${rot}deg)` }}
                  />
                ) : (
                  <div className="w-full h-full bg-slate-100 dark:bg-slate-800 animate-pulse" />
                )}
              </div>
              <p className="mt-1.5 text-xs font-medium text-[var(--color-text)]">Page {p}</p>
            </button>
          );
        })}
      </div>
    </div>
  );
}
