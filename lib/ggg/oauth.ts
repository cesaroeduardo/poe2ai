import { createHash, randomBytes } from "crypto";

function base64Url(buffer: Buffer) {
  return buffer.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

export function generateState() {
  return base64Url(randomBytes(32));
}

export function generatePkcePair() {
  const codeVerifier = base64Url(randomBytes(32));
  const codeChallenge = base64Url(createHash("sha256").update(codeVerifier).digest());

  return { codeVerifier, codeChallenge };
}
