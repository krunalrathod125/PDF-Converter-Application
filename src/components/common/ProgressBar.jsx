import React from 'react';

export default function ProgressBar({ progress = null, status = 'processing', label = '' }) {
  const isIndeterminate = progress === null || progress === undefined;
  const clamped = isIndeterminate ? 0 : Math.min(100, Math.max(0, Number(progress) || 0));

  const barColor =
    status === 'failed'
      ? 'bg-[#E5484D]'
      : status === 'completed'
      ? 'bg-[#16A36A]'
      : 'bg-gradient-to-r from-[#635BFF] to-[#4776E6]';

  return (
    <div className="w-full space-y-2">
      <div className="flex items-center justify-between text-xs font-medium">
        <span className="text-[var(--color-text)] truncate">{label || 'Processing...'}</span>
        {!isIndeterminate && (
          <span className="text-[var(--color-muted)] tabular-nums">{Math.round(clamped)}%</span>
        )}
      </div>
      <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
        {isIndeterminate ? (
          <div
            className={`h-full w-1/3 rounded-full ${barColor} animate-[indeterminate_1.4s_ease-in-out_infinite]`}
            style={{
              animationName: 'indeterminate',
            }}
          />
        ) : (
          <div
            className={`h-full rounded-full transition-all duration-300 ${barColor}`}
            style={{ width: `${clamped}%` }}
          />
        )}
      </div>
      <style>{`
        @keyframes indeterminate {
          0% { transform: translateX(-100%); }
          50% { transform: translateX(150%); }
          100% { transform: translateX(350%); }
        }
      `}</style>
    </div>
  );
}
