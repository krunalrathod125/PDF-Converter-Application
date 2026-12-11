import React, { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { Play, Plus } from 'lucide-react';
import ToolHeader from '../components/tools/ToolHeader';
import UploadArea from '../components/common/UploadArea';
import FileList from '../components/common/FileList';
import ProgressBar from '../components/common/ProgressBar';
import ConversionResult from '../components/tools/ConversionResult';
import { useJobs } from '../context/JobContext';
import { useToast } from '../context/ToastContext';

export default function ImageToPdf() {
  const location = useLocation();
  const { jobs, runJob } = useJobs();
  const { toast } = useToast();

  const [files, setFiles] = useState(location.state?.preloadedFiles || []);
  const [thumbnails, setThumbnails] = useState({});
  const [pageSize, setPageSize] = useState('A4');
  const [customWidth, setCustomWidth] = useState(595);
  const [customHeight, setCustomHeight] = useState(842);
  const [orientation, setOrientation] = useState('portrait');
  const [fitMode, setFitMode] = useState('contain');
  const [margin, setMargin] = useState(24);
  const [quality, setQuality] = useState(90);

  const [activeJobId, setActiveJobId] = useState(null);
  const [result, setResult] = useState(null);

  useEffect(() => {
    window.electronAPI?.getSettings?.().then((res) => {
      if (res?.ok && res.settings) {
        if (res.settings.defaultPageSize) setPageSize(res.settings.defaultPageSize);
        if (res.settings.defaultOrientation) setOrientation(res.settings.defaultOrientation);
        if (res.settings.defaultImageQuality) setQuality(res.settings.defaultImageQuality);
      }
    });
  }, []);

  useEffect(() => {
    files.forEach((f) => {
      if (!thumbnails[f.fileId]) {
        window.electronAPI?.readImagePreview?.(f.fileId).then((res) => {
          if (res?.ok && res.dataUrl) {
            setThumbnails((prev) => ({ ...prev, [f.fileId]: res.dataUrl }));
          }
        });
      }
    });
  }, [files, thumbnails]);

  const handleFilesAdded = (newFiles) => {
    setFiles((prev) => [...prev, ...newFiles]);
    setResult(null);
  };

  const handleRemove = (fileId) => {
    setFiles((prev) => prev.filter((f) => f.fileId !== fileId));
    window.electronAPI?.unregisterFile?.(fileId);
  };

  const handleConvert = async () => {
    if (!files.length) {
      toast.warning('Please add at least one image.');
      return;
    }

    const saveRes = await window.electronAPI.selectSavePath({
      title: 'Save PDF As',
      defaultPath: 'images-converted.pdf',
      filters: [{ name: 'PDF Document', extensions: ['pdf'] }],
    });
    if (saveRes.canceled || !saveRes.filePath) return;

    const jobId = crypto.randomUUID();
    setActiveJobId(jobId);
    setResult(null);

    const res = await runJob('image-to-pdf', {
      jobId,
      fileIds: files.map((f) => f.fileId),
      outputPath: saveRes.filePath,
      pageSize,
      customWidth: Number(customWidth),
      customHeight: Number(customHeight),
      orientation,
      fitMode,
      margin: Number(margin),
      quality: Number(quality),
    });

    if (res.ok) {
      setResult(res);
      toast.success('Images converted to PDF successfully!');
    } else {
      toast.error(res.error || 'Failed to convert images.');
    }
  };

  const currentJob = activeJobId ? jobs[activeJobId] : null;
  const isProcessing = currentJob?.status === 'processing' || currentJob?.status === 'waiting';

  return (
    <div className="space-y-6 pb-8">
      <ToolHeader
        title="Image to PDF"
        description="Convert JPG, JPEG, PNG, and WebP images into a custom PDF document."
        icon="Image"
        accent="from-indigo-500 to-violet-600"
      />

      {result ? (
        <ConversionResult
          result={result}
          extraInfo={`${result.pageCount} page${result.pageCount > 1 ? 's' : ''} created`}
          onReset={() => {
            setFiles([]);
            setResult(null);
            setActiveJobId(null);
          }}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left: File selection & ordering */}
          <div className="lg:col-span-2 space-y-4">
            {files.length === 0 ? (
              <UploadArea
                allowedCategory="image"
                multiple
                title="Drop images here"
                subtitle="Reorder pages after adding. Supports JPG, PNG, and WebP."
                acceptLabel="JPG • PNG • WebP"
                onFilesSelected={handleFilesAdded}
              />
            ) : (
              <>
                <div className="flex items-center justify-between">
                  <p className="text-sm font-semibold text-[var(--color-text)]">
                    Selected Images ({files.length})
                  </p>
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await window.electronAPI.selectFiles({
                        multiple: true,
                        allowedCategory: 'image',
                        filters: [{ name: 'Images', extensions: ['jpg', 'jpeg', 'png', 'webp'] }],
                      });
                      if (!res?.canceled && res?.files?.length) handleFilesAdded(res.files);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-indigo-50 dark:bg-indigo-500/15 text-[#635BFF] hover:bg-indigo-100 transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add More Images
                  </button>
                </div>

                <FileList
                  files={files}
                  reorderable
                  onReorder={setFiles}
                  onRemove={handleRemove}
                  thumbnails={thumbnails}
                />
              </>
            )}

            {isProcessing && (
              <div className="p-4 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)]">
                <ProgressBar progress={currentJob.progress} label={currentJob.message} />
              </div>
            )}
          </div>

          {/* Right: Options */}
          <div className="rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)] p-5 space-y-4 h-fit">
            <h3 className="text-sm font-bold text-[var(--color-text)]">PDF Page Settings</h3>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[var(--color-muted)]">Page Size</label>
              <select
                value={pageSize}
                onChange={(e) => setPageSize(e.target.value)}
                className="w-full px-3 py-2 rounded-xl text-sm bg-[var(--color-bg)] border border-[var(--color-border)] text-[var(--color-text)]"
              >
                <option value="A4">A4 (210 × 297 mm)</option>
                <option value="Letter">Letter (8.5 × 11 in)</option>
                <option value="Legal">Legal (8.5 × 14 in)</option>
                <option value="fit">Fit to Image Size</option>
                <option value="custom">Custom (Points)</option>
              </select>
            </div>

            {pageSize === 'custom' && (
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-xs text-[var(--color-muted)]">Width (pt)</label>
                  <input
                    type="number"
                    min="100"
                    value={customWidth}
                    onChange={(e) => setCustomWidth(e.target.value)}
                    className="w-full mt-1 px-3 py-1.5 rounded-xl text-sm bg-[var(--color-bg)] border border-[var(--color-border)]"
                  />
                </div>
                <div>
                  <label className="text-xs text-[var(--color-muted)]">Height (pt)</label>
                  <input
                    type="number"
                    min="100"
                    value={customHeight}
                    onChange={(e) => setCustomHeight(e.target.value)}
                    className="w-full mt-1 px-3 py-1.5 rounded-xl text-sm bg-[var(--color-bg)] border border-[var(--color-border)]"
                  />
                </div>
              </div>
            )}

            {pageSize !== 'fit' && (
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[var(--color-muted)]">Orientation</label>
                <div className="grid grid-cols-2 gap-2">
                  {['portrait', 'landscape'].map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setOrientation(opt)}
                      className={`py-2 rounded-xl text-xs font-semibold capitalize border transition-colors ${
                        orientation === opt
                          ? 'bg-[#635BFF] text-white border-[#635BFF]'
                          : 'bg-[var(--color-bg)] border-[var(--color-border)] text-[var(--color-text)]'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[var(--color-muted)]">Image Fit</label>
              <select
                value={fitMode}
                onChange={(e) => setFitMode(e.target.value)}
                className="w-full px-3 py-2 rounded-xl text-sm bg-[var(--color-bg)] border border-[var(--color-border)] text-[var(--color-text)]"
              >
                <option value="contain">Fit inside page (Preserve ratio)</option>
                <option value="cover">Fill page</option>
                <option value="original">Original size (Shrink if larger)</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="font-medium text-[var(--color-muted)]">Margin</span>
                <span className="font-semibold text-[var(--color-text)]">{margin} pt</span>
              </div>
              <input
                type="range"
                min="0"
                max="72"
                step="4"
                value={margin}
                onChange={(e) => setMargin(Number(e.target.value))}
                className="w-full accent-[#635BFF]"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="font-medium text-[var(--color-muted)]">Image Quality</span>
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

            <button
              type="button"
              disabled={!files.length || isProcessing}
              onClick={handleConvert}
              className="w-full py-3 rounded-xl text-sm font-semibold bg-[#635BFF] text-white hover:bg-[#5249e5] disabled:opacity-50 disabled:pointer-events-none inline-flex items-center justify-center gap-2 shadow-sm transition-colors"
            >
              <Play className="w-4 h-4" />
              {isProcessing ? 'Converting...' : 'Convert to PDF'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
