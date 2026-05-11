// src/app/layout.tsx
import type { Metadata } from 'next'
import { DM_Sans, Space_Mono } from 'next/font/google'
import './globals.css'

const dmSans = DM_Sans({
  subsets: ['latin'],
  variable: '--font-dm-sans',
  weight: ['300', '400', '500', '600', '700'],
})

const spaceMono = Space_Mono({
  subsets: ['latin'],
  variable: '--font-space-mono',
  weight: ['400', '700'],
})

export const metadata: Metadata = {
  title: 'ViralScope AI — YouTube Viral Research Tool',
  description: 'Detecta oportunidades virales en YouTube con análisis de datos + IA. Calcula Outlier Scores, genera ideas y analiza miniaturas.',
  keywords: 'youtube viral, outlier score, youtube research, content creator tools, AI video analysis',
  openGraph: {
    title: 'ViralScope AI',
    description: 'Detecta oportunidades virales en YouTube con IA',
    type: 'website',
  },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className="dark">
      <body className={`${dmSans.variable} ${spaceMono.variable} font-sans bg-[#0a0a0f] text-white antialiased`}>
        {children}
      </body>
    </html>
  )
}
