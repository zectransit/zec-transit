import Link from 'next/link';
import ToolList from '@/components/ToolList';
import CaBox from '@/components/CaBox';
import { Art } from '@/components/ui';
import { EXPLORE } from '@/lib/tools';
import { BRAND } from '@/lib/brand';

export default function Home() {
  return (
    <div className="wide">
      <div className="wrap">
        <h1>Check Zcash Yourself. Reveal Nothing.</h1>
        <p className="lede">Zec Transit is fifteen tools for Zcash on live mainnet data: addresses, blocks, fees, supply, mining, payments and AI agents. Most sites show you what an explorer says. Here your own browser redoes the proof of work, byte by byte, before it shows a tick.</p>
        <div className="cta"><Link href="/verify" className="btn">Verify the chain now <span aria-hidden>→</span></Link><Link href="/network" className="link">See the live network</Link></div>
        {BRAND.ca && <CaBox ca={BRAND.ca} />}
      </div>
      <div className="banner"><Art src="hero" className="glitch" /></div>

      <section className="sec">
        <h2>Fifteen Tools, Working Now</h2>
        <p>Open a tool to run it on its own page.</p>
        <ToolList />
      </section>

      <section className="sec">
        <h2>What Is Different Here</h2>
        <div className="cards">
          <div style={{ padding: 20, borderRight: '1px solid var(--line)', borderBottom: '1px solid var(--line)', background: 'var(--card)' }}><b>Proof Of Work, Redone</b><span>Every header is hashed and its Equihash solution checked on your device. A wrong byte shows a red cross.</span></div>
          <div style={{ padding: 20, borderBottom: '1px solid var(--line)', background: 'var(--card)' }}><b>Receipts You Can Share</b><span>A link that proves a transaction is in the chain. Whoever opens it re-checks it on their side.</span></div>
          <div style={{ padding: 20, borderRight: '1px solid var(--line)', background: 'var(--card)' }}><b>Addresses Opened Up</b><span>Unified addresses are un-mixed into the receivers inside, so you know if a payment will be private.</span></div>
          <div style={{ padding: 20, background: 'var(--card)' }}><b>Today&apos;s Rules</b><span>25-second blocks, the current reward split and every value pool, read from a full node, not from old constants.</span></div>
        </div>
      </section>
      <div className="banner dark"><Art src="hands" style={{ aspectRatio: '640/357' }} /></div>

      <section className="sec">
        <h2>Around The Project</h2>
        <div className="cards">{EXPLORE.slice(2).map((e) => (<Link key={e.href} href={e.href}><b>{e.name}</b><span>{e.blurb}</span></Link>))}</div>
      </section>
      {BRAND.github && (
        <section className="sec"><h2>Read The Code</h2><p>Everything this site runs is public, under the MIT licence.</p>
          <div className="cta">{BRAND.github && <a className="btn" href={BRAND.github} target="_blank" rel="noreferrer">GitHub</a>}</div></section>
      )}
    </div>
  );
}
