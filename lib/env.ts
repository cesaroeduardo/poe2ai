function readEnv(name: string, fallback?: string) {
  const value = process.env[name] ?? fallback;
  if (!value) {
    throw new Error(`Missing environment variable: ${name}`);
  }
  return value;
}

export const env = {
  appUrl: () => readEnv("NEXT_PUBLIC_APP_URL", "http://localhost:3000"),
  supabaseUrl: () => readEnv("NEXT_PUBLIC_SUPABASE_URL"),
  supabaseAnonKey: () => readEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY"),
  supabaseServiceRoleKey: () => readEnv("SUPABASE_SERVICE_ROLE_KEY"),
  gggClientId: () => readEnv("GGG_CLIENT_ID"),
  gggClientSecret: () => process.env.GGG_CLIENT_SECRET,
  gggRedirectUri: () => readEnv("GGG_REDIRECT_URI"),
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
  gptActionApiKey: () => process.env.GPT_ACTION_API_KEY
};
