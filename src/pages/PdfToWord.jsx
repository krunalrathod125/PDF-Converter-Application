import React, { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { FileType2, Info } from 'lucide-react';
import ToolHeader from '../components/tools/ToolHeader';
import UploadArea from '../components/common/UploadArea';
import FileCard from '../components/common/FileCard';
import ProgressBar from '../components/common/ProgressBar';
import ConversionResult from '../components/tools/ConversionResult';
import { useJobs } from '../context/JobContext';
import { useToast } from '../context/ToastContext';

export default function PdfToWord() {
  const location = useLocation();
  const { jobs, runJob } = useJobs();
  const { toast } = useToast();

  const [file, setFile] = useState(location.state?.preloadedFiles?.[0] || null);
  const [activeJobId, setActiveJobId] = useState(null);
  const [result, setResult] = useState(null);

  const handleConvert = async () => {
    if (!file) return;
    const baseName = file.name.replace(/\.pdf$/i, '');
    const saveRes = await window.electronAPI.selectSavePath({
      title: 'Save Word Document As',
      defaultPath: `${baseName}.docx`,
      filters: [{ name: 'Word Document', extensions: ['docx'] }],
    });
    if (saveRes.canceled || !saveRes.filePath) return;

    const jobId = crypto.randomUUID();
    setActiveJobId(jobId);
    setResult(null);

    const res = await runJob('pdf-to-word', {
      jobId,
      fileId: file.fileId,
      outputPath: saveRes.filePath,
    });

    if (res.ok) {
      setResult(res);
      toast.success('PDF converted to Word (.docx) successfully!');
    } else {
      toast.error(res.error || 'Failed to convert PDF to Word.');
    }
  };

  const currentJob = activeJobId ? jobs[activeJobId] : null;
  const isProcessing = currentJob?.status === 'processing' || currentJob?.status === 'waiting';

  return (
    <div className="space-y-6 pb-8">
      <ToolHeader
        title="PDF to Word"
        description="Extract text and headings from a PDF into an editable DOCX document."
        icon="FileType2"
        accent="from-violet-500 to-purple-600"
      />

      <div className="flex items-start gap-3 p-4 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800 text-xs text-indigo-950 dark:text-indigo-200">
        <Info className="w-4 h-4 shrink-0 mt-0.5 text-[#635BFF]" />
        <p className="leading-relaxed">
          Text, paragraphs, and headings are extracted locally into a standard DOCX file. Complex
          layouts, multi-column designs, tables, and embedded images may not preserve exact visual
          positioning.
        </p>
      </div>

      {result ? (
        <ConversionResult
          result={result}
          extraInfo={`Extracted ${result.pageCount} page(s) into DOCX`}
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
          title="Drop a PDF file to convert to Word"
          subtitle="Generates an editable .docx document locally"
          acceptLabel="PDF"
          onFilesSelected={(files) => {
            setFile(files[0]);
            setResult(null);
          }}
        />
      ) : (
        <div className="space-y-4 max-w-2xl">
          <FileCard file={file} onRemove={() => setFile(null)} />

          {isProcessing && (
            <div className="p-4 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)]">
              <ProgressBar progress={currentJob.progress} label={currentJob.message} />
            </div>
          )}

          <button
            type="button"
            disabled={isProcessing}
            onClick={handleConvert}
            className="px-6 py-3 rounded-xl text-sm font-semibold bg-[#635BFF] text-white hover:bg-[#5249e5] disabled:opacity-50 inline-flex items-center gap-2 shadow-sm transition-colors"
          >
            <FileType2 className="w-4 h-4" />
            {isProcessing ? 'Converting...' : 'Convert to Word (.docx)'}
          </button>
        </div>
      )}
    </div>
  );
}
