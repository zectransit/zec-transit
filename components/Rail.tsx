'use client';
import Link from 'next/link';
import { useStats, useNow, fmt, dur } from '@/lib/client';

export default function Rail() {
  const { stats } = useStats(20_000), now = useNow();
  const since = stats?.lastBlockTime ? Math.max(0, Math.floor(now / 1000 - stats.lastBlockTime)) : null;
  return (
    <aside className="rail">
      <h2>Run The Checks</h2>
      <p>Fifteen tools that work in this page, on live Zcash data. Headers are verified on your device, and an address you check never leaves your browser.</p>
      <Link href="/shield" className="btn light" style={{ width: 'auto', alignSelf: 'flex-start', gap: 14 }}>Check an address</Link>
      <div className="live">
        <small>Block height</small>
        <b>{stats ? fmt(stats.height) : '—'}</b>
        <span>{since != null ? `Last block ${dur(since)} ago` : 'Reading mainnet…'}</span>
      </div>
      <div className="art" style={{ ['--src' as any]: 'url(/art/atlas.png)' }} aria-hidden />
    </aside>
  );
}
