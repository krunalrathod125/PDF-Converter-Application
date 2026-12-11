import React, { useEffect, useState } from 'react';
import { FolderOpen, Trash2, CheckCircle2, AlertCircle } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { useJobs } from '../context/JobContext';
import { useToast } from '../context/ToastContext';
import ConfirmDialog from '../components/common/ConfirmDialog';
import { formatBytes } from '../utils/formatters';

export default function Settings() {
  const { theme, setTheme } = useTheme();
  const { capabilities } = useJobs();
  const { toast } = useToast();

  const [settings, setSettings] = useState(null);
  const [appInfo, setAppInfo] = useState({ name: 'PDF Converter Pro', version: '1.0.0' });
  const [confirmClearHistory, setConfirmClearHistory] = useState(false);

  useEffect(() => {
    window.electronAPI?.getSettings?.().then((res) => {
      if (res?.ok) setSettings(res.settings);
    });
    window.electronAPI?.getAppInfo?.().then((info) => {
      if (info) setAppInfo(info);
    });
  }, []);

  const updateField = async (key, value) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
    const res = await window.electronAPI?.updateSettings?.({ [key]: value });
    if (res?.ok) {
      toast.success('Settings saved.');
    } else {
      toast.error(res?.error || 'Failed to save setting.');
    }
  };

  const handleChooseFolder = async () => {
    const res = await window.electronAPI?.selectFolder?.({ title: 'Choose Default Output Folder' });
    if (!res?.canceled && res?.folderPath) {
      updateField('defaultOutputDir', res.folderPath);
    }
  };

  const handleClearTemp = async () => {
    const res = await window.electronAPI?.clearTempFiles?.();
    if (res?.ok) {
      toast.success(`Temporary files cleared (${formatBytes(res.freedBytes)} freed).`);
    }
  };

  const handleClearHistory = async () => {
    setConfirmClearHistory(false);
    const res = await window.electronAPI?.clearHistory?.();
    if (res?.ok) {
      toast.success('Conversion history cleared.');
    }
  };

  if (!settings) return null;

  return (
    <div className="space-y-6 pb-8 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[var(--color-text)]">Settings</h1>
        <p className="mt-1 text-sm text-[var(--color-muted)]">
          Configure appearance, default conversion preferences, and local storage.
        </p>
      </div>

      {/* Appearance */}
      <section className="rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)] p-5 space-y-4">
        <h2 className="text-sm font-bold text-[var(--color-text)]">Appearance</h2>
        <div className="grid grid-cols-3 gap-2.5">
          {[
            { id: 'light', label: 'Light' },
            { id: 'dark', label: 'Dark' },
            { id: 'system', label: 'System' },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setTheme(opt.id)}
              className={`py-2.5 rounded-xl text-sm font-semibold border transition-colors ${
                theme === opt.id
                  ? 'bg-[#635BFF] text-white border-[#635BFF]'
                  : 'bg-[var(--color-bg)] border-[var(--color-border)] text-[var(--color-text)]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </section>

      {/* Defaults */}
      <section className="rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)] p-5 space-y-4">
        <h2 className="text-sm font-bold text-[var(--color-text)]">Conversion Defaults</h2>

        <div className="space-y-1.5">
          <label className="text-xs font-medium text-[var(--color-muted)]">Default Output Folder</label>
          <div className="flex gap-2">
            <input
              type="text"
              readOnly
              value={settings.defaultOutputDir || ''}
              className="flex-1 px-3 py-2 rounded-xl text-sm bg-[var(--color-bg)] border border-[var(--color-border)] text-[var(--color-text)]"
            />
            <button
              type="button"
              onClick={handleChooseFolder}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold border border-[var(--color-border)] hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <FolderOpen className="w-4 h-4" />
              Browse
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[var(--color-muted)]">Default Image Format</label>
            <select
              value={settings.defaultImageFormat}
              onChange={(e) => updateField('defaultImageFormat', e.target.value)}
              className="w-full px-3 py-2 rounded-xl text-sm bg-[var(--color-bg)] border border-[var(--color-border)]"
            >
              <option value="png">PNG</option>
              <option value="jpg">JPG</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[var(--color-muted)]">
              Default Image Quality ({settings.defaultImageQuality}%)
            </label>
            <input
              type="range"
              min="30"
              max="100"
              step="5"
              value={settings.defaultImageQuality}
              onChange={(e) => updateField('defaultImageQuality', Number(e.target.value))}
              className="w-full accent-[#635BFF] mt-2"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[var(--color-muted)]">Default PDF Page Size</label>
            <select
              value={settings.defaultPageSize}
              onChange={(e) => updateField('defaultPageSize', e.target.value)}
              className="w-full px-3 py-2 rounded-xl text-sm bg-[var(--color-bg)] border border-[var(--color-border)]"
            >
              <option value="A4">A4</option>
              <option value="Letter">Letter</option>
              <option value="Legal">Legal</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[var(--color-muted)]">Default Orientation</label>
            <select
              value={settings.defaultOrientation}
              onChange={(e) => updateField('defaultOrientation', e.target.value)}
              className="w-full px-3 py-2 rounded-xl text-sm bg-[var(--color-bg)] border border-[var(--color-border)]"
            >
              <option value="portrait">Portrait</option>
              <option value="landscape">Landscape</option>
            </select>
          </div>
        </div>
      </section>

      {/* External Engines */}
      <section className="rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)] p-5 space-y-3">
        <h2 className="text-sm font-bold text-[var(--color-text)]">External Conversion Engines</h2>
        <div className="space-y-2 text-xs">
          <div className="flex items-center justify-between p-3 rounded-xl bg-[var(--color-bg)] border border-[var(--color-border)]">
            <span className="font-medium text-[var(--color-text)]">
              LibreOffice (Word / Excel / PowerPoint to PDF)
            </span>
            {capabilities.libreOffice?.available ? (
              <span className="inline-flex items-center gap-1 text-[#16A36A] font-semibold">
                <CheckCircle2 className="w-4 h-4" /> Installed
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-amber-600 font-semibold">
                <AlertCircle className="w-4 h-4" /> Not Installed
              </span>
            )}
          </div>
          <div className="flex items-center justify-between p-3 rounded-xl bg-[var(--color-bg)] border border-[var(--color-border)]">
            <span className="font-medium text-[var(--color-text)]">
              Ghostscript (Advanced PDF Compression)
            </span>
            {capabilities.ghostscript?.available ? (
              <span className="inline-flex items-center gap-1 text-[#16A36A] font-semibold">
                <CheckCircle2 className="w-4 h-4" /> Installed
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-[var(--color-muted)] font-semibold">
                Optional (Built-in fallback active)
              </span>
            )}
          </div>
        </div>
      </section>

      {/* Privacy & Storage */}
      <section className="rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)] p-5 space-y-4">
        <h2 className="text-sm font-bold text-[var(--color-text)]">History & Storage</h2>
        <label className="flex items-center justify-between cursor-pointer">
          <span className="text-sm text-[var(--color-text)]">Save conversion history locally</span>
          <input
            type="checkbox"
            checked={settings.saveHistory !== false}
            onChange={(e) => updateField('saveHistory', e.target.checked)}
            className="w-4 h-4 accent-[#635BFF]"
          />
        </label>

        <div className="flex flex-wrap gap-3 pt-2">
          <button
            type="button"
            onClick={handleClearTemp}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold border border-[var(--color-border)] hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear Temporary Files
          </button>
          <button
            type="button"
            onClick={() => setConfirmClearHistory(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold text-[#E5484D] border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-500/10 hover:bg-rose-100"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear Conversion History
          </button>
        </div>
      </section>

      {/* About */}
      <section className="rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)] p-5 text-xs text-[var(--color-muted)] space-y-1">
        <p className="text-sm font-bold text-[var(--color-text)]">{appInfo.name}</p>
        <p>Version {appInfo.version} • Offline Desktop Edition</p>
      </section>

      <ConfirmDialog
        open={confirmClearHistory}
        title="Clear Conversion History"
        message="Are you sure you want to delete all conversion history records?"
        confirmLabel="Clear History"
        destructive
        onConfirm={handleClearHistory}
        onCancel={() => setConfirmClearHistory(false)}
      />
    </div>
  );
}
