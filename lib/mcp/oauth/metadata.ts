import { OAUTH_SCOPES, mcpResourceUrl, protectedResourceMetadataUrl, REQUIRED_TOOL_SCOPE } from "@/lib/mcp/constants";

export function issuerFromAppUrl(appUrl: string) {
  return appUrl.trim().replace(/\/+$/, "");
}

export function authorizationServerMetadata(appUrl: string) {
  const issuer = issuerFromAppUrl(appUrl);
  return {
    issuer,
    authorization_endpoint: `${issuer}/oauth/authorize`,
    token_endpoint: `${issuer}/oauth/token`,
    registration_endpoint: `${issuer}/oauth/register`,
    revocation_endpoint: `${issuer}/oauth/revoke`,
    userinfo_endpoint: `${issuer}/oauth/userinfo`,
    response_types_supported: ["code"],
    response_modes_supported: ["query"],
    grant_types_supported: ["authorization_code", "refresh_token"],
    code_challenge_methods_supported: ["S256"],
    token_endpoint_auth_methods_supported: ["none"],
    client_id_metadata_document_supported: true,
    scopes_supported: [...OAUTH_SCOPES],
    authorization_response_iss_parameter_supported: true,
    subject_types_supported: ["public"],
    id_token_signing_alg_values_supported: ["HS256"]
  };
}

export function protectedResourceMetadata(appUrl: string) {
  const issuer = issuerFromAppUrl(appUrl);
  return {
    resource: mcpResourceUrl(issuer),
    resource_name: "Luminarch",
    logo_uri: `${issuer}/icon.png`,
    authorization_servers: [issuer],
    scopes_supported: [...OAUTH_SCOPES],
    bearer_methods_supported: ["header"],
    resource_documentation: `${issuer}/privacy`,
    resource_policy_uri: `${issuer}/privacy`,
    resource_tos_uri: `${issuer}/terms`
  };
}

export function wwwAuthenticate(appUrl: string, error?: string, description?: string) {
  const parts = [`Bearer resource_metadata="${protectedResourceMetadataUrl(appUrl)}"`];
  if (error) parts.push(`error="${error}"`);
  if (description) parts.push(`error_description="${description.replace(/"/g, "'")}"`);
  parts.push(`scope="${REQUIRED_TOOL_SCOPE}"`);
  return parts.join(", ");
}
