'use client';
import { useEffect, useMemo, useState } from 'react';
import * as Z from '@/lib/zcash';
import { api, useStats, useNow, fmt, zec, date, dur, hashrate } from '@/lib/client';
import { Panel, KV, Num, Field, Copy, Err, Scan } from '@/components/ui';

const POOL_NAMES: Record<string, [string, string]> = {
  transparent: ['Transparent', 'Public balances, like Bitcoin'], sprout: ['Sprout', 'First shielded pool, closed to new funds'], sapling: ['Sapling', 'Shielded'],
  orchard: ['Orchard', 'Shielded'], ironwood: ['Ironwood', 'Shielded, newest pool'], lockbox: ['Lockbox', 'Protocol reserve set aside from block rewards'], fdldf: ['Dev and Legal Defense Fund', 'Reserve funded from block rewards'],
};
const tipOf = (s: { height: number; lastBlockTime: number }): [number, number] => [s.height, s.lastBlockTime || Math.floor(Date.now() / 1000)];

/* ───────── Zec Fee ───────── */
export function Fee() {
  const [v, setV] = useState({ tIn: '1', tOut: '2', saplingSpends: '', saplingOutputs: '', orchardActions: '' });
  const { stats } = useStats();
  const f = Z.zip317(Object.fromEntries(Object.entries(v).map(([k, x]) => [k, Number(x) || 0])));
  const set = (k: keyof typeof v) => (x: string) => setV({ ...v, [k]: x.replace(/\D/g, '') });
  const usd = (zat: number) => (stats?.price ? `$${((zat / 1e8) * stats.price).toFixed(4)}` : '—');
  return (
    <Panel title="fee / zip-317" tag="live price">
      <div className="grid2"><Num label="Transparent inputs" value={v.tIn} set={set('tIn')} /><Num label="Transparent outputs" value={v.tOut} set={set('tOut')} /></div>
      <div className="grid3"><Num label="Sapling spends" value={v.saplingSpends} set={set('saplingSpends')} /><Num label="Sapling outputs" value={v.saplingOutputs} set={set('saplingOutputs')} /><Num label="Orchard actions" value={v.orchardActions} set={set('orchardActions')} /></div>
      <p className="big">{Z.zatToZec(f.feeZat)} <span className="muted" style={{ fontSize: 28 }}>ZEC · {usd(f.feeZat)}</span></p>
      <KV rows={[
        ['Logical actions', `${f.logicalActions} = ${f.parts.transparent} transparent + ${f.parts.sapling} Sapling + ${f.parts.orchard} Orchard`],
        ['Charged actions', f.graceApplied ? '2 (the rule charges for at least two)' : String(f.chargedActions)],
        ['Rule', `5,000 zatoshis × ${f.chargedActions} = ${fmt(f.feeZat)} zatoshis`],
        ['Paid on chain, 24h median', stats?.medianFeeZat != null ? `${Z.zatToZec(stats.medianFeeZat)} ZEC · ${usd(stats.medianFeeZat)}` : '—'],
      ]} />
      <p className="note">ZIP 317 is the conventional fee wallets have used: 5,000 zatoshis per logical action, two actions minimum. A transparent action is one input or one output, whichever count is higher. The last row is what transactions really paid over the past day, read from the chain: when it sits below the ZIP 317 figure, miners are accepting less than the conventional fee, so a wallet that follows a newer rule may charge you less than the number above.</p>
    </Panel>
  );
}

