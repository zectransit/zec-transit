import Network from '@/components/Network';
export const metadata = { title: 'Network' };
export default function Page() { return (<div className="wide"><h1 style={{ color: 'var(--red)' }}>Zcash, Right Now</h1><p className="lede">Live figures from Zcash mainnet, read from a full node and a second public source. This is the network the tools on this site check.</p><Network /></div>); }
