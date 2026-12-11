import React, { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Minimize2, Info } from 'lucide-react';
import ToolHeader from '../components/tools/ToolHeader';
import UploadArea from '../components/common/UploadArea';
import FileCard from '../components/common/FileCard';
import ProgressBar from '../components/common/ProgressBar';
import ConversionResult from '../components/tools/ConversionResult';
import { useJobs } from '../context/JobContext';
import { useToast } from '../context/ToastContext';
import { formatBytes } from '../utils/formatters';

export default function CompressPdf() {
  const location = useLocation();
  const { jobs, capabilities, runJob } = useJobs();
  const { toast } = useToast();

  const [file, setFile] = useState(location.state?.preloadedFiles?.[0] || null);
  const [level, setLevel] = useState('recommended');
  const [activeJobId, setActiveJobId] = useState(null);
  const [result, setResult] = useState(null);
  const [notReducedNote, setNotReducedNote] = useState('');

  const handleCompress = async () => {
    if (!file) return;
    const baseName = file.name.replace(/\.pdf$/i, '');
    const saveRes = await window.electronAPI.selectSavePath({
      title: 'Save Compressed PDF',
      defaultPath: `${baseName}_compressed.pdf`,
      filters: [{ name: 'PDF Document', extensions: ['pdf'] }],
    });
    if (saveRes.canceled || !saveRes.filePath) return;

    const jobId = crypto.randomUUID();
    setActiveJobId(jobId);
    setResult(null);
    setNotReducedNote('');

    const res = await runJob('compress-pdf', {
      jobId,
      fileId: file.fileId,
      outputPath: saveRes.filePath,
      level,
    });

    if (res.ok) {
      if (res.notReduced) {
        setNotReducedNote(res.message);
        toast.info(res.message);
      } else {
        setResult(res);
        toast.success(res.message || 'PDF compressed successfully!');
      }
    } else {
      toast.error(res.error || 'Compression failed.');
    }
  };

  const currentJob = activeJobId ? jobs[activeJobId] : null;
  const isProcessing = currentJob?.status === 'processing' || currentJob?.status === 'waiting';

  return (
    <div className="space-y-6 pb-8">
      <ToolHeader
        title="Compress PDF"
        description="Reduce PDF file size while keeping your original file intact."
        icon="Minimize2"
        accent="from-teal-500 to-emerald-600"
      />

      {!capabilities.ghostscript?.available && (
        <div className="flex items-start gap-3 p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200">
          <Info className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
          <div>
            <p className="font-semibold">Ghostscript not detected — using structural optimization</p>
            <p className="mt-0.5 opacity-90">
              Structural PDF compression is active. For aggressive image downsampling, install
              Ghostscript for Windows and restart the app.
            </p>
          </div>
        </div>
      )}

      {result ? (
        <ConversionResult
          result={result}
          extraInfo={`Original: ${formatBytes(result.inputSize)} → Compressed: ${formatBytes(
            result.outputSize
          )} (${result.reductionPercent}% smaller)`}
          onReset={() => {
            setFile(null);
            setResult(null);
            setNotReducedNote('');
            setActiveJobId(null);
          }}
        />
      ) : !file ? (
        <UploadArea
          allowedCategory="pdf"
          multiple={false}
          title="Drop a PDF file to compress"
          subtitle="Your original file will remain untouched"
          acceptLabel="PDF"
          onFilesSelected={(files) => {
            setFile(files[0]);
            setResult(null);
            setNotReducedNote('');
          }}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-4">
            <FileCard
              file={file}
              onRemove={() => {
                setFile(null);
                setNotReducedNote('');
              }}
            />

            {notReducedNote && (
              <div className="p-4 rounded-2xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 text-sm text-blue-900 dark:text-blue-200">
                {notReducedNote}
              </div>
            )}

            {isProcessing && (
              <div className="p-4 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)]">
                <ProgressBar progress={currentJob.progress} label={currentJob.message} />
              </div>
            )}
          </div>

          <div className="rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)] p-5 space-y-4 h-fit">
            <h3 className="text-sm font-bold text-[var(--color-text)]">Compression Level</h3>

            <div className="space-y-2">
              {[
                { id: 'low', label: 'Low Compression', desc: 'High quality, minimal size reduction' },
                { id: 'recommended', label: 'Recommended Compression', desc: 'Best balance of size and clarity' },
                { id: 'strong', label: 'Strong Compression', desc: 'Smallest file size for web/email' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setLevel(opt.id)}
                  className={`w-full text-left p-3 rounded-xl border transition-colors ${
                    level === opt.id
                      ? 'border-[#635BFF] bg-indigo-50/70 dark:bg-indigo-500/15'
                      : 'border-[var(--color-border)] hover:border-indigo-300'
                  }`}
                >
                  <p className="text-xs font-semibold text-[var(--color-text)]">{opt.label}</p>
                  <p className="text-[11px] text-[var(--color-muted)]">{opt.desc}</p>
                </button>
              ))}
            </div>

            <button
              type="button"
              disabled={isProcessing}
              onClick={handleCompress}
              className="w-full py-3 rounded-xl text-sm font-semibold bg-[#635BFF] text-white hover:bg-[#5249e5] disabled:opacity-50 inline-flex items-center justify-center gap-2 shadow-sm transition-colors"
            >
              <Minimize2 className="w-4 h-4" />
              {isProcessing ? 'Compressing...' : 'Compress PDF'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
