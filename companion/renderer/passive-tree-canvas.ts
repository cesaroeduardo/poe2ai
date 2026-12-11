export type TreeBox = { x: number; y: number; w: number; h: number };
export type SpriteFrame = { x: number; y: number; w: number; h: number };
export type TreeAtlas = { url: string; image: CanvasImageSource; w: number; h: number; frames: Map<string, SpriteFrame> };

type TreeSprite = { atlas: TreeAtlas; frame: SpriteFrame; width: number; alpha?: number };
export type TreePaintNode = {
  id: string; x: number; y: number; radius: number; active: boolean;
  mastery?: TreeSprite; icon?: TreeSprite; rim?: TreeSprite;
  /** Short label drawn in the medallion (provisional campaign nodes, e.g. "2" for passive points). */
  glyph?: string;
};
type EdgePaths = { normal: Path2D; active: Path2D };
export type TreeEdgeTile = EdgePaths & { left: number; top: number; right: number; bottom: number };
export type TreePaintLayer = EdgePaths & { branch: boolean; tiles: TreeEdgeTile[]; nodes: TreePaintNode[] };
type Scene = {
  layers: TreePaintLayer[]; radius: number; title?: string;
  disc?: HTMLCanvasElement;
  matches: ReadonlySet<string>;
  route?: { path: Path2D; nodes: TreePaintNode[] };
  selected?: { x: number; y: number; radius: number };
  /** Unapplied edits: nodes that would be allocated or removed by "Aplicar". */
  pending?: { added: ReadonlySet<string>; removed: ReadonlySet<string> };
};

export const PENDING_ADD_COLOR = "#5ee09a";
export const PENDING_REMOVE_COLOR = "#f87171";

export function treeTransform(box: TreeBox, w: number, h: number) {
  const scale = Math.min(w / box.w, h / box.h);
  return { scale, x: (w - box.w * scale) / 2 - box.x * scale, y: (h - box.h * scale) / 2 - box.y * scale };
}

function sprite(ctx: CanvasRenderingContext2D, art: TreeSprite, x: number, y: number) {
  const { frame: f, width: w } = art;
  const h = w * f.h / f.w;
  ctx.globalAlpha = art.alpha ?? 1;
  ctx.drawImage(art.atlas.image, f.x, f.y, f.w, f.h, x - w / 2, y - h / 2, w, h);
  ctx.globalAlpha = 1;
}

function circle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
}

function stroke(ctx: CanvasRenderingContext2D, path: Path2D, color: string, width: number) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke(path);
}

