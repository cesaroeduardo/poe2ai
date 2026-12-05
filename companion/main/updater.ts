import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export type UpdateStatus = {
  checking: boolean;
  available: boolean;
  latestVersion: string | null;
  assetName: string | null;
  downloadUrl: string | null;
  releaseUrl: string | null;
  checkedAt: string | null;
  downloading: boolean;
  downloadProgress: number;
  downloadedBytes: number;
  totalBytes: number;
  downloadedFilePath: string | null;
  readyToInstall: boolean;
  installing: boolean;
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

type GhAsset = { name?: string; browser_download_url?: string };

type GhRelease = {
  tag_name?: string;
  draft?: boolean;
  prerelease?: boolean;
  html_url?: string;
  assets?: GhAsset[];
};

function pickDownloadAsset(
  assets: GhAsset[],
  platform: NodeJS.Platform,
  arch: string = process.arch
): { name: string; url: string } | null {
  if (platform === "win32") {
    const setup = assets.find((a) => /setup.*\.exe$/i.test(a.name ?? "") && a.browser_download_url);
    if (setup?.name && setup.browser_download_url) {
      return { name: setup.name, url: setup.browser_download_url };
    }
    const exe = assets.find((a) => /\.exe$/i.test(a.name ?? "") && a.browser_download_url);
    if (exe?.name && exe.browser_download_url) {
      return { name: exe.name, url: exe.browser_download_url };
    }
  }
  if (platform === "darwin") {
    const archMatch = arch === "arm64" ? /arm64/i : /x64|intel/i;
    const archDmg = assets.find((a) => /\.dmg$/i.test(a.name ?? "") && archMatch.test(a.name ?? "") && a.browser_download_url);
    if (archDmg?.name && archDmg.browser_download_url) {
      return { name: archDmg.name, url: archDmg.browser_download_url };
    }
    const dmg = assets.find((a) => /\.dmg$/i.test(a.name ?? "") && a.browser_download_url);
    if (dmg?.name && dmg.browser_download_url) {
      return { name: dmg.name, url: dmg.browser_download_url };
    }
    const zip = assets.find((a) => /\.zip$/i.test(a.name ?? "") && a.browser_download_url);
    if (zip?.name && zip.browser_download_url) {
      return { name: zip.name, url: zip.browser_download_url };
    }
  }
  return null;
}

function sanitizeFilename(name: string): string {
  return path.basename(name).replace(/[<>:"/\\|?*]+/g, "_");
}

export type InstallUpdateOptions = {
  isPackaged: boolean;
  execPath: string;
  quitApp: () => void;
  openPath: (filePath: string) => Promise<string>;
};

export class CompanionUpdater {
  private status: UpdateStatus = {
    checking: false,
    available: false,
    latestVersion: null,
    assetName: null,
    downloadUrl: null,
    releaseUrl: null,
    checkedAt: null,
    downloading: false,
    downloadProgress: 0,
    downloadedBytes: 0,
    totalBytes: 0,
    downloadedFilePath: null,
    readyToInstall: false,
    installing: false,
    error: null
  };

  private downloadAbort: AbortController | null = null;
  private downloadDir: string;

  constructor(
    private currentVersion: string,
    private onStateChange: () => void,
    private platform: NodeJS.Platform = process.platform,
    private fetchFn: typeof fetch = fetch,
    downloadDir?: string
  ) {
    this.downloadDir = downloadDir ?? path.join(os.tmpdir(), "luminarch-companion-updates");
  }

  getStatus(): UpdateStatus {
    return { ...this.status };
  }

  private getTargetFilePath(assetName: string): string {
    return path.join(this.downloadDir, sanitizeFilename(assetName));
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
          ...this.status,
          checking: false,
          available: false,
          latestVersion: null,
          assetName: null,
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
      const asset = pickDownloadAsset(latest.assets ?? [], this.platform);

      let downloadedFilePath = this.status.downloadedFilePath;
      let readyToInstall = this.status.readyToInstall;
      let downloadProgress = this.status.downloadProgress;
      let downloadedBytes = this.status.downloadedBytes;
      let totalBytes = this.status.totalBytes;

      if (available && asset && !this.status.downloading) {
        const candidatePath = this.getTargetFilePath(asset.name);
        if (fs.existsSync(candidatePath)) {
          const stat = fs.statSync(candidatePath);
          if (stat.size > 0) {
            downloadedFilePath = candidatePath;
            readyToInstall = true;
            downloadProgress = 100;
            downloadedBytes = stat.size;
            totalBytes = stat.size;
          }
        } else if (downloadedFilePath !== candidatePath) {
          downloadedFilePath = null;
          readyToInstall = false;
          downloadProgress = 0;
          downloadedBytes = 0;
          totalBytes = 0;
        }
      }

      this.status = {
        ...this.status,
        checking: false,
        available,
        latestVersion,
        assetName: asset?.name ?? null,
        downloadUrl: asset?.url ?? null,
        releaseUrl: latest.html_url ?? null,
        checkedAt: now,
        downloadedFilePath,
        readyToInstall,
        downloadProgress,
        downloadedBytes,
        totalBytes,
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

  async downloadUpdate(): Promise<{ ok: boolean; filePath?: string; error?: string }> {
    if (this.status.downloading) {
      return { ok: true };
    }
    const { downloadUrl, assetName } = this.status;
    if (!downloadUrl || !assetName) {
      return { ok: false, error: "Nenhum instalador disponível para este sistema operacional." };
    }

    fs.mkdirSync(this.downloadDir, { recursive: true });
    const targetPath = this.getTargetFilePath(assetName);

    if (fs.existsSync(targetPath)) {
      const stat = fs.statSync(targetPath);
      if (stat.size > 0) {
        this.status = {
          ...this.status,
          downloading: false,
          downloadProgress: 100,
          downloadedBytes: stat.size,
          totalBytes: stat.size,
          downloadedFilePath: targetPath,
          readyToInstall: true,
          error: null
        };
        this.onStateChange();
        return { ok: true, filePath: targetPath };
      }
    }

    const partPath = `${targetPath}.part`;
    const controller = new AbortController();
    this.downloadAbort = controller;

    this.status = {
      ...this.status,
      downloading: true,
      downloadProgress: 0,
      downloadedBytes: 0,
      totalBytes: 0,
      downloadedFilePath: null,
      readyToInstall: false,
      error: null
    };
    this.onStateChange();

    let writer: fs.WriteStream | null = null;
    try {
      const res = await this.fetchFn(downloadUrl, {
        headers: {
          "User-Agent": `LuminarchCompanion/${this.currentVersion}`,
          Accept: "application/octet-stream"
        },
        redirect: "follow",
        signal: controller.signal
      });
      if (!res.ok) {
        throw new Error(`Falha ao baixar atualização (HTTP ${res.status}).`);
      }
      if (!res.body) {
        throw new Error("Resposta de download vazia.");
      }

      const contentLength = Number.parseInt(res.headers.get("content-length") ?? "0", 10);
      const totalBytes = Number.isFinite(contentLength) && contentLength > 0 ? contentLength : 0;
      this.status = { ...this.status, totalBytes };
      this.onStateChange();

      writer = fs.createWriteStream(partPath);
      const reader = res.body.getReader();
      let downloadedBytes = 0;
      let lastEmit = Date.now();

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value && value.byteLength > 0) {
          downloadedBytes += value.byteLength;
          if (!writer.write(Buffer.from(value.buffer, value.byteOffset, value.byteLength))) {
            await new Promise<void>((resolve) => writer!.once("drain", resolve));
          }
          const now = Date.now();
          if (now - lastEmit >= 120) {
            lastEmit = now;
            const progress =
              totalBytes > 0 ? Math.min(99, Math.round((downloadedBytes / totalBytes) * 100)) : 0;
            this.status = {
              ...this.status,
              downloadedBytes,
              totalBytes,
              downloadProgress: progress
            };
            this.onStateChange();
          }
        }
      }

      await new Promise<void>((resolve, reject) => {
        writer!.end((err?: Error | null) => (err ? reject(err) : resolve()));
      });
      writer = null;

      if (fs.existsSync(targetPath)) {
        fs.unlinkSync(targetPath);
      }
      fs.renameSync(partPath, targetPath);

      this.downloadAbort = null;
      this.status = {
        ...this.status,
        downloading: false,
        downloadProgress: 100,
        downloadedBytes,
        totalBytes: totalBytes || downloadedBytes,
        downloadedFilePath: targetPath,
        readyToInstall: true,
        error: null
      };
      this.onStateChange();
      return { ok: true, filePath: targetPath };
    } catch (err) {
      if (writer) {
        try {
          writer.destroy();
        } catch {
          // ignore
        }
      }
      try {
        if (fs.existsSync(partPath)) fs.unlinkSync(partPath);
      } catch {
        // ignore
      }
      const aborted = controller.signal.aborted;
      this.downloadAbort = null;
      const message = aborted
        ? null
        : err instanceof Error
          ? err.message
          : "Erro ao baixar atualização.";
      this.status = {
        ...this.status,
        downloading: false,
        downloadProgress: 0,
        downloadedBytes: 0,
        totalBytes: 0,
        readyToInstall: false,
        downloadedFilePath: null,
        error: message
      };
      this.onStateChange();
      return { ok: false, error: message ?? "Download cancelado." };
    }
  }

  cancelDownload(): void {
    this.downloadAbort?.abort();
  }

  async installUpdate(options: InstallUpdateOptions): Promise<{ ok: boolean; error?: string }> {
    const filePath = this.status.downloadedFilePath;
    if (!filePath || !fs.existsSync(filePath)) {
      this.status = {
        ...this.status,
        readyToInstall: false,
        downloadedFilePath: null,
        error: "Arquivo de atualização não encontrado. Baixe novamente."
      };
      this.onStateChange();
      return { ok: false, error: "Arquivo de atualização não encontrado." };
    }

    this.status = { ...this.status, installing: true, error: null };
    this.onStateChange();

    try {
      if (this.platform === "win32") {
        const isSetupExe = /setup.*\.exe$/i.test(path.basename(filePath));
        const isPortable =
          Boolean(process.env.PORTABLE_EXECUTABLE_FILE) ||
          options.execPath.toLowerCase().includes("\\temp\\");

        if (isSetupExe && options.isPackaged && !isPortable) {
          // Write a tiny self-deleting batch wrapper so the running app releases
          // file locks before NSIS silent install (/S) runs and relaunches the app.
          const batchPath = path.join(this.downloadDir, "apply-update.cmd");
          const script = [
            "@echo off",
            "ping -n 3 127.0.0.1 >nul",
            `"${filePath}" /S`,
            `start "" "${options.execPath}"`,
            'del "%~f0"'
          ].join("\r\n");
          fs.writeFileSync(batchPath, script, "utf8");

          const child = spawn("cmd.exe", ["/c", batchPath], {
            detached: true,
            stdio: "ignore",
            windowsHide: true
          });
          child.unref();
          options.quitApp();
          return { ok: true };
        }

        // Portable or dev build: launch the installer interactively and quit.
        const child = spawn(filePath, [], {
          detached: true,
          stdio: "ignore"
        });
        child.unref();
        options.quitApp();
        return { ok: true };
      }

      // macOS / other platforms: open the downloaded .dmg / package directly.
      const openErr = await options.openPath(filePath);
      this.status = { ...this.status, installing: false, error: openErr || null };
      this.onStateChange();
      if (openErr) {
        return { ok: false, error: openErr };
      }
      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Erro ao iniciar instalação da atualização.";
      this.status = { ...this.status, installing: false, error: msg };
      this.onStateChange();
      return { ok: false, error: msg };
    }
  }
}
