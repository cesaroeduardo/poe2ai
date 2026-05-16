import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
import { getCurrentUser } from "@/lib/auth";
import { isMockMode } from "@/lib/ggg/mock";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export default async function LoginPage() {
  const user = await getCurrentUser();
  if (user) redirect("/dashboard");

  const mockMode = isMockMode();

  return (
    <main className="flex min-h-screen items-center justify-center px-6 py-10">
      <div className="w-full max-w-md">
        <div className="mb-6">
          <p className="mb-1 text-xs font-semibold uppercase tracking-poe-widest text-poe-gold">
            Path of Exile 2 AI
          </p>
          <h1 className="text-3xl font-bold text-poe-text">Sign in</h1>
          <p className="mt-2 text-sm leading-6 text-poe-muted">
            Connect your account to access the dashboard and start the GGG OAuth flow.
          </p>
        </div>

        <Card>
          {mockMode ? (
            <div className="space-y-4">
              <form method="POST" action="/api/auth/mock">
                <Button type="submit" variant="primary" className="w-full">
                  Sign in as MockExile
                </Button>
              </form>
              <p className="text-center text-xs text-poe-rust">
                Mock mode active — no Supabase required
              </p>
            </div>
          ) : (
            <AuthForm />
          )}
        </Card>
      </div>
    </main>
  );
}
