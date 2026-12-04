import { decryptSecret, encryptSecret } from "@/lib/crypto";
import { createServiceClient } from "@/lib/supabase/server";
import { refreshAccessToken, type StoredGggConnection } from "@/lib/ggg/client";
import { isMockMode, MOCK_CONNECTION, MOCK_ACCESS_TOKEN } from "@/lib/ggg/mock";

export async function getActiveConnection(userId: string) {
  if (isMockMode()) return { ...MOCK_CONNECTION, user_id: userId };
  const supabase = createServiceClient();
  const { data, error } = await supabase
    .from("ggg_connections")
    .select("*")
    .eq("user_id", userId)
    .is("disconnected_at", null)
    .order("connected_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) {
    throw new Error("Unable to load GGG connection");
  }

  return data as StoredGggConnection | null;
}

export async function getValidAccessToken(connection: StoredGggConnection, options?: { force?: boolean }) {
  if (isMockMode()) return MOCK_ACCESS_TOKEN;

  const expiresAt = connection.expires_at ? new Date(connection.expires_at).getTime() : null;
  const refreshTokenEncrypted = connection.refresh_token_encrypted;
  const stillValid = !options?.force && (!expiresAt || expiresAt - Date.now() > 60_000);

  if (stillValid) {
    return decryptSecret(connection.access_token_encrypted);
  }

  if (!refreshTokenEncrypted) {
    throw new Error("GGG connection has expired and no refresh token is available");
  }

  const refreshed = await refreshAccessToken(decryptSecret(refreshTokenEncrypted));
  const supabase = createServiceClient();
  const nextRefreshToken = refreshed.refresh_token
    ? encryptSecret(refreshed.refresh_token)
    : refreshTokenEncrypted;
  const nextExpiresAt =
    typeof refreshed.expires_in === "number"
      ? new Date(Date.now() + refreshed.expires_in * 1000).toISOString()
      : null;

  const { error } = await supabase
    .from("ggg_connections")
    .update({
      access_token_encrypted: encryptSecret(refreshed.access_token),
      refresh_token_encrypted: nextRefreshToken,
      expires_at: nextExpiresAt,
      scopes: refreshed.scope?.split(/\s+/).filter(Boolean) ?? connection.scopes,
      updated_at: new Date().toISOString()
    })
    .eq("id", connection.id);

  if (error) {
    throw new Error("Unable to persist refreshed GGG token");
  }

  return refreshed.access_token;
}
