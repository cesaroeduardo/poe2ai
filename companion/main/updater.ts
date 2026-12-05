export type UpdateStatus = {
  checking: boolean;
  available: boolean;
  latestVersion: string | null;
  downloadUrl: string | null;
  releaseUrl: string | null;
  checkedAt: string | null;
  error: string | null;
};

const RELEASES_API = "https://api.github.com/repos/cesaroeduardo/poe2ai/releases?per_page=15";

function parseSemver(v: string): [number, number, number] {
  const clean = v.replace(/^companion-v/i, "").replace(/^v/i, "").split("-")[0];
  const [a = 0, b = 0, c = 0] = clean.split(".").map((n) => Number.parseInt(n, 10) || 0);
  return [a, b, c];
}

export function isNewerVersion(candidate: string, current: string): boolean {
  const [ca, cb, cc] = parseSemver(candidate);
  const [ua, ub, uc] = parseSemver(current);
  if (ca !== ua) return ca > ua;
  if (cb !== ub) return cb > ub;
  return cc > uc;
}

type GhRelease = {
  tag_name?: string;
  draft?: boolean;
  prerelease?: boolean;
  html_url?: string;
  assets?: Array<{ name?: string; browser_download_url?: string }>;
};

function pickDownloadAsset(
  assets: Array<{ name?: string; browser_download_url?: string }>,
  platform: NodeJS.Platform
): string | null {
  if (platform === "win32") {
    const setup = assets.find((a) => /setup.*\.exe$/i.test(a.name ?? ""));
    if (setup?.browser_download_url) return setup.browser_download_url;
    const exe = assets.find((a) => /\.exe$/i.test(a.name ?? ""));
    if (exe?.browser_download_url) return exe.browser_download_url;
  }
  if (platform === "darwin") {
    const dmg = assets.find((a) => /\.dmg$/i.test(a.name ?? ""));
    if (dmg?.browser_download_url) return dmg.browser_download_url;
    const zip = assets.find((a) => /\.zip$/i.test(a.name ?? ""));
    if (zip?.browser_download_url) return zip.browser_download_url;
  }
  return null;
}

export class CompanionUpdater {
  private status: UpdateStatus = {
    checking: false,
    available: false,
    latestVersion: null,
    downloadUrl: null,
    releaseUrl: null,
    checkedAt: null,
    error: null
  };

  constructor(
    private currentVersion: string,
    private onStateChange: () => void,
    private platform: NodeJS.Platform = process.platform,
    private fetchFn: typeof fetch = fetch
  ) {}

  getStatus(): UpdateStatus {
    return { ...this.status };
  }

  async checkNow(): Promise<UpdateStatus> {
    if (this.status.checking) return this.getStatus();
    this.status = { ...this.status, checking: true, error: null };
    this.onStateChange();

    try {
      const res = await this.fetchFn(RELEASES_API, {
        headers: {
          Accept: "application/vnd.github+json",
          "User-Agent": `LuminarchCompanion/${this.currentVersion}`
        },
        signal: AbortSignal.timeout(10_000)
      });
      if (!res.ok) {
        throw new Error(`GitHub API ${res.status}`);
      }
      const releases = (await res.json()) as GhRelease[];
      const latest = releases.find(
        (r) => !r.draft && !r.prerelease && typeof r.tag_name === "string" && /^companion-v/i.test(r.tag_name)
      );

      const now = new Date().toISOString();
      if (!latest?.tag_name) {
        this.status = {
          checking: false,
          available: false,
          latestVersion: null,
          downloadUrl: null,
          releaseUrl: null,
          checkedAt: now,
          error: null
        };
        this.onStateChange();
        return this.getStatus();
      }

      const latestVersion = latest.tag_name.replace(/^companion-v/i, "");
      const available = isNewerVersion(latestVersion, this.currentVersion);
      const downloadUrl = pickDownloadAsset(latest.assets ?? [], this.platform);

      this.status = {
        checking: false,
        available,
        latestVersion,
        downloadUrl,
        releaseUrl: latest.html_url ?? null,
        checkedAt: now,
        error: null
      };
      this.onStateChange();
      return this.getStatus();
    } catch (err) {
      this.status = {
        ...this.status,
        checking: false,
        checkedAt: new Date().toISOString(),
        error: err instanceof Error ? err.message : "Erro ao verificar atualizações."
      };
      this.onStateChange();
      return this.getStatus();
    }
  }
}
