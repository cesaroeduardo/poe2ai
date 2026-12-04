const SECRET_KEYS = new Set([
  "access_token",
  "refresh_token",
  "client_secret",
  "access_token_encrypted",
  "refresh_token_encrypted",
  "encryption_key",
  "gpt_action_api_key",
  "id_token"
]);

export function redactSecrets(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(redactSecrets);
  if (!value || typeof value !== "object") return value;
  const output: Record<string, unknown> = {};
  for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
    if (SECRET_KEYS.has(key.toLowerCase())) continue;
    output[key] = redactSecrets(child);
  }
  return output;
}
