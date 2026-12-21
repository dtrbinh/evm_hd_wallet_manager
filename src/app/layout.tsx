import type { Metadata, Viewport } from "next";
import { JetBrains_Mono, Orbitron } from "next/font/google";
import { ToastProvider } from "../components/ui/Toast";
import "./globals.css";

const orbitron = Orbitron({ variable: "--font-orbitron", subsets: ["latin"], weight: ["500", "700", "900"] });
const jetbrains = JetBrains_Mono({ variable: "--font-jetbrains", subsets: ["latin"], weight: ["400", "500", "700"] });

export const metadata: Metadata = {
  title: "EVM HD Wallet Manager",
  description: "Client-side HD wallet manager for EVM chains. Your seed phrase never leaves your browser.",
};

export const viewport: Viewport = { themeColor: "#07070d" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${orbitron.variable} ${jetbrains.variable} antialiased`}>
      <body className="min-h-screen bg-bg font-mono text-fg"><ToastProvider>{children}</ToastProvider></body>
    </html>
  );
}
