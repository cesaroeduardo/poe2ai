import supportIcons from "../vendor/pob2-skills/support-icons.json";

const paths: Readonly<Record<string, string>> = supportIcons;

/** Uses catalog gem IDs so translated, imported, and tiered names share the same art. */
export function getSupportGemIconUrl(gemId: string): string | undefined {
  if (!Object.hasOwn(paths, gemId)) return undefined;
  return `https://cdn.poe2db.tw/image/${paths[gemId]}`;
}
