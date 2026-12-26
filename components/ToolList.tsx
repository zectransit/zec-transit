import Link from 'next/link';
import { TOOLS } from '@/lib/tools';
export default function ToolList() {
  return (<div style={{ marginTop: 22 }}>{TOOLS.map((t, i) => (
    <Link key={t.slug} href={`/${t.slug}`} className="tool">
      <span className="n">#{i + 1}</span>
      <div><h3>{t.name}</h3><p>{t.blurb}</p><div className="cap st">{t.status}</div></div>
      <span className="go">Open tool →</span>
    </Link>))}</div>);
}