/* ───────── Zec Convert ───────── */
export function Convert() {
  const { stats } = useStats();
  const [zecV, setZec] = useState('1');
  const p = stats?.price ?? 0, n = Number(zecV) || 0;
  const trim = (x: number, d: number) => (x ? String(+x.toFixed(d)) : '');
  return (
    <Panel title="convert / units" tag={p ? `1 ZEC = $${fmt(p, 2)}` : 'loading price'}>
      <div className="grid3">
        <Num label="ZEC" value={zecV} set={setZec} />
        <Num label="Zatoshis" value={n ? String(Math.round(n * 1e8)) : ''} set={(x) => setZec(trim(Number(x) / 1e8, 8))} />
        <Num label="US dollars" value={p && n ? trim(n * p, 2) : ''} set={(x) => p && setZec(trim(Number(x) / p, 8))} />
      </div>
      <KV rows={[['1 ZEC', '100,000,000 zatoshis'], ['Smallest unit', '1 zatoshi = 0.00000001 ZEC'], ['Price, 24h', stats?.priceChange24h != null ? `${stats.priceChange24h >= 0 ? '+' : ''}${stats.priceChange24h.toFixed(2)}%` : '—'], ['Market cap', stats?.marketCap ? `$${fmt(stats.marketCap / 1e9, 2)}B` : '—']]} />
      <p className="note">Price from the public Blockchair API, refreshed every 30 seconds. A market price moves; treat the dollar figure as an estimate, not a quote.</p>
    </Panel>
  );
}

/* ───────── Zec Halving ───────── */
export function Halving() {
  const { stats, error } = useStats(), now = useNow();
  const [reward, setReward] = useState<any>(null);
  useEffect(() => { if (stats?.height) api(`block/${stats.height - 1}`).then((b) => setReward(b.reward)).catch(() => {}); }, [stats?.height]);
  if (!stats) return <Panel title="halving / countdown"><p className="note">{error || 'Reading the live block height…'}</p></Panel>;
  const elapsed = stats.lastBlockTime ? Math.max(0, (now / 1000 - stats.lastBlockTime) / 25) : 0;
  const h = stats.height, nh = Z.nextHalving(h), expected = Z.subsidyZat(h), secs = Math.max(0, (nh.blocksLeft - Math.min(elapsed, 3)) * 25);
  const start = nh.height - Z.RULES.postBlossomHalving * Z.RULES.fastRatio, pct = ((h - Math.max(start, Z.RULES.fast)) / (nh.height - Math.max(start, Z.RULES.fast))) * 100;
  const match = reward ? reward.subsidy_zat === expected : null;
  return (
    <Panel title="halving / countdown" tag={`height ${fmt(h)}`}>
      <div><p className="note">TIME TO THE NEXT HALVING, AT 25 SECONDS A BLOCK</p><p className="big" style={{ marginTop: 8 }}>{dur(secs)}</p></div>
      <div className="bar"><i style={{ width: `${Math.max(1, Math.min(100, pct))}%` }} /></div>
      <KV rows={[
        ['Blocks left', fmt(nh.blocksLeft)], ['Halving height', `#${fmt(nh.height)}`], ['Estimated date', date(Z.heightToTime(nh.height, tipOf(stats)))],
        ['Reward now', `${Z.zatToZec(expected)} ZEC per block`], ['Reward after', `${Z.zatToZec(nh.subsidyAfter)} ZEC per block`],
        ['Checked on chain', match === null ? 'Reading the newest coinbase…' : match ? `Yes: block #${fmt(h - 1)} paid exactly ${Z.zatToZec(reward.subsidy_zat)} ZEC` : `Mismatch: the newest block paid ${Z.zatToZec(reward.subsidy_zat)} ZEC. Treat the figures above with care.`],
        ...((reward?.recipients ?? []).map((r: any) => [`→ ${r.name}`, `${zec(r.value_zat)} ZEC · ${((r.value_zat / reward.subsidy_zat) * 100).toFixed(0)}%`]) as [string, string][]),
        ['New ZEC per day', `${fmt((86400 / 25) * (expected / 1e8), 0)} ZEC at the target pace`],
      ]} />
      <p className="note">Zcash moved from 75-second to 25-second blocks at height {fmt(Z.RULES.fast)}, and the reward per block was divided by three so the yearly issuance stayed the same. The reward formula here matches the real coinbase at every rule change since launch that we checked. The halving height is a projection: it applies the same scaling rule the Blossom upgrade used, which stretches the remaining distance by three. The date moves with the real block pace.</p>
    </Panel>
  );
}

