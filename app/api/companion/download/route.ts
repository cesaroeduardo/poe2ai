import { NextRequest, NextResponse } from "next/server";

const REPO = "cesaroeduardo/poe2ai";
const FALLBACK_URL = `https://github.com/${REPO}/releases/latest`;

type GitHubAsset = {
  name?: string;
  browser_download_url?: string;
};

type GitHubRelease = {
  assets?: GitHubAsset[];
};

function pickWindowsAsset(assets: GitHubAsset[]): string | null {
  const exeAssets = assets.filter(
    (a) =>
      typeof a.name === "string" &&
      typeof a.browser_download_url === "string" &&
      /\.exe$/i.test(a.name),
  );
  if (exeAssets.length === 0) return null;

  const setupAsset = exeAssets.find((a) => /setup/i.test(a.name!));
  return (setupAsset ?? exeAssets[0]).browser_download_url ?? null;
}

function pickMacAsset(assets: GitHubAsset[]): string | null {
  const dmg = assets.find(
    (a) =>
      typeof a.name === "string" &&
      typeof a.browser_download_url === "string" &&
      /\.dmg$/i.test(a.name),
  );
  return dmg?.browser_download_url ?? null;
}

export async function GET(request: NextRequest) {
  const envUrl = process.env.NEXT_PUBLIC_COMPANION_DOWNLOAD_URL?.trim();
  if (envUrl && /\.(exe|msi|dmg|zip)$/i.test(envUrl)) {
    return NextResponse.redirect(envUrl, 302);
  }

  const platform = request.nextUrl.searchParams.get("platform")?.toLowerCase() ?? "win";

  try {
    const res = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, {
      headers: {
        Accept: "application/vnd.github+json",
        "User-Agent": "luminarch-companion-downloader",
      },
      next: { revalidate: 300 },
    });

    if (res.ok) {
      const release = (await res.json()) as GitHubRelease;
      const assets = Array.isArray(release.assets) ? release.assets : [];
      const downloadUrl =
        platform === "mac" ? pickMacAsset(assets) : pickWindowsAsset(assets);

      if (downloadUrl) {
        return NextResponse.redirect(downloadUrl, 302);
      }
    }
  } catch {
    // Fall through to GitHub Releases page when API is unreachable.
  }

  return NextResponse.redirect(envUrl || FALLBACK_URL, 302);
}
