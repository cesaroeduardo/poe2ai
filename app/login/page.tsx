import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
import { getCurrentUser } from "@/lib/auth";

export default async function LoginPage() {
  const user = await getCurrentUser();
  if (user) {
    redirect("/dashboard");
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-6 py-10">
      <div className="w-full max-w-md rounded-lg border border-stone-800 bg-stone-950 p-6 shadow-2xl">
        <div className="mb-6">
          <p className="text-sm font-medium text-amber-300">Path of Exile 2 AI</p>
          <h1 className="mt-2 text-3xl font-bold text-stone-50">Sign in</h1>
          <p className="mt-2 text-sm leading-6 text-stone-400">
            Use Supabase Auth to access your private dashboard and start the GGG OAuth flow.
          </p>
        </div>
        <AuthForm />
      </div>
    </main>
  );
}
