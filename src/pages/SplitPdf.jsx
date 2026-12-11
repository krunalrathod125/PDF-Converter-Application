import React, { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Scissors } from 'lucide-react';
import ToolHeader from '../components/tools/ToolHeader';
import UploadArea from '../components/common/UploadArea';
import FileCard from '../components/common/FileCard';
import PageSelectorGrid from '../components/common/PageSelectorGrid';
import ProgressBar from '../components/common/ProgressBar';
import ConversionResult from '../components/tools/ConversionResult';
import { useJobs } from '../context/JobContext';
import { useToast } from '../context/ToastContext';

export default function SplitPdf() {
  const location = useLocation();
  const { jobs, runJob } = useJobs();
  const { toast } = useToast();

  const [file, setFile] = useState(location.state?.preloadedFiles?.[0] || null);
  const [mode, setMode] = useState('extract'); // 'every' | 'extract' | 'ranges' | 'equal'
  const [selectedPages, setSelectedPages] = useState([]);
  const [rangesText, setRangesText] = useState('1-2');
  const [groupSize, setGroupSize] = useState(2);
  const [pageCount, setPageCount] = useState(0);
  const [activeJobId, setActiveJobId] = useState(null);
  const [result, setResult] = useState(null);

  const handleSplit = async () => {
    if (!file) return;
    if (mode === 'extract' && selectedPages.length === 0) {
      toast.warning('Please select at least one page to extract.');
      return;
    }

    const folderRes = await window.electronAPI.selectFolder({
      title: 'Select Output Folder for Split PDFs',
    });
    if (folderRes.canceled || !folderRes.folderPath) return;

    const jobId = crypto.randomUUID();
    setActiveJobId(jobId);
    setResult(null);

    const res = await runJob('split-pdf', {
      jobId,
      fileId: file.fileId,
      outputDir: folderRes.folderPath,
      mode,
      selectedPages,
      rangesText,
      groupSize: Number(groupSize),
    });

    if (res.ok) {
      setResult(res);
      toast.success('PDF split completed successfully!');
    } else {
      toast.error(res.error || 'Failed to split PDF.');
    }
  };

  const currentJob = activeJobId ? jobs[activeJobId] : null;
  const isProcessing = currentJob?.status === 'processing' || currentJob?.status === 'waiting';

  return (
    <div className="space-y-6 pb-8">
      <ToolHeader
        title="Split PDF"
        description="Extract specific pages, split by page ranges, or burst every page into separate PDFs."
        icon="Scissors"
        accent="from-pink-500 to-rose-600"
      />

      {result ? (
        <ConversionResult
          result={result}
          extraInfo={`Created ${result.outputFiles?.length || 1} PDF file(s)`}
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
          title="Drop a PDF file to split"
          subtitle="Choose pages or ranges to extract"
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
            <FileCard
              file={file}
              onRemove={() => {
                setFile(null);
                setSelectedPages([]);
              }}
            />

            <div className="rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)] p-4">
              <h3 className="text-sm font-bold text-[var(--color-text)] mb-3">
                Page Thumbnails {pageCount > 0 ? `(${pageCount} pages)` : ''}
              </h3>
              <PageSelectorGrid
                fileId={file.fileId}
                selectedPages={selectedPages}
                onChange={(pages) => {
                  setSelectedPages(pages);
                  if (mode !== 'extract') setMode('extract');
                }}
                onPageCountLoaded={setPageCount}
              />
            </div>

            {isProcessing && (
              <div className="p-4 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)]">
                <ProgressBar progress={currentJob.progress} label={currentJob.message} />
              </div>
            )}
          </div>

          <div className="rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)] p-5 space-y-4 h-fit">
            <h3 className="text-sm font-bold text-[var(--color-text)]">Split Mode</h3>

            <div className="space-y-2">
              {[
                { id: 'extract', label: 'Extract Selected Pages', desc: 'Save clicked pages into one PDF' },
                { id: 'every', label: 'Split Every Page', desc: 'One PDF file per page' },
                { id: 'ranges', label: 'Split by Page Ranges', desc: 'e.g. 1-3, 4-6, 8' },
                { id: 'equal', label: 'Split into Equal Groups', desc: 'Fixed pages per PDF' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setMode(opt.id)}
                  className={`w-full text-left p-3 rounded-xl border transition-colors ${
                    mode === opt.id
                      ? 'border-[#635BFF] bg-indigo-50/70 dark:bg-indigo-500/15'
                      : 'border-[var(--color-border)] hover:border-indigo-300'
                  }`}
                >
                  <p className="text-xs font-semibold text-[var(--color-text)]">{opt.label}</p>
                  <p className="text-[11px] text-[var(--color-muted)]">{opt.desc}</p>
                </button>
              ))}
            </div>

            {mode === 'ranges' && (
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[var(--color-muted)]">
                  Page Ranges (comma-separated)
                </label>
                <input
                  type="text"
                  value={rangesText}
                  onChange={(e) => setRangesText(e.target.value)}
                  placeholder="1-3, 4-5, 7"
                  className="w-full px-3 py-2 rounded-xl text-sm bg-[var(--color-bg)] border border-[var(--color-border)] text-[var(--color-text)]"
                />
              </div>
            )}

            {mode === 'equal' && (
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[var(--color-muted)]">
                  Pages per Group
                </label>
                <input
                  type="number"
                  min="1"
                  max={Math.max(1, pageCount)}
                  value={groupSize}
                  onChange={(e) => setGroupSize(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl text-sm bg-[var(--color-bg)] border border-[var(--color-border)] text-[var(--color-text)]"
                />
              </div>
            )}

            <button
              type="button"
              disabled={isProcessing}
              onClick={handleSplit}
              className="w-full py-3 rounded-xl text-sm font-semibold bg-[#635BFF] text-white hover:bg-[#5249e5] disabled:opacity-50 inline-flex items-center justify-center gap-2 shadow-sm transition-colors"
            >
              <Scissors className="w-4 h-4" />
              {isProcessing ? 'Splitting...' : 'Split PDF'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
