import { redirect } from "next/navigation";
import { DashboardClient } from "@/components/dashboard-client";
import { getCurrentUser } from "@/lib/auth";
import { isMockMode } from "@/lib/ggg/mock";

export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  return (
    <main className="min-h-screen px-6 py-8">
      <div className="mx-auto max-w-5xl">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-poe-widest text-poe-gold">
              Dashboard
            </p>
            <h1 className="mt-1 text-3xl font-bold text-poe-text">Path of Exile 2 AI</h1>
          </div>
          <span className="rounded border border-poe-border px-3 py-1.5 font-mono text-xs text-poe-muted">
            {user.id}
          </span>
        </div>
        <DashboardClient email={user.email ?? ""} mockMode={isMockMode()} />
      </div>
    </main>
  );
}
