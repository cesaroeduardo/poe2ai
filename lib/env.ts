function readEnv(name: string, fallback?: string) {
  const value = process.env[name] ?? fallback;
  if (!value) {
    throw new Error(`Missing environment variable: ${name}`);
  }
  return value;
}

function normalizeUrl(value: string) {
  const trimmed = value.trim();
  const withProtocol = trimmed.startsWith("http") ? trimmed : `https://${trimmed}`;
  return withProtocol.replace(/\/+$/, "");
}

function getAppUrl() {
  return normalizeUrl(
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
      process.env.NEXT_PUBLIC_VERCEL_URL?.trim() ||
      process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim() ||
      process.env.VERCEL_URL?.trim() ||
      "http://localhost:3000"
  );
}

export const env = {
  appUrl: getAppUrl,
  supabaseUrl: () => readEnv("NEXT_PUBLIC_SUPABASE_URL"),
  supabaseAnonKey: () => readEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY"),
  supabaseServiceRoleKey: () => readEnv("SUPABASE_SERVICE_ROLE_KEY"),
  gggClientId: () => readEnv("GGG_CLIENT_ID"),
  gggPublicClientId: () => process.env.GGG_PUBLIC_CLIENT_ID ?? process.env.GGG_CLIENT_ID ?? "",
  gggClientSecret: () => process.env.GGG_CLIENT_SECRET,
  gggRedirectUri: () => process.env.GGG_REDIRECT_URI ?? `${getAppUrl()}/api/auth/ggg/callback`,
  gggAuthorizationUrl: () =>
    readEnv("GGG_AUTHORIZATION_URL", "https://www.pathofexile.com/oauth/authorize"),
  gggTokenUrl: () => readEnv("GGG_TOKEN_URL", "https://www.pathofexile.com/oauth/token"),
  gggApiBaseUrl: () => readEnv("GGG_API_BASE_URL", "https://api.pathofexile.com"),
  gggScopes: () =>
    (process.env.GGG_SCOPES ?? "account:profile account:characters")
      .split(/\s+/)
      .map((scope) => scope.trim())
      .filter(Boolean),
  encryptionKey: () => readEnv("ENCRYPTION_KEY"),
  gptActionApiKey: () => process.env.GPT_ACTION_API_KEY,
  hasGggCredentials: () => Boolean(process.env.GGG_CLIENT_ID?.trim() && process.env.GGG_CLIENT_SECRET?.trim()),
  manualModeEnabled: () => {
    const flag = (process.env.ENABLE_MANUAL_COMPANION ?? "auto").trim().toLowerCase();
    if (flag === "true" || flag === "1" || flag === "on") return true;
    if (flag === "false" || flag === "0" || flag === "off") return false;
    return !(process.env.GGG_CLIENT_ID?.trim() && process.env.GGG_CLIENT_SECRET?.trim());
  }
};
