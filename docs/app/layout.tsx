import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { Head } from 'nextra/components';
import { getPageMap } from 'nextra/page-map';
import { Layout, Navbar } from 'nextra-theme-docs';
import 'nextra-theme-docs/style.css';

export const metadata: Metadata = {
  title: { default: 'ParkiPay docs', template: '%s | ParkiPay docs' },
  robots: { index: false, follow: false },
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-GB" dir="ltr" suppressHydrationWarning>
      <Head />
      <body>
        <Layout
          navbar={<Navbar logo={<b>ParkiPay docs</b>} projectLink="https://github.com/marcthebeat/ParkiPay" />}
          docsRepositoryBase="https://github.com/marcthebeat/ParkiPay/tree/main/docs"
          pageMap={await getPageMap()}
        >
          {children}
        </Layout>
      </body>
    </html>
  );
}
