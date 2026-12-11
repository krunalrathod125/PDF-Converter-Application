import React, { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { FileImage } from 'lucide-react';
import ToolHeader from '../components/tools/ToolHeader';
import UploadArea from '../components/common/UploadArea';
import FileCard from '../components/common/FileCard';
import PageSelectorGrid from '../components/common/PageSelectorGrid';
import ProgressBar from '../components/common/ProgressBar';
import ConversionResult from '../components/tools/ConversionResult';
import { useToast } from '../context/ToastContext';
import { loadPdfFromFileId } from '../utils/pdfjsSetup';

export default function PdfToImage() {
  const location = useLocation();
  const { toast } = useToast();

  const [file, setFile] = useState(location.state?.preloadedFiles?.[0] || null);
  const [format, setFormat] = useState('png');
  const [quality, setQuality] = useState(90);
  const [scale, setScale] = useState(2.0);
  const [scope, setScope] = useState('all'); // 'all' | 'selected'
  const [selectedPages, setSelectedPages] = useState([]);
  const [pageCount, setPageCount] = useState(0);
  const [progress, setProgress] = useState(null);
  const [statusLabel, setStatusLabel] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [result, setResult] = useState(null);

  useEffect(() => {
    window.electronAPI?.getSettings?.().then((res) => {
      if (res?.ok && res.settings) {
        if (res.settings.defaultImageFormat) setFormat(res.settings.defaultImageFormat);
        if (res.settings.defaultImageQuality) setQuality(res.settings.defaultImageQuality);
      }
    });
  }, []);

  const handleConvert = async () => {
    if (!file) return;
    if (scope === 'selected' && selectedPages.length === 0) {
      toast.warning('Please select at least one page to export.');
      return;
    }

    const folderRes = await window.electronAPI.selectFolder({
      title: 'Select Output Folder for Images',
    });
    if (folderRes.canceled || !folderRes.folderPath) return;

    setIsProcessing(true);
    setProgress(5);
    setStatusLabel('Loading PDF...');
    setResult(null);

    try {
      const pdfDoc = await loadPdfFromFileId(file.fileId);
      const targetPages =
        scope === 'all'
          ? Array.from({ length: pdfDoc.numPages }, (_, i) => i + 1)
          : [...selectedPages].sort((a, b) => a - b);

      const renderedPages = [];
      for (let i = 0; i < targetPages.length; i++) {
        const pageNum = targetPages[i];
        setStatusLabel(`Rendering page ${pageNum} of ${pdfDoc.numPages}...`);
        setProgress(Math.round(((i + 0.5) / targetPages.length) * 80));

        const page = await pdfDoc.getPage(pageNum);
        const viewport = page.getViewport({ scale: Number(scale) || 2.0 });
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.floor(viewport.width));
        canvas.height = Math.max(1, Math.floor(viewport.height));
        const ctx = canvas.getContext('2d');
        await page.render({ canvasContext: ctx, viewport }).promise;

        renderedPages.push({
          pageNumber: pageNum,
          dataUrl: canvas.toDataURL('image/png'),
        });
      }

      setStatusLabel('Saving image files...');
      setProgress(90);

      const res = await window.electronAPI.saveRenderedImages({
        fileId: file.fileId,
        baseName: file.name,
        inputSize: file.size,
        outputDir: folderRes.folderPath,
        format,
        quality: Number(quality),
        pages: renderedPages,
      });

      if (res?.ok) {
        setResult(res);
        toast.success(`Exported ${renderedPages.length} image(s) successfully!`);
      } else {
        toast.error(res?.error || 'Failed to save images.');
      }
    } catch (err) {
      toast.error(err?.message || 'Failed to render PDF pages.');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="space-y-6 pb-8">
      <ToolHeader
        title="PDF to Image"
        description="Render PDF pages and export them as high-resolution PNG or JPG images."
        icon="FileImage"
        accent="from-blue-500 to-indigo-600"
      />

      {result ? (
        <ConversionResult
          result={result}
          extraInfo={`Exported ${result.outputFiles?.length || 1} ${format.toUpperCase()} image(s)`}
          onReset={() => {
            setFile(null);
            setSelectedPages([]);
            setResult(null);
          }}
        />
      ) : !file ? (
        <UploadArea
          allowedCategory="pdf"
          multiple={false}
          title="Drop a PDF file to convert to images"
          subtitle="Export all pages or pick specific pages"
          acceptLabel="PDF"
          onFilesSelected={(files) => {
            setFile(files[0]);
            setSelectedPages([]);
            setResult(null);
          }}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-4">
            <FileCard file={file} onRemove={() => setFile(null)} />

            <div className="rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)] p-4">
              <h3 className="text-sm font-bold text-[var(--color-text)] mb-3">
                Select Pages {pageCount > 0 ? `(${pageCount} total)` : ''}
              </h3>
              <PageSelectorGrid
                fileId={file.fileId}
                selectedPages={selectedPages}
                onChange={(pages) => {
                  setSelectedPages(pages);
                  setScope('selected');
                }}
                onPageCountLoaded={setPageCount}
              />
            </div>

            {isProcessing && (
              <div className="p-4 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)]">
                <ProgressBar progress={progress} label={statusLabel} />
              </div>
            )}
          </div>

          <div className="rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)] p-5 space-y-4 h-fit">
            <h3 className="text-sm font-bold text-[var(--color-text)]">Export Settings</h3>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[var(--color-muted)]">Image Format</label>
              <div className="grid grid-cols-2 gap-2">
                {['png', 'jpg'].map((fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => setFormat(fmt)}
                    className={`py-2 rounded-xl text-xs font-semibold uppercase border transition-colors ${
                      format === fmt
                        ? 'bg-[#635BFF] text-white border-[#635BFF]'
                        : 'bg-[var(--color-bg)] border-[var(--color-border)] text-[var(--color-text)]'
                    }`}
                  >
                    {fmt}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[var(--color-muted)]">Resolution Scale</label>
              <select
                value={scale}
                onChange={(e) => setScale(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl text-sm bg-[var(--color-bg)] border border-[var(--color-border)] text-[var(--color-text)]"
              >
                <option value={1}>Standard (72 DPI)</option>
                <option value={2}>High Quality (144 DPI)</option>
                <option value={3}>Ultra Crisp (216 DPI)</option>
              </select>
            </div>

            {format === 'jpg' && (
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-[var(--color-muted)]">JPEG Quality</span>
                  <span className="font-semibold text-[var(--color-text)]">{quality}%</span>
                </div>
                <input
                  type="range"
                  min="30"
                  max="100"
                  step="5"
                  value={quality}
                  onChange={(e) => setQuality(Number(e.target.value))}
                  className="w-full accent-[#635BFF]"
                />
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[var(--color-muted)]">Pages to Export</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setScope('all')}
                  className={`py-2 rounded-xl text-xs font-semibold border transition-colors ${
                    scope === 'all'
                      ? 'bg-[#635BFF] text-white border-[#635BFF]'
                      : 'bg-[var(--color-bg)] border-[var(--color-border)] text-[var(--color-text)]'
                  }`}
                >
                  All Pages
                </button>
                <button
                  type="button"
                  onClick={() => setScope('selected')}
                  className={`py-2 rounded-xl text-xs font-semibold border transition-colors ${
                    scope === 'selected'
                      ? 'bg-[#635BFF] text-white border-[#635BFF]'
                      : 'bg-[var(--color-bg)] border-[var(--color-border)] text-[var(--color-text)]'
                  }`}
                >
                  Selected ({selectedPages.length})
                </button>
              </div>
            </div>

            <button
              type="button"
              disabled={isProcessing}
              onClick={handleConvert}
              className="w-full py-3 rounded-xl text-sm font-semibold bg-[#635BFF] text-white hover:bg-[#5249e5] disabled:opacity-50 inline-flex items-center justify-center gap-2 shadow-sm transition-colors"
            >
              <FileImage className="w-4 h-4" />
              {isProcessing ? 'Exporting...' : 'Export Images'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
