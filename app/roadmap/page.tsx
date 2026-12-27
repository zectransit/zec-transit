export const metadata = { title: 'Roadmap' };
const R: [string, string, string[]][] = [
  ['Live', 'Working today', ['Header verifier with hash, target, Equihash (200,9), linkage and Merkle root, in the browser', 'Inclusion receipts with a shareable link', 'Unified address decoder that passes the 60 official ZIP 316 vectors', 'Block, transaction and transparent address lookup', 'Supply, value pools and reward split read from a full node', 'ZIP 321 payment links for several recipients, plus a reader', 'Watch list for up to twelve transactions at once, kept on your device', 'MCP endpoint with 19 read-only tools']],
  ['Next', 'Being built', ['Difficulty adjustment check, so a header is tested against the target it should have', 'A header chain kept on your device that resumes from where you stopped', 'Second independent source for raw headers, compared byte for byte']],
  ['Later', 'Planned, not started', ['Checkpointed sync from an older height, verified in the background', 'Shielded pool flow charts per day', 'Viewing-key tools that decrypt your own incoming notes locally']],
];
export default function Page() {
  return (
    <div className="wrap prose" style={{ maxWidth: 720 }}>
      <h1>Roadmap</h1>
      <p className="lede">Three lists, kept honest: what works, what is being built, what is only planned. Nothing moves up until it runs on mainnet data.</p>
      {R.map(([tag, title, items]) => (<div key={tag}><h3><span className="red">{tag}.</span> {title}</h3><ul>{items.map((i) => <li key={i}>{i}</li>)}</ul></div>))}
    </div>
  );
}
