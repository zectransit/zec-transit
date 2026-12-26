'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { EXPLORE, TOOLS } from '@/lib/tools';
import { BRAND } from '@/lib/brand';
import Rail from './Rail';

const SHAPES = ['', 'r', 'd', 'l'];

export default function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname(), router = useRouter();
  const [open, setOpen] = useState(false), [pal, setPal] = useState(false), [q, setQ] = useState(''), [sel, setSel] = useState(0), [top, setTop] = useState(false);
  useEffect(() => { setOpen(false); setPal(false); }, [path]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPal((v) => !v); setQ(''); setSel(0); } if (e.key === 'Escape') setPal(false); };
    const s = () => setTop(window.scrollY > 500);
    window.addEventListener('keydown', k); window.addEventListener('scroll', s, { passive: true });
    return () => { window.removeEventListener('keydown', k); window.removeEventListener('scroll', s); };
  }, []);
  const all = useMemo(() => [...EXPLORE.map((e) => ({ href: e.href, name: e.name, hint: 'page' })), ...TOOLS.map((t) => ({ href: `/${t.slug}`, name: t.name, hint: t.title }))], []);
  const hits = all.filter((a) => (a.name + ' ' + a.hint).toLowerCase().includes(q.toLowerCase()));
  const Brand = () => (<Link href="/" className="brand"><img src="/logo-mark.png" alt="" /><b>{BRAND.name}</b></Link>);
  const X = () => BRAND.x ? (<a href={BRAND.x} target="_blank" rel="noreferrer" className="xlink" aria-label="X"><svg viewBox="0 0 24 24" width="17" height="17" fill="currentColor" aria-hidden><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" /></svg></a>) : null;
  const G = () => BRAND.github ? (<a href={BRAND.github} target="_blank" rel="noreferrer" className="xlink" aria-label="GitHub"><svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden><path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.1.79-.25.79-.56v-2c-3.2.7-3.87-1.36-3.87-1.36-.52-1.33-1.28-1.68-1.28-1.68-1.04-.71.08-.7.08-.7 1.15.08 1.76 1.19 1.76 1.19 1.03 1.76 2.69 1.25 3.35.96.1-.75.4-1.25.73-1.54-2.55-.29-5.24-1.28-5.24-5.68 0-1.26.45-2.28 1.18-3.09-.12-.29-.51-1.46.11-3.04 0 0 .97-.31 3.16 1.18a10.9 10.9 0 0 1 5.76 0c2.19-1.49 3.15-1.18 3.15-1.18.63 1.58.24 2.75.12 3.04.74.81 1.18 1.83 1.18 3.09 0 4.41-2.69 5.38-5.25 5.67.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5z" /></svg></a>) : null;
  return (
    <>
      <div className="topbar">
        <Brand />
        <div className="head"><X /><G /><button className="btn ghost sm" onClick={() => setOpen((v) => !v)} aria-expanded={open}>{open ? 'Close' : 'Menu'}</button></div>
      </div>
      <div className="shell">
        <aside className={`side${open ? ' open' : ''}`}>
          <div className="head"><Brand /><span className="icons"><X /><G /></span></div>
          <Link href="/tools" className="btn light">Open the tools <span aria-hidden>→</span></Link>
          <button className="search" onClick={() => { setPal(true); setQ(''); setSel(0); }}><span>Quick search</span><kbd>Ctrl K</kbd></button>
          <nav>
            <span className="tag">Explore</span>
            {EXPLORE.map((e, i) => (<Link key={e.href} href={e.href} className={path === e.href ? 'on' : ''}><i className={SHAPES[i % 4]} />{e.name}</Link>))}
          </nav>
          <nav>
            <span className="tag">Tools</span>
            {TOOLS.map((t, i) => (<Link key={t.slug} href={`/${t.slug}`} className={path === `/${t.slug}` ? 'on' : ''}><i className={SHAPES[(i + 1) % 4]} />{t.name}</Link>))}
          </nav>
          <div style={{ minHeight: 180 }} />
          <div className="figure art" style={{ ['--src' as any]: 'url(/art/courier.png)' }} aria-hidden />
        </aside>
        <main className="main">{children}</main>
        <Rail />
      </div>
      {top && <button className="up" aria-label="Back to top" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>↑</button>}
      {pal && (
        <div className="palette" onClick={() => setPal(false)}>
          <div onClick={(e) => e.stopPropagation()}>
            <input className="in" autoFocus placeholder="Search tools and pages" value={q} onChange={(e) => { setQ(e.target.value); setSel(0); }}
              onKeyDown={(e) => { if (e.key === 'ArrowDown') { e.preventDefault(); setSel((s) => Math.min(hits.length - 1, s + 1)); } if (e.key === 'ArrowUp') { e.preventDefault(); setSel((s) => Math.max(0, s - 1)); } if (e.key === 'Enter' && hits[sel]) router.push(hits[sel].href); }} />
            <div style={{ maxHeight: '50vh', overflow: 'auto' }}>
              {hits.map((h, i) => (<Link key={h.href} href={h.href} className={i === sel ? 'sel' : ''}>{h.name}<span>{h.hint}</span></Link>))}
              {!hits.length && <p className="note" style={{ padding: 14 }}>Nothing matches.</p>}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