export function paintPassiveTree(canvas: HTMLCanvasElement, box: TreeBox, scene: Scene) {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (!w || !h) return;
  // Avoid oversized backing stores on high-DPI/4K monitors.
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5, Math.sqrt(4_500_000 / (w * h)));
  const rw = Math.max(1, Math.round(w * dpr)), rh = Math.max(1, Math.round(h * dpr));
  if (canvas.width !== rw) canvas.width = rw;
  if (canvas.height !== rh) canvas.height = rh;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, rw, rh);
  const t = treeTransform(box, w, h);
  const scale = t.scale;
  ctx.setTransform(scale * dpr, 0, 0, scale * dpr, t.x * dpr, t.y * dpr);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const left = -t.x / scale, top = -t.y / scale;
  const right = left + w / scale, bottom = top + h / scale;
  const inView = (x: number, y: number, margin: number) =>
    x >= left - margin && x <= right + margin && y >= top - margin && y <= bottom + margin;
  const detailed = scale >= .034;
  const line = Math.max(5, .98 / scale);
  const radius = scene.radius;
  for (const layer of scene.layers) {
    if (layer.branch) {
      if (!radius || !inView(0, 0, radius * 1.32)) continue;
      if (scene.disc) {
        const extent = radius * 1.32;
        ctx.drawImage(scene.disc, -extent, -extent, extent * 2, extent * 2);
      }
    }

    if (detailed) for (const node of layer.nodes) {
      if (node.mastery && inView(node.x, node.y, 320)) sprite(ctx, node.mastery, node.x, node.y);
    }
    const parts = detailed && !layer.branch
      ? layer.tiles.filter(tile => tile.left < right + line * 4 && tile.right > left - line * 4 &&
        tile.top < bottom + line * 4 && tile.bottom > top - line * 4)
      : [layer];
    for (const part of parts) {
      stroke(ctx, part.normal, layer.branch ? "#17110d" : "#655637", line * (layer.branch ? 2 : 1));
      if (scale * line >= 1.35 || layer.branch) stroke(ctx, part.normal, layer.branch ? "#8c734d" : "#211c13", line * .43);
    }
    for (const part of parts) {
      if (detailed) stroke(ctx, part.active, "rgba(217,151,61,.25)", line * 3.9);
      stroke(ctx, part.active, "#c38742", line * 1.98);
      stroke(ctx, part.active, "#fff0bd", line * .76);
    }

    if (!detailed) {
      for (const [color, nodeRadius, include] of [
        ["#887b63", .9 / scale, (n: TreePaintNode) => !n.active && !scene.matches.has(n.id)],
        ["#efca77", 1.65 / scale, (n: TreePaintNode) => n.active && !scene.matches.has(n.id)],
        ["#7fdbf5", 2.3 / scale, (n: TreePaintNode) => scene.matches.has(n.id)],
      ] as const) {
        ctx.beginPath();
        for (const n of layer.nodes) {
          if (!n.radius || !include(n) || !inView(n.x, n.y, nodeRadius)) continue;
          ctx.moveTo(n.x + nodeRadius, n.y);
          ctx.arc(n.x, n.y, nodeRadius, 0, Math.PI * 2);
        }
        ctx.fillStyle = color;
        ctx.fill();
      }
    } else {
      for (const n of layer.nodes) {
        if (!n.radius || !inView(n.x, n.y, n.radius + 18)) continue;
        if (n.active) { const size = n.radius * 2.94; ctx.drawImage(nodeGlow(), n.x - size / 2, n.y - size / 2, size, size); }
        paintMedallion(ctx, n);
        if (scene.matches.has(n.id)) {
          circle(ctx, n.x, n.y, n.radius + 13);
          ctx.strokeStyle = "#7fdbf5";
          ctx.lineWidth = 2 / scale;
          ctx.stroke();
        }
      }
    }
    if (layer.branch && scene.title && scale * 96 >= 8) {
      ctx.font = "600 96px Georgia, serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.lineWidth = 11;
      ctx.strokeStyle = "#0a0c10";
      ctx.fillStyle = "#f4d59f";
      ctx.strokeText(scene.title, 0, -radius * .76);
      ctx.fillText(scene.title, 0, -radius * .76);
    }
  }

  if (scene.route) {
    stroke(ctx, scene.route.path, "#121319", Math.max(line * 2.6, 4 / scale));
    stroke(ctx, scene.route.path, "#a9adb5", Math.max(line * 1.18, 2 / scale));
    for (const node of scene.route.nodes) {
      if (!inView(node.x, node.y, node.radius + 18)) continue;
      if (detailed) paintMedallion(ctx, node, true);
      circle(ctx, node.x, node.y, detailed ? node.radius + 8 : 2.5 / scale);
      ctx.strokeStyle = "#a9adb5";
      ctx.lineWidth = 1.5 / scale;
      ctx.stroke();
    }
  }

  if (scene.pending && (scene.pending.added.size || scene.pending.removed.size)) {
    const { added, removed } = scene.pending;
    for (const layer of scene.layers) {
      if (layer.branch && (!radius || !inView(0, 0, radius * 1.32))) continue;
      for (const n of layer.nodes) {
        const isAdded = added.has(n.id), isRemoved = !isAdded && removed.has(n.id);
        if (!isAdded && !isRemoved) continue;
        const r = detailed && n.radius ? n.radius + 10 : 3.2 / scale;
        if (!inView(n.x, n.y, r + 8 / scale)) continue;
        circle(ctx, n.x, n.y, r);
        ctx.setLineDash(isRemoved ? [7 / scale, 5 / scale] : []);
        ctx.strokeStyle = "#0a0c10";
        ctx.lineWidth = 5 / scale;
        ctx.stroke();
        ctx.strokeStyle = isAdded ? PENDING_ADD_COLOR : PENDING_REMOVE_COLOR;
        ctx.lineWidth = 2.6 / scale;
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
  }

  if (scene.selected) {
    const { x, y, radius } = scene.selected;
    circle(ctx, x, y, radius + 13);
    ctx.strokeStyle = "#f6e3aa";
    ctx.lineWidth = 2 / scale;
    ctx.stroke();
  }
}

function paintMedallion(ctx: CanvasRenderingContext2D, n: TreePaintNode, coverConnection = false) {
  if (coverConnection || !n.rim || !n.icon) {
    circle(ctx, n.x, n.y, n.rim ? n.radius * .79 : n.radius * .93);
    ctx.fillStyle = "#161310";
    ctx.fill();
    if (!n.rim) {
      ctx.lineWidth = 6;
      ctx.strokeStyle = n.active ? "#d4a861" : "#756044";
      ctx.stroke();
    }
  }
  if (n.icon) sprite(ctx, n.icon, n.x, n.y);
  if (n.glyph) {
    ctx.font = `700 ${Math.round(n.radius * 1.05)}px Georgia, serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineWidth = n.radius * .16;
    ctx.strokeStyle = "#0a0c10";
    ctx.fillStyle = n.active ? "#f4d59f" : "#a08a66";
    ctx.strokeText(n.glyph, n.x, n.y + n.radius * .05);
    ctx.fillText(n.glyph, n.x, n.y + n.radius * .05);
  }
  if (n.rim) sprite(ctx, n.rim, n.x, n.y);
}

let halo: HTMLCanvasElement | undefined;
function nodeGlow() {
  if (halo) return halo;
  halo = document.createElement("canvas");
  halo.width = halo.height = 96;
  const ctx = halo.getContext("2d")!;
  const glow = ctx.createRadialGradient(48, 48, 8, 48, 48, 48);
  glow.addColorStop(0, "rgba(255,223,142,.45)");
  glow.addColorStop(.53, "rgba(255,192,87,.48)");
  glow.addColorStop(.66, "rgba(247,170,66,.3)");
  glow.addColorStop(1, "rgba(247,170,66,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 96, 96);
  return halo;
}

export function roundTreeAtlas(image: HTMLImageElement, frames: Map<string, SpriteFrame>, kind: "skills" | "skills-disabled" | "frame") {
  const sheet = document.createElement("canvas");
  sheet.width = image.naturalWidth;
  sheet.height = image.naturalHeight;
  const ctx = sheet.getContext("2d");
  if (!ctx) return image;
  // Tint the sheet once, rather than running an image filter for every crop.
  let source: CanvasImageSource = image;
  if (kind === "frame") ctx.drawImage(image, 0, 0);
  else {
    const toned = document.createElement("canvas");
    toned.width = sheet.width;
    toned.height = sheet.height;
    const tint = toned.getContext("2d");
    if (tint) {
      tint.filter = kind === "skills" ? "saturate(1.22) brightness(1.16)" : "brightness(.8) saturate(.86)";
      tint.drawImage(image, 0, 0);
      source = toned;
    }
  }
  for (const [name, f] of frames) {
    if (kind === "frame" && !/^ascendancyframe(normal|notable)(allocated|unallocated)$/.test(name)) continue;
    if (kind === "frame") ctx.clearRect(f.x, f.y, f.w, f.h);
    ctx.save();
    circle(ctx, f.x + f.w / 2, f.y + f.h / 2, Math.min(f.w, f.h) / 2);
    ctx.clip();
    ctx.drawImage(source, f.x, f.y, f.w, f.h, f.x, f.y, f.w, f.h);
    ctx.restore();
  }
  return sheet;
}

export function makeAscendancyDisc(radius: number, art?: TreeSprite, ornament?: TreeSprite) {
  if (!radius) return;
  const disc = document.createElement("canvas");
  const size = art ? 1440 : 960;
  disc.width = disc.height = size;
  const ctx = disc.getContext("2d");
  if (!ctx) return;
  const scale = size / (radius * 2.64);
  ctx.setTransform(scale, 0, 0, scale, size / 2, size / 2);
  circle(ctx, 0, 0, radius);
  ctx.fillStyle = "#080b10";
  ctx.fill();
  if (art) {
    ctx.save();
    ctx.clip();
    sprite(ctx, art, 0, 0);
    const shade = ctx.createRadialGradient(0, 0, radius * .37, 0, 0, radius);
    shade.addColorStop(0, "rgba(8,11,16,0)");
    shade.addColorStop(1, "rgba(8,11,16,.55)");
    ctx.fillStyle = shade;
    ctx.fill();
    ctx.restore();
  }
  if (ornament) sprite(ctx, ornament, 0, 0);
  else {
    ctx.strokeStyle = "#746043";
    ctx.lineWidth = 17;
    ctx.stroke();
  }
  return disc;
}
