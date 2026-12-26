'use client';
import { Copy } from './ui';
export default function CaBox({ ca }: { ca: string }) {
  return (<div className="ca"><div><div className="note" style={{ marginBottom: 8 }}>CA</div><code>{ca}</code></div><Copy text={ca} /></div>);
}
