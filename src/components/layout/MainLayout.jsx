import React, { useState, useEffect } from 'react';
import { Outlet } from 'react-router-dom';
import { X, FileText, ShieldCheck } from 'lucide-react';
import Sidebar from './Sidebar';
import Header from './Header';
import ToastContainer from '../common/Toast';

export default function MainLayout() {
  const [aboutOpen, setAboutOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [appInfo, setAppInfo] = useState({ name: 'PDF Converter Pro', version: '1.0.0' });

  useEffect(() => {
    window.electronAPI?.getAppInfo?.().then((info) => {
      if (info) setAppInfo(info);
    });
  }, []);

  return (
    <div className="h-screen w-screen overflow-hidden flex bg-[var(--color-bg)] text-[var(--color-text)]">
      <Sidebar
        onOpenAbout={() => setAboutOpen(true)}
        mobileOpen={mobileNavOpen}
        onClose={() => setMobileNavOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0 h-full">
        <Header onOpenMenu={() => setMobileNavOpen(true)} />
        <main className="flex-1 overflow-y-auto px-4 py-5 sm:px-6 sm:py-6 md:px-8 md:py-7">
          <div className="max-w-6xl mx-auto">
            <Outlet />
          </div>
        </main>
      </div>

      <ToastContainer />

      {aboutOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)] shadow-xl p-6">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#635BFF] to-[#4776E6] text-white flex items-center justify-center shadow-md">
                  <FileText className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-[var(--color-text)]">{appInfo.name}</h3>
                  <p className="text-xs text-[var(--color-muted)]">Version {appInfo.version}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAboutOpen(false)}
                className="p-1.5 rounded-lg text-[var(--color-muted)] hover:text-[var(--color-text)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="mt-4 text-sm text-[var(--color-muted)] leading-relaxed">
              PDF Converter Pro is an offline-first desktop PDF utility built for privacy and speed.
              Convert, merge, split, compress, rotate, watermark, number, and protect PDF documents
              entirely on your local machine.
            </p>

            <div className="mt-4 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-[var(--color-border)] text-xs space-y-1 text-[var(--color-muted)]">
              <div className="flex items-center gap-1.5 text-[#16A36A] font-semibold">
                <ShieldCheck className="w-4 h-4" />
                Zero Cloud Uploads • No Account Required
              </div>
              {appInfo.electron && <p>Electron: v{appInfo.electron} • Node: v{appInfo.node}</p>}
            </div>

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setAboutOpen(false)}
                className="px-4 py-2 rounded-xl text-sm font-semibold bg-[#635BFF] text-white hover:bg-[#5249e5] transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
