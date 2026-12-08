import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "PlantCircle — Shared plant care, one scan away",
  description:
    "Bring people together to grow greener spaces. Track plant care, coordinate watering, and build thriving plant communities.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} h-full antialiased`}>
      <body className="min-h-full bg-[#F7F8F2] text-[#26352B] font-sans selection:bg-[#A8BFA3]/40 selection:text-[#26352B]">
        {children}
      </body>
    </html>
  );
}
