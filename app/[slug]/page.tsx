import Link from 'next/link';
import { notFound } from 'next/navigation';
import { TOOLS, toolBySlug } from '@/lib/tools';
import { Verify, Proof, ScanTool, Confirm } from '@/components/tools/chain';
import { Fee, Convert, Halving, Supply, Mining, TimeTool, Memo } from '@/components/tools/calc';
import { Node, Shield, Pay, Mcp } from '@/components/tools/misc';

const UI: Record<string, React.ComponentType> = { verify: Verify, proof: Proof, node: Node, shield: Shield, scan: ScanTool, confirm: Confirm, fee: Fee, convert: Convert, halving: Halving, supply: Supply, mining: Mining, pay: Pay, time: TimeTool, memo: Memo, 'mcp-console': Mcp };
export const dynamicParams = false;
export const generateStaticParams = () => TOOLS.map((t) => ({ slug: t.slug }));
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) { const t = toolBySlug((await params).slug); return t ? { title: `${t.name}, ${t.title}`, description: t.blurb } : {}; }

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params, t = toolBySlug(slug), C = UI[slug];
  if (!t || !C) notFound();
  const i = TOOLS.indexOf(t), prev = TOOLS[i - 1], next = TOOLS[i + 1];
  return (
    <div className="wrap" style={{ maxWidth: 760 }}>
      <p className="note" style={{ marginBottom: 22 }}>TOOL {String(i + 1).padStart(2, '0')} OF {TOOLS.length}</p>
      <h1 style={{ fontSize: 'clamp(46px,6vw,68px)' }}>{t.name}</h1>
      <p className="lede" style={{ fontSize: 18 }}>{t.blurb}</p>
      <p className="cap red" style={{ marginTop: 18, fontSize: 13.5 }}>{t.status}</p>
      <details className="how"><summary>How to use it</summary><ol>{t.how.map((h) => <li key={h}>{h}</li>)}</ol></details>
      <C />
      <div className="pager">
        {prev ? <Link href={`/${prev.slug}`}><small>← Previous tool</small><b>{prev.name}</b></Link> : <Link href="/tools"><small>All tools</small><b>The Toolkit</b></Link>}
        {next ? <Link href={`/${next.slug}`}><small>Next tool →</small><b>{next.name}</b></Link> : <Link href="/tools"><small>All tools</small><b>The Toolkit</b></Link>}
      </div>
    </div>
  );
}
