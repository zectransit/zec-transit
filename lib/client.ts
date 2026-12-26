'use client';
import { useEffect, useState } from 'react';
import type { Stats } from './chain';

export async function api<T = any>(path: string): Promise<T> {
  const r = await fetch(`/api/z/${path}`);
  const j = await r.json().catch(() => ({ error: 'Bad answer from the server' }));
  if (!r.ok) throw new Error(j.error || 'Request failed');
  return j as T;
}
/** Raw header hex. Asks our relay, then Blockchair straight from the browser; both are throttled, so it waits and tries again twice. */
export async function headerHex(id: string | number): Promise<string> {
  for (let i = 0; ; i++) {
    try { return (await api<{ hex: string }>(`header/${id}`)).hex; } catch {}
    try {
      const r = await fetch(`https://api.blockchair.com/zcash/raw/block/${id}`).then((x) => x.json());
      const k = Object.keys(r.data ?? {})[0];
      if (k && r.data[k]?.raw_block) return r.data[k].raw_block.slice(0, 2974);
    } catch {}
    if (i >= 2) throw new Error('Could not download this header. Try again in a minute.');
    await new Promise((d) => setTimeout(d, 2500 * (i + 1)));
  }
}
let last: Stats | null = null, inflight: Promise<Stats> | null = null, lastAt = 0;
export function useStats(everyMs = 30_000) {
  const [s, set] = useState<Stats | null>(last);
  const [err, setErr] = useState('');
  useEffect(() => {
    let dead = false;
    const load = () => {
      if (!inflight || Date.now() - lastAt > 5000) { lastAt = Date.now(); inflight = api<Stats>('stats'); }
      inflight.then((v) => { last = v; if (!dead) { set(v); setErr(''); } }).catch((e) => !dead && setErr(e.message));
    };
    load();
    const t = setInterval(() => document.visibilityState === 'visible' && load(), everyMs);
    return () => { dead = true; clearInterval(t); };
  }, [everyMs]);
  return { stats: s, error: err };
}
export function useNow(ms = 1000) {
  const [n, set] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => set(Date.now()), ms); return () => clearInterval(t); }, [ms]);
  return n;
}
export const fmt = (n: number | null | undefined, d = 0) => (n == null || Number.isNaN(n) ? '—' : n.toLocaleString('en-US', { maximumFractionDigits: d, minimumFractionDigits: 0 }));
export const zec = (zat: number | null | undefined, d = 8) => (zat == null ? '—' : (zat / 1e8).toLocaleString('en-US', { maximumFractionDigits: d }));
export const short = (h: string, n = 10) => (h.length > n * 2 + 1 ? `${h.slice(0, n)}…${h.slice(-n)}` : h);
export function dur(sec: number): string {
  if (!Number.isFinite(sec)) return '—';
  const s = Math.max(0, Math.round(sec)), d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60);
  if (d > 730) return `${(d / 365.25).toFixed(1)} years`;
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  return m > 0 ? `${m}m ${s % 60}s` : `${s}s`;
}
export const ago = (unix: number, now: number) => dur(Math.max(0, now / 1000 - unix)) + ' ago';
export const date = (unix: number) => new Date(unix * 1000).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'UTC' }) + ' UTC';
export function hashrate(h: number | null | undefined) {
  if (!h) return '—';
  const u = ['Sol/s', 'kSol/s', 'MSol/s', 'GSol/s', 'TSol/s']; let i = 0, v = h;
  while (v >= 1000 && i < u.length - 1) { v /= 1000; i++; }
  return `${v.toFixed(v < 10 ? 2 : 1)} ${u[i]}`;
}
