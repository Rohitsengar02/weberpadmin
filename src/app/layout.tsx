import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { SocketProvider } from "@/components/SocketProvider";
import LiveData from "@/components/LiveData";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  // Most pages use the device's own font, so fetch these only where they are used.
  preload: false,
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  // Most pages use the device's own font, so fetch these only where they are used.
  preload: false,
});

export const metadata: Metadata = {
  title: "Maya ERP",
  description: "Maya ERP System",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <LiveData />
        <SocketProvider>
          {children}
        </SocketProvider>
      </body>
    </html>
  );
}
