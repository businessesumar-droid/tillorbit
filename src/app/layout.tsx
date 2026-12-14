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

// Runs before paint, directly in the HTML, so the page never flashes
// the wrong theme while React hydrates — reads the saved choice (or
// the OS preference if nothing's saved yet) and sets the class
// immediately, synchronously, before any content renders.
const THEME_INIT_SCRIPT = `
(function () {
  try {
    var saved = localStorage.getItem("tillorbit_theme");
    var dark = saved ? saved === "dark" : window.matchMedia("(prefers-color-scheme: dark)").matches;
    document.documentElement.classList.toggle("dark", dark);
  } catch (e) {}
})();
`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col">
        <RouteProgress />
        {children}
      </body>
    </html>
  );
}
