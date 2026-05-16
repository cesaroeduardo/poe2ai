import Link from "next/link";

export default function PrivacyPage() {
  return (
    <main className="min-h-screen px-6 py-10">
      <article className="mx-auto max-w-3xl">
        <Link href="/" className="text-sm font-semibold text-amber-300 hover:text-amber-200">
          Path of Exile 2 AI
        </Link>
        <h1 className="mt-6 text-4xl font-bold text-stone-50">Privacy Policy</h1>
        <p className="mt-3 text-sm text-stone-400">Last updated: May 16, 2026</p>

        <div className="mt-8 space-y-6 text-sm leading-7 text-stone-300">
          <section>
            <h2 className="text-xl font-semibold text-stone-50">What This App Does</h2>
            <p className="mt-2">
              Path of Exile 2 AI connects your Supabase-authenticated app account to your Grinding Gear Games
              account using official OAuth. The app exposes limited API endpoints so a configured GPT can help
              analyze your Path of Exile account and character data.
            </p>
            <p className="mt-2">
              This product isn&apos;t affiliated with or endorsed by Grinding Gear Games in any way.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-stone-50">Information We Store</h2>
            <p className="mt-2">
              We may store your app account email, Supabase user id, GGG account id/name, OAuth scopes, connection
              timestamps, and encrypted OAuth access/refresh tokens. Tokens are encrypted server-side before they
              are stored.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-stone-50">Information We Do Not Collect</h2>
            <p className="mt-2">
              We do not ask for or store your Path of Exile password, POESESSID, browser cookies, or browser session
              data. We do not return OAuth tokens to the browser or to GPT Actions.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-stone-50">How GPT Actions Use Data</h2>
            <p className="mt-2">
              When you use the configured GPT, it can call this app&apos;s API to retrieve safe account summaries,
              character lists, and character details from official GGG APIs. The GPT receives only the JSON returned
              by these endpoints and never receives stored OAuth tokens.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-stone-50">Data Sharing</h2>
            <p className="mt-2">
              Data is shared only with service providers needed to operate the app, including Supabase, Vercel,
              OpenAI GPT Actions, and Grinding Gear Games APIs. We do not sell personal data.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-stone-50">Disconnecting</h2>
            <p className="mt-2">
              You can disconnect your GGG account from the dashboard. Disconnecting deactivates the saved connection
              and clears the stored token fields for that connection.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-stone-50">Security</h2>
            <p className="mt-2">
              We use server-side token encryption, Supabase Row Level Security, server-only service-role access for
              sensitive tables, and rate limiting for API endpoints. No security system is perfect, but the app is
              designed to keep GGG tokens out of frontend and GPT responses.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-stone-50">Contact</h2>
            <p className="mt-2">
              For privacy or security requests, contact the app operator using the support channel or email published
              with this deployment.
            </p>
          </section>
        </div>
      </article>
    </main>
  );
}