/* ───────── Zec Supply ───────── */
export function Supply() {
  const { stats, error } = useStats();
  if (!stats) return <Panel title="supply / pools"><p className="note">{error || 'Reading the supply from a full node…'}</p></Panel>;
  const cap = Z.RULES.maxSupplyZat, sup = stats.supplyZat, sub = Z.subsidyZat(stats.height), perDay = (86400 / 25) * (sub / 1e8);
  const pools = [...stats.pools].sort((a, b) => b.zat - a.zat), total = pools.reduce((n, p) => n + p.zat, 0) || 1;
  const shielded = pools.filter((p) => ['sprout', 'sapling', 'orchard', 'ironwood'].includes(p.id)).reduce((n, p) => n + p.zat, 0);
  return (<>
    <Panel title="supply / issued" tag={`height ${fmt(stats.height)}`}>
      {sup ? (<>
        <p className="big">{fmt(sup / 1e8, 0)} <span className="muted" style={{ fontSize: 28 }}>of 21,000,000 ZEC</span></p>
        <div className="bar"><i style={{ width: `${(sup / cap) * 100}%` }} /></div>
        <KV rows={[['Issued', `${((sup / cap) * 100).toFixed(2)}% of the cap`], ['Left to mine', `${fmt((cap - sup) / 1e8, 0)} ZEC`], ['Reward per block', `${Z.zatToZec(sub)} ZEC`], ['New ZEC per day', `${fmt(perDay, 0)} ZEC at the target pace`], ['Yearly inflation', `${(((perDay * 365.25) / (sup / 1e8)) * 100).toFixed(2)}%`], ['Held in shielded pools', `${fmt(shielded / 1e8, 0)} ZEC · ${((shielded / sup) * 100).toFixed(1)}% of supply`]]} />
      </>) : <p className="note">The full-node source is not answering right now, so the supply figure is hidden rather than guessed.</p>}
    </Panel>
    <Panel title="supply / value-pools" tag="live">
      {pools.length ? pools.map((p) => { const [name, what] = POOL_NAMES[p.id] ?? [p.id, 'Other on-chain balance']; return (
        <div key={p.id}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}><span style={{ fontWeight: 600 }}>{name} <span className="muted" style={{ fontWeight: 400, fontSize: 14 }}>· {what}</span></span><span className="mono">{fmt(p.zat / 1e8, 0)} ZEC · {((p.zat / total) * 100).toFixed(1)}%</span></div>
          <div className="bar" style={{ marginTop: 6 }}><i style={{ width: `${(p.zat / total) * 100}%`, background: p.id === 'transparent' ? 'var(--muted)' : 'var(--red)' }} /></div>
        </div>); }) : <p className="note">Pool balances are not available right now.</p>}
      <p className="note">Pool balances are tracked by every full node as part of consensus: the totals are public even though who owns what inside a shielded pool is not. Red bars are shielded or reserved, the grey bar is transparent.</p>
    </Panel>
  </>);
}

