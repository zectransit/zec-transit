'use client';
import { useState } from 'react';
import Link from 'next/link';

export function Panel({ title, tag = 'mainnet', children }: { title: string; tag?: string; children: React.ReactNode }) {
  return (<section className="panel"><header><span>{title}</span><span>{tag}</span></header><div className="body">{children}</div></section>);
}
export function KV({ rows }: { rows: [string, React.ReactNode][] }) {
  return (<dl className="kv">{rows.filter((r) => r[1] !== null && r[1] !== undefined && r[1] !== '').map(([k, v]) => [<dt key={k + 'k'}>{k}</dt>, <dd key={k + 'v'}>{v}</dd>])}</dl>);
}
export function Copy({ text, label = 'Copy' }: { text: string; label?: string }) {
  const [ok, set] = useState(false);
  return (<button className="btn ghost sm" onClick={() => navigator.clipboard.writeText(text).then(() => { set(true); setTimeout(() => set(false), 1400); })}>{ok ? 'Copied' : label}</button>);
}
export function Field({ label, children, className = '' }: { label: string; children: React.ReactNode; className?: string }) {
  return (<label className={`f ${className}`}><span>{label}</span>{children}</label>);
}
export function Num({ label, value, set, placeholder = '0', step }: { label: string; value: string; set: (v: string) => void; placeholder?: string; step?: string }) {
  return (<Field label={label}><input className="in" inputMode="decimal" value={value} placeholder={placeholder} step={step} onChange={(e) => set(e.target.value.replace(/[^0-9.]/g, ''))} /></Field>);
}
export const Tick = ({ ok, title }: { ok: boolean | null; title?: string }) => (<span className={`tick ${ok === null ? '' : ok ? 'ok' : 'bad'}`} title={title}>{ok === null ? '·' : ok ? '✓' : '✕'}</span>);
export const Scan = ({ q, children }: { q: string | number; children?: React.ReactNode }) => (<Link className="a" href={`/scan?q=${q}`}>{children ?? q}</Link>);
export const Err = ({ children }: { children: React.ReactNode }) => (children ? <div className="err">{children}</div> : null);
export const Art = ({ src, className = '', style }: { src: string; className?: string; style?: React.CSSProperties }) => (<div className={`art ${className}`} style={{ ['--src' as any]: `url(/art/${src}.png)`, ...style }} aria-hidden />);
