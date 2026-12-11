import React, { useState, useMemo } from 'react';
import { useLocation } from 'react-router-dom';
import { RotateCw, RotateCcw, RefreshCw } from 'lucide-react';
import ToolHeader from '../components/tools/ToolHeader';
import UploadArea from '../components/common/UploadArea';
import FileCard from '../components/common/FileCard';
import PageSelectorGrid from '../components/common/PageSelectorGrid';
import ProgressBar from '../components/common/ProgressBar';
import ConversionResult from '../components/tools/ConversionResult';
import { useJobs } from '../context/JobContext';
import { useToast } from '../context/ToastContext';

export default function RotatePdf() {
  const location = useLocation();
  const { jobs, runJob } = useJobs();
  const { toast } = useToast();

  const [file, setFile] = useState(location.state?.preloadedFiles?.[0] || null);
  const [angle, setAngle] = useState(90);
  const [scope, setScope] = useState('all'); // 'all' | 'selected'
  const [selectedPages, setSelectedPages] = useState([]);
  const [pageCount, setPageCount] = useState(0);
  const [activeJobId, setActiveJobId] = useState(null);
  const [result, setResult] = useState(null);

  const previewRotations = useMemo(() => {
    const map = {};
    for (let p = 1; p <= pageCount; p++) {
      if (scope === 'all' || selectedPages.includes(p)) {
        map[p] = angle;
      }
    }
    return map;
  }, [pageCount, scope, selectedPages, angle]);

  const handleRotate = async () => {
    if (!file) return;
    if (scope === 'selected' && selectedPages.length === 0) {
      toast.warning('Please select at least one page to rotate.');
      return;
    }

    const baseName = file.name.replace(/\.pdf$/i, '');
    const saveRes = await window.electronAPI.selectSavePath({
      title: 'Save Rotated PDF',
      defaultPath: `${baseName}_rotated.pdf`,
      filters: [{ name: 'PDF Document', extensions: ['pdf'] }],
    });
    if (saveRes.canceled || !saveRes.filePath) return;

    const jobId = crypto.randomUUID();
    setActiveJobId(jobId);
    setResult(null);

    const res = await runJob('rotate-pdf', {
      jobId,
      fileId: file.fileId,
      outputPath: saveRes.filePath,
      angle,
      scope,
      selectedPages,
    });

    if (res.ok) {
      setResult(res);
      toast.success('PDF rotated successfully!');
    } else {
      toast.error(res.error || 'Failed to rotate PDF.');
    }
  };

  const currentJob = activeJobId ? jobs[activeJobId] : null;
  const isProcessing = currentJob?.status === 'processing' || currentJob?.status === 'waiting';

  return (
    <div className="space-y-6 pb-8">
      <ToolHeader
        title="Rotate PDF"
        description="Rotate all pages or selected pages by 90° left, 90° right, or 180°."
        icon="RotateCw"
        accent="from-amber-500 to-orange-600"
      />

      {result ? (
        <ConversionResult
          result={result}
          extraInfo={`Rotated ${scope === 'all' ? 'all pages' : `${selectedPages.length} selected page(s)`} by ${angle}°`}
          onReset={() => {
            setFile(null);
            setSelectedPages([]);
            setResult(null);
            setActiveJobId(null);
          }}
        />
      ) : !file ? (
        <UploadArea
          allowedCategory="pdf"
          multiple={false}
          title="Drop a PDF file to rotate"
          subtitle="Preview rotation live before saving"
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
                Live Rotation Preview
              </h3>
              <PageSelectorGrid
                fileId={file.fileId}
                selectedPages={selectedPages}
                onChange={(pages) => {
                  setSelectedPages(pages);
                  setScope('selected');
                }}
                onPageCountLoaded={setPageCount}
                rotations={previewRotations}
              />
            </div>

            {isProcessing && (
              <div className="p-4 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)]">
                <ProgressBar progress={currentJob.progress} label={currentJob.message} />
              </div>
            )}
          </div>

          <div className="rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)] p-5 space-y-4 h-fit">
            <h3 className="text-sm font-bold text-[var(--color-text)]">Rotation Settings</h3>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[var(--color-muted)]">Rotation Angle</label>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setAngle(-90)}
                  className={`py-2.5 px-2 rounded-xl text-xs font-semibold border flex flex-col items-center gap-1 transition-colors ${
                    angle === -90
                      ? 'bg-[#635BFF] text-white border-[#635BFF]'
                      : 'bg-[var(--color-bg)] border-[var(--color-border)] text-[var(--color-text)]'
                  }`}
                >
                  <RotateCcw className="w-4 h-4" />
                  Left 90°
                </button>
                <button
                  type="button"
                  onClick={() => setAngle(90)}
                  className={`py-2.5 px-2 rounded-xl text-xs font-semibold border flex flex-col items-center gap-1 transition-colors ${
                    angle === 90
                      ? 'bg-[#635BFF] text-white border-[#635BFF]'
                      : 'bg-[var(--color-bg)] border-[var(--color-border)] text-[var(--color-text)]'
                  }`}
                >
                  <RotateCw className="w-4 h-4" />
                  Right 90°
                </button>
                <button
                  type="button"
                  onClick={() => setAngle(180)}
                  className={`py-2.5 px-2 rounded-xl text-xs font-semibold border flex flex-col items-center gap-1 transition-colors ${
                    angle === 180
                      ? 'bg-[#635BFF] text-white border-[#635BFF]'
                      : 'bg-[var(--color-bg)] border-[var(--color-border)] text-[var(--color-text)]'
                  }`}
                >
                  <RefreshCw className="w-4 h-4" />
                  180°
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[var(--color-muted)]">Apply To</label>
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
              onClick={handleRotate}
              className="w-full py-3 rounded-xl text-sm font-semibold bg-[#635BFF] text-white hover:bg-[#5249e5] disabled:opacity-50 inline-flex items-center justify-center gap-2 shadow-sm transition-colors"
            >
              <RotateCw className="w-4 h-4" />
              {isProcessing ? 'Rotating...' : 'Apply Rotation'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
