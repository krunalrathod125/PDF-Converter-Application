import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';

const ThemeContext = createContext(null);

export function ThemeProvider({ children }) {
  const [theme, setThemeState] = useState('system');
  const [resolvedTheme, setResolvedTheme] = useState('light');

  const applyTheme = useCallback((mode) => {
    const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    const isDark = mode === 'dark' || (mode === 'system' && prefersDark);
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
      setResolvedTheme('dark');
    } else {
      root.classList.remove('dark');
      setResolvedTheme('light');
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    async function load() {
      try {
        if (window.electronAPI?.getSettings) {
          const res = await window.electronAPI.getSettings();
          if (mounted && res?.ok && res.settings?.theme) {
            setThemeState(res.settings.theme);
            applyTheme(res.settings.theme);
            return;
          }
        }
      } catch {
        // fallback to system
      }
      if (mounted) applyTheme('system');
    }
    load();

    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onSystemChange = () => {
      setThemeState((current) => {
        applyTheme(current);
        return current;
      });
    };
    mq.addEventListener?.('change', onSystemChange);
    return () => {
      mounted = false;
      mq.removeEventListener?.('change', onSystemChange);
    };
  }, [applyTheme]);

  const setTheme = useCallback(
    async (newTheme) => {
      setThemeState(newTheme);
      applyTheme(newTheme);
      try {
        await window.electronAPI?.updateSettings?.({ theme: newTheme });
      } catch {
        // ignore
      }
    },
    [applyTheme]
  );

  const toggleTheme = useCallback(() => {
    const next = resolvedTheme === 'dark' ? 'light' : 'dark';
    setTheme(next);
  }, [resolvedTheme, setTheme]);

  return (
    <ThemeContext.Provider value={{ theme, resolvedTheme, setTheme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider');
  return ctx;
}
