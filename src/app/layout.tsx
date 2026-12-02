import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "SIWES Vault — 16-Week Digital Logbook",
  description:
    "Mobile-first 16-week SIWES activity logbook, weekly diagram studio, and print-ready official PDF & report builder.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} ${jetbrainsMono.variable}`}>
      <body className="min-h-screen font-sans antialiased selection:bg-[#0071e3]/15 selection:text-[#0071e3]">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-[var(--color-surface)] focus:px-3.5 focus:py-2 focus:text-xs focus:font-medium focus:text-[var(--color-text-primary)] focus:border focus:border-[var(--color-border-strong)]"
        >
          Skip to main content
        </a>
        {children}
      </body>
    </html>
  );
}
