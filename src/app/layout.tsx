import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { RouteProgress } from "@/components/route-progress";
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
  title: "TillOrbit",
  description: "TillOrbit — point of sale, stock, and online orders for Bounzar.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <RouteProgress />
        {children}
      </body>
    </html>
  );
}
