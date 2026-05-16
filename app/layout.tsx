import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Path of Exile 2 AI",
  description: "OAuth bridge for personalized Path of Exile 2 analysis."
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-ink text-stone-100 antialiased">{children}</body>
    </html>
  );
}
