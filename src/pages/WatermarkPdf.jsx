import React, { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Droplets } from 'lucide-react';
import ToolHeader from '../components/tools/ToolHeader';
import UploadArea from '../components/common/UploadArea';
import FileCard from '../components/common/FileCard';
import PageSelectorGrid from '../components/common/PageSelectorGrid';
import ProgressBar from '../components/common/ProgressBar';
import ConversionResult from '../components/tools/ConversionResult';
import { useJobs } from '../context/JobContext';
import { useToast } from '../context/ToastContext';

export default function WatermarkPdf() {
  const location = useLocation();
  const { jobs, runJob } = useJobs();
  const { toast } = useToast();

  const [file, setFile] = useState(location.state?.preloadedFiles?.[0] || null);
  const [text, setText] = useState('CONFIDENTIAL');
  const [fontSize, setFontSize] = useState(48);
  const [color, setColor] = useState('#635BFF');
  const [opacity, setOpacity] = useState(0.25);
  const [rotation, setRotation] = useState(45);
  const [position, setPosition] = useState('center');
  const [scope, setScope] = useState('all');
  const [selectedPages, setSelectedPages] = useState([]);
  const [activeJobId, setActiveJobId] = useState(null);
  const [result, setResult] = useState(null);

  const handleApply = async () => {
    if (!file) return;
    if (!text.trim()) {
      toast.warning('Please enter watermark text.');
      return;
    }
    if (scope === 'selected' && selectedPages.length === 0) {
      toast.warning('Please select at least one page.');
      return;
    }

    const baseName = file.name.replace(/\.pdf$/i, '');
    const saveRes = await window.electronAPI.selectSavePath({
      title: 'Save Watermarked PDF',
      defaultPath: `${baseName}_watermarked.pdf`,
      filters: [{ name: 'PDF Document', extensions: ['pdf'] }],
    });
    if (saveRes.canceled || !saveRes.filePath) return;

    const jobId = crypto.randomUUID();
    setActiveJobId(jobId);
    setResult(null);

    const res = await runJob('watermark-pdf', {
      jobId,
      fileId: file.fileId,
      outputPath: saveRes.filePath,
      text,
      fontSize: Number(fontSize),
      color,
      opacity: Number(opacity),
      rotation: Number(rotation),
      position,
      scope,
      selectedPages,
    });

    if (res.ok) {
      setResult(res);
      toast.success('Watermark added successfully!');
    } else {
      toast.error(res.error || 'Failed to add watermark.');
    }
  };

  const currentJob = activeJobId ? jobs[activeJobId] : null;
  const isProcessing = currentJob?.status === 'processing' || currentJob?.status === 'waiting';

  return (
    <div className="space-y-6 pb-8">
      <ToolHeader
        title="Watermark PDF"
        description="Stamp custom text watermarks across all or selected pages."
        icon="Droplets"
        accent="from-cyan-500 to-blue-600"
      />

      {result ? (
        <ConversionResult
          result={result}
          extraInfo={`Applied "${text}" watermark`}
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
          title="Drop a PDF file to watermark"
          subtitle="Customize text, color, opacity, rotation, and position"
          acceptLabel="PDF"
          onFilesSelected={(files) => {
            setFile(files[0]);
            setResult(null);
          }}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-4">
            <FileCard file={file} onRemove={() => setFile(null)} />

            {scope === 'selected' && (
              <div className="rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)] p-4">
                <h3 className="text-sm font-bold text-[var(--color-text)] mb-3">Select Pages</h3>
                <PageSelectorGrid
                  fileId={file.fileId}
                  selectedPages={selectedPages}
                  onChange={setSelectedPages}
                />
              </div>
            )}

            {isProcessing && (
              <div className="p-4 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)]">
                <ProgressBar progress={currentJob.progress} label={currentJob.message} />
              </div>
            )}
          </div>

          <div className="rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)] p-5 space-y-4 h-fit">
            <h3 className="text-sm font-bold text-[var(--color-text)]">Watermark Settings</h3>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[var(--color-muted)]">Watermark Text</label>
              <input
                type="text"
                value={text}
                onChange={(e) => setText(e.target.value)}
                className="w-full px-3 py-2 rounded-xl text-sm bg-[var(--color-bg)] border border-[var(--color-border)] text-[var(--color-text)]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[var(--color-muted)]">Font Size</label>
                <input
                  type="number"
                  min="8"
                  max="180"
                  value={fontSize}
                  onChange={(e) => setFontSize(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl text-sm bg-[var(--color-bg)] border border-[var(--color-border)]"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[var(--color-muted)]">Color</label>
                <input
                  type="color"
                  value={color}
                  onChange={(e) => setColor(e.target.value)}
                  className="w-full h-9 rounded-xl cursor-pointer bg-[var(--color-bg)] border border-[var(--color-border)] p-1"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="font-medium text-[var(--color-muted)]">Transparency</span>
                <span className="font-semibold text-[var(--color-text)]">
                  {Math.round(opacity * 100)}%
                </span>
              </div>
              <input
                type="range"
                min="0.05"
                max="1"
                step="0.05"
                value={opacity}
                onChange={(e) => setOpacity(Number(e.target.value))}
                className="w-full accent-[#635BFF]"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="font-medium text-[var(--color-muted)]">Rotation</span>
                <span className="font-semibold text-[var(--color-text)]">{rotation}°</span>
              </div>
              <input
                type="range"
                min="-90"
                max="90"
                step="5"
                value={rotation}
                onChange={(e) => setRotation(Number(e.target.value))}
                className="w-full accent-[#635BFF]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[var(--color-muted)]">Position</label>
              <select
                value={position}
                onChange={(e) => setPosition(e.target.value)}
                className="w-full px-3 py-2 rounded-xl text-sm bg-[var(--color-bg)] border border-[var(--color-border)]"
              >
                <option value="center">Center</option>
                <option value="top-left">Top Left</option>
                <option value="top-right">Top Right</option>
                <option value="bottom-left">Bottom Left</option>
                <option value="bottom-right">Bottom Right</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[var(--color-muted)]">Pages</label>
              <div className="grid grid-cols-2 gap-2">
                {['all', 'selected'].map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setScope(s)}
                    className={`py-2 rounded-xl text-xs font-semibold capitalize border transition-colors ${
                      scope === s
                        ? 'bg-[#635BFF] text-white border-[#635BFF]'
                        : 'bg-[var(--color-bg)] border-[var(--color-border)] text-[var(--color-text)]'
                    }`}
                  >
                    {s === 'all' ? 'All Pages' : `Selected (${selectedPages.length})`}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              disabled={isProcessing}
              onClick={handleApply}
              className="w-full py-3 rounded-xl text-sm font-semibold bg-[#635BFF] text-white hover:bg-[#5249e5] disabled:opacity-50 inline-flex items-center justify-center gap-2 shadow-sm transition-colors"
            >
              <Droplets className="w-4 h-4" />
              {isProcessing ? 'Applying...' : 'Apply Watermark'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
