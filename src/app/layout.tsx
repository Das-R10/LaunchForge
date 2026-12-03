import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

const mono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
});

export const metadata: Metadata = {
  title: "LaunchForge AI — Product Advertisement & Marketing Video Studio",
  description:
    "Transform GitHub repositories, live websites, and product specs into studio-grade short-form advertisements, storyboards, voiceovers, and campaign kits.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} ${mono.variable} dark`}>
      <body className="min-h-screen bg-[#090B10] text-slate-100 antialiased selection:bg-[#7C5CFF]/35 selection:text-white">
        {children}
      </body>
    </html>
  );
}
