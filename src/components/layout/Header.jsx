import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Sun, Moon, Loader2, X, Menu } from 'lucide-react';
import * as Icons from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { useJobs } from '../../context/JobContext';
import { TOOLS_CATALOG } from '../../utils/toolsCatalog';

export default function Header({ onOpenMenu }) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const { resolvedTheme, toggleTheme } = useTheme();
  const { activeCount } = useJobs();
  const navigate = useNavigate();
  const containerRef = useRef(null);

  const filteredTools = query.trim()
    ? TOOLS_CATALOG.filter(
        (t) =>
          t.name.toLowerCase().includes(query.toLowerCase()) ||
          t.description.toLowerCase().includes(query.toLowerCase())
      )
    : [];

  useEffect(() => {
    const onClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  return (
    <header className="h-16 shrink-0 px-4 sm:px-6 flex items-center justify-between gap-3 sm:gap-4 bg-[var(--color-surface)] border-b border-[var(--color-border)]">
      <div className="flex items-center gap-2.5 flex-1 min-w-0">
        {/* Mobile/Tablet menu button */}
        <button
          type="button"
          onClick={onOpenMenu}
          className="lg:hidden p-2 rounded-xl border border-[var(--color-border)] text-[var(--color-muted)] hover:text-[var(--color-text)] hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
          aria-label="Open navigation menu"
        >
          <Menu className="w-5 h-5" />
        </button>

        {/* Global Tool Search */}
        <div ref={containerRef} className="relative flex-1 max-w-md min-w-0">
          <Search className="w-4 h-4 text-[var(--color-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onFocus={() => setOpen(true)}
            onChange={(e) => {
              setQuery(e.target.value);
              setOpen(true);
            }}
            placeholder="Search PDF tools..."
            className="w-full pl-10 pr-9 py-2 rounded-xl text-sm bg-[var(--color-bg)] border border-[var(--color-border)] text-[var(--color-text)] placeholder:text-[var(--color-muted)] focus:outline-none focus:border-[#635BFF] transition-colors"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--color-muted)] hover:text-[var(--color-text)]"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}

          {open && query.trim() && (
            <div className="absolute left-0 right-0 mt-2 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)] shadow-xl z-40 overflow-hidden max-h-80 overflow-y-auto">
              {filteredTools.length > 0 ? (
                filteredTools.map((tool) => {
                  const Icon = Icons[tool.icon] || Icons.FileText;
                  return (
                    <button
                      key={tool.id}
                      type="button"
                      onClick={() => {
                        navigate(tool.route);
                        setQuery('');
                        setOpen(false);
                      }}
                      className="w-full flex items-center gap-3 px-4 py-2.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors"
                    >
                      <div
                        className={`w-8 h-8 rounded-lg bg-gradient-to-br ${tool.accent} text-white flex items-center justify-center shrink-0`}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[var(--color-text)] truncate">{tool.name}</p>
                        <p className="text-xs text-[var(--color-muted)] truncate">{tool.description}</p>
                      </div>
                    </button>
                  );
                })
              ) : (
                <div className="px-4 py-6 text-center text-sm text-[var(--color-muted)]">
                  No matching tools found for "{query}".
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Right actions */}
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        {activeCount > 0 && (
          <div className="inline-flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-500/15 text-[#635BFF] dark:text-indigo-300 text-xs font-semibold">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            <span className="hidden sm:inline">{activeCount} active job{activeCount > 1 ? 's' : ''}</span>
            <span className="sm:hidden">{activeCount}</span>
          </div>
        )}

        <button
          type="button"
          onClick={toggleTheme}
          className="p-2.5 rounded-xl border border-[var(--color-border)] text-[var(--color-muted)] hover:text-[var(--color-text)] hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          title={resolvedTheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          aria-label="Toggle theme"
        >
          {resolvedTheme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
      </div>
    </header>
  );
}
