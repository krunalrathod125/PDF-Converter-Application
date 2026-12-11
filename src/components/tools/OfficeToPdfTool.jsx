import React, { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { AlertTriangle, FileText } from 'lucide-react';
import ToolHeader from './ToolHeader';
import UploadArea from '../common/UploadArea';
import FileCard from '../common/FileCard';
import ProgressBar from '../common/ProgressBar';
import ConversionResult from './ConversionResult';
import { useJobs } from '../../context/JobContext';
import { useToast } from '../../context/ToastContext';

export default function OfficeToPdfTool({
  title,
  description,
  icon,
  accent,
  allowedCategory,
  acceptLabel,
  jobType,
}) {
  const location = useLocation();
  const { jobs, capabilities, runJob } = useJobs();
  const { toast } = useToast();

  const [file, setFile] = useState(location.state?.preloadedFiles?.[0] || null);
  const [activeJobId, setActiveJobId] = useState(null);
  const [result, setResult] = useState(null);

  const libreOfficeReady = capabilities.libreOffice?.available;

  const handleConvert = async () => {
    if (!file) return;
    const baseName = file.name.replace(/\.[^.]+$/, '');
    const saveRes = await window.electronAPI.selectSavePath({
      title: 'Save PDF As',
      defaultPath: `${baseName}.pdf`,
      filters: [{ name: 'PDF Document', extensions: ['pdf'] }],
    });
    if (saveRes.canceled || !saveRes.filePath) return;

    const jobId = crypto.randomUUID();
    setActiveJobId(jobId);
    setResult(null);

    const res = await runJob(jobType, {
      jobId,
      fileId: file.fileId,
      outputPath: saveRes.filePath,
    });

    if (res.ok) {
      setResult(res);
      toast.success('Document converted to PDF successfully!');
    } else {
      toast.error(res.error || 'Conversion failed.');
    }
  };

  const currentJob = activeJobId ? jobs[activeJobId] : null;
  const isProcessing = currentJob?.status === 'processing' || currentJob?.status === 'waiting';

  return (
    <div className="space-y-6 pb-8">
      <ToolHeader title={title} description={description} icon={icon} accent={accent} />

      {!libreOfficeReady && (
        <div className="flex items-start gap-3 p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200">
          <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 text-amber-600" />
          <div>
            <p className="font-semibold text-sm">LibreOffice Required for Office Conversions</p>
            <p className="mt-1 leading-relaxed opacity-90">
              LibreOffice was not detected on this Windows PC. To convert {acceptLabel} files offline,
              install LibreOffice from <span className="font-semibold">libreoffice.org</span> and
              restart PDF Converter Pro.
            </p>
          </div>
        </div>
      )}

      {result ? (
        <ConversionResult
          result={result}
          extraInfo="Converted using LibreOffice headless engine"
          onReset={() => {
            setFile(null);
            setResult(null);
            setActiveJobId(null);
          }}
        />
      ) : !file ? (
        <UploadArea
          allowedCategory={allowedCategory}
          multiple={false}
          title={`Drop a ${acceptLabel} file here`}
          subtitle="Converted offline to a high-fidelity PDF"
          acceptLabel={acceptLabel}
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
            <FileText className="w-4 h-4" />
            {isProcessing ? 'Converting...' : 'Convert to PDF'}
          </button>
        </div>
      )}
    </div>
  );
}
