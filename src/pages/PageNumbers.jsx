import React, { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Hash } from 'lucide-react';
import ToolHeader from '../components/tools/ToolHeader';
import UploadArea from '../components/common/UploadArea';
import FileCard from '../components/common/FileCard';
import ProgressBar from '../components/common/ProgressBar';
import ConversionResult from '../components/tools/ConversionResult';
import PdfPreview from '../components/common/PdfPreview';
import { useJobs } from '../context/JobContext';
import { useToast } from '../context/ToastContext';

export default function PageNumbers() {
  const location = useLocation();
  const { jobs, runJob } = useJobs();
  const { toast } = useToast();

  const [file, setFile] = useState(location.state?.preloadedFiles?.[0] || null);
  const [position, setPosition] = useState('bottom-center');
  const [fontSize, setFontSize] = useState(12);
  const [color, setColor] = useState('#172033');
  const [startFromPage, setStartFromPage] = useState(1);
  const [startNumber, setStartNumber] = useState(1);
  const [format, setFormat] = useState('page_n_of_total');
  const [pageCount, setPageCount] = useState(1);
  const [activeJobId, setActiveJobId] = useState(null);
  const [result, setResult] = useState(null);

  const handleApply = async () => {
    if (!file) return;
    const baseName = file.name.replace(/\.pdf$/i, '');
    const saveRes = await window.electronAPI.selectSavePath({
      title: 'Save Numbered PDF',
      defaultPath: `${baseName}_numbered.pdf`,
      filters: [{ name: 'PDF Document', extensions: ['pdf'] }],
    });
    if (saveRes.canceled || !saveRes.filePath) return;

    const jobId = crypto.randomUUID();
    setActiveJobId(jobId);
    setResult(null);

    const res = await runJob('page-numbers', {
      jobId,
      fileId: file.fileId,
      outputPath: saveRes.filePath,
      position,
      fontSize: Number(fontSize),
      color,
      startFromPage: Number(startFromPage),
      startNumber: Number(startNumber),
      format,
    });

    if (res.ok) {
      setResult(res);
      toast.success('Page numbers added successfully!');
    } else {
      toast.error(res.error || 'Failed to add page numbers.');
    }
  };

  const currentJob = activeJobId ? jobs[activeJobId] : null;
  const isProcessing = currentJob?.status === 'processing' || currentJob?.status === 'waiting';

  return (
    <div className="space-y-6 pb-8">
      <ToolHeader
        title="Page Numbers"
        description="Add customizable page numbers to your PDF document."
        icon="Hash"
        accent="from-purple-500 to-indigo-600"
      />

      {result ? (
        <ConversionResult
          result={result}
          extraInfo={`Numbered ${result.pageCount} pages`}
          onReset={() => {
            setFile(null);
            setResult(null);
            setActiveJobId(null);
          }}
        />
      ) : !file ? (
        <UploadArea
          allowedCategory="pdf"
          multiple={false}
          title="Drop a PDF file to add page numbers"
          subtitle="Configure position, starting page, and numbering style"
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
            <PdfPreview
              fileId={file.fileId}
              fileName={file.name}
              onPageCountLoaded={setPageCount}
            />
            {isProcessing && (
              <div className="p-4 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)]">
                <ProgressBar progress={currentJob.progress} label={currentJob.message} />
              </div>
            )}
          </div>

          <div className="rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)] p-5 space-y-4 h-fit">
            <h3 className="text-sm font-bold text-[var(--color-text)]">Numbering Options</h3>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[var(--color-muted)]">Position</label>
              <select
                value={position}
                onChange={(e) => setPosition(e.target.value)}
                className="w-full px-3 py-2 rounded-xl text-sm bg-[var(--color-bg)] border border-[var(--color-border)]"
              >
                <option value="bottom-center">Bottom Center</option>
                <option value="bottom-right">Bottom Right</option>
                <option value="bottom-left">Bottom Left</option>
                <option value="top-center">Top Center</option>
                <option value="top-right">Top Right</option>
                <option value="top-left">Top Left</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[var(--color-muted)]">Format</label>
              <select
                value={format}
                onChange={(e) => setFormat(e.target.value)}
                className="w-full px-3 py-2 rounded-xl text-sm bg-[var(--color-bg)] border border-[var(--color-border)]"
              >
                <option value="number">1, 2, 3</option>
                <option value="page_n">Page 1, Page 2</option>
                <option value="n_of_total">1 / 10, 2 / 10</option>
                <option value="page_n_of_total">Page 1 of 10</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[var(--color-muted)]">Start on Page</label>
                <input
                  type="number"
                  min="1"
                  max={Math.max(1, pageCount)}
                  value={startFromPage}
                  onChange={(e) => setStartFromPage(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl text-sm bg-[var(--color-bg)] border border-[var(--color-border)]"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[var(--color-muted)]">First Number</label>
                <input
                  type="number"
                  min="1"
                  value={startNumber}
                  onChange={(e) => setStartNumber(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl text-sm bg-[var(--color-bg)] border border-[var(--color-border)]"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[var(--color-muted)]">Font Size</label>
                <input
                  type="number"
                  min="8"
                  max="48"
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

            <button
              type="button"
              disabled={isProcessing}
              onClick={handleApply}
              className="w-full py-3 rounded-xl text-sm font-semibold bg-[#635BFF] text-white hover:bg-[#5249e5] disabled:opacity-50 inline-flex items-center justify-center gap-2 shadow-sm transition-colors"
            >
              <Hash className="w-4 h-4" />
              {isProcessing ? 'Adding Numbers...' : 'Add Page Numbers'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
