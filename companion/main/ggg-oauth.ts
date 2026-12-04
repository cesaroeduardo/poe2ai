import { createHash, randomBytes } from "node:crypto";
import http from "node:http";
import type { AddressInfo } from "node:net";

function base64Url(buffer: Buffer): string {
  return buffer.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

export function createPkcePair() {
  const codeVerifier = base64Url(randomBytes(32));
  const codeChallenge = base64Url(createHash("sha256").update(codeVerifier).digest());
  const state = base64Url(randomBytes(24));
  return { codeVerifier, codeChallenge, state };
}

export type GggPublicOAuthResult =
  | {
      ok: true;
      linked: true;
      deviceId: string;
      deviceToken: string;
      userId: string;
      gggAccount: { id: string | null; name: string | null };
    }
  | {
      ok: true;
      linked: false;
      needsLinkCode: true;
      gggAccount: { id: string | null; name: string | null };
      message: string;
    }
  | {
      ok: false;
      error: string;
    };

/**
 * Starts the official GGG Public Client OAuth 2.1 PKCE flow (NO GGG_CLIENT_SECRET in the desktop app).
 * Opens the system browser to GGG, listens on an ephemeral 127.0.0.1 callback port,
 * and completes the exchange through Luminarch's /api/companion/oauth/exchange endpoint.
 */
export async function runGggPublicOAuth(options: {
  publicClientId: string;
  apiBaseUrl: string;
  deviceName: string;
  appVersion: string;
  openExternal: (url: string) => Promise<void>;
  authorizationUrl?: string;
  scopes?: string[];
  timeoutMs?: number;
}): Promise<GggPublicOAuthResult> {
  if (!options.publicClientId.trim()) {
    return {
      ok: false,
      error:
        "Client ID público OAuth da GGG não configurado. Configure-o em Ajustes ou use o código de vínculo do dashboard."
    };
  }

  const { codeVerifier, codeChallenge, state } = createPkcePair();
  const authEndpoint = options.authorizationUrl ?? "https://www.pathofexile.com/oauth/authorize";
  const scopes = options.scopes ?? ["account:profile", "account:characters"];
  const timeoutMs = options.timeoutMs ?? 180_000;

  let activeServer: http.Server | undefined;
  try {
    const callbackPromise = new Promise<{ code: string; redirectUri: string }>((resolve, reject) => {
      const srv = http.createServer((req, res) => {
        const reqUrl = new URL(req.url ?? "/", "http://127.0.0.1");
        if (reqUrl.pathname !== "/callback") {
          res.writeHead(404);
          res.end("Not found");
          return;
        }
        const returnedState = reqUrl.searchParams.get("state");
        const code = reqUrl.searchParams.get("code");
        const error = reqUrl.searchParams.get("error");

        if (error) {
          res.writeHead(400, { "Content-Type": "text/html; charset=utf-8" });
          res.end(
            `<html><body style="background:#0a0804;color:#f1e4c2;font-family:sans-serif;padding:24px;"><h2>Autorização cancelada</h2><p>${error}</p></body></html>`
          );
          reject(new Error(`OAuth GGG cancelado: ${error}`));
          return;
        }

        if (!code || returnedState !== state) {
          res.writeHead(400, { "Content-Type": "text/html; charset=utf-8" });
          res.end(
            `<html><body style="background:#0a0804;color:#f1e4c2;font-family:sans-serif;padding:24px;"><h2>Resposta OAuth inválida</h2></body></html>`
          );
          reject(new Error("Estado OAuth inválido ou código ausente."));
          return;
        }

        const addr = srv.address() as AddressInfo | null;
        const redirectUri = `http://127.0.0.1:${addr?.port ?? 0}/callback`;
        res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
        res.end(
          `<html><body style="background:#0a0804;color:#f1e4c2;font-family:sans-serif;padding:24px;"><h2>Login GGG concluído</h2><p>Você já pode fechar esta aba e voltar ao Luminarch Companion.</p></body></html>`
        );
        resolve({ code, redirectUri });
      });
      activeServer = srv;

      srv.listen(0, "127.0.0.1", async () => {
        const addr = srv.address() as AddressInfo;
        const redirectUri = `http://127.0.0.1:${addr.port}/callback`;
        const url = new URL(authEndpoint);
        url.searchParams.set("client_id", options.publicClientId.trim());
        url.searchParams.set("response_type", "code");
        url.searchParams.set("scope", scopes.join(" "));
        url.searchParams.set("state", state);
        url.searchParams.set("redirect_uri", redirectUri);
        url.searchParams.set("code_challenge", codeChallenge);
        url.searchParams.set("code_challenge_method", "S256");

        try {
          await options.openExternal(url.toString());
        } catch (err) {
          reject(err);
        }
      });

      srv.on("error", reject);
      setTimeout(() => reject(new Error("Tempo esgotado aguardando o login OAuth da GGG.")), timeoutMs);
    });

    const { code, redirectUri } = await callbackPromise;
    const apiBase = options.apiBaseUrl.replace(/\/+$/, "");
    const exchangeRes = await fetch(`${apiBase}/api/companion/oauth/exchange`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code,
        codeVerifier,
        redirectUri,
        deviceName: options.deviceName,
        appVersion: options.appVersion
      })
    });

    const payload = (await exchangeRes.json().catch(() => ({}))) as Record<string, unknown>;
    if (!exchangeRes.ok) {
      return { ok: false, error: String(payload.error ?? `Falha no exchange OAuth (${exchangeRes.status})`) };
    }

    const gggAccount = (payload.gggAccount as { id: string | null; name: string | null }) ?? {
      id: null,
      name: null
    };

    if (payload.linked && typeof payload.deviceToken === "string" && typeof payload.deviceId === "string") {
      return {
        ok: true,
        linked: true,
        deviceId: payload.deviceId,
        deviceToken: payload.deviceToken,
        userId: String(payload.userId ?? ""),
        gggAccount
      };
    }

    return {
      ok: true,
      linked: false,
      needsLinkCode: true,
      gggAccount,
      message: String(
        payload.message ??
          "Login GGG autenticado! Cole o código de vínculo do dashboard do Luminarch para conectar este PC."
      )
    };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Erro no OAuth da GGG." };
  } finally {
    activeServer?.close();
  }
}
