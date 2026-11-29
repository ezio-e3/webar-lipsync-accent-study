import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  // Neutral wording - must not reveal the lip-sync / accent manipulation.
  title: "Listening Study",
  description: "A short research study about listening to a speaker in augmented reality.",
};

// viewportFit: "cover" is required for env(safe-area-inset-*) CSS values to
// resolve to anything nonzero on iOS - without it, safe-area-aware
// positioning (src/lib/debugVisibilityContext.tsx's researcher toggle,
// WebARView's Recenter button) silently falls back to 0 and sits at the raw
// screen corner, exactly the clipping-under-a-notch problem this exists to
// avoid.
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
