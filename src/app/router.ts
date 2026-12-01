import { useSyncExternalStore } from 'react';

/** Minimal hash router (works with Capacitor file:// and static hosting, no dependency). */
function current() {
  const h = window.location.hash.replace(/^#/, '');
  return h || '/';
}
const subs = new Set<() => void>();
window.addEventListener('hashchange', () => {
  subs.forEach((s) => s());
  window.scrollTo({ top: 0 });
});

export function navigate(path: string, opts: { replace?: boolean } = {}) {
  if (opts.replace) window.location.replace(`#${path}`);
  else window.location.hash = path;
}

export function useRoute(): string {
  return useSyncExternalStore(
    (fn) => {
      subs.add(fn);
      return () => subs.delete(fn);
    },
    current,
  );
}

/** Match "/a/:id/b" against a path. */
export function match(pattern: string, path: string): Record<string, string> | null {
  const p = pattern.split('/').filter(Boolean);
  const a = path.split('?')[0].split('/').filter(Boolean);
  if (p.length !== a.length) return null;
  const params: Record<string, string> = {};
  for (let i = 0; i < p.length; i++) {
    if (p[i].startsWith(':')) params[p[i].slice(1)] = decodeURIComponent(a[i]);
    else if (p[i] !== a[i]) return null;
  }
  return params;
}

export function query(path: string): URLSearchParams {
  return new URLSearchParams(path.split('?')[1] ?? '');
}
