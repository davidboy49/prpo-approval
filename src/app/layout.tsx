import type { Metadata, Viewport } from 'next'
import './globals.css'

export const metadata: Metadata = { title: 'PR/PO Approval', description: 'Approve SAP purchase requests and purchase orders' }
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#003F6B' }

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-dvh antialiased">{children}</body>
    </html>
  )
}
