import { useCallback, useEffect, useState } from 'react';

import { getSettings, updateSettings, watchSettings } from '@/lib/storage';
import type { Settings } from '@/lib/types';

export function applyTheme(theme: Settings['theme']): void {
  const root = document.documentElement;
  if (theme === 'system') {
    root.removeAttribute('data-theme');
  } else {
    root.dataset.theme = theme;
  }
}

export function useSettings() {
  const [settings, setSettings] = useState<Settings | null>(null);

  useEffect(() => {
    let alive = true;
    void getSettings().then((next) => {
      if (alive) setSettings(next);
    });
    const unsubscribe = watchSettings((next) => setSettings(next));
    return () => {
      alive = false;
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (settings) applyTheme(settings.theme);
  }, [settings]);

  const update = useCallback(async (patch: Partial<Settings>) => {
    const next = await updateSettings(patch);
    setSettings(next);
    return next;
  }, []);

  return { settings, update };
}
