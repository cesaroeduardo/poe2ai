import zlib from "node:zlib";
import { exportBuildToPobXml, type ImportedDotBuild } from "../shared/dotbuild";

export function encodePob2ShareCode(build: ImportedDotBuild): string {
  const xml = exportBuildToPobXml(build);
  const deflated = zlib.deflateSync(Buffer.from(xml, "utf8"));
  return deflated.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
