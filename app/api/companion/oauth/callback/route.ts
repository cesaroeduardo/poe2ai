import { NextRequest } from "next/server";

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Optional HTTPS callback landing page when GGG public client redirects to Luminarch.
 * Never exposes secrets; forwards the authorization code to a local loopback port if requested
 * or displays a safe completion message so the user can return to Luminarch Companion.
 */
export function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code") ?? "";
  const state = request.nextUrl.searchParams.get("state") ?? "";
  const error = request.nextUrl.searchParams.get("error") ?? "";

  const html = error
    ? `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Luminarch Companion</title></head><body style="background:#0a0804;color:#f1e4c2;font-family:sans-serif;padding:32px;"><h1>Autorização cancelada</h1><p>Erro retornado pela GGG: <code>${escapeHtml(error)}</code>. Você pode fechar esta aba e tentar novamente no Luminarch Companion.</p></body></html>`
    : `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Luminarch Companion</title></head><body style="background:#0a0804;color:#f1e4c2;font-family:sans-serif;padding:32px;"><h1>Login GGG recebido</h1><p>Se o Luminarch Companion não concluir automaticamente, copie o código abaixo e cole no app:</p><pre style="background:#1a1410;border:1px solid #2a1f14;padding:12px;border-radius:6px;user-select:all;">${escapeHtml(code)}</pre><p style="color:#8c8c8c;font-size:12px;">State: ${escapeHtml(state)}</p></body></html>`;

  return new Response(html, {
    status: error ? 400 : 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store"
    }
  });
}
