import type { Metadata } from "next";
import { Anton, Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const anton = Anton({
  weight: "400",
  subsets: ["latin", "latin-ext"],
  variable: "--font-display",
});

export const metadata: Metadata = {
  title: "MarketMate AI — Marketing plans in seconds",
  description:
    "Describe your business and get a full marketing plan: brand profile, audiences, captions, campaigns and offers.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} ${anton.variable} dark antialiased`}
    >
      <body className="min-h-full flex flex-col" style={{colorScheme: "dark"}}>{children}</body>
    </html>
  );
}
