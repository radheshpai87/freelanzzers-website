import React from "react"
import type { Metadata, Viewport } from 'next'
import { Instrument_Serif, JetBrains_Mono, Mona_Sans } from 'next/font/google'
import { Analytics } from '@vercel/analytics/next'
import { ThemeProvider } from '@/components/theme-provider'
import { SITE } from '@/lib/seo'
import './globals.css'

const monaSans = Mona_Sans({
  subsets: ["latin"],
  axes: ["wdth"],
  variable: '--font-mona'
});

const instrumentSerif = Instrument_Serif({ 
  subsets: ["latin"],
  weight: "400",
  preload: false,
  variable: '--font-instrument-serif'
});

const jetbrainsMono = JetBrains_Mono({ 
  subsets: ["latin"],
  preload: false,
  variable: '--font-jetbrains'
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: 'FreeLanZZers',
  applicationName: 'FreeLanZZers',
  icons: {
    icon: '/logo-dark.svg',
    apple: '/apple-icon.png',
  },
}

export const viewport: Viewport = {
  themeColor: [{ media: '(prefers-color-scheme: light)', color: '#dfe9ec' }, { media: '(prefers-color-scheme: dark)', color: '#0f2130' }],
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en-IN" suppressHydrationWarning>
      <body className={`${monaSans.variable} ${instrumentSerif.variable} ${jetbrainsMono.variable} font-sans antialiased bg-background text-foreground`}>
        <ThemeProvider
          attribute="class"
          defaultTheme="light"
          enableSystem
          disableTransitionOnChange
        >
          {children}
          {process.env.VERCEL && <Analytics />}
        </ThemeProvider>
      </body>
    </html>
  )
}
