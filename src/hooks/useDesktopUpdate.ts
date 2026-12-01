import { useCallback, useEffect, useState } from 'react';
import type { DesktopUpdateState } from '../types/desktop-print';

/** Live desktop auto-update state; `null` outside POS Billing Desktop. */
export function useDesktopUpdate() {
  const api = typeof window !== 'undefined' ? window.desktopUpdate : undefined;
  const [state, setState] = useState<DesktopUpdateState | null>(null);

  useEffect(() => {
    if (!api) return;
    let alive = true;
    void api.getState().then((s) => {
      if (alive) setState(s);
    });
    const off = api.onState((s) => setState(s));
    return () => {
      alive = false;
      off();
    };
  }, [api]);

  const check = useCallback(async () => {
    if (api) setState(await api.check());
  }, [api]);

  const download = useCallback(async () => {
    if (api) setState(await api.download());
  }, [api]);

  const install = useCallback(async () => {
    if (!api) return { ok: false };
    return api.install();
  }, [api]);

  return { supported: Boolean(api), state, check, download, install };
}

export function formatBytes(bytes: number | null | undefined): string {
  const n = Number(bytes || 0);
  if (n >= 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(1)} MB`;
  if (n >= 1024) return `${Math.round(n / 1024)} KB`;
  return `${n} B`;
}
