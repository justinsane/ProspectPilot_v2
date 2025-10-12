import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'ProspectPilot - RIA Firm Resolver',
  description:
    'Resolve RIA firm names to CRD numbers and extract ADV Part 2A brochures',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang='en'>
      <body className='antialiased'>{children}</body>
    </html>
  );
}
