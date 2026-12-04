export const APP_VERSION = "0.1.0";

export const GGG_CONTACT_EMAIL = "dudadecesaro@hotmail.com";

export const GGG_THIRD_PARTY_NOTICE =
  "This product isn't affiliated with or endorsed by Grinding Gear Games in any way.";

export const MCP_RESOURCE_PATH = "/api/mcp";

export const OAUTH_SCOPES = ["luminarch:read", "openid", "email", "profile"] as const;

export type OauthScope = (typeof OAUTH_SCOPES)[number];

export const REQUIRED_TOOL_SCOPE: OauthScope = "luminarch:read";

export const ACCESS_TOKEN_TTL_SECONDS = 60 * 60;

export const REFRESH_TOKEN_TTL_SECONDS = 30 * 24 * 60 * 60;

export const AUTH_CODE_TTL_SECONDS = 5 * 60;

export function mcpResourceUrl(appUrl: string) {
  return `${appUrl.replace(/\/+$/, "")}${MCP_RESOURCE_PATH}`;
}

export function protectedResourceMetadataUrl(appUrl: string) {
  return `${appUrl.replace(/\/+$/, "")}/.well-known/oauth-protected-resource/api/mcp`;
}
