'use client';
import { useStats, useNow, fmt, hashrate, dur } from '@/lib/client';
import { Panel } from './ui';
import { LiveBlocks } from './tools/chain';
import * as Z from '@/lib/zcash';

export default function Network() {
  const { stats: s, error } = useStats(15_000), now = useNow();
  if (!s) return <p className="note" style={{ marginTop: 30 }}>{error || 'Reading Zcash mainnet…'}</p>;
  const since = s.lastBlockTime ? Math.max(0, Math.floor(now / 1000 - s.lastBlockTime)) : 0, pace = s.blocks24h ? 86400 / s.blocks24h : 25;
  const sub = Z.subsidyZat(s.height), shielded = s.pools.filter((p) => ['sprout', 'sapling', 'orchard', 'ironwood'].includes(p.id)).reduce((n, p) => n + p.zat, 0);
  const cells: [string, string, string][] = [
    ['Block height', fmt(s.height), `Last block ${dur(since)} ago`],
    ['Blocks, 24h', fmt(s.blocks24h), `One every ${pace.toFixed(1)}s on average`],
    ['Transactions, 24h', fmt(s.tx24h), `${fmt(s.mempool)} waiting in the mempool`],
    ['Network hashrate', hashrate(s.hashrate), `Difficulty ${fmt(s.difficulty / 1e6, 1)}M`],
    ['ZEC price', s.price ? `$${fmt(s.price, 2)}` : '—', s.priceChange24h != null ? `${s.priceChange24h >= 0 ? '+' : ''}${s.priceChange24h.toFixed(1)}% in 24h · cap $${fmt((s.marketCap ?? 0) / 1e9, 1)}B` : ''],
    ['Shielded supply', s.supplyZat ? `${((shielded / s.supplyZat) * 100).toFixed(1)}%` : '—', `${fmt(shielded / 1e8, 0)} ZEC inside shielded pools`],
    ['Block reward', `${Z.zatToZec(sub)}`, `ZEC per block · ${fmt((86400 / 25) * (sub / 1e8), 0)} new ZEC a day`],
    ['Typical fee', s.medianFeeZat != null ? Z.zatToZec(s.medianFeeZat) : '—', 'ZEC, median over 24h'],
    ['Reachable nodes', fmt(s.nodes), 'Seen by Blockchair'],
    ['Chain size', s.chainBytes ? `${fmt(s.chainBytes / 1e9, 0)} GB` : '—', 'All block data so far'],
    ['Supply', s.supplyZat ? `${fmt(s.supplyZat / 1e14, 2)}M` : '—', `of 21M ZEC · ${s.supplyZat ? ((s.supplyZat / Z.RULES.maxSupplyZat) * 100).toFixed(1) : '—'}% issued`],
    ['Rules in force', [...s.upgrades].pop()?.name ?? '—', `Since block ${fmt([...s.upgrades].pop()?.height)}`],
  ];
  return (<>
    <div style={{ marginTop: 22 }}><span className="pill">Live · mainnet</span></div>
    <Panel title="since the last block" tag="a new block is expected about every 25s">
      <p className="big">{Math.floor(since / 60)}:{String(since % 60).padStart(2, '0')}</p>
      <div className="bar"><i style={{ width: `${Math.min(100, (since / 25) * 100)}%`, transition: 'width 1s linear' }} /></div>
    </Panel>
    <div className="stats">{cells.map(([k, v, sub2]) => (<div key={k}><small>{k}</small><b>{v}</b><p>{sub2}</p></div>))}</div>
    <Panel title="newest blocks" tag="every 15s"><LiveBlocks limit={12} /></Panel>
    <p className="note" style={{ marginTop: 18 }}>Data from {s.sources.join(' and ')}. Last refreshed at {new Date(s.at).toLocaleTimeString('en-GB')}. Figures are kept for 30 seconds to stay within the sources&apos; limits. When the two sources disagree on the height, the higher one is shown.</p>
  </>);
}
