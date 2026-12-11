import React, { useCallback, useEffect, useState } from 'react';
import { ShieldAlert, Copy, Check, RefreshCw, Power, Loader2 } from 'lucide-react';

export default function AuthGate({ children }) {
  const [status, setStatus] = useState('checking'); // 'checking' | 'authorized' | 'denied'
  const [authResult, setAuthResult] = useState(null);
  const [copied, setCopied] = useState(false);

  const verify = useCallback(async () => {
    setStatus('checking');
    try {
      if (!window.electronAPI?.verifyDeviceAuth) {
        setAuthResult({
          authorized: false,
          serialNumber: '',
          message: 'Desktop runtime API is unavailable. Please launch PDF Converter Pro as a desktop application.',
        });
        setStatus('denied');
        return;
      }

      const result = await window.electronAPI.verifyDeviceAuth();
      setAuthResult(result);
      setStatus(result?.authorized ? 'authorized' : 'denied');
    } catch {
      setAuthResult({
        authorized: false,
        serialNumber: '',
        message: 'Authentication failed due to an unexpected error.',
      });
      setStatus('denied');
    }
  }, []);

  useEffect(() => {
    verify();
  }, [verify]);

  const handleCopySerial = async () => {
    const serial = authResult?.serialNumber;
    if (!serial) return;
    try {
      await navigator.clipboard.writeText(serial);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored
    }
  };

  const handleQuit = () => {
    window.electronAPI?.quitApp?.();
  };

  if (status === 'authorized') {
    return children;
  }

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-[#F7F8FC] dark:bg-[#0F172A] p-6">
      <div className="w-full max-w-md bg-white dark:bg-[#1E293B] border border-[#E7EAF0] dark:border-slate-700 rounded-2xl shadow-xl p-8 text-center">
        {status === 'checking' ? (
          <div className="flex flex-col items-center py-6">
            <Loader2 className="w-10 h-10 text-[#635BFF] animate-spin mb-4" />
            <h1 className="text-lg font-bold text-[#172033] dark:text-white">
              Verifying Device License
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Checking hardware authorization with the server...
            </p>
          </div>
        ) : (
          <div className="flex flex-col items-center">
            <div className="w-14 h-14 rounded-2xl bg-red-50 dark:bg-red-950/50 flex items-center justify-center mb-4">
              <ShieldAlert className="w-8 h-8 text-red-600 dark:text-red-400" />
            </div>

            <h1 className="text-xl font-bold text-[#172033] dark:text-white">
              Authentication Failed
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-2 leading-relaxed">
              {authResult?.message || 'This device is not authorized to open PDF Converter Pro.'}
            </p>

            {authResult?.serialNumber ? (
              <div className="w-full mt-5 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-left">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                  Hard Drive Serial Number
                </div>
                <div className="flex items-center justify-between gap-2">
                  <code className="text-xs font-mono font-semibold text-[#172033] dark:text-slate-100 break-all">
                    {authResult.serialNumber}
                  </code>
                  <button
                    type="button"
                    onClick={handleCopySerial}
                    className="shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-600 transition cursor-pointer"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-green-600" /> : <Copy className="w-3.5 h-3.5" />}
                    {copied ? 'Copied' : 'Copy'}
                  </button>
                </div>
              </div>
            ) : null}

            <div className="w-full flex items-center gap-3 mt-6">
              <button
                type="button"
                onClick={verify}
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#635BFF] hover:bg-[#5249F5] text-white text-sm font-semibold transition cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                Retry
              </button>
              <button
                type="button"
                onClick={handleQuit}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 text-sm font-semibold transition cursor-pointer"
              >
                <Power className="w-4 h-4" />
                Exit
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
