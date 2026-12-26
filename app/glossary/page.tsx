export const metadata = { title: 'Glossary' };
const G: [string, string][] = [
  ['Block', 'A batch of transactions added to the chain. Zcash adds one about every 25 seconds.'],
  ['Block header', 'The short summary of a block that miners work on: a link to the previous block, a fingerprint of the transactions, a timestamp, a target and the proof of work.'],
  ['Confirmation', 'A transaction has one confirmation when it is in a block, and one more for each block mined after it.'],
  ['Equihash', 'The proof-of-work puzzle Zcash uses. Finding a solution takes memory and time; checking one takes a fraction of a second.'],
  ['Halving', 'The moment the reward for mining a block is cut in half. It is how the supply stays under 21 million ZEC.'],
  ['Lockbox', 'A reserve built into the protocol that receives part of each block reward.'],
  ['Memo', 'A note of up to 512 bytes sent encrypted with a shielded payment. Only the receiver can read it.'],
  ['Merkle root', 'One fingerprint that commits to every transaction in a block. It lets you prove a transaction is in a block without downloading the block.'],
  ['Mempool', 'Transactions that were broadcast but are not in a block yet.'],
  ['Orchard, Sapling, Sprout, Ironwood', 'The shielded pools, from newest designs to the original one. Sprout no longer accepts new funds.'],
  ['Shielded', 'Private. In a shielded transfer the sender, receiver and amount are encrypted, and a zero-knowledge proof shows the rules were followed.'],
  ['Transparent', 'Public, like Bitcoin. Addresses starting with t show their balance and history to anyone.'],
  ['Unified address', 'One address, starting with u1, that bundles receivers for several pools. A wallet picks the most private one it supports.'],
  ['Value pool', 'The total ZEC held in one kind of address. Every node tracks these totals, even for shielded pools.'],
  ['Zatoshi', 'The smallest unit: 0.00000001 ZEC.'],
  ['Zebra', 'A Zcash full node written in Rust by the Zcash Foundation.'],
  ['ZIP', 'Zcash Improvement Proposal. ZIP 317 defines the conventional fee, ZIP 321 payment links, ZIP 316 unified addresses.'],
];
export default function Page() {
  return (
    <div className="wrap" style={{ maxWidth: 720 }}>
      <h1>Glossary</h1>
      <p className="lede">Zcash words in plain language.</p>
      <dl style={{ marginTop: 36 }}>{G.map(([t, d]) => (<div key={t} style={{ borderTop: '1px solid var(--line)', padding: '18px 0' }}><dt style={{ fontFamily: 'var(--disp)', fontSize: 30, fontWeight: 500, lineHeight: 1 }}>{t}</dt><dd style={{ margin: '8px 0 0', color: 'var(--soft)' }}>{d}</dd></div>))}</dl>
    </div>
  );
}
