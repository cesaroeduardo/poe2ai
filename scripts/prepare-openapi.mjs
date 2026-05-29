import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

const openApiPath = resolve("public/openapi.json");

function normalizeUrl(value) {
  const withProtocol = value.startsWith("http") ? value : `https://${value}`;
  return withProtocol.replace(/\/+$/, "");
}

const appUrl = normalizeUrl(
  process.env.NEXT_PUBLIC_APP_URL ||
    process.env.NEXT_PUBLIC_VERCEL_URL ||
    process.env.VERCEL_PROJECT_PRODUCTION_URL ||
    process.env.VERCEL_URL ||
    "https://luminarchai.vercel.app"
);

const openApi = JSON.parse(await readFile(openApiPath, "utf8"));
openApi.servers = [{ url: appUrl }];

await writeFile(openApiPath, `${JSON.stringify(openApi, null, 2)}\n`);
console.log(`Prepared OpenAPI server URL: ${appUrl}`);
