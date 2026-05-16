import { redirect } from "next/navigation";
import { DashboardClient } from "@/components/dashboard-client";
import { getCurrentUser } from "@/lib/auth";

export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  return (
    <main className="min-h-screen px-6 py-8">
      <div className="mx-auto max-w-5xl">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-amber-300">Dashboard</p>
            <h1 className="mt-1 text-3xl font-bold text-stone-50">Path of Exile 2 AI bridge</h1>
          </div>
          <div className="rounded-md border border-stone-800 px-3 py-2 text-xs text-stone-400">
            User ID: <span className="font-mono text-stone-200">{user.id}</span>
          </div>
        </div>
        <DashboardClient email={user.email ?? ""} />
      </div>
    </main>
  );
}
