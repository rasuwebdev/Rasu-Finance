import './globals.css';
import type { Metadata } from 'next';
export const metadata: Metadata = { title: 'Personal Finance Manager 2027', description: 'Private income, expense and savings manager in LKR' };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="en"><body>{children}</body></html>; }
