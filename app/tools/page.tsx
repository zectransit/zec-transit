import ToolList from '@/components/ToolList';
export const metadata = { title: 'Tools' };
export default function Page() { return (<div className="wide"><h1>The Toolkit</h1><p className="lede">Fifteen tools, each on its own page, each working today on Zcash mainnet.</p><ToolList /></div>); }
