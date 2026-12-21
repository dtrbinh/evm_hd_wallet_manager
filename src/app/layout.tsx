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

// Static hosting cannot send headers everywhere, so the policy also ships as a meta tag (production only: dev needs eval/websockets).
// 'unsafe-inline' scripts are required by Next's static bootstrap; there is no eval and no third-party origin.
const CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self'",
  "connect-src 'self' https: wss:",
  "img-src 'self' data: https:",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
].join("; ");

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${orbitron.variable} ${jetbrains.variable} antialiased`}>
      {process.env.NODE_ENV === "production" && (
        <head>
          <meta httpEquiv="Content-Security-Policy" content={CSP} />
        </head>
      )}
      <body className="min-h-screen bg-bg font-mono text-fg"><ToastProvider>{children}</ToastProvider></body>
    </html>
  );
}
