import Link from 'next/link';
import { Art } from '@/components/ui';
export const metadata = { title: 'How it works' };
const STEPS: [string, string][] = [
  ['Raw bytes, not a summary', 'For each block the browser downloads the header exactly as miners broadcast it: 140 bytes of fields followed by a 1,344-byte Equihash solution. Explorers normally show you their own reading of those bytes. Here you get the bytes.'],
  ['The hash', 'The header is hashed twice with SHA-256 on your device. The result must equal the block hash the network uses. Change one byte anywhere and the hash is different.'],
  ['The target', 'The header carries its own difficulty target in four packed bytes. The hash, read as a number, has to be below it. This is what makes a block expensive to produce.'],
  ['The Equihash solution', 'Zcash proof of work is a puzzle called Equihash with parameters 200 and 9. The solution lists 512 numbers. Your browser runs BLAKE2b for each one and checks that they cancel out pair by pair over nine rounds, in the required order, down to zero. It takes about a twentieth of a second per block.'],
  ['The chain', 'Each header names the hash of the one before. The verifier follows that link from header to header, so the blocks it shows form one chain and not a loose pile.'],
  ['The transactions', 'The header commits to its transactions through a Merkle root. The browser rebuilds that root from the list of transaction IDs. Zec Proof uses the same tree to show that one transaction sits in one block.'],
];
export default function Page() {
  return (
    <div className="wrap prose" style={{ maxWidth: 720 }}>
      <h1>How It Works</h1>
      <p className="lede">Zec Transit is a set of small tools around one idea: when a check can run on your own device, it should. Here is what the verifier does, in order, and where it still relies on someone else.</p>
      {STEPS.map(([t, d], i) => (<div key={t}><h3>{i + 1}. {t}</h3><p>{d}</p></div>))}
      <div className="banner grey" style={{ marginTop: 44 }}><Art src="clock" style={{ aspectRatio: '640/357' }} /></div>
      <h3>What is still taken on trust</h3>
      <ul>
        <li><b>That you were shown the heaviest chain.</b> The tools check the newest headers, not every header since 2016. A source could in theory serve a valid but shorter side chain. Two independent sources are compared on the height to make that harder.</li>
        <li><b>The difficulty adjustment.</b> Each header is checked against the target it declares. Whether that target is the right one for its position needs the 17 blocks before it and is on the roadmap.</li>
        <li><b>What is inside transactions.</b> Signatures and shielded proofs are verified by full nodes, not here.</li>
        <li><b>Market data.</b> Price, hashrate and node count come from a public API and cannot be proven.</li>
      </ul>
      <h3>Where the data comes from</h3>
      <p>Raw headers and market figures come from the public Blockchair API. Blocks, transactions, value pools and the upgrade list come from a public explorer backed by a Zebra full node. Both are read through this site&apos;s own relay, which keeps answers for a few seconds so the sources are not hammered. If the relay is busy, the verifier asks Blockchair directly from your browser.</p>
      <h3>What never leaves your device</h3>
      <p>Address decoding, memos, payment links and fee maths run entirely in the page. The only things sent to a server are the block heights, transaction IDs or transparent addresses you choose to look up.</p>
      <h3>For agents</h3>
      <p>The same code answers AI agents at <Link className="a" href="/mcp-console">/mcp</Link>. The header tool runs the proof-of-work check on the server before it answers, so an agent gets a verified result and the list of checks, not a relayed claim.</p>
    </div>
  );
}
