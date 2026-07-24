import type { Metadata } from 'next';
import { Figtree, Syne } from 'next/font/google';
import { BehaviorTracker } from '@/components/behavior-tracker';
import { SiteHeader } from '@/components/site-header';
import './globals.css';

const display = Syne({
  subsets: ['latin'],
  variable: '--font-display',
});

const body = Figtree({
  subsets: ['latin'],
  variable: '--font-body',
});

export const metadata: Metadata = {
  title: 'CreatorMe — Support creators via UPI',
  description:
    'India-first creator support platform. Unlock posts with UPI. Creators keep 100%.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable} h-full`}>
      <body className="min-h-full flex flex-col antialiased">
        <BehaviorTracker />
        <SiteHeader />
        <main className="flex-1">{children}</main>
      </body>
    </html>
  );
}
