import type { Metadata } from "next";
import { Geist } from "next/font/google";
import "./globals.css";
import ClientNavbar from "@/components/ClientNavbar";

const geist = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "GenAI Platform — Генератор изображений",
  description: "Генерируй изображения с FLUX Pro, DALL-E 3 и Stable Diffusion",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ru">
      <body
        className={`${geist.variable} antialiased bg-gray-950 text-gray-100 min-h-screen`}
      >
        <ClientNavbar />
        <main className="container mx-auto px-4 py-8">{children}</main>
      </body>
    </html>
  );
}
