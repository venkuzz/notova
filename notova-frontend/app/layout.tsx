import type { Metadata, Viewport } from 'next'
import { Instrument_Sans } from 'next/font/google'
import './globals.css'

const instrumentSans = Instrument_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-instrument',
  display: 'swap',
})

export const metadata: Metadata = {
  title: 'Notova AI - Smart Study Companion',
  description: 'An AI-powered study companion that generates flashcards, mindmaps, presentations and answers questions from your Canvas courses.',
}

export const viewport: Viewport = {
  themeColor: '#2d3b45',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" className={instrumentSans.variable}>
      <body className="font-sans antialiased">
        {children}
      </body>
    </html>
  )
}
