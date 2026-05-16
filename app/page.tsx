import Link from "next/link";
import { ShieldCheck, Sparkles, Wand2 } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

const FEATURES = [
  {
    icon: ShieldCheck,
    title: "No cookies or POESESSID",
    body: "Only official OAuth tokens are stored server-side.",
  },
  {
    icon: Wand2,
    title: "GPT-ready REST API",
    body: "Structured endpoints expose safe account, character and analysis payloads.",
  },
  {
    icon: Sparkles,
    title: "PoE2-first",
    body: "Uses confirmed GGG account profile and PoE2 character endpoints.",
  },
];

export default async function HomePage() {
  const user = await getCurrentUser();

  return (
    <main className="min-h-screen">
      <section className="mx-auto flex min-h-screen w-full max-w-6xl flex-col justify-between px-6 py-8">

        <nav className="flex items-center justify-between">
          <span className="text-sm font-semibold uppercase tracking-poe-widest text-poe-gold">
            PoE2 AI
          </span>
          <Button asChild variant="ghost" size="sm">
            <Link href={user ? "/dashboard" : "/login"}>
              {user ? "Dashboard" : "Sign in"}
            </Link>
          </Button>
        </nav>

        <div className="grid gap-12 py-16 md:grid-cols-[1.1fr_0.9fr] md:items-center">
          <div>
            <Badge variant="gold" className="mb-5">Secure OAuth Bridge</Badge>
            <h1 className="max-w-3xl text-5xl font-bold leading-tight text-poe-text md:text-7xl">
              Path of Exile 2 AI
            </h1>
            <p className="mt-6 max-w-2xl text-lg leading-8 text-poe-muted">
              Connect your Path of Exile account to get personalized build and market analysis.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild variant="primary">
                <Link href={user ? "/dashboard" : "/login"}>
                  Connect account
                </Link>
              </Button>
              <Button asChild variant="ghost">
                <a href="/openapi.json">View OpenAPI</a>
              </Button>
            </div>
          </div>

          <div className="grid gap-3">
            {FEATURES.map((item) => (
              <Card key={item.title}>
                <item.icon className="mb-4 h-5 w-5 text-poe-gold" aria-hidden="true" />
                <h2 className="text-lg font-semibold text-poe-text">{item.title}</h2>
                <p className="mt-2 text-sm leading-6 text-poe-muted">{item.body}</p>
              </Card>
            ))}
          </div>
        </div>

        <p className="text-xs leading-5 text-poe-rust">
          Built for official Grinding Gear Games OAuth 2.1 APIs. This product isn&apos;t affiliated
          with or endorsed by Grinding Gear Games in any way.
        </p>
      </section>
    </main>
  );
}