/* ───────── Zec Mining ───────── */
export function Mining() {
  const { stats } = useStats();
  const [hr, setHr] = useState('140000'), [fee, setFee] = useState('1'), [w, setW] = useState('1550'), [kwh, setKwh] = useState('0.10');
  const [share, setShare] = useState(0.8);
  useEffect(() => { if (stats?.height) api(`block/${stats.height - 1}`).then((b) => { const m = b.reward?.recipients?.find((r: any) => r.to === 'miner'); if (m) setShare(m.value_zat / b.reward.subsidy_zat); }).catch(() => {}); }, [stats?.height]);
  const sub = stats ? Z.subsidyZat(stats.height) : 0;
  const r = Z.miningEstimate({ hashrate: Number(hr) || 0, networkHashrate: stats?.hashrate ?? 0, subsidyZat: sub, minerShare: share, price: stats?.price ?? 0, poolFeePct: Number(fee) || 0, watts: Number(w) || 0, kwhPrice: Number(kwh) || 0, spacing: 25 });
  return (
    <Panel title="mining / estimate" tag={stats ? `network ${hashrate(stats.hashrate)}` : 'loading'}>
      <div className="grid2"><Num label="Your hashrate, Sol/s" value={hr} set={setHr} /><Num label="Pool fee, %" value={fee} set={setFee} /></div>
      <div className="grid2"><Num label="Power draw, watts" value={w} set={setW} /><Num label="Electricity, USD per kWh" value={kwh} set={setKwh} /></div>
      <p className="big" style={{ color: r.netUsdDay < 0 ? 'var(--red-hi)' : 'var(--ink)' }}>{r.netUsdDay < 0 ? '−' : ''}${fmt(Math.abs(r.netUsdDay), 2)} <span className="muted" style={{ fontSize: 28 }}>net per day</span></p>
      <KV rows={[['Share of network', `${(r.share * 100).toPrecision(3)}%`], ['Expected income', `${r.zecDay.toFixed(5)} ZEC · $${fmt(r.usdDay, 2)} per day`], ['Electricity', `$${fmt(r.powerUsdDay, 2)} per day`], ['Per month, net', `$${fmt(r.netUsdDay * 30.4, 0)}`], ['Solo: a block every', dur(r.daysPerBlock * 86400)], ['Miner part of reward', `${Z.zatToZec(Math.round(sub * share))} ZEC of ${Z.zatToZec(sub)} · ${(share * 100).toFixed(0)}%, read from the newest block`]]} />
      <p className="note">An expectation, not a promise: it assumes the network hashrate (24-hour average), the price and the reward stay where they are, and it leaves out transaction fees and hardware cost. The default numbers are a common Equihash ASIC; replace them with yours.</p>
    </Panel>
  );
}

