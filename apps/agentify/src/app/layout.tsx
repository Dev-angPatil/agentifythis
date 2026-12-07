import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = { title: "AgentifyThis", description: "Make any website agent-ready." };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen font-sans">{children}</body>
    </html>
  );
}
