import type { Metadata } from "next";
import { Geist } from "next/font/google";
import { getDictionary, getLocale } from "@/lib/i18n-server";
import { UiSoundProvider } from "@/components/UiSoundProvider";
import { cn } from "@/lib/utils";
import "./globals.css";

const geist = Geist({
  subsets: ["latin"],
  variable: "--font-geist",
  display: "swap",
});

export async function generateMetadata(): Promise<Metadata> {
  const dictionary = await getDictionary();
  const { title, description } = dictionary.metadata;

  return {
    metadataBase: new URL("https://luminarchai.vercel.app"),
    title,
    description,
    icons: {
      icon: [
        { url: "/favicon.ico", sizes: "any" },
        { url: "/images/favicon.png", type: "image/png", sizes: "141x141" },
        { url: "/icon.png", type: "image/png", sizes: "512x512" },
      ],
      shortcut: "/favicon.ico",
      apple: [{ url: "/apple-touch-icon.png", sizes: "512x512", type: "image/png" }],
    },
    openGraph: {
      title,
      description,
      url: "https://luminarchai.vercel.app",
        siteName: "Luminarch Companion",
        images: [
          {
            url: "/images/og-image.png",
            width: 1200,
            height: 630,
            alt: "Luminarch Companion — Build Assistant for Path of Exile 2",
          },
        ],
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: ["/images/og-image.png"],
    },
  };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();

  return (
    <html lang={locale}>
      <body
        className={cn(
          geist.variable,
          "min-h-screen bg-poe-base text-poe-text antialiased"
        )}
      >
        <UiSoundProvider />
        {children}
      </body>
    </html>
  );
}
