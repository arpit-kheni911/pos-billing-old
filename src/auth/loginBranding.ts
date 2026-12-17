import { useEffect, useState } from 'react';

interface LoginBranding {
  companyName: string;
  logo: string;
}

const base = new URL(import.meta.env.BASE_URL, window.location.href);
const revision = String(Date.now());
const desktop = (window as Window & {
  desktopBranding?: { readConfig: () => Promise<string> };
}).desktopBranding;

async function readConfig(url: URL) {
  if (url.protocol === 'file:') return desktop ? JSON.parse(await desktop.readConfig()) : null;
  const response = await fetch(url, { cache: 'no-store' });
  return response.ok ? response.json() : null;
}

function assetUrl(value: unknown, extension: RegExp) {
  if (typeof value !== 'string' || !/^\/branding\/(?:[\w-]+\/)*[\w.-]+$/.test(value) || !extension.test(value)) {
    return null;
  }
  const url = new URL(value.slice(1), base);
  if (url.protocol !== 'file:') url.searchParams.set('v', revision);
  return url.href;
}

function imageExists(src: string) {
  return new Promise<boolean>((resolve) => {
    const image = new Image();
    image.onload = () => resolve(image.naturalWidth > 0);
    image.onerror = () => resolve(false);
    image.src = src;
  });
}

async function loadBranding(): Promise<LoginBranding | null> {
  try {
    const url = new URL('branding/branding.json', base);
    const config = await readConfig(url);
    if (config?.enabled !== true) return null;

    const logo = assetUrl(config.logo, /\.(png|jpe?g|webp|gif|svg)$/i);
    const favicon = assetUrl(config.favicon, /\.svg$/i);
    if (!logo) return null;

    const [hasLogo, hasFavicon] = await Promise.all([
      imageExists(logo),
      favicon ? imageExists(favicon) : false,
    ]);
    if (!hasLogo) return null;

    const companyName = typeof config.companyName === 'string' ? config.companyName.trim() : '';
    const tabTitle = typeof config.tabTitle === 'string' ? config.tabTitle.trim() : '';
    document.title = tabTitle || companyName || 'BillNast';

    const icon = document.querySelector<HTMLLinkElement>('link[rel~="icon"]');
    if (icon && favicon && hasFavicon) {
      icon.type = 'image/svg+xml';
      icon.href = favicon;
    }
    return { companyName: companyName || 'BillNast', logo };
  } catch {
    return null;
  }
}

const branding = loadBranding();

export function useLoginBranding() {
  const [value, setValue] = useState<LoginBranding | null>(null);
  useEffect(() => {
    let active = true;
    void branding.then((result) => {
      if (active) setValue(result);
    });
    return () => { active = false; };
  }, []);
  return value;
}
