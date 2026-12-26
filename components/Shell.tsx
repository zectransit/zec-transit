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
  return (
    <>
      <div className="topbar">
        <Brand />
        <div className="head"><X /><button className="btn ghost sm" onClick={() => setOpen((v) => !v)} aria-expanded={open}>{open ? 'Close' : 'Menu'}</button></div>
      </div>
      <div className="shell">
        <aside className={`side${open ? ' open' : ''}`}>
          <div className="head"><Brand /><X /></div>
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
          {BRAND.github && (
            <nav>
              <span className="tag">Project</span>
              {BRAND.github && <a href={BRAND.github} target="_blank" rel="noreferrer"><i />GitHub</a>}
            </nav>
          )}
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
