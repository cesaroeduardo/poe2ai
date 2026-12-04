import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";
import { companionAuthSchema } from "@/lib/companion/schemas";
import { getCompanionStore } from "@/lib/companion/store";
import { env } from "@/lib/env";
import { getClientIp, rateLimit } from "@/lib/rate-limit";

export async function POST(request: NextRequest) {
  const limited = await rateLimit(`companion-auth:${getClientIp(request)}`, 10, 60_000);
  if (!limited.ok) {
    return NextResponse.json(
      { error: "Muitas tentativas de login. Aguarde um minuto e tente novamente." },
      { status: 429 }
    );
  }

  const parsed = companionAuthSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Informe um e-mail válido e senha com pelo menos 6 caracteres.", issues: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { mode, email, password, deviceName, appVersion } = parsed.data;

  try {
    const supabase = createSupabaseClient(env.supabaseUrl(), env.supabaseAnonKey(), {
      auth: {
        autoRefreshToken: false,
        persistSession: false
      }
    });

    if (mode === "signup") {
      const { data, error } = await supabase.auth.signUp({ email, password });
      if (error) {
        return NextResponse.json({ error: error.message || "Não foi possível criar a conta." }, { status: 400 });
      }
      if (!data.user) {
        return NextResponse.json({ error: "Não foi possível criar a conta." }, { status: 400 });
      }
      if (!data.session) {
        return NextResponse.json(
          {
            needsEmailConfirmation: true,
            message: "Conta criada! Confirme seu e-mail na caixa de entrada e depois faça login."
          },
          { headers: { "Cache-Control": "no-store" } }
        );
      }

      const linked = await getCompanionStore().createDeviceForUser({
        userId: data.user.id,
        deviceName,
        appVersion
      });

      return NextResponse.json(
        {
          deviceId: linked.deviceId,
          deviceToken: linked.deviceToken,
          userId: linked.userId,
          email: data.user.email ?? email
        },
        { headers: { "Cache-Control": "no-store" } }
      );
    }

    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error || !data.user) {
      return NextResponse.json(
        { error: error?.message || "E-mail ou senha inválidos." },
        { status: 401 }
      );
    }

    const linked = await getCompanionStore().createDeviceForUser({
      userId: data.user.id,
      deviceName,
      appVersion
    });

    return NextResponse.json(
      {
        deviceId: linked.deviceId,
        deviceToken: linked.deviceToken,
        userId: linked.userId,
        email: data.user.email ?? email
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch {
    return NextResponse.json({ error: "Não foi possível autenticar o dispositivo." }, { status: 500 });
  }
}
