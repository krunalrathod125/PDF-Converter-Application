import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Grid,
  RefreshCw,
  Edit3,
  Layers,
  Clock,
  History,
  Settings,
  Info,
  FileText,
  ShieldCheck,
  X,
} from 'lucide-react';

const NAV_ITEMS = [
  { label: 'Dashboard', to: '/', icon: LayoutDashboard },
  { label: 'All PDF Tools', to: '/tools', icon: Grid },
  { label: 'Convert PDF', to: '/tools?category=convert', icon: RefreshCw, matchCategory: 'convert' },
  { label: 'Edit PDF', to: '/tools?category=edit', icon: Edit3, matchCategory: 'edit' },
  { label: 'Organize PDF', to: '/tools?category=organize', icon: Layers, matchCategory: 'organize' },
];

const SECONDARY_ITEMS = [
  { label: 'Recent Files', to: '/history?view=recent', icon: Clock, matchView: 'recent' },
  { label: 'Conversion History', to: '/history', icon: History },
  { label: 'Settings', to: '/settings', icon: Settings },
];

export default function Sidebar({ onOpenAbout, mobileOpen = false, onClose }) {
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  const currentCategory = params.get('category');
  const currentView = params.get('view');

  const isNavActive = (item) => {
    if (item.matchCategory) {
      return location.pathname === '/tools' && currentCategory === item.matchCategory;
    }
    if (item.to === '/tools') {
      return location.pathname === '/tools' && !currentCategory;
    }
    if (item.matchView) {
      return location.pathname === '/history' && currentView === item.matchView;
    }
    if (item.to === '/history') {
      return location.pathname === '/history' && !currentView;
    }
    return location.pathname === item.to;
  };

  const sidebarContent = (
    <aside className="w-64 shrink-0 h-full flex flex-col bg-[var(--color-surface)] border-r border-[var(--color-border)] select-none">
      {/* Brand Header */}
      <div className="px-5 py-4 lg:py-5 flex items-center justify-between gap-3 border-b border-[var(--color-border)]">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#635BFF] to-[#4776E6] text-white flex items-center justify-center shadow-md shadow-indigo-500/20 shrink-0">
            <FileText className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-bold tracking-tight text-[var(--color-text)] truncate">
              PDF Converter Pro
            </p>
            <p className="text-[11px] font-medium text-[var(--color-muted)] flex items-center gap-1">
              <ShieldCheck className="w-3 h-3 text-[#16A36A]" />
              Offline & Private
            </p>
          </div>
        </div>

        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="lg:hidden p-1.5 rounded-lg text-[var(--color-muted)] hover:text-[var(--color-text)] hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Close navigation menu"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
        <div className="space-y-1">
          <p className="px-3 mb-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--color-muted)]">
            Workspace
          </p>
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isNavActive(item);
            return (
              <NavLink
                key={item.label}
                to={item.to}
                onClick={onClose}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                  active
                    ? 'bg-indigo-50 dark:bg-indigo-500/15 text-[#635BFF] dark:text-indigo-300'
                    : 'text-[var(--color-muted)] hover:text-[var(--color-text)] hover:bg-slate-100/80 dark:hover:bg-slate-800/60'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </NavLink>
            );
          })}
        </div>

        <div className="space-y-1">
          <p className="px-3 mb-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--color-muted)]">
            Activity & System
          </p>
          {SECONDARY_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isNavActive(item);
            return (
              <NavLink
                key={item.label}
                to={item.to}
                onClick={onClose}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                  active
                    ? 'bg-indigo-50 dark:bg-indigo-500/15 text-[#635BFF] dark:text-indigo-300'
                    : 'text-[var(--color-muted)] hover:text-[var(--color-text)] hover:bg-slate-100/80 dark:hover:bg-slate-800/60'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </NavLink>
            );
          })}

          <button
            type="button"
            onClick={() => {
              onClose?.();
              onOpenAbout?.();
            }}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-[var(--color-muted)] hover:text-[var(--color-text)] hover:bg-slate-100/80 dark:hover:bg-slate-800/60 transition-colors"
          >
            <Info className="w-4 h-4 shrink-0" />
            <span className="truncate">About Application</span>
          </button>
        </div>
      </nav>

      {/* Footer status */}
      <div className="p-3 border-t border-[var(--color-border)]">
        <div className="px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 text-xs text-[var(--color-muted)]">
          <p className="font-semibold text-[var(--color-text)]">100% Local Processing</p>
          <p className="mt-0.5 leading-snug">Files never leave your device.</p>
        </div>
      </div>
    </aside>
  );

  return (
    <>
      {/* Desktop fixed sidebar */}
      <div className="hidden lg:block h-full shrink-0">{sidebarContent}</div>

      {/* Mobile / Tablet slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
            onClick={onClose}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full">{sidebarContent}</div>
        </div>
      )}
    </>
  );
}
