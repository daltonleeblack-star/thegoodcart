import type { Metadata, Viewport } from "next";
import { Spectral, Space_Grotesk } from "next/font/google";
import "./globals.css";
import { siteUrl } from "@/lib/utils";

const spectral = Spectral({ subsets: ["latin"], weight: ["400", "500", "600"], style: ["normal", "italic"], variable: "--font-spectral", display: "swap" });
const grotesk = Space_Grotesk({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-grotesk", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: "The Good Cart · Shop smarter. Find more. Save well.", template: "%s · The Good Cart" },
  description: "Discover the best promo codes, deals, discounts, and special offers from the retailers you love.",
  applicationName: "The Good Cart",
  openGraph: { type: "website", siteName: "The Good Cart", images: [{ url: "/brand/og-default.jpg", width: 1200, height: 630, alt: "The Good Cart: Shop smarter. Find more. Save well." }] },
  twitter: { card: "summary_large_image" },
  icons: { icon: "/icon.svg", apple: "/brand/apple-touch-icon.png" },
};

export const viewport: Viewport = { themeColor: "#1F3329", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${spectral.variable} ${grotesk.variable}`}>
      <head>
        {/* Impact partner site verification (exact tag Impact asked for, plus content= for standard parsers). */}
        <meta name="impact-site-verification" {...{ value: "a0202db5-94a8-4cb6-a861-15b511c8a049" }} content="a0202db5-94a8-4cb6-a861-15b511c8a049" />
        {/* Pinterest website claim for The Good Cart Pinterest account. */}
        <meta name="p:domain_verify" content="54c0fadc3d259226e15bb44d8e75d78f" />
      </head>
      <body>{children}</body>
    </html>
  );
}
