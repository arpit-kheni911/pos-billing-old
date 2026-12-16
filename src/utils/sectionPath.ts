/** Hub for Operations tiles and nested screens opened from that hub. */
export const OPERATIONS_BASE = '/operations';
/** Home / table billing shell only — not a prefix for other modules. */
export const DASHBOARD_HOME = '/dashboard';

/** Prefer `/operations` while browsing that hub; otherwise app root (`''`). */
export function sectionBase(pathname: string): typeof OPERATIONS_BASE | '' {
  return pathname === OPERATIONS_BASE || pathname.startsWith(`${OPERATIONS_BASE}/`)
    ? OPERATIONS_BASE
    : '';
}

/** Build a path under the current section, e.g. `sectionPath(loc, 'printers/new')`. */
export function sectionPath(pathname: string, rest: string): string {
  const suffix = rest.startsWith('/') ? rest : `/${rest}`;
  return `${sectionBase(pathname)}${suffix}`;
}
