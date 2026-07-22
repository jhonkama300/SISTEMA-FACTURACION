import React from "react"
import type { Metadata, Viewport } from 'next'
import { ThemeProvider } from '@/components/theme-provider'
import { AuthProvider } from '@/contexts/auth-context'
import { CompanyConfigProvider } from '@/contexts/company-config-context'
import { RealtimeProvider } from '@/contexts/realtime-provider'
import { PaymentEnforcementProvider } from '@/contexts/payment-enforcement-context'
import './globals.css'

export const metadata: Metadata = {
  title: 'Aseo Colombia',
  description: 'Sistema de gestión empresarial completo',
  icons: {
    icon: '/images/favicon.ico',
  },
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: 'cover',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="es" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Geist:wght@100..900&display=swap" rel="stylesheet" />
        <link href="https://fonts.googleapis.com/css2?family=Geist+Mono:wght@100..900&display=swap" rel="stylesheet" />
        <script src="https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js"></script>
      </head>
      <body className={`font-sans antialiased`}>
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          <RealtimeProvider>
            <AuthProvider>
              <CompanyConfigProvider>
                <PaymentEnforcementProvider>
                  {children}
                </PaymentEnforcementProvider>
              </CompanyConfigProvider>
            </AuthProvider>
          </RealtimeProvider>
        </ThemeProvider>
      </body>
    </html>
  )
}
