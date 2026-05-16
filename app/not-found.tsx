import Link from "next/link";
import { getDictionary } from "@/lib/i18n-server";

export default async function NotFound() {
  const dictionary = await getDictionary();

  return (
    <main className="flex min-h-screen items-center justify-center px-6">
      <div className="max-w-md text-center">
        <p className="text-sm font-medium text-poe-gold">404</p>
        <h1 className="mt-2 text-3xl font-bold text-stone-50">{dictionary.notFound.title}</h1>
        <p className="mt-3 text-sm leading-6 text-stone-400">
          {dictionary.notFound.body}
        </p>
        <Link
          href="/"
          className="mt-6 inline-flex rounded-md bg-poe-gold px-4 py-2 text-sm font-bold text-ink transition hover:bg-poe-gold-bright"
        >
          {dictionary.notFound.backHome}
        </Link>
      </div>
    </main>
  );
}
