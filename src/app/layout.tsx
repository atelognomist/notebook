import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "we're one",
  description: "A private shared memory book for two people — an infinite canvas of drawings, photos, and memories.",
  keywords: ["notebook", "scrapbook", "memories", "private", "shared"],
  robots: "noindex, nofollow", // Private app — no indexing
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false, // Canvas handles zoom itself
  themeColor: "#f9f3e8",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        {/* PWA manifest */}
        <link rel="manifest" href="/manifest.json" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
      </head>
      <body className="h-screen w-screen overflow-hidden bg-[#6b5240]">
        {children}
      </body>
    </html>
  );
}
