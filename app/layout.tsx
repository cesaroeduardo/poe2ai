import type { Metadata } from "next";
import { Bricolage_Grotesque, Plus_Jakarta_Sans } from "next/font/google";
import { getDictionary, getLocale } from "@/lib/i18n-server";
import { cn } from "@/lib/utils";
import "./globals.css";

const bricolageGrotesque = Bricolage_Grotesque({
  subsets: ["latin"],
  variable: "--font-bricolage-grotesque",
  display: "swap",
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-plus-jakarta-sans",
  display: "swap",
});

export async function generateMetadata(): Promise<Metadata> {
  const dictionary = await getDictionary();
  const { title, description } = dictionary.metadata;

  return {
    metadataBase: new URL("https://poe2ai.vercel.app"),
    title,
    description,
    icons: {
      icon: "/images/favicon.png",
      shortcut: "/images/favicon.png",
      apple: "/images/favicon.png",
    },
    openGraph: {
      title,
      description,
      url: "https://poe2ai.vercel.app",
      siteName: "PoE2 AI",
      images: [
        {
          url: "/images/coin/coin-color.png",
          width: 1200,
          height: 630,
          alt: "PoE2 AI — Path of Exile 2 AI Build Assistant",
        },
      ],
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: ["/images/coin/coin-color.png"],
    },
  };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();

  return (
    <html lang={locale}>
      <body
        className={cn(
          bricolageGrotesque.variable,
          plusJakartaSans.variable,
          "min-h-screen bg-poe-base text-poe-text antialiased"
        )}
      >
        {children}
      </body>
    </html>
  );
}
