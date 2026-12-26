import type { Metadata, Viewport } from 'next';
import { Sofia_Sans_Extra_Condensed, Instrument_Sans, JetBrains_Mono } from 'next/font/google';
import Shell from '@/components/Shell';
import { BRAND } from '@/lib/brand';
import './globals.css';

const disp = Sofia_Sans_Extra_Condensed({ subsets: ['latin'], weight: ['400', '500', '600'], variable: '--f-disp', display: 'swap' });
const body = Instrument_Sans({ subsets: ['latin'], weight: ['400', '500', '600'], variable: '--f-body', display: 'swap' });
const mono = JetBrains_Mono({ subsets: ['latin'], weight: ['400', '700'], variable: '--f-mono', display: 'swap' });

export const metadata: Metadata = {
  metadataBase: new URL(BRAND.domain),
  title: { default: 'Zec Transit | Zcash, checked on your own device', template: '%s — Zec Transit' },
  description: 'Zcash, verified in your browser: Equihash proof-of-work checks, shielded address decoder, transaction receipts, live supply and MCP tools for AI agents.',
  keywords: ['Zcash', 'ZEC', 'Equihash', 'proof of work', 'shielded', 'unified address', 'Zcash explorer', 'ZIP 321', 'ZIP 317', 'MCP', 'AI agents', 'privacy'],
  openGraph: { title: 'Zec Transit', description: 'Zcash, verified in your browser: Equihash proof-of-work checks, shielded address decoder, transaction receipts and MCP tools for AI agents.', images: ['/og.png'], type: 'website' },
  twitter: { card: 'summary_large_image', images: ['/og.png'], site: '@Zectransit', creator: '@Zectransit' },
};
export const viewport: Viewport = { themeColor: '#0a0a0b' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${disp.variable} ${body.variable} ${mono.variable}`}>
      <body><Shell>{children}</Shell></body>
    </html>
  );
}
