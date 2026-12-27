'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import * as Z from '@/lib/zcash';
import { api, headerHex, useStats, fmt, zec, short, date, dur } from '@/lib/client';
import { Panel, KV, Tick, Scan, Err, Copy, Field } from '@/components/ui';
import type { Stats } from '@/lib/chain';

const param = (k: string) => (typeof window === 'undefined' ? '' : new URLSearchParams(window.location.search).get(k) || '');
const setParam = (k: string, v: string) => window.history.replaceState(null, '', v ? `?${k}=${encodeURIComponent(v)}` : window.location.pathname);

/* ───────── Zec Verify ───────── */
type Row = { height: number; hash: string; time: number; ms: number; checks: Z.HeaderCheck[] };
const COLS: [string, string][] = [['hash', 'Hash'], ['target', 'Target'], ['equihash', 'Equihash'], ['link', 'Link'], ['merkle', 'Merkle']];

export function Verify() {
  const [n, setN] = useState(8), [rows, setRows] = useState<Row[]>([]), [busy, setBusy] = useState(false), [err, setErr] = useState('');
  const [saved, setSaved] = useState<{ height: number; hash: string; count: number } | null>(null);
  useEffect(() => { try { setSaved(JSON.parse(localStorage.getItem('zt.verified') || 'null')); } catch {} }, []);
  async function run() {
    setBusy(true); setErr(''); setRows([]);
    try {
      const s = await api<Stats>('stats'), tip = s.height - 1, out: Row[] = [];
      let prev: { hash: string; time: number } | null = null;
      for (let h = tip - n + 1; h <= tip; h++) {
        const [hx, b] = await Promise.all([headerHex(h), api(`block/${h}`).catch(() => null)]);
        const t0 = performance.now(), hd = Z.parseHeader(Z.unhex(hx));
        const checks = Z.checkHeader(hd, prev, b ? { hash: b.hash } : {});
        if (b?.txids?.length) { const ok = Z.merkleRoot(b.txids) === hd.merkleRoot; checks.push({ id: 'merkle', label: 'Merkle root', ok, detail: `${b.txids.length} transaction IDs hashed back to the root` }); }
        out.push({ height: h, hash: hd.hash, time: hd.time, ms: performance.now() - t0, checks });
        setRows([...out]); prev = { hash: hd.hash, time: hd.time };
        await new Promise((r) => setTimeout(r, 120));
      }
      if (out.every((r) => r.checks.every((c) => c.ok))) {
        const v = { height: tip, hash: out[out.length - 1].hash, count: (saved?.count ?? 0) + out.length };
        localStorage.setItem('zt.verified', JSON.stringify(v)); setSaved(v);
      }
    } catch (e: any) { setErr(e.message); }
    setBusy(false);
  }
  const done = rows.length === n && !busy, good = rows.filter((r) => r.checks.every((c) => c.ok)).length;
  return (
    <Panel title="verify / header-chain">
      <div className="row">
        <select className="in" style={{ width: 210 }} value={n} onChange={(e) => setN(+e.target.value)} disabled={busy}>
          {[4, 8, 16, 32].map((v) => <option key={v} value={v}>Newest {v} headers</option>)}
        </select>
        <button className="btn" onClick={run} disabled={busy}>{busy ? `Verifying ${rows.length}/${n}` : 'Verify latest headers'}</button>
      </div>
      <Err>{err}</Err>
      {!rows.length && !err && <p className="note">Nothing verified yet. Pick how many headers to pull and press the button.</p>}
      {rows.length > 0 && (
        <div className="scroll">
          <table className="t">
            <thead><tr><th>Height</th><th>Block hash</th>{COLS.map((c) => <th key={c[0]}>{c[1]}</th>)}<th>Gap</th><th>Work</th></tr></thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={r.height}>
                  <td><Scan q={r.height}>{fmt(r.height)}</Scan></td>
                  <td title={r.hash}>…{r.hash.slice(-14)}</td>
                  {COLS.map(([id]) => { const c = r.checks.find((x) => x.id === id); return <td key={id}><Tick ok={c ? c.ok : null} title={c?.detail ?? 'Not checked for this row'} /></td>; })}
                  <td>{i ? `${r.time - rows[i - 1].time}s` : '—'}</td>
                  <td className="muted">{r.ms.toFixed(0)} ms</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {done && <p className="mono" style={{ color: good === n ? 'var(--ink)' : 'var(--red-hi)' }}>{good === n ? `All ${n} headers verified on this device · ${fmt(n * 512)} BLAKE2b hashes for Equihash · ${fmt(rows.reduce((a, r) => a + r.ms, 0))} ms of work` : `${n - good} of ${n} headers failed a check. Hover a red cross to see why.`}</p>}
      {saved && <KV rows={[['Verified up to', <Scan key="s" q={saved.height}>#{fmt(saved.height)}</Scan>], ['Headers checked here', fmt(saved.count)]]} />}
      <p className="note">Each header arrives as raw bytes (140-byte header plus a 1,344-byte Equihash solution). Your browser computes the double SHA-256 hash, compares it with the target packed in the header, re-runs the Equihash (200,9) check, follows the previous-hash link and rebuilds the Merkle root from the block's transaction IDs. Hover a tick for the detail. Not checked yet: the difficulty adjustment between blocks and the contents of each transaction.</p>
    </Panel>
  );
}

/* ───────── Zec Proof ───────── */
export function Proof() {
  const [id, setId] = useState(''), [busy, setBusy] = useState(false), [err, setErr] = useState(''), [r, setR] = useState<any>(null);
  const run = useCallback(async (txid: string) => {
    const t = txid.trim().toLowerCase(); if (!t) return;
    setBusy(true); setErr(''); setR(null);
    try {
      const p = await api(`proof/${t}`), [hx, s] = await Promise.all([headerHex(p.height), api<Stats>('stats')]);
      const hd = Z.parseHeader(Z.unhex(hx)), root = Z.merkleClimb(t, p.path), checks = Z.checkHeader(hd, null, { hash: p.blockHash });
      checks.unshift({ id: 'path', label: 'Merkle path', ok: root === hd.merkleRoot, detail: `${p.path.length} sibling hash${p.path.length === 1 ? '' : 'es'} climbed from the transaction to the root in the header` });
      setR({ ...p, checks, header: hd, confirmations: s.height - p.height + 1, valid: checks.every((c) => c.ok) });
      setParam('tx', t);
    } catch (e: any) { setErr(e.message); }
    setBusy(false);
  }, []);
  useEffect(() => { const t = param('tx'); if (t) { setId(t); run(t); } }, [run]);
  const receipt = r && JSON.stringify({ kind: 'zec-transit-receipt', txid: r.txid, height: r.height, blockHash: r.blockHash, index: r.index, merklePath: r.path, merkleRoot: r.header.merkleRoot, headerHex: Z.hex(r.header.raw) }, null, 2);
  return (
    <Panel title="proof / inclusion-receipt">
      <div className="row">
        <input className="in grow" placeholder="Transaction ID (64 hex characters)" value={id} onChange={(e) => setId(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && run(id)} />
        <button className="btn" onClick={() => run(id)} disabled={busy}>{busy ? 'Checking' : 'Build receipt'}</button>
      </div>
      <Err>{err}</Err>
      {r && (<>
        <p className="big" style={{ color: r.valid ? 'var(--ink)' : 'var(--red-hi)' }}>{r.valid ? 'In the chain. Checked here.' : 'This does not check out.'}</p>
        <KV rows={[
          ['Transaction', <Scan key="t" q={r.txid}>{short(r.txid, 14)}</Scan>],
          ['Block', <Scan key="b" q={r.height}>#{fmt(r.height)}</Scan>],
          ['Position', `${r.index + 1} of ${r.of} in the block`],
          ['Confirmations', fmt(r.confirmations)],
          ['Mined', date(r.header.time)],
          ...r.checks.map((c: Z.HeaderCheck) => [c.label, <span key={c.id} style={{ display: 'flex', gap: 10, alignItems: 'center' }}><Tick ok={c.ok} /> <span className="muted">{c.detail}</span></span>] as [string, React.ReactNode]),
        ]} />
        <div className="row">
          <Copy text={typeof window !== 'undefined' ? window.location.href : ''} label="Copy receipt link" />
          <Copy text={receipt} label="Copy receipt JSON" />
        </div>
      </>)}
      <p className="note">The receipt proves a transaction ID is committed to by a block header that carries valid proof of work. It does not reveal or prove anything hidden inside a shielded transaction: amounts and addresses stay private. Whoever opens the link runs every check again on their own device.</p>
    </Panel>
  );
}

/* ───────── Zec Scan ───────── */
export function ScanTool() {
  const [q, setQ] = useState(''), [busy, setBusy] = useState(false), [err, setErr] = useState(''), [res, setRes] = useState<{ kind: 'block' | 'tx' | 'address'; d: any } | null>(null);
  const { stats } = useStats();
  const [recent, setRecent] = useState<string[]>([]);
  const run = useCallback(async (raw: string) => {
    const v = raw.trim(); if (!v) return;
    setBusy(true); setErr(''); setRes(null); setQ(v);
    try {
      let out: { kind: 'block' | 'tx' | 'address'; d: any };
      if (/^\d+$/.test(v)) out = { kind: 'block', d: await api(`block/${v}`) };
      else if (/^[0-9a-fA-F]{64}$/.test(v)) {
        const first = v.startsWith('0000') ? 'block' : 'tx', second = first === 'block' ? 'tx' : 'block';
        out = await api(`${first}/${v}`).then((d) => ({ kind: first as any, d })).catch(() => api(`${second}/${v}`).then((d) => ({ kind: second as any, d })));
      } else out = { kind: 'address', d: { ...(await api(`address/${v}`)), info: Z.decodeAddress(v) } };
      setRes(out); setParam('q', v);
      const next = [v, ...recent.filter((x) => x !== v)].slice(0, 6); setRecent(next); localStorage.setItem('zt.scan', JSON.stringify(next));
    } catch (e: any) { setErr(e.message === 'Not found on Zcash mainnet' ? 'Nothing with that height, hash or ID on Zcash mainnet.' : e.message); }
    setBusy(false);
  }, [recent]);
  useEffect(() => { try { setRecent(JSON.parse(localStorage.getItem('zt.scan') || '[]')); } catch {} const v = param('q'); if (v) run(v); /* eslint-disable-next-line */ }, []);
  useEffect(() => { const h = () => { const v = param('q'); if (v && v !== q) run(v); }; window.addEventListener('popstate', h); return () => window.removeEventListener('popstate', h); }, [q, run]);
  const go = (v: string | number) => (e: React.MouseEvent) => { e.preventDefault(); run(String(v)); };
  const L = ({ v, n = 12 }: { v: string | number; n?: number }) => <a className="a" href={`/scan?q=${v}`} onClick={go(v)}>{typeof v === 'number' ? `#${fmt(v)}` : short(v, n)}</a>;
  const d = res?.d;
  return (
    <Panel title="scan / lookup">
      <div className="row">
        <input className="in grow" placeholder="Block height, hash, transaction ID or t-address" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && run(q)} />
        <button className="btn" onClick={() => run(q)} disabled={busy}>{busy ? 'Looking' : 'Look up'}</button>
      </div>
      <div className="row" style={{ gap: 18 }}>
        <button className="link" style={{ fontSize: 14 }} onClick={() => stats && run(String(stats.height))}>Latest block</button>
        <button className="link" style={{ fontSize: 14 }} onClick={() => run('1')}>First block</button>
        <button className="link" style={{ fontSize: 14 }} onClick={() => stats && run(String(1 + Math.floor(Math.random() * stats.height)))}>Random block</button>
      </div>
      <Err>{err}</Err>
      {res?.kind === 'block' && (<>
        <KV rows={[
          ['Block', `#${fmt(d.height)} · ${d.status}`], ['Hash', <span key="h">{d.hash} </span>], ['Mined', date(d.time)],
          ['Previous', d.height > 0 ? <L key="p" v={d.height - 1} /> : '—'], ['Next', stats && d.height < stats.height ? <L key="n" v={d.height + 1} /> : 'Not mined yet'],
          ['Transactions', fmt(d.tx_count)], ['Size', `${fmt(d.size)} bytes`], ['Difficulty', fmt(d.difficulty)],
          ['Block subsidy', `${zec(d.reward?.subsidy_zat)} ZEC`],
          ...(d.reward?.recipients ?? []).map((r: any) => [`→ ${r.name}`, `${zec(r.value_zat)} ZEC`] as [string, string]),
          ['Fees paid', `${zec(d.reward?.fees_zat)} ZEC`], ['Fees to miner', `${zec(d.reward?.miner_fees_zat)} ZEC`], ['Fees removed', d.reward?.removed_zat ? `${zec(d.reward.removed_zat)} ZEC taken out of circulation` : '0'],
          ['Verify', <a key="v" className="a" href={`/proof?tx=${d.txids?.[0]}`}>Check this block's proof of work</a>],
        ]} />
        <div><p className="note" style={{ marginBottom: 8 }}>TRANSACTIONS{d.txids?.length > 10 ? ` (first 10 of ${d.txids.length})` : ''}</p>
          {(d.txids ?? []).slice(0, 10).map((t: string, i: number) => <div key={t} className="mono" style={{ padding: '4px 0' }}><span className="muted">{i === 0 ? 'coinbase ' : `${i}`.padEnd(9, '\u00a0')}</span><L v={t} n={18} /></div>)}</div>
      </>)}
      {res?.kind === 'tx' && (<>
        <p style={{ fontSize: 17 }}>{d.summary}</p>
        <KV rows={[
          ['Transaction', d.txid], ['Kind', String(d.kind).replace(/_/g, ' ')], ['Status', d.status],
          ['Block', d.height ? <L key="b" v={d.height} /> : 'Waiting in the mempool'], ['Confirmations', d.height && stats ? fmt(stats.height - d.height + 1) : '0'],
          ['Time', d.time ? date(d.time) : '—'], ['Size', `${fmt(d.size)} bytes`], ['Fee', d.fee_zat != null ? `${zec(d.fee_zat)} ZEC` : 'None (coinbase)'],
          ['Shielded pools', d.pools?.length ? d.pools.join(', ') : 'None touched'],
          ['Hidden by design', d.hidden_by_design?.length ? d.hidden_by_design.map((x: string) => x.replace(/_/g, ' ')).join(' · ') : 'Nothing: fully public'],
          ['Receipt', d.height ? <a key="r" className="a" href={`/proof?tx=${d.txid}`}>Build an inclusion receipt</a> : null],
        ]} />
        {(['transparent_in', 'transparent_out'] as const).map((side) => d[side]?.length > 0 && (
          <div key={side}><p className="note" style={{ marginBottom: 8 }}>{side === 'transparent_in' ? 'PUBLIC INPUTS' : 'PUBLIC OUTPUTS'}{d[side].length > 8 ? ` (first 8 of ${d[side].length})` : ''}</p>
            {d[side].slice(0, 8).map((o: any, i: number) => <div key={i} className="mono" style={{ display: 'flex', justifyContent: 'space-between', gap: 12, padding: '4px 0', flexWrap: 'wrap' }}>{o.address ? <L v={o.address} n={14} /> : <span className="muted">non-standard script</span>}<span>{zec(o.value_zat)} ZEC</span></div>)}</div>
        ))}
      </>)}
      {res?.kind === 'address' && (
        <KV rows={[['Address', d.address], ['Type', d.info.kind], ['Balance', `${zec(d.balance_zat)} ZEC${stats?.price ? ` · $${fmt((d.balance_zat / 1e8) * stats.price)}` : ''}`], ['Total received', `${zec(d.received_zat)} ZEC`], ['Total sent', `${zec(d.sent_zat)} ZEC`], ['Privacy', 'Transparent: everything above is public to anyone']]} />
      )}
      {recent.length > 0 && !res && <div><p className="note" style={{ marginBottom: 6 }}>YOUR RECENT LOOKUPS</p>{recent.map((v) => <div key={v} className="mono" style={{ padding: '3px 0' }}><L v={/^\d+$/.test(v) ? Number(v) : v} n={18} /></div>)}</div>}
      <p className="note">Read from a public full node. Shielded senders, receivers and amounts stay hidden; only the pool a transaction touched and its fee are public. Your recent lookups are remembered on this device only.</p>
    </Panel>
  );
}

/* ───────── Zec Confirm ───────── */
type Watched = { id: string; target: number };
const WKEY = 'zt:watch', WMAX = 12, TXID = /^[0-9a-f]{64}$/;
export function Confirm() {
  const [id, setId] = useState(''), [target, setTarget] = useState(12), [list, setList] = useState<Watched[]>([]), [txs, setTxs] = useState<Record<string, any>>({}), [miss, setMiss] = useState<Record<string, string>>({});
  const [tip, setTip] = useState(0), [err, setErr] = useState(''), [notify, setNotify] = useState(false), [ready, setReady] = useState(false);
  const known = useRef<Record<string, { at: number; d: any }>>({}), pending = useRef(new Set<string>());
  useEffect(() => {
    let l: Watched[] = [];
    try { l = (JSON.parse(localStorage.getItem(WKEY) || '[]') as Watched[]).filter((w) => TXID.test(w?.id) && w.target > 0); } catch {}
    for (const t of param('tx').toLowerCase().split(/[\s,]+/).filter((v) => TXID.test(v)).reverse()) if (!l.some((w) => w.id === t)) l = [{ id: t, target: 12 }, ...l];
    setList(l.slice(0, WMAX)); setReady(true);
    setNotify(typeof Notification !== 'undefined' && Notification.permission === 'granted');
  }, []);
  useEffect(() => { if (ready) try { localStorage.setItem(WKEY, JSON.stringify(list)); } catch {} }, [list, ready]);
  const ids = list.map((w) => w.id).join(',');
  useEffect(() => {
    if (!ids) return; let dead = false;
    const load = async () => {
      try { const s = await api<Stats>('stats'); if (!dead) setTip(s.height); } catch {}
      for (const k of ids.split(',')) {
        if (dead) return;
        const c = known.current[k];
        if (c?.d.height && Date.now() - c.at < 120_000) continue; // already in a block: only the tip moves, so re-read it rarely
        try {
          const d = await api(`tx/${k}`); if (dead) return;
          known.current[k] = { at: Date.now(), d }; setTxs((m) => ({ ...m, [k]: d }));
          setMiss((m) => { if (!m[k]) return m; const n = { ...m }; delete n[k]; return n; });
        } catch (e: any) { if (!dead) setMiss((m) => ({ ...m, [k]: e.message === 'Not found on Zcash mainnet' ? 'Not seen yet. Still watching.' : e.message })); }
        await new Promise((r) => setTimeout(r, 300));
      }
    };
    load(); const t = setInterval(load, 20_000); return () => { dead = true; clearInterval(t); };
  }, [ids]);
  const rows = list.map((w) => { const tx = txs[w.id], conf = tx?.height && tip ? Math.max(0, tip - tx.height + 1) : 0; return { ...w, tx, conf, left: Math.max(0, w.target - conf), done: !!tx && conf >= w.target }; });
  const doneKey = rows.map((r) => (r.tx ? (r.done ? 'd' : 'p') : '-')).join('');
  useEffect(() => {
    for (const r of rows) {
      if (!r.tx) continue;
      if (!r.done) pending.current.add(r.id);
      else if (pending.current.delete(r.id) && notify && typeof Notification !== 'undefined' && Notification.permission === 'granted') new Notification('Zec Transit', { body: `${short(r.id, 8)} reached ${r.target} confirmation${r.target > 1 ? 's' : ''}.` });
    }
  }, [doneKey, notify]); // eslint-disable-line react-hooks/exhaustive-deps
  const add = () => {
    const vs = [...new Set(id.toLowerCase().split(/[\s,;]+/).filter(Boolean))];
    if (!vs.length) return;
    if (vs.some((v) => !TXID.test(v))) return setErr('A transaction ID is 64 hex characters. Separate several with a space or a new line.');
    const fresh = vs.filter((v) => !list.some((w) => w.id === v));
    if (!fresh.length) return setErr('Already on your list.');
    if (list.length + fresh.length > WMAX) return setErr(`The list holds ${WMAX} transactions. Remove one first.`);
    setErr(''); setId(''); setList((l) => [...fresh.map((v) => ({ id: v, target })), ...l]);
  };
  const drop = (k: string) => { delete known.current[k]; pending.current.delete(k); setList((l) => l.filter((w) => w.id !== k)); if (param('tx')) setParam('tx', ''); };
  const reached = rows.filter((r) => r.done).length;
  return (
    <Panel title="confirm / watch list">
      <div className="row">
        <input className="in grow" placeholder="One or several transaction IDs" value={id} onChange={(e) => setId(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} />
        <select className="in" style={{ width: 190 }} value={target} onChange={(e) => setTarget(+e.target.value)}>{[1, 3, 6, 12, 24, 100].map((v) => <option key={v} value={v}>{v} confirmation{v > 1 ? 's' : ''}</option>)}</select>
        <button className="btn" onClick={add}>Watch</button>
      </div>
      <Err>{err}</Err>
      {ready && !rows.length && <p className="note">Nothing on your list yet. Paste a transaction ID above, or several at once.</p>}
      {rows.length > 0 && (<>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 12, flexWrap: 'wrap' }}>
          <p className="big">{reached}<span className="muted" style={{ fontSize: 28 }}> / {rows.length} done</span></p>
          <p className="mono muted">{tip ? `Tip #${fmt(tip)}` : 'Reading the tip…'}</p>
        </div>
        <div className="wl">{rows.map((r) => (
          <div key={r.id} className={`wi${r.done ? ' done' : ''}`}>
            <div className="wh">
              <Scan q={r.id}>{short(r.id, 10)}</Scan>
              <span className="mono" style={{ color: r.done ? 'var(--ink)' : 'var(--red-hi)' }}>{!r.tx ? (miss[r.id] ?? 'Looking for it…') : r.done ? 'Target reached' : r.tx.height ? `${r.left} to go · about ${dur(r.left * 25)}` : 'In the mempool, waiting for a block'}</span>
            </div>
            <div className="bar"><i style={{ width: `${Math.min(100, (r.conf / r.target) * 100)}%` }} /></div>
            <div className="wh note">
              <span>{fmt(r.conf)} / {r.target} confirmation{r.target > 1 ? 's' : ''}{r.tx?.height ? <> · block <Scan q={r.tx.height}>#{fmt(r.tx.height)}</Scan></> : null}{r.tx?.kind ? ` · ${String(r.tx.kind).replace(/_/g, ' ')}` : ''}</span>
              <button className="a" style={{ background: 'none', border: 0, padding: 0, font: 'inherit' }} onClick={() => drop(r.id)}>Remove</button>
            </div>
          </div>
        ))}</div>
        <div className="row">
          <Copy text={`${typeof window === 'undefined' ? '' : window.location.origin}/confirm?tx=${list.map((w) => w.id).join(',')}`} label="Copy list link" />
          {typeof Notification !== 'undefined' && reached < rows.length && <button className="btn ghost sm" onClick={() => Notification.requestPermission().then((p) => setNotify(p === 'granted'))}>{notify ? 'You will be notified' : 'Notify me when one is done'}</button>}
        </div>
      </>)}
      <p className="note">Up to {WMAX} transactions, checked every 20 seconds while this tab is open. The list is kept on this device and is not sent anywhere; the link carries the IDs so someone else can watch the same list. A new block arrives about every 25 seconds, so 12 confirmations take around five minutes. More confirmations make a reorganisation less likely.</p>
    </Panel>
  );
}

export function LiveBlocks({ limit = 8 }: { limit?: number }) {
  const [blocks, setBlocks] = useState<any[]>([]);
  useEffect(() => { let dead = false; const load = () => api<any[]>('blocks').then((b) => !dead && setBlocks(b)).catch(() => {}); load(); const t = setInterval(() => document.visibilityState === 'visible' && load(), 15_000); return () => { dead = true; clearInterval(t); }; }, []);
  if (!blocks.length) return <p className="note">Loading the newest blocks…</p>;
  return (
    <div className="scroll"><table className="t">
      <thead><tr><th>Height</th><th>Hash</th><th>Time (UTC)</th><th>Gap</th><th>Txs</th><th>Size</th></tr></thead>
      <tbody>{blocks.slice(0, limit).map((b, i) => (
        <tr key={b.hash}><td><Scan q={b.height}>{fmt(b.height)}</Scan></td><td title={b.hash}>…{b.hash.slice(-14)}</td><td>{new Date(b.time * 1000).toISOString().slice(11, 19)}</td><td>{blocks[i + 1] ? `${b.time - blocks[i + 1].time}s` : '—'}</td><td>{b.tx_count}</td><td className="muted">{fmt(b.size)} B</td></tr>
      ))}</tbody>
    </table></div>
  );
}
export { Field };
