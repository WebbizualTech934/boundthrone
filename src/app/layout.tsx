import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Bound Throne — Realistic AI Roleplay Studio",
  description:
    "Private, local-first 2026 AI roleplay workspace with realistic human characters, streaming chat, swipe regeneration, Gemini AI wallpapers, and admin memory stats.",
};

export const viewport: Viewport = {
  themeColor: "#0a0a0e",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="bg-[#0a0a0e] text-[#f2f0ed] antialiased selection:bg-[#b82235]/45 selection:text-white">
        {children}
      </body>
    </html>
  );
}
