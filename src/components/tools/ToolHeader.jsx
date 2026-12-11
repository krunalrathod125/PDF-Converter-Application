import React from 'react';
import { useNavigate } from 'react-router-dom';
import * as Icons from 'lucide-react';
import { ArrowLeft } from 'lucide-react';

export default function ToolHeader({ title, description, icon = 'FileText', accent = 'from-indigo-500 to-violet-600' }) {
  const navigate = useNavigate();
  const Icon = Icons[icon] || Icons.FileText;

  return (
    <div className="mb-6">
      <button
        type="button"
        onClick={() => navigate(-1)}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--color-muted)] hover:text-[var(--color-text)] mb-3 transition-colors"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Back
      </button>

      <div className="flex items-center gap-4">
        <div
          className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${accent} text-white flex items-center justify-center shadow-md shadow-indigo-500/15 shrink-0`}
        >
          <Icon className="w-6 h-6" />
        </div>
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--color-text)]">{title}</h1>
          {description && (
            <p className="mt-0.5 text-sm text-[var(--color-muted)]">{description}</p>
          )}
        </div>
      </div>
    </div>
  );
}
