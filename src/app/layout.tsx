import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/providers";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "CommonSignal — Incident Intelligence Platform",
  description:
    "Complex intelligence. Simple experience. CommonSignal turns separate caller reports into one clear, shared incident picture.",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f7f7fb" },
    { media: "(prefers-color-scheme: dark)", color: "#0b0b12" },
  ],
  width: "device-width",
  initialScale: 1,
};

const themeInitScript = `
  try {
    var t = localStorage.getItem('commonsignal_theme_v1');
    var root = document.documentElement;
    if (t === 'dark') { root.classList.remove('light'); root.classList.add('dark'); }
    else { root.classList.remove('dark'); root.classList.add('light'); }
  } catch (e) {}
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="light" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body
        className={`${geistSans.variable} ${geistMono.variable} min-h-screen bg-[var(--cs-bg)] font-sans text-[var(--cs-text)] antialiased selection:bg-[var(--cs-primary)]/20 selection:text-[var(--cs-text)]`}
      >
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
