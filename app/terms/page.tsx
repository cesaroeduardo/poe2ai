import { SiteLogo } from "@/components/site-logo";
import { GGG_THIRD_PARTY_NOTICE } from "@/lib/mcp/constants";

export const metadata = {
  title: "Terms of Service | Luminarch"
};

export default function TermsPage() {
  return (
    <main className="min-h-screen px-4 py-8 sm:px-6 sm:py-10">
      <article className="mx-auto max-w-3xl text-sm leading-7 text-stone-300">
        <SiteLogo />
        <h1 className="mt-6 text-3xl font-bold text-stone-50 sm:text-4xl">Terms of Service</h1>
        <p className="mt-3 text-sm text-stone-400">These terms cover the Luminarch app and the Luminarch ChatGPT plugin.</p>
        <section className="mt-8">
          <h2 className="text-xl font-semibold text-stone-50">What Luminarch does</h2>
          <p className="mt-2">
            Luminarch lets you connect a Grinding Gear Games account through official OAuth and read Path of Exile 2
            profile, character, and equipment data for build advice. You can also use manual context without connecting
            that account. The service does not change your game account.
          </p>
        </section>
        <section className="mt-6">
          <h2 className="text-xl font-semibold text-stone-50">Your account</h2>
          <p className="mt-2">
            Plugin access is limited to the Luminarch account you approve during sign-in. Do not share access tokens.
            You can disconnect Grinding Gear Games from the Luminarch dashboard.
          </p>
        </section>
        <section className="mt-6">
          <h2 className="text-xl font-semibold text-stone-50">Third-party game data</h2>
          <p className="mt-2">{GGG_THIRD_PARTY_NOTICE}</p>
          <p className="mt-2">
            Path of Exile and Path of Exile 2 are trademarks of Grinding Gear Games. Luminarch uses the official OAuth
            and account APIs under their developer rules. Advice can be wrong, incomplete, or out of date.
          </p>
        </section>
        <section className="mt-6">
          <h2 className="text-xl font-semibold text-stone-50">Acceptable use</h2>
          <p className="mt-2">
            Do not use Luminarch to access another person&apos;s account, to bypass rate limits, or to collect game
            credentials such as POESESSID, passwords, or cookies.
          </p>
        </section>
      </article>
    </main>
  );
}