/* ───────── Zec Time ───────── */
export function TimeTool() {
  const { stats } = useStats();
  const [mode, setMode] = useState<'h' | 'd'>('h'), [h, setH] = useState(''), [d, setD] = useState('');
  useEffect(() => { if (stats && !h) setH(String(stats.height)); if (!d) setD(new Date().toISOString().slice(0, 16)); }, [stats, h, d]);
  const tip = stats ? tipOf(stats) : null;
  const out = useMemo(() => {
    if (!tip || !stats) return null;
    if (mode === 'h') { const n = Number(h); if (!h || n < 0 || n > 5e8) return null; return { height: n, t: Z.heightToTime(n, tip) }; }
    const t = Date.parse(d + 'Z'); if (Number.isNaN(t)) return null; return { height: Z.timeToHeight(Math.floor(t / 1000), tip), t: Math.floor(t / 1000) };
  }, [mode, h, d, tip?.[0], stats]); // eslint-disable-line
  const up = out && stats ? [...stats.upgrades].reverse().find((u) => u.height <= out.height) : null;
  const future = !!out && !!stats && out.height > stats.height;
  return (<>
    <Panel title="time / estimate" tag={stats ? `tip ${fmt(stats.height)}` : 'loading'}>
      <div className="tabs"><button className={mode === 'h' ? 'on' : ''} onClick={() => setMode('h')}>Height to date</button><button className={mode === 'd' ? 'on' : ''} onClick={() => setMode('d')}>Date to height</button></div>
      {mode === 'h' ? <Num label="Block height" value={h} set={(x) => setH(x.replace(/\D/g, ''))} /> : <Field label="Date and time, UTC"><input className="in" type="datetime-local" value={d} onChange={(e) => setD(e.target.value)} /></Field>}
      {out && (<>
        <p className="big">{mode === 'h' ? date(out.t) : `#${fmt(out.height)}`}</p>
        <KV rows={[['Height', future ? `#${fmt(out.height)}` : <Scan key="s" q={out.height}>#{fmt(out.height)}</Scan>], ['Date', date(out.t)], ['Kind', future ? `Estimate: ${dur(out.t - Date.now() / 1000)} from now at 25 seconds a block` : 'In the past: placed between real block times'], ['Network upgrade', up ? `${up.name}, active since #${fmt(up.height)}` : stats?.upgrades.length ? 'Sprout (launch rules)' : '—'], ['Block interval then', `${Z.spacingAt(out.height)} seconds`], ['Reward then', `${Z.zatToZec(Z.subsidyZat(out.height))} ZEC`]]} />
      </>)}
      <p className="note">Zcash has run at three speeds: 150 seconds a block at launch, 75 seconds from Blossom, 25 seconds today. Past dates are placed between the real timestamps of thirteen known blocks plus the live tip, so they land within a few hours even years back. Open the block in Zec Scan for its exact time.</p>
    </Panel>
    {stats && stats.upgrades.length > 0 && (
      <Panel title="time / upgrades" tag="from a full node">
        <div className="scroll"><table className="t"><thead><tr><th>Upgrade</th><th>Activation height</th><th>Date</th><th>Branch ID</th></tr></thead>
          <tbody>{stats.upgrades.map((u) => <tr key={u.branch}><td style={{ color: 'var(--ink)' }}>{u.name}</td><td><Scan q={u.height}>{fmt(u.height)}</Scan></td><td>{tip ? date(Z.heightToTime(u.height, tip)).slice(0, 11) : ''}</td><td className="muted">{u.branch}</td></tr>)}</tbody></table></div>
      </Panel>
    )}
  </>);
}

/* ───────── Zec Memo ───────── */
export function Memo() {
  const [mode, setMode] = useState<'e' | 'd'>('e'), [text, setText] = useState('Thanks for lunch'), [enc, setEnc] = useState('');
  const m = Z.memoEncode(text);
  let decoded = '', err = '';
  if (mode === 'd' && enc.trim()) { try { decoded = Z.memoDecode(enc); } catch (e: any) { err = e.message?.includes('512') || e.message?.includes('binary') ? e.message : 'That is neither hex nor base64.'; } }
  return (
    <Panel title="memo / 512-bytes" tag="offline">
      <div className="tabs"><button className={mode === 'e' ? 'on' : ''} onClick={() => setMode('e')}>Write a memo</button><button className={mode === 'd' ? 'on' : ''} onClick={() => setMode('d')}>Read a memo</button></div>
      {mode === 'e' ? (<>
        <Field label="Your text"><textarea className="in" rows={4} value={text} onChange={(e) => setText(e.target.value)} /></Field>
        <div style={{ display: 'flex', justifyContent: 'space-between' }} className="mono"><span style={{ color: m.fits ? 'var(--ink)' : 'var(--red-hi)' }}>{m.bytes} of 512 bytes</span><span className="muted">{m.fits ? `${m.left} left` : `${-m.left} too many`}</span></div>
        <div className="bar"><i style={{ width: `${Math.min(100, (m.bytes / 512) * 100)}%` }} /></div>
        {m.fits && text && (<>
          <Field label="For payment links (base64url)"><div className="row"><input className="in grow" readOnly value={m.base64url} /><Copy text={m.base64url} /></div></Field>
          <Field label="For wallets and nodes (hex, padded to 512 bytes)"><div className="row"><input className="in grow" readOnly value={m.hex} /><Copy text={m.hex} /></div></Field>
        </>)}
      </>) : (<>
        <Field label="Encoded memo (hex or base64)"><textarea className="in" rows={4} value={enc} onChange={(e) => setEnc(e.target.value)} placeholder="5468616e6b73…  or  VGhhbmtz…" /></Field>
        <Err>{err}</Err>
        {enc.trim() && !err && <Field label="Text"><pre className="code">{decoded || '(empty memo)'}</pre></Field>}
      </>)}
      <p className="note">A memo travels encrypted with a shielded payment; only the receiver can read it. It holds 512 bytes, and accented letters or emoji take more than one byte each. Transparent addresses cannot receive memos. Everything here runs on your device.</p>
    </Panel>
  );
}
