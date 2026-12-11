import React, { useState, useCallback } from 'react';
import { UploadCloud, FolderOpen } from 'lucide-react';
import { useToast } from '../../context/ToastContext';

const CATEGORY_FILTERS = {
  pdf: [{ name: 'PDF Documents', extensions: ['pdf'] }],
  image: [{ name: 'Images', extensions: ['jpg', 'jpeg', 'png', 'webp'] }],
  word: [{ name: 'Word Documents', extensions: ['docx', 'doc'] }],
  excel: [{ name: 'Excel Spreadsheets', extensions: ['xlsx', 'xls'] }],
  powerpoint: [{ name: 'PowerPoint Presentations', extensions: ['pptx', 'ppt'] }],
};

export default function UploadArea({
  allowedCategory = null,
  multiple = false,
  title = 'Drop your files here',
  subtitle = 'or click to browse from your computer',
  acceptLabel = '',
  onFilesSelected,
  compact = false,
}) {
  const [isDragging, setIsDragging] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();

  const handleSelectClick = useCallback(async () => {
    if (!window.electronAPI?.selectFiles) {
      toast.error('File selection is only available inside the desktop application.');
      return;
    }
    setIsLoading(true);
    try {
      const filters = allowedCategory && CATEGORY_FILTERS[allowedCategory]
        ? CATEGORY_FILTERS[allowedCategory]
        : undefined;

      const res = await window.electronAPI.selectFiles({
        multiple,
        allowedCategory,
        filters,
      });

      if (res?.errors?.length) {
        for (const err of res.errors) {
          toast.error(err.file ? `${err.file}: ${err.error}` : err.error);
        }
      }

      if (!res?.canceled && res?.files?.length) {
        onFilesSelected?.(res.files);
      }
    } catch (err) {
      toast.error(err?.message || 'Failed to select files.');
    } finally {
      setIsLoading(false);
    }
  }, [allowedCategory, multiple, onFilesSelected, toast]);

  const handleDrop = useCallback(
    async (e) => {
      e.preventDefault();
      e.stopPropagation();
      setIsDragging(false);

      const dropped = Array.from(e.dataTransfer?.files || []);
      if (!dropped.length) return;

      const selectedList = multiple ? dropped : [dropped[0]];
      const filePaths = selectedList
        .map((f) => window.electronAPI?.getPathForFile?.(f) || f.path || '')
        .filter(Boolean);

      if (!filePaths.length) {
        toast.error('Could not read dropped file paths.');
        return;
      }

      setIsLoading(true);
      try {
        const res = await window.electronAPI.registerDroppedFiles({
          filePaths,
          allowedCategory,
        });

        if (res?.errors?.length) {
          for (const err of res.errors) {
            toast.error(err.file ? `${err.file}: ${err.error}` : err.error);
          }
        }
        if (res?.files?.length) {
          onFilesSelected?.(res.files);
        }
      } catch (err) {
        toast.error(err?.message || 'Failed to load dropped files.');
      } finally {
        setIsLoading(false);
      }
    },
    [allowedCategory, multiple, onFilesSelected, toast]
  );

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragging(true);
      }}
      onDragLeave={(e) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragging(false);
      }}
      onDrop={handleDrop}
      onClick={handleSelectClick}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleSelectClick();
        }
      }}
      className={`group cursor-pointer rounded-2xl border-2 border-dashed transition-all duration-200 flex flex-col items-center justify-center text-center ${
        compact ? 'py-7 px-5' : 'py-12 px-6'
      } ${
        isDragging
          ? 'border-[#635BFF] bg-indigo-50/70 dark:bg-indigo-500/10 scale-[1.005]'
          : 'border-[var(--color-border)] bg-[var(--color-surface)] hover:border-[#635BFF]/60 hover:bg-indigo-50/30 dark:hover:bg-indigo-500/5'
      }`}
    >
      <div
        className={`rounded-2xl flex items-center justify-center transition-transform duration-200 group-hover:scale-105 ${
          compact ? 'w-11 h-11 mb-3' : 'w-14 h-14 mb-4'
        } bg-gradient-to-br from-[#635BFF] to-[#4776E6] text-white shadow-md shadow-indigo-500/20`}
      >
        <UploadCloud className={compact ? 'w-5 h-5' : 'w-7 h-7'} />
      </div>

      <p className="text-base font-semibold text-[var(--color-text)]">
        {isLoading ? 'Validating files...' : title}
      </p>
      <p className="mt-1 text-sm text-[var(--color-muted)]">{subtitle}</p>

      <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
        <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-[#635BFF] text-white shadow-xs group-hover:bg-[#5249e5] transition-colors">
          <FolderOpen className="w-3.5 h-3.5" />
          Choose {multiple ? 'Files' : 'File'}
        </span>
        {acceptLabel && (
          <span className="px-2.5 py-1 rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-800 text-[var(--color-muted)]">
            {acceptLabel}
          </span>
        )}
      </div>
    </div>
  );
}
