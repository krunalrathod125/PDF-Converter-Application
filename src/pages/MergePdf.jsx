import React, { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Combine, Plus, Eye } from 'lucide-react';
import ToolHeader from '../components/tools/ToolHeader';
import UploadArea from '../components/common/UploadArea';
import FileList from '../components/common/FileList';
import ProgressBar from '../components/common/ProgressBar';
import ConversionResult from '../components/tools/ConversionResult';
import PdfPreview from '../components/common/PdfPreview';
import { useJobs } from '../context/JobContext';
import { useToast } from '../context/ToastContext';

export default function MergePdf() {
  const location = useLocation();
  const { jobs, runJob } = useJobs();
  const { toast } = useToast();

  const [files, setFiles] = useState(location.state?.preloadedFiles || []);
  const [previewFile, setPreviewFile] = useState(null);
  const [activeJobId, setActiveJobId] = useState(null);
  const [result, setResult] = useState(null);

  const handleFilesAdded = (newFiles) => {
    setFiles((prev) => [...prev, ...newFiles]);
    setResult(null);
  };

  const handleRemove = (fileId) => {
    setFiles((prev) => prev.filter((f) => f.fileId !== fileId));
    if (previewFile?.fileId === fileId) setPreviewFile(null);
    window.electronAPI?.unregisterFile?.(fileId);
  };

  const handleMerge = async () => {
    if (files.length < 2) {
      toast.warning('Please add at least 2 PDF files to merge.');
      return;
    }

    const saveRes = await window.electronAPI.selectSavePath({
      title: 'Save Merged PDF',
      defaultPath: 'merged-document.pdf',
      filters: [{ name: 'PDF Document', extensions: ['pdf'] }],
    });
    if (saveRes.canceled || !saveRes.filePath) return;

    const jobId = crypto.randomUUID();
    setActiveJobId(jobId);
    setResult(null);

    const res = await runJob('merge-pdf', {
      jobId,
      fileIds: files.map((f) => f.fileId),
      outputPath: saveRes.filePath,
    });

    if (res.ok) {
      setResult(res);
      toast.success('PDF files merged successfully!');
    } else {
      toast.error(res.error || 'Failed to merge PDFs.');
    }
  };

  const currentJob = activeJobId ? jobs[activeJobId] : null;
  const isProcessing = currentJob?.status === 'processing' || currentJob?.status === 'waiting';

  return (
    <div className="space-y-6 pb-8">
      <ToolHeader
        title="Merge PDF"
        description="Combine multiple PDF documents into a single file in your preferred order."
        icon="Combine"
        accent="from-indigo-500 to-blue-600"
      />

      {result ? (
        <ConversionResult
          result={result}
          extraInfo={`Combined ${files.length} PDFs (${result.pageCount} total pages)`}
          onReset={() => {
            setFiles([]);
            setPreviewFile(null);
            setResult(null);
            setActiveJobId(null);
          }}
        />
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-4">
              {files.length === 0 ? (
                <UploadArea
                  allowedCategory="pdf"
                  multiple
                  title="Drop PDF files to merge"
                  subtitle="Select 2 or more PDFs and arrange their order"
                  acceptLabel="PDF"
                  onFilesSelected={handleFilesAdded}
                />
              ) : (
                <>
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-semibold text-[var(--color-text)]">
                      PDF Queue ({files.length} file{files.length > 1 ? 's' : ''})
                    </p>
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await window.electronAPI.selectFiles({
                          multiple: true,
                          allowedCategory: 'pdf',
                          filters: [{ name: 'PDF Documents', extensions: ['pdf'] }],
                        });
                        if (!res?.canceled && res?.files?.length) handleFilesAdded(res.files);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-indigo-50 dark:bg-indigo-500/15 text-[#635BFF] hover:bg-indigo-100 transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add PDFs
                    </button>
                  </div>

                  <FileList
                    files={files}
                    reorderable
                    onReorder={setFiles}
                    onRemove={handleRemove}
                  />
                </>
              )}

              {isProcessing && (
                <div className="p-4 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)]">
                  <ProgressBar progress={currentJob.progress} label={currentJob.message} />
                </div>
              )}
            </div>

            <div className="rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)] p-5 space-y-4 h-fit">
              <h3 className="text-sm font-bold text-[var(--color-text)]">Merge Options</h3>
              <p className="text-xs text-[var(--color-muted)] leading-relaxed">
                Use the up/down arrows to reorder documents before merging. You can also preview any
                selected PDF below.
              </p>

              {files.length > 0 && (
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[var(--color-muted)]">Preview File</label>
                  <div className="flex flex-wrap gap-1.5">
                    {files.map((f, i) => (
                      <button
                        key={f.fileId}
                        type="button"
                        onClick={() => setPreviewFile(f)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors ${
                          previewFile?.fileId === f.fileId
                            ? 'border-[#635BFF] bg-indigo-50 dark:bg-indigo-500/15 text-[#635BFF]'
                            : 'border-[var(--color-border)] text-[var(--color-muted)] hover:text-[var(--color-text)]'
                        }`}
                      >
                        <Eye className="w-3 h-3" />#{i + 1}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <button
                type="button"
                disabled={files.length < 2 || isProcessing}
                onClick={handleMerge}
                className="w-full py-3 rounded-xl text-sm font-semibold bg-[#635BFF] text-white hover:bg-[#5249e5] disabled:opacity-50 disabled:pointer-events-none inline-flex items-center justify-center gap-2 shadow-sm transition-colors"
              >
                <Combine className="w-4 h-4" />
                {isProcessing ? 'Merging...' : 'Merge PDFs'}
              </button>
            </div>
          </div>

          {previewFile && (
            <PdfPreview fileId={previewFile.fileId} fileName={previewFile.name} />
          )}
        </div>
      )}
    </div>
  );
}
