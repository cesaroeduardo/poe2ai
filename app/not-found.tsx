import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center px-6">
      <div className="max-w-md text-center">
        <p className="text-sm font-medium text-amber-300">404</p>
        <h1 className="mt-2 text-3xl font-bold text-stone-50">Page not found</h1>
        <p className="mt-3 text-sm leading-6 text-stone-400">
          This route is not part of the Path of Exile 2 AI bridge.
        </p>
        <Link
          href="/"
          className="mt-6 inline-flex rounded-md bg-amber-400 px-4 py-2 text-sm font-bold text-ink transition hover:bg-amber-300"
        >
          Back home
        </Link>
      </div>
    </main>
  );
}
