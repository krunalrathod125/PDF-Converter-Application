import React, { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Lock, Unlock, Eye, EyeOff } from 'lucide-react';
import ToolHeader from '../components/tools/ToolHeader';
import UploadArea from '../components/common/UploadArea';
import FileCard from '../components/common/FileCard';
import ProgressBar from '../components/common/ProgressBar';
import ConversionResult from '../components/tools/ConversionResult';
import { useJobs } from '../context/JobContext';
import { useToast } from '../context/ToastContext';

export default function ProtectPdf() {
  const location = useLocation();
  const { jobs, runJob } = useJobs();
  const { toast } = useToast();

  const [file, setFile] = useState(location.state?.preloadedFiles?.[0] || null);
  const [mode, setMode] = useState('protect'); // 'protect' | 'unlock'
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [activeJobId, setActiveJobId] = useState(null);
  const [result, setResult] = useState(null);

  const handleSubmit = async () => {
    if (!file) return;
    if (!password) {
      toast.warning('Please enter a password.');
      return;
    }
    if (mode === 'protect' && password !== confirmPassword) {
      toast.error('Passwords do not match.');
      return;
    }

    const baseName = file.name.replace(/\.pdf$/i, '');
    const suffix = mode === 'protect' ? '_protected' : '_unlocked';
    const saveRes = await window.electronAPI.selectSavePath({
      title: mode === 'protect' ? 'Save Protected PDF' : 'Save Unlocked PDF',
      defaultPath: `${baseName}${suffix}.pdf`,
      filters: [{ name: 'PDF Document', extensions: ['pdf'] }],
    });
    if (saveRes.canceled || !saveRes.filePath) return;

    const jobId = crypto.randomUUID();
    setActiveJobId(jobId);
    setResult(null);

    const res = await runJob('protect-pdf', {
      jobId,
      fileId: file.fileId,
      outputPath: saveRes.filePath,
      mode,
      password,
    });

    if (res.ok) {
      setResult(res);
      toast.success(
        mode === 'protect'
          ? 'PDF encrypted with password protection!'
          : 'Password removed from PDF!'
      );
    } else {
      toast.error(res.error || 'Operation failed.');
    }
  };

  const currentJob = activeJobId ? jobs[activeJobId] : null;
  const isProcessing = currentJob?.status === 'processing' || currentJob?.status === 'waiting';

  return (
    <div className="space-y-6 pb-8">
      <ToolHeader
        title="Protect & Unlock PDF"
        description="Encrypt PDF documents with a password or remove password protection when authorized."
        icon="Lock"
        accent="from-rose-500 to-red-600"
      />

      {result ? (
        <ConversionResult
          result={result}
          extraInfo={mode === 'protect' ? 'Encrypted PDF saved' : 'Decrypted PDF saved'}
          onReset={() => {
            setFile(null);
            setPassword('');
            setConfirmPassword('');
            setResult(null);
            setActiveJobId(null);
          }}
        />
      ) : !file ? (
        <UploadArea
          allowedCategory="pdf"
          multiple={false}
          title="Drop a PDF file to protect or unlock"
          subtitle="All encryption and decryption happens locally on your device"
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
            {isProcessing && (
              <div className="p-4 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)]">
                <ProgressBar progress={currentJob.progress} label={currentJob.message} />
              </div>
            )}
          </div>

          <div className="rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)] p-5 space-y-4 h-fit">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setMode('protect')}
                className={`py-2.5 rounded-xl text-xs font-semibold border inline-flex items-center justify-center gap-1.5 transition-colors ${
                  mode === 'protect'
                    ? 'bg-[#635BFF] text-white border-[#635BFF]'
                    : 'bg-[var(--color-bg)] border-[var(--color-border)] text-[var(--color-text)]'
                }`}
              >
                <Lock className="w-3.5 h-3.5" />
                Protect PDF
              </button>
              <button
                type="button"
                onClick={() => setMode('unlock')}
                className={`py-2.5 rounded-xl text-xs font-semibold border inline-flex items-center justify-center gap-1.5 transition-colors ${
                  mode === 'unlock'
                    ? 'bg-[#635BFF] text-white border-[#635BFF]'
                    : 'bg-[var(--color-bg)] border-[var(--color-border)] text-[var(--color-text)]'
                }`}
              >
                <Unlock className="w-3.5 h-3.5" />
                Unlock PDF
              </button>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[var(--color-muted)]">
                {mode === 'protect' ? 'Set Password' : 'Current PDF Password'}
              </label>
              <div className="relative">
                <input
                  type={showPass ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password..."
                  className="w-full pl-3 pr-9 py-2 rounded-xl text-sm bg-[var(--color-bg)] border border-[var(--color-border)] text-[var(--color-text)]"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((s) => !s)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--color-muted)]"
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {mode === 'protect' && (
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[var(--color-muted)]">
                  Confirm Password
                </label>
                <input
                  type={showPass ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password..."
                  className="w-full px-3 py-2 rounded-xl text-sm bg-[var(--color-bg)] border border-[var(--color-border)] text-[var(--color-text)]"
                />
              </div>
            )}

            <button
              type="button"
              disabled={isProcessing}
              onClick={handleSubmit}
              className="w-full py-3 rounded-xl text-sm font-semibold bg-[#635BFF] text-white hover:bg-[#5249e5] disabled:opacity-50 inline-flex items-center justify-center gap-2 shadow-sm transition-colors"
            >
              {mode === 'protect' ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4" />}
              {isProcessing
                ? 'Processing...'
                : mode === 'protect'
                ? 'Encrypt & Save PDF'
                : 'Remove Password & Save'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
