import Link from "next/link";
import { ShieldCheck, Sparkles, Wand2 } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";

export default async function HomePage() {
  const user = await getCurrentUser();

  return (
    <main className="min-h-screen">
      <section className="mx-auto flex min-h-screen w-full max-w-6xl flex-col justify-between px-6 py-8">
        <nav className="flex items-center justify-between">
          <div className="text-sm font-semibold uppercase tracking-[0.18em] text-amber-300">PoE2 AI</div>
          <Link
            href={user ? "/dashboard" : "/login"}
            className="rounded-md bg-stone-100 px-4 py-2 text-sm font-semibold text-ink transition hover:bg-amber-200"
          >
            {user ? "Dashboard" : "Sign in"}
          </Link>
        </nav>

        <div className="grid gap-10 py-16 md:grid-cols-[1.1fr_0.9fr] md:items-center">
          <div>
            <p className="mb-4 text-sm font-medium text-amber-300">Secure OAuth bridge for GPT Actions</p>
            <h1 className="max-w-3xl text-5xl font-bold leading-tight text-stone-50 md:text-7xl">
              Path of Exile 2 AI
            </h1>
            <p className="mt-6 max-w-2xl text-lg leading-8 text-stone-300">
              Connect your Path of Exile account to get personalized build and market analysis.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href={user ? "/dashboard" : "/login"}
                className="rounded-md bg-amber-400 px-5 py-3 text-sm font-bold text-ink transition hover:bg-amber-300"
              >
                Connect account
              </Link>
              <a
                href="/openapi.json"
                className="rounded-md border border-stone-700 px-5 py-3 text-sm font-semibold text-stone-100 transition hover:border-stone-400"
              >
                View OpenAPI
              </a>
            </div>
          </div>

          <div className="grid gap-3">
            {[
              { icon: ShieldCheck, title: "No cookies or POESESSID", body: "Only official OAuth tokens are stored server-side." },
              { icon: Wand2, title: "GPT-ready REST API", body: "Structured endpoints expose safe account, character and analysis payloads." },
              { icon: Sparkles, title: "PoE2-first", body: "Uses confirmed GGG account profile and PoE2 character endpoints." }
            ].map((item) => (
              <div key={item.title} className="rounded-lg border border-stone-800 bg-stone-950/70 p-5">
                <item.icon className="mb-4 h-5 w-5 text-amber-300" />
                <h2 className="text-lg font-semibold text-stone-50">{item.title}</h2>
                <p className="mt-2 text-sm leading-6 text-stone-400">{item.body}</p>
              </div>
            ))}
          </div>
        </div>

        <p className="text-xs leading-5 text-stone-500">
          Built for official Grinding Gear Games OAuth 2.1 APIs. This product isn&apos;t affiliated with or endorsed by
          Grinding Gear Games in any way.
        </p>
      </section>
    </main>
  );
}
