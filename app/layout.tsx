import type { Metadata } from "next";
import Link from "next/link";
import { Geist, Geist_Mono } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = { title: "Hackathon Kit", description: "Starter shell" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        <nav className="border-b">
          <div className="mx-auto flex max-w-5xl items-center gap-6 px-6 py-3 text-sm">
            <Link href="/" className="font-semibold">Hackathon Kit</Link>
            <Link href="/" className="text-muted-foreground hover:text-foreground">Ask</Link>
            <Link href="/runs" className="text-muted-foreground hover:text-foreground">Runs</Link>
          </div>
        </nav>
        {children}
        <Toaster />
      </body>
    </html>
  );
}
