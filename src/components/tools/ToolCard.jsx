import React from 'react';
import { useNavigate } from 'react-router-dom';
import * as Icons from 'lucide-react';
import { ArrowRight } from 'lucide-react';

export default function ToolCard({ tool }) {
  const navigate = useNavigate();
  const Icon = Icons[tool.icon] || Icons.FileText;

  return (
    <button
      type="button"
      onClick={() => navigate(tool.route)}
      className="group text-left w-full p-5 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)] hover:border-[#635BFF]/50 shadow-xs hover:shadow-md transition-all duration-200 flex flex-col justify-between"
    >
      <div>
        <div className="flex items-start justify-between gap-3">
          <div
            className={`w-11 h-11 rounded-xl bg-gradient-to-br ${tool.accent} text-white flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform duration-200`}
          >
            <Icon className="w-5 h-5" />
          </div>
          <span className="opacity-0 group-hover:opacity-100 -translate-x-1 group-hover:translate-x-0 transition-all text-[#635BFF]">
            <ArrowRight className="w-4 h-4" />
          </span>
        </div>

        <h3 className="mt-4 text-base font-semibold text-[var(--color-text)] group-hover:text-[#635BFF] transition-colors">
          {tool.name}
        </h3>
        <p className="mt-1.5 text-sm text-[var(--color-muted)] leading-relaxed line-clamp-2">
          {tool.description}
        </p>
      </div>
    </button>
  );
}
