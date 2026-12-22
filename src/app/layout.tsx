import type { Metadata, Viewport } from "next";
import { Nunito } from "next/font/google";
import "./globals.css";
import { PwaRegister } from "@/components/PwaRegister";

const nunito = Nunito({
  subsets: ["latin"],
  weight: ["500", "600", "700", "800", "900"],
  variable: "--font-nunito",
  display: "swap",
});

export const metadata: Metadata = {
  title: "LingoPath — Gamified Language Learning",
  description:
    "Learn Spanish, English, Hausa, Zarma (Niger), Mandarin Chinese, and French with bite-sized gamified lessons, streaks, quests, and offline support.",
  manifest: "/manifest.json",
  icons: {
    icon: "/icons/icon-192.svg",
    apple: "/icons/icon-192.svg",
  },
};

export const viewport: Viewport = {
  themeColor: "#58cc02",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={nunito.variable}>
      <body className="font-sans min-h-screen bg-[#f7f7f7] text-slate-800">
        <PwaRegister />
        {children}
      </body>
    </html>
  );
}
