import { OauthError } from "@/lib/mcp/oauth/clients";
import { corsHeaders } from "@/lib/http/cors";

export function oauthJson(body: unknown, status = 200, extraHeaders?: HeadersInit) {
  const headers = new Headers({
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
    ...corsHeaders()
  });
  if (extraHeaders) {
    new Headers(extraHeaders).forEach((value, key) => headers.set(key, value));
  }
  return new Response(JSON.stringify(body), { status, headers });
}

export function oauthErrorResponse(error: unknown) {
  if (error instanceof OauthError) {
    return oauthJson({ error: error.oauthError, error_description: error.message }, error.status);
  }
  console.error("mcp oauth failure");
  return oauthJson({ error: "server_error", error_description: "OAuth request failed." }, 500);
}
