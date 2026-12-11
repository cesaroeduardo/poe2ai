import { TREE_ESCAPE_ATTR, TREE_ESCAPE_EVENT, treeEscapeStep } from "../shared/tree-escape";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ImportedDotBuild, PobPassiveSpec } from "../shared/dotbuild";
import { TuffCheckbox, TuffSearchField, TuffSelect } from "./FormControls";
import { makePassiveSearchIndex, matchesPassive, passiveSearchTerms } from "../shared/passive-search";
import { centerBuildAscendancy, findTreeClassStartIndex } from "../shared/passive-ascendancy";
import { findPoe2Class } from "../shared/poe2-classes";
import { DEFAULT_TREE_VERSION, resolvePassiveTreeSource, TREE_1_0_REF } from "../shared/passive-tree-source";
import {
  CAMPAIGN_NODE_RADIUS,
  campaignAscendancyRadius,
  campaignSelectionDiff,
  campaignSelectionKey,
  campaignSelectionStats,
  layoutCampaignBonuses,
  campaignBonusState,
  setCampaignBonusState,
  type CampaignBonusState,
  type CampaignBonusPlacement,
  type CampaignSelection
} from "../shared/campaign-bonuses-layout";
import { tidyTreeStat, treeEdgesFromNodes, variantEffectLabels, type TreeVariantEffect } from "../shared/passive-tree-data";
import { buildPassiveRoutes, type PassiveRouteLink } from "../shared/passive-route";
import {
  aggregatePassiveStats,
  allocatePassiveRoute,
  deallocatePassiveNode,
  extractTreeAttributes
} from "../shared/passive-tree-edit";
import { StatusPill } from "./StatusPill";
import { CopyIcon, PlusIcon, SigmaIcon, TrashIcon, XIcon } from "./BuildIcons";
import { TuffInset } from "./Surface";
import { EmptyState } from "./EmptyState";
import { PASSIVE_HOVER_DELAY_MS, placeNearNode } from "../shared/passive-tooltip";
import { applyPassiveNodeChange, applyPendingPassiveChanges, pendingPassiveDiff, shouldQueuePassiveChange, type PassiveNodeChange } from "../shared/passive-pending";
import { makeAscendancyDisc, paintPassiveTree, roundTreeAtlas, treeTransform, type SpriteFrame, type TreeAtlas, type TreeBox as Box, type TreeEdgeTile, type TreePaintLayer } from "./passive-tree-canvas";

const ZOOM_IN_STEP = .77;
const MIN_ZOOM_WIDTH = Math.round(350 / ZOOM_IN_STEP ** 5);
type Node = { x?: number; y?: number; out?: string[]; in?: string[]; name?: string; icon?: string; ascendancyId?: string; stats?: string[]; isKeystone?: boolean; isNotable?: boolean; isJewelSocket?: boolean; isBlighted?: boolean; isAscendancyStart?: boolean; isMastery?: boolean; activeEffectImage?: string; hideConnection?: boolean; classStartIndex?: number[]; isFree?: boolean; isMultipleChoiceOption?: boolean;
  isMultipleChoiceVariant?: boolean; variantEffects?: TreeVariantEffect[]; connections?: Array<{ to: number | string; orbitX?: number; orbitY?: number }>; };

type Point = Node & { id: string; x: number; y: number };
type Edge = { from: number | string; to: number | string; orbitX?: number; orbitY?: number };
type MapData = { edges?: Edge[]; nodes: Record<string, Node>; classes?: Array<{ name?: string; ascendancies?: Array<{ id: string; name: string }> }> };
const mapCache = new Map<string, MapData>();

function edgeSegment(a: Point, b: Point, edge?: Edge, original?: Point) {
  const start = `M${a.x},${a.y}`;
  if (!edge || edge.orbitX == null || edge.orbitY == null || !original) return `${start}L${b.x},${b.y}`;
  // Apply the same translation as the branch to its orbit center.
  const ax = original.x - edge.orbitX, ay = original.y - edge.orbitY;
  const bx = b.x - a.x + ax, by = b.y - a.y + ay;
  const r = Math.hypot(ax, ay);
  if (!Number.isFinite(r) || r <= 0 || Math.abs(r - Math.hypot(bx, by)) > 2) return `${start}L${b.x},${b.y}`;
  return `${start}A${r.toFixed(2)},${r.toFixed(2)} 0 0 ${ax * by - ay * bx >= 0 ? 1 : 0} ${b.x},${b.y}`;
}

function nodeRadius(node: Node) {
  if (node.classStartIndex?.length) return 114;
  if (node.isKeystone) return 111;
  if (node.ascendancyId && !node.isAscendancyStart) return node.isNotable ? 103 : 80;
  return node.isNotable || node.isJewelSocket ? 76 : 51;
}
const validPoint = (node: Node): node is Node & { x: number; y: number } =>
  node && Number.isFinite(node.x) && Number.isFinite(node.y);
const tidyStat = tidyTreeStat;

function bounds(points: Point[], margin: number): Box {
  const xs = points.map(n => n.x), ys = points.map(n => n.y);
  const x = Math.min(...xs), y = Math.min(...ys);
  return { x: x - margin, y: y - margin, w: Math.max(...xs) - x + 2 * margin, h: Math.max(...ys) - y + 2 * margin };
}

function zoomBox(box: Box, factor: number, maxWidth: number, focus?: { x: number; y: number }): Box {
  const w = Math.max(MIN_ZOOM_WIDTH, Math.min(maxWidth, box.w * factor));
  const ratio = w / box.w;
  const x = focus?.x ?? box.x + box.w / 2;
  const y = focus?.y ?? box.y + box.h / 2;
  return { x: x - (x - box.x) * ratio, y: y - (y - box.y) * ratio, w, h: box.h * ratio };
}

const CLASS_ART = ["druid", "duelist", "huntress", "mercenary", "monk", "ranger", "shadow", "sorceress", "warrior", "witch"] as const;
type TreeAsset = "skills" | "skills-disabled" | "frame" | "mastery-effect-active" | "mastery-effect-disabled" | "group-background" | `background-${typeof CLASS_ART[number]}`;
type NodeAtlas = TreeAtlas;
const atlasCache = new Map<string, NodeAtlas>();

function useNodeAtlas(tag: string | null, enabled: boolean, asset: TreeAsset | undefined) {
  const [atlas, setAtlas] = useState<NodeAtlas | null>(null);
  useEffect(() => {
    if (!tag || !enabled || !asset) { setAtlas(null); return; }
    const cacheKey = `${tag}/${asset}`;
    const cached = atlasCache.get(cacheKey);
    if (cached) { setAtlas(cached); return; }
    setAtlas(null);
    const controller = new AbortController();
    const base = `https://raw.githubusercontent.com/grindinggear/poe2-skilltree-export/${tag}/assets`;
    void (async () => {
      try {
        const url = `${base}/${asset}.webp`;
        const bitmap = new Image();
        bitmap.crossOrigin = "anonymous";
        bitmap.referrerPolicy = "no-referrer";
        if (asset.startsWith("background-")) bitmap.fetchPriority = "high";
        bitmap.src = url;
        const [res] = await Promise.all([
          fetch(`${base}/${asset}.json`, { signal: controller.signal, credentials: "omit", referrerPolicy: "no-referrer" }),
          bitmap.decode()
        ]);
        if (!res.ok) return;
        const raw = await res.json() as { frames: Record<string, { frame: SpriteFrame }>; meta: { size: { w: number; h: number } } };
        const { w, h } = raw.meta.size;
        if (!w || !h) return;
        const frames = new Map<string, SpriteFrame>();
        for (const [key, { frame }] of Object.entries(raw.frames)) {
          const name = key.slice(key.indexOf(":") + 1).toLowerCase();
          if (!frame || ![frame.x, frame.y, frame.w, frame.h].every(Number.isFinite) ||
              frame.x < 0 || frame.y < 0 || frame.w <= 0 || frame.h <= 0 || frame.x + frame.w > w || frame.y + frame.h > h) continue;
          // Some icons are in both normal and notable tiers; prefer the larger crop.
          if ((frames.get(name)?.w ?? 0) < frame.w) frames.set(name, frame);
        }
        if (!controller.signal.aborted) {
          const image = asset === "skills" || asset === "skills-disabled" || asset === "frame" ? roundTreeAtlas(bitmap, frames, asset) : bitmap;
          const next = { frames, url, image, w, h };
          atlasCache.set(cacheKey, next);
          setAtlas(next);
        }
      } catch {
        // The SVG points and text details remain available without the artwork.
      }
    })();
    return () => controller.abort();
  }, [tag, enabled, asset]);
  return atlas;
}

function spriteFor(atlas: NodeAtlas | null, node: Node | null) {
  return node?.icon ? atlas?.frames.get(node.icon.toLowerCase()) : undefined;
}

function frameFor(atlas: NodeAtlas | null, node: Node, active: boolean) {
  let name: string;
  const state = active ? "Allocated" : "Unallocated";
  if (node.isAscendancyStart) name = "AscendancyStartNode";
  else if (node.isJewelSocket) name = "JewelFrame" + state;
  else if (node.ascendancyId && node.isMultipleChoiceVariant && atlas?.frames.has(("AscendancyFrameMultichoice" + state).toLowerCase()))
    name = "AscendancyFrameMultichoice" + state;
  else if (node.ascendancyId) name = (node.isNotable ? "AscendancyFrameNotable" : "AscendancyFrameNormal") + state;
  else if (node.isKeystone) name = "KeystoneFrame" + state;
  else if (node.isBlighted && node.isNotable) name = "BlightedNotableFrame" + state;
  else if (node.isNotable) name = "NotableFrame" + state;
  else name = active ? "PSSkillFrameActive" : "PSSkillFrame";
  return atlas?.frames.get(name.toLowerCase());
}

type WeaponSetMode = "all" | "set1" | "set2";

function PassiveMap({
  spec,
  specIndex,
  buildVersion,
  ascendancy,
  className,
  editable = false,
  weaponSetMode = "all",
  onWeaponSetModeChange,
  onNodesChange,
  onTreeAttributes,
  pending,
  campaign,
  popoverCloser
}: {
  /** Filled with a function that closes the open chooser/hover card; returns false when none was open. */
  popoverCloser?: React.MutableRefObject<(() => boolean) | null>;
  pending?: { added: ReadonlySet<string>; removed: ReadonlySet<string> };
  /** Provisional campaign bonuses on the ascendancy ring (1.0 trees only). */
  campaign?: { selection: CampaignSelection; onChange?: (next: CampaignSelection) => void };
  spec: PobPassiveSpec;
  specIndex: number;
  buildVersion?: string | null;
  ascendancy?: string | null;
  className?: string | null;
  editable?: boolean;
  weaponSetMode?: WeaponSetMode;
  onWeaponSetModeChange?: (mode: WeaponSetMode) => void;
  onNodesChange?: (nextNodes: number[], added: number[], removed: number[], mode: WeaponSetMode) => void;
  onTreeAttributes?: (attrs: { str: number; dex: number; int: number }) => void;
}) {
  const { tag, unavailable } = resolvePassiveTreeSource({
    version: spec.version,
    buildVersion,
    specAscendancy: spec.ascendancyId,
    className,
    ascendancy,
    editable
  });
  const [data, setData] = useState<MapData | null>(null);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const view = useRef<Box | null>(null);
  const [selected, setSelected] = useState<Point | null>(null);
  const [selectedCampaignId, setSelectedCampaignId] = useState<string | null>(null);
  // Hover card: opens once the pointer rests on a node, closes on leave, click, pan or zoom.
  const [hover, setHover] = useState<{ key: string; node?: Point; bonus?: CampaignBonusPlacement } | null>(null);
  const hoverTimer = useRef<number | null>(null);
  const hoverKey = useRef<string | null>(null);
  const [, setAnchorTick] = useState(0);
  const cancelHover = useCallback(() => {
    if (hoverTimer.current !== null) { window.clearTimeout(hoverTimer.current); hoverTimer.current = null; }
    hoverKey.current = null;
    setHover(null);
  }, []);
  useEffect(() => () => { if (hoverTimer.current !== null) window.clearTimeout(hoverTimer.current); }, []);
  const popoverOpen = Boolean(selected || selectedCampaignId || hover);
  useEffect(() => {
    if (!popoverCloser) return;
    popoverCloser.current = () => {
      if (!popoverOpen) return false;
      cancelHover();
      setSelected(null);
      setSelectedCampaignId(null);
      return true;
    };
    return () => { popoverCloser.current = null; };
  }, [popoverCloser, popoverOpen, cancelHover]);
  const [statsOpen, setStatsOpen] = useState(false);
  const [statsFilter, setStatsFilter] = useState("");
  const drag = useRef<{ x: number; y: number; view: Box; scale: number; moved: boolean } | null>(null);
  const suppressClick = useRef(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const zoomInButton = useRef<HTMLButtonElement>(null);
  const repaint = useRef<() => void>(() => {});
  const frame = useRef<number | null>(null);
  const schedule = useCallback(() => {
    if (frame.current !== null) return;
    frame.current = window.requestAnimationFrame(() => { frame.current = null; repaint.current(); });
  }, []);
  const setView = useCallback((box: Box | null) => { view.current = box; schedule(); }, [schedule]);
  useEffect(() => () => { if (frame.current !== null) { window.cancelAnimationFrame(frame.current); frame.current = null; } }, []);
  const [query, setQuery] = useState("");
  const atlas = useNodeAtlas(tag, Boolean(data), "skills");
  const inactiveAtlas = useNodeAtlas(tag, Boolean(data), "skills-disabled");
  const frames = useNodeAtlas(tag, Boolean(data), "frame");
  const masteryAtlas = useNodeAtlas(tag, Boolean(data), "mastery-effect-disabled");
  const litMasteries = useNodeAtlas(tag, Boolean(data), "mastery-effect-active");
  const circleAtlas = useNodeAtlas(tag, Boolean(data), "group-background");

  useEffect(() => {
    if (!tag || (!editable && !spec.nodes.length)) return;
    const cached = mapCache.get(tag);
    if (cached) { setData(cached); return; }
    const controller = new AbortController();
    const timeout = window.setTimeout(() => { setFailed(true); controller.abort(); }, 10000);
    void (async () => {
      try {
        const res = await fetch(`https://raw.githubusercontent.com/grindinggear/poe2-skilltree-export/${tag}/data.json`, { signal: controller.signal, credentials: "omit", referrerPolicy: "no-referrer" });
        if (!res.ok) throw new Error();
        const value = await res.json() as MapData;
        if (!value?.nodes || typeof value.nodes !== "object") throw new Error();
        if (!controller.signal.aborted) { mapCache.set(tag, value); setData(value); }
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      } finally {
        window.clearTimeout(timeout);
      }
    })();
    return () => { window.clearTimeout(timeout); controller.abort(); };
  }, [tag, retry, spec.nodes.length, editable, specIndex]);

  // IPC snapshots may recreate the spec object even when the allocation is unchanged.
  const allocationKey = spec.nodes.join(",");
  const geometry = useMemo(() => {
    if (!data) return null;
    const source = Object.entries(data.nodes).flatMap(([id, node]) => validPoint(node) ? [{ ...node, id }] : []);
    const allocated = new Set(allocationKey ? allocationKey.split(",") : []);
    const { nodes: points, selected: branchInfo, branch } = centerBuildAscendancy(source, data.classes ?? [], allocated, spec.ascendancyId, ascendancy);
    if (!points.length) return null;
    const byId = new Map(points.map(n => [n.id, n]));
    const original = new Map(source.map(n => [n.id, n]));
    const edges: Edge[] = data.edges ?? treeEdgesFromNodes(points);
    const paths = { base: { normal: [] as string[], active: [] as string[] }, branch: { normal: [] as string[], active: [] as string[] } };
    const seen = new Set<string>();
    const routeLinks: PassiveRouteLink[] = [];
    const tiles = new Map<string, Omit<TreeEdgeTile, "normal" | "active"> & { normal: string[]; active: string[] }>();
    for (const edge of edges) {
      const a = byId.get(String(edge.from)), b = byId.get(String(edge.to));
      if (!a || !b || a === b || a.ascendancyId !== b.ascendancyId || a.hideConnection || b.hideConnection) continue;
      const key = a.id < b.id ? a.id + ":" + b.id : b.id + ":" + a.id;
      if (seen.has(key)) continue;
      seen.add(key);
      const active = (allocated.has(a.id) || a.isAscendancyStart) && (allocated.has(b.id) || b.isAscendancyStart);
      const segment = edgeSegment(a, b, edge, original.get(a.id));
      routeLinks.push({ a: a.id, b: b.id, segment });
      const state = active ? "active" : "normal";
      paths[a.ascendancyId ? "branch" : "base"][state].push(segment);
      if (!a.ascendancyId) {
        // One tile owns each edge. Expand its bounds to include the minor arc, not just the endpoints.
        const k = Math.floor((a.x + b.x) / 3600) + ":" + Math.floor((a.y + b.y) / 3600);
        const tile = tiles.get(k) ?? { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity, normal: [], active: [] };
        const pad = edge.orbitX == null ? 0 : Math.hypot(a.x - b.x, a.y - b.y) / 2;
        tile.left = Math.min(tile.left, a.x - pad, b.x - pad);
        tile.right = Math.max(tile.right, a.x + pad, b.x + pad);
        tile.top = Math.min(tile.top, a.y - pad, b.y - pad);
        tile.bottom = Math.max(tile.bottom, a.y + pad, b.y + pad);
        tile[state].push(segment);
        tiles.set(k, tile);
      }
    }
    const layers = [false, true].map(isBranch => {
      const layer = paths[isBranch ? "branch" : "base"];
      const nodes = points.filter(n => Boolean(n.ascendancyId) === isBranch);
      return { isBranch, nodes, normal: new Path2D(layer.normal.join(" ")), active: new Path2D(layer.active.join(" ")),
        tiles: isBranch ? [] : [...tiles.values()].map(tile => ({ ...tile, normal: new Path2D(tile.normal.join(" ")), active: new Path2D(tile.active.join(" ")) })) };
    });
    const visible = points.filter(n => allocated.has(n.id));
    const resolvedClass = findPoe2Class(className);
    const startClassIndex = findTreeClassStartIndex(data.classes, resolvedClass?.id ?? className);
    const missingClassStart = Boolean(resolvedClass && (data.classes?.length ?? 0) > 0 && startClassIndex < 0);
    const starters = points.filter(n => n.isAscendancyStart ||
      (startClassIndex >= 0 && n.classStartIndex?.includes(startClassIndex)));
    const starterIds = new Set(starters.map(n => n.id));
    const routeFor = buildPassiveRoutes(
      points.filter(n => !n.isMastery && (!n.isMultipleChoiceOption || allocated.has(n.id)) &&
        (!n.classStartIndex?.length || starterIds.has(n.id) || allocated.has(n.id)))
        .map(n => ({ id: n.id, cost: n.isFree || starterIds.has(n.id) ? 0 : 1 })),
      routeLinks,
      [...allocated, ...starterIds],
    );
    const baseRadius = branch.length ? Math.max(1500, ...branch.map(n => Math.hypot(n.x, n.y) + nodeRadius(n) + 70)) : 0;
    const branchObstacles = branch.map(n => ({ x: n.x, y: n.y, r: nodeRadius(n) }));
    // The provisional campaign ring (1.0 only) may need a slightly larger disc to clear the ascendancy's own nodes.
    const ascRadius = tag === TREE_1_0_REF ? campaignAscendancyRadius(baseRadius, branchObstacles) : baseRadius;
    const searchIndex = points.filter(n => !n.isMastery && !n.classStartIndex?.length && (n.ascendancyId || Math.hypot(n.x, n.y) > ascRadius)).map(n => ({ node: n, haystack: makePassiveSearchIndex(n.name, [...(n.stats ?? []).map(tidyStat), ...variantEffectLabels(n)]) }));
    const full = bounds(points, 650);
    const ascFrame = ascRadius + 140;
    const ascBox = ascRadius ? { x: -ascFrame, y: -ascFrame, w: ascFrame * 2, h: ascFrame * 2 } : null;
    const classArt = CLASS_ART.find(name => branchInfo?.id.toLowerCase().startsWith(name));
    const ascIndex = branchInfo?.id.match(/(\d+)$/)?.[1];
    const main = visible.filter(n => !n.ascendancyId);
    const focus = main.length ? main : visible.length ? visible : branch;
    const fit = focus.length ? bounds(focus, 900) : full;
    if (fit.w < 3800) { fit.x -= (3800 - fit.w) / 2; fit.w = 3800; }
    if (fit.h < 2750) { fit.y -= (2750 - fit.h) / 2; fit.h = 2750; }
    return {
      campaignPoints: tag === TREE_1_0_REF ? layoutCampaignBonuses(ascRadius) : [],
      layers, points, allocated, visible, searchIndex, full, ascBox, ascRadius, classArt, ascIndex, branchName: branchInfo?.name, fit, routeFor, starterIds, routeLinks, missingClassStart, missingClassName: resolvedClass?.nameEn
    };
  }, [data, allocationKey, spec.ascendancyId, ascendancy, className, tag]);

  const branchAtlas = useNodeAtlas(tag, Boolean(geometry?.ascBox), geometry?.classArt ? `background-${geometry.classArt}` : undefined);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !geometry) return;
    const { fit, full } = geometry;
    function onWheel(event: WheelEvent) {
      if (!canvas) return;
      event.preventDefault();
      cancelHover();
      const r = canvas.getBoundingClientRect();
      const old = view.current ?? fit;
      const t = treeTransform(old, r.width, r.height);
      if (!t.scale) return;
      const focus = { x: (event.clientX - r.left - t.x) / t.scale, y: (event.clientY - r.top - t.y) / t.scale };
      const pixels = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? r.height : 1);
      const factor = Math.exp(Math.max(-100, Math.min(100, pixels)) * .004);
      setView(zoomBox(old, factor, full.w * 1.5, focus));
    }
    const observer = new ResizeObserver(schedule);
    observer.observe(canvas);
    canvas.addEventListener("wheel", onWheel, { passive: false });
    return () => { observer.disconnect(); canvas.removeEventListener("wheel", onWheel); };
  }, [geometry, schedule, setView, cancelHover]);

  const terms = useMemo(() => passiveSearchTerms(query), [query]);
  const matches = useMemo(() => terms.length ? (geometry?.searchIndex ?? []).filter(entry => matchesPassive(terms, entry.haystack)).map(entry => entry.node) : [], [geometry, terms]);
  const matchedIds = useMemo(() => new Set(matches.map(n => n.id)), [matches]);
  // Build the drawing instructions once per atlas or preset, not once per pointer event.
  const paintLayers = useMemo<TreePaintLayer[]>(() => (geometry?.layers ?? []).map((layer): TreePaintLayer => ({
    branch: layer.isBranch, normal: layer.normal, active: layer.active, tiles: layer.tiles,
    nodes: layer.nodes.map(node => {
      const active = Boolean(geometry?.allocated.has(node.id));
      const radius = node.isMastery ? 0 : nodeRadius(node);
      const source = active || !spriteFor(inactiveAtlas, node) ? atlas : inactiveAtlas;
      const icon = spriteFor(source, node);
      const rim = frameFor(frames, node, active);
      const masteryLit = node.isMastery && (active || [...(node.out ?? []), ...(node.in ?? [])].some(id => geometry?.allocated.has(String(id))));
      const masteryKey = node.activeEffectImage?.toLowerCase();
      const masterySource = masteryLit && masteryKey && litMasteries?.frames.has(masteryKey) ? litMasteries : masteryAtlas;
      const mastery = masteryKey && masterySource?.frames.get(masteryKey);
      return {
        id: node.id, x: node.x, y: node.y, radius, active,
        mastery: masterySource && mastery ? { atlas: masterySource, frame: mastery, width: mastery.w * 2.3, alpha: masteryLit ? .93 : .53 } : undefined,
        icon: source && icon && !node.isJewelSocket && !node.isAscendancyStart
          ? { atlas: source, frame: icon, width: radius * 1.47, alpha: !active && source === atlas ? .48 : 1 }
          : undefined,
        rim: frames && rim ? { atlas: frames, frame: rim, width: radius * 2 } : undefined
      };
    })
  })).concat(geometry?.campaignPoints.length ? [{
    // Provisional campaign ring: nodes only, drawn above the ascendancy disc.
    branch: false, normal: new Path2D(), active: new Path2D(), tiles: [],
    nodes: geometry.campaignPoints.map(bonus => {
      const active = Boolean(campaign && bonus.id in campaign.selection);
      const state = active ? "Allocated" : "Unallocated";
      // Same round frame for every campaign node, so choice nodes share one coordinate path and look.
      const rim = frames?.frames.get(("AscendancyFrameNormal" + state).toLowerCase());
      return {
        id: bonus.id, x: bonus.x, y: bonus.y, radius: CAMPAIGN_NODE_RADIUS, active, glyph: bonus.glyph,
        rim: frames && rim ? { atlas: frames, frame: rim, width: CAMPAIGN_NODE_RADIUS * 2 } : undefined
      };
    })
  } as TreePaintLayer] : []), [geometry, atlas, inactiveAtlas, frames, masteryAtlas, litMasteries, campaign]);
  const selectedCampaign: CampaignBonusPlacement | null = useMemo(
    () => geometry?.campaignPoints.find(bonus => bonus.id === selectedCampaignId) ?? null,
    [geometry, selectedCampaignId]
  );
  const campaignStats = useMemo(() => campaign ? campaignSelectionStats(campaign.selection) : [], [campaign]);

  const selectedRoute = useMemo(() => selected && geometry ? geometry.routeFor(selected.id) : null, [selected, geometry]);
  const routePaint = useMemo(() => {
    if (!selectedRoute?.segments.length) return undefined;
    const routeIds = new Set(selectedRoute.nodes.slice(1));
    return { path: new Path2D(selectedRoute.segments.join(" ")), nodes: paintLayers.flatMap(l => l.nodes.filter(n => routeIds.has(n.id))) };
  }, [selectedRoute, paintLayers]);

  const disc = useMemo(() => {
    const radius = geometry?.ascRadius ?? 0;
    const branchArt = branchAtlas?.frames.get("class" + geometry?.ascIndex);
    const circleArt = circleAtlas?.frames.get("maincircle");
    return makeAscendancyDisc(radius,
      branchAtlas && branchArt ? { atlas: branchAtlas, frame: branchArt, width: radius * 2 } : undefined,
      circleAtlas && circleArt ? { atlas: circleAtlas, frame: circleArt, width: radius * 2.61 } : undefined);
  }, [geometry?.ascRadius, geometry?.ascIndex, branchAtlas, circleAtlas]);

  useEffect(() => {
    repaint.current = () => {
      const canvas = canvasRef.current;
      if (!geometry || !canvas) return;
      const box = view.current ?? geometry.fit;
      if (zoomInButton.current) zoomInButton.current.disabled = box.w <= MIN_ZOOM_WIDTH;
      paintPassiveTree(canvas, box, {
        layers: paintLayers, radius: geometry.ascRadius, disc,
        matches: matchedIds, route: routePaint, pending,
        selected: selected ? { x: selected.x, y: selected.y, radius: nodeRadius(selected) }
          : selectedCampaign ? { x: selectedCampaign.x, y: selectedCampaign.y, radius: CAMPAIGN_NODE_RADIUS } : undefined
      });
      // The details card is anchored to the selected node, so it follows pan and zoom.
      if (selected || selectedCampaign) setAnchorTick(tick => tick + 1);
    };
    schedule();
  }, [geometry, paintLayers, disc, matchedIds, selected, selectedCampaign, routePaint, pending, schedule]);

  const aggregatedStats = useMemo(
    () => (geometry ? aggregatePassiveStats([...geometry.visible, { stats: campaignStats }]) : []),
    [geometry, campaignStats]
  );

  useEffect(() => {
    if (!onTreeAttributes) return;
    if (!tag) {
      onTreeAttributes({ str: 0, dex: 0, int: 0 });
      return;
    }
    if (geometry) onTreeAttributes(extractTreeAttributes([...geometry.visible, { stats: campaignStats }]));
  }, [tag, geometry, campaignStats, onTreeAttributes]);

  const filteredStats = useMemo(() => {
    const q = statsFilter.trim().toLowerCase();
    if (!q) return aggregatedStats;
    return aggregatedStats.filter((item) => item.text.toLowerCase().includes(q));
  }, [aggregatedStats, statsFilter]);

  /** The campaign bonus or tree node under a pointer position, if any. */
  function hitTestAt(clientX: number, clientY: number): { node?: Point; bonus?: CampaignBonusPlacement } | null {
    const canvas = canvasRef.current;
    if (!canvas || !geometry) return null;
    const r = canvas.getBoundingClientRect();
    const t = treeTransform(view.current ?? geometry.fit, r.width, r.height);
    if (!t.scale) return null;
    const x = (clientX - r.left - t.x) / t.scale, y = (clientY - r.top - t.y) / t.scale;
    const bonus = geometry.campaignPoints.find(b => Math.hypot(b.x - x, b.y - y) <= Math.max(9 / t.scale, CAMPAIGN_NODE_RADIUS * 1.15));
    if (bonus) return { bonus };
    let node: Point | undefined;
    let threshold = Infinity;
    for (const candidate of geometry.points) {
      if (candidate.isMastery || (!candidate.ascendancyId && Math.hypot(candidate.x, candidate.y) < ascRadius)) continue;
      const distance = Math.hypot(candidate.x - x, candidate.y - y);
      if (distance < threshold && distance <= Math.max(9 / t.scale, nodeRadius(candidate))) { threshold = distance; node = candidate; }
    }
    return node ? { node } : null;
  }

  /** Canvas-pixel position of a tree point, for anchoring cards to nodes. */
  function screenOf(x: number, y: number, radius: number) {
    const canvas = canvasRef.current;
    if (!canvas || !geometry) return null;
    const r = canvas.getBoundingClientRect();
    const t = treeTransform(view.current ?? geometry.fit, r.width, r.height);
    if (!t.scale) return null;
    return { node: { x: t.x + x * t.scale, y: t.y + y * t.scale, radius: Math.max(8, radius * t.scale) }, canvas: { width: r.width, height: r.height } };
  }

  function cardStyle(x: number, y: number, radius: number, width: number): React.CSSProperties | undefined {
    const at = screenOf(x, y, radius);
    if (!at) return undefined;
    const place = placeNearNode(at.node, at.canvas, { width });
    // CSS constraints also apply during the frame before ResizeObserver reanchors the card.
    const preferredWidth = `min(${width}px, calc(100% - 20px))`;
    return {
      left: `clamp(10px, ${place.left}, calc(100% - 10px - ${preferredWidth}))`,
      right: place.right,
      top: place.top === "auto" ? "auto" : `min(${place.top}, 40%)`,
      bottom: place.bottom === "auto" ? "auto" : `min(${place.bottom}, 40%)`,
      maxHeight: `min(${place.maxHeight}px, calc(100% - 20px))`,
      width: preferredWidth
    };
  }

  function toggleAllocateNode(node: Point) {
    if (!editable || !geometry || !onNodesChange) return;
    if (geometry.starterIds.has(node.id) || node.isMastery) return;
    const numericId = Number(node.id);
    if (!Number.isFinite(numericId)) return;

    if (geometry.allocated.has(node.id)) {
      const { nextNodes, removedNodes } = deallocatePassiveNode(
        spec.nodes,
        numericId,
        geometry.routeLinks,
        geometry.starterIds
      );
      if (removedNodes.length) onNodesChange(nextNodes, [], removedNodes, weaponSetMode);
      return;
    }

    const route = geometry.routeFor(node.id);
    if (!route) return;
    const { nextNodes, addedNodes } = allocatePassiveRoute(spec.nodes, route.nodes, geometry.starterIds);
    if (addedNodes.length) onNodesChange(nextNodes, addedNodes, [], weaponSetMode);
  }

  if (unavailable === "class") return <EmptyState compact title="Árvore desta classe indisponível"
    description="Duelista e Sombra só existem na árvore 1.0. Mude a versão da árvore desta build para 1.0 para editar as passivas. Os pontos importados continuam salvos." />;
  if (!editable && !spec.nodes.length && !spec.version && !buildVersion) return <EmptyState compact title="Nenhum nó alocado" description="Este conjunto não tem passivas alocadas no arquivo." />;
  if (!tag) return <EmptyState compact title="Versão da árvore indisponível" description={`${spec.nodes.length} nós importados. Ainda não há um mapa compatível para ${(spec.version || buildVersion)?.replaceAll("_", ".") || "a versão deste arquivo"}.`} />;
  if (!editable && !spec.nodes.length) return <EmptyState compact title="Nenhum nó alocado" description="Este conjunto não tem passivas alocadas no arquivo." />;
  if (!geometry) return failed || data ? (
    <div>
      <EmptyState compact title="Não foi possível carregar a árvore" description="As passivas da build continuam salvas. Tente carregar o mapa novamente."/>
      <button type="button" className="btn" onClick={() => { mapCache.delete(tag); setData(null); setFailed(false); setRetry(n => n + 1); }}>Tentar novamente</button>
    </div>
  ) : <p className="muted" role="status">Carregando o mapa das passivas…</p>;

  const pickedSprite = spriteFor(atlas, selected);
  const ascRadius = geometry.ascRadius;

  function zoom(factor: number) {
    if (!geometry) return;
    setView(zoomBox(view.current ?? geometry.fit, factor, geometry.full.w * 1.5));
  }

  return <>
    {geometry.missingClassStart && (
      <p className="muted" role="status">
        A árvore publicada ainda não inclui o ponto de partida de {geometry.missingClassName}. As passivas alocadas continuam no mapa.
      </p>
    )}
    <div className="build-tree-main-controls">
    <div className="build-tree-search">
      <TuffSearchField aria-label="Buscar passivas" placeholder="Buscar passivas por nome ou efeito"
        value={query} onChange={event => setQuery(event.target.value)} onClear={() => setQuery("")} />
      {terms.length > 0 && <span className="muted" role="status">{matches.length === 1 ? "1 nó encontrado" : `${matches.length} nós encontrados`}</span>}
      {matches.length > 0 && <button type="button" className="btn" onClick={() => setView(bounds(matches, 700))}>Centralizar resultados</button>}
    </div>
    <div className="build-tree-edit-bar">
      {editable && onWeaponSetModeChange && (
        <div className="build-tree-weapon-sets" role="group" aria-label="Conjunto de armas das passivas">
          <button type="button" className={`build-tree-ws-btn${weaponSetMode === "all" ? " is-active" : ""}`} onClick={() => onWeaponSetModeChange("all")}>Todos</button>
          <button type="button" className={`build-tree-ws-btn is-set1${weaponSetMode === "set1" ? " is-active" : ""}`} onClick={() => onWeaponSetModeChange("set1")}>Set I</button>
          <button type="button" className={`build-tree-ws-btn is-set2${weaponSetMode === "set2" ? " is-active" : ""}`} onClick={() => onWeaponSetModeChange("set2")}>Set II</button>
        </div>
      )}
      <button type="button" className="btn build-btn-icon" aria-pressed={statsOpen} onClick={() => setStatsOpen((open) => !open)}>
        <SigmaIcon size={13} />
        Atributos ({aggregatedStats.length})
      </button>
    </div>
    </div>
    <div className="build-tree-workspace">
    {statsOpen && (
      <aside className="build-tree-stats-drawer" aria-label="Resumo dos atributos da árvore">
        <div className="build-editor-topbar">
          <strong className="build-btn-icon"><SigmaIcon size={14} /> Atributos da árvore</strong>
          <button type="button" className="stg-close-btn" aria-label="Fechar resumo de atributos" onClick={() => setStatsOpen(false)}><XIcon size={14} /></button>
        </div>
        <TuffSearchField compact placeholder="Filtrar atributos..." value={statsFilter} onChange={(e) => setStatsFilter(e.target.value)} onClear={() => setStatsFilter("")} />
        <div className="build-tree-stats-list">
          {filteredStats.length ? filteredStats.map((stat, i) => (
            <div key={i}>{stat.text}</div>
          )) : <p className="muted">Nenhum atributo alocado.</p>}
        </div>
      </aside>
    )}
    <canvas ref={canvasRef} className="build-tree-map" role="img"
      aria-label="Árvore de passivas. Arraste para mover e use a roda para dar zoom. Use Passivas alocadas para navegar pelo teclado."
      onClick={e => {
        if (suppressClick.current) return;
        const hit = hitTestAt(e.clientX, e.clientY);
        cancelHover();
        if (hit?.bonus) {
          setSelected(null);
          // Campaign bonuses are not tree points: a click opens the chooser next to the node.
          setSelectedCampaignId(hit.bonus.id);
          return;
        }
        setSelectedCampaignId(null);
        const nearest = hit?.node ?? null;
        setSelected(nearest);
        if (editable && nearest && !e.shiftKey) {
          toggleAllocateNode(nearest);
        }
      }}
      onPointerLeave={cancelHover}
      onPointerDown={e => {
        cancelHover();
        if (e.button !== 0) return;
        const r = e.currentTarget.getBoundingClientRect();
        const box = view.current ?? geometry.fit;
        suppressClick.current = false;
        drag.current = { x: e.clientX, y: e.clientY, view: box, scale: 1 / treeTransform(box, r.width, r.height).scale, moved: false };
      }}
      onPointerMove={e => {
        const start = drag.current;
        if (!start && !e.buttons) {
          // Resting on a node for a moment opens its card; moving to another node restarts the wait.
          const hit = hitTestAt(e.clientX, e.clientY);
          const key = hit?.bonus ? `c:${hit.bonus.id}` : hit?.node ? `n:${hit.node.id}` : null;
          if (key === hoverKey.current) return;
          cancelHover();
          if (!key || !hit) return;
          hoverKey.current = key;
          hoverTimer.current = window.setTimeout(() => {
            hoverTimer.current = null;
            setHover({ key, node: hit.node, bonus: hit.bonus });
          }, PASSIVE_HOVER_DELAY_MS);
          return;
        }
        if (!start || !(e.buttons & 1)) return;
        const dx = e.clientX - start.x, dy = e.clientY - start.y;
        if (!start.moved && Math.hypot(dx, dy) < 4) return;
        if (!start.moved) e.currentTarget.setPointerCapture(e.pointerId);
        start.moved = true;
        cancelHover();
        suppressClick.current = true;
        setView({ ...start.view, x: start.view.x - dx * start.scale, y: start.view.y - dy * start.scale });
      }}
      onPointerUp={() => { drag.current = null; }}
      onPointerCancel={() => { drag.current = null; }}
      onLostPointerCapture={() => { drag.current = null; }} />
    {!selected && selectedCampaign && (() => {
      const bonus = selectedCampaign;
      const allocated = Boolean(campaign && bonus.id in campaign.selection);
      const canEdit = editable && Boolean(campaign?.onChange);
      return <aside className="build-passive-inspector is-anchored" aria-label="Detalhes do bônus de campanha"
        style={cardStyle(bonus.x, bonus.y, CAMPAIGN_NODE_RADIUS, 300)}>
        <TuffInset className="build-passive-info">
          <button className="stg-close-btn build-passive-close" type="button" aria-label="Fechar detalhes do bônus" onClick={() => setSelectedCampaignId(null)}>×</button>
          <div className="build-passive-info-head">
            <strong>{bonus.title}</strong>
            {pending?.added.has(bonus.id) ? <StatusPill size="sm" tone="brand">Alteração pendente</StatusPill>
              : pending?.removed.has(bonus.id) ? <StatusPill size="sm" tone="negative">Remoção pendente</StatusPill>
              : <StatusPill size="sm" tone={allocated ? "positive" : "neutral"}>{allocated ? "Adquirido" : "Não adquirido"}</StatusPill>}
          </div>
          <p className="muted">Bônus de campanha · Ato {bonus.act}{bonus.where ? ` · ${bonus.where}` : ""}</p>
          {bonus.stats.length > 0 && <ul className="build-passive-stats">{bonus.stats.map((stat, i) => <li key={i}>{stat}</li>)}</ul>}
          {bonus.points > 0 && <p className="muted">Concede pontos de passiva; não gasta pontos da árvore.</p>}
          <p className="muted">{canEdit ? "Escolha o estado do bônus:" : "Estado do bônus:"}</p>
          <ul className="build-campaign-options" role="radiogroup" aria-label={`Estado de ${bonus.title}`}>
            {campaignChoices(bonus).map(entry => {
              const current = campaignBonusState(campaign?.selection, bonus.id) === entry.state;
              return <li key={String(entry.state)}>
                <button type="button" role="radio" aria-checked={current} disabled={!canEdit}
                  className={`btn build-campaign-option${current ? " is-chosen" : ""}${entry.state === "none" ? " is-none" : ""}`}
                  onClick={() => campaign?.onChange?.(setCampaignBonusState(campaign.selection, bonus.id, entry.state))}>
                  <strong>{entry.label}</strong>
                  {entry.detail && <span>{entry.detail}</span>}
                </button>
              </li>;
            })}
          </ul>
          {bonus.how && <p className="muted build-campaign-how">{bonus.how}</p>}
          {bonus.warn && <p className="muted">{bonus.warn}</p>}
          <p className="muted build-campaign-note">Provisório: dados do guia de campanha e posições aproximadas até a GGG publicar estes nós na árvore oficial.</p>
        </TuffInset>
      </aside>;
    })()}
    {selected && <aside className="build-passive-inspector is-anchored" aria-label="Detalhes da passiva"
      style={cardStyle(selected.x, selected.y, nodeRadius(selected), 300)}>
      <TuffInset className="build-passive-info">
          <button className="stg-close-btn build-passive-close" type="button" aria-label="Fechar detalhes da passiva" onClick={() => setSelected(null)}>×</button>
          <div className="build-passive-info-head">
            {atlas && pickedSprite && (
              <svg className="build-passive-portrait" width="44" height="44" role="img" aria-label={`Ícone de ${selected.name ?? "passiva"}`}
                viewBox={`${pickedSprite.x} ${pickedSprite.y} ${pickedSprite.w} ${pickedSprite.h}`} overflow="hidden">
                <image href={atlas.url} width={atlas.w} height={atlas.h} />
              </svg>
            )}
            <strong>{selected.name || `Nó ${selected.id}`}</strong>
            {pending?.added.has(selected.id) ? <StatusPill size="sm" tone="brand">Alocação pendente</StatusPill>
              : pending?.removed.has(selected.id) ? <StatusPill size="sm" tone="negative">Remoção pendente</StatusPill>
              : <StatusPill size="sm" tone={geometry.allocated.has(selected.id) ? "positive" : "neutral"}>
                {geometry.allocated.has(selected.id) ? "Alocada na build" : "Não alocada"}
              </StatusPill>}
          </div>
          <div className="build-passive-route" role="status">
            {geometry.allocated.has(selected.id) ? "Nenhum ponto adicional"
              : geometry.starterIds.has(selected.id) ? "Ponto de partida"
              : selectedRoute ? <>
                <span className="build-passive-route-swatch" aria-hidden="true" />
                <strong>{selectedRoute.points} {selectedRoute.points === 1 ? "ponto" : "pontos"}</strong>
                {selected.ascendancyId ? " de ascendência" : " de passiva"}
              </> : "Sem caminho a partir das passivas alocadas"}
          </div>
          {selected.stats?.length ? <ul className="build-passive-stats">
            {selected.stats.map((stat, index) => <li key={index}>{tidyStat(stat)}</li>)}
          </ul> : selected.variantEffects?.length ? null : <p className="muted">Sem descrição adicional no mapa.</p>}
          {selected.variantEffects?.length ? <>
            <p className="muted">Escolha uma opção no jogo:</p>
            <ul className="build-passive-stats">
              {variantEffectLabels(selected).map((label, index) => <li key={index}>{label}</li>)}
            </ul>
          </> : null}
          {editable && !geometry.starterIds.has(selected.id) && (
            <div className="character-build-actions" style={{ marginTop: 8 }}>
              {geometry.allocated.has(selected.id) ? (
                <button type="button" className="btn" onClick={() => toggleAllocateNode(selected)}>
                  Desalocar nó
                </button>
              ) : selectedRoute ? (
                <button type="button" className="btn primary" onClick={() => toggleAllocateNode(selected)}>
                  Alocar (+{selectedRoute.points} {selectedRoute.points === 1 ? "ponto" : "pontos"})
                </button>
              ) : null}
            </div>
          )}
      </TuffInset>
    </aside>}
    {hover && !(hover.node && hover.node.id === selected?.id) && !(hover.bonus && hover.bonus.id === selectedCampaign?.id) && (() => {
      const target = hover.bonus ?? hover.node;
      if (!target) return null;
      const style = cardStyle(target.x, target.y, hover.bonus ? CAMPAIGN_NODE_RADIUS : nodeRadius(hover.node!), 280);
      if (hover.bonus) {
        const bonus = hover.bonus;
        const allocated = Boolean(campaign && bonus.id in campaign.selection);
        const choice = campaign?.selection[bonus.id];
        const state = pending?.added.has(bonus.id) ? "Alteração pendente" : pending?.removed.has(bonus.id) ? "Remoção pendente" : allocated ? "Adquirido" : "Não adquirido";
        return <div className="build-tree-hover-card" role="tooltip" style={style}>
          <strong>{bonus.title}</strong>
          <span className="build-tree-hover-state">{state}</span>
          <p className="muted">Bônus de campanha · Ato {bonus.act}{bonus.where ? ` · ${bonus.where}` : ""}</p>
          {bonus.stats.length > 0 && <ul className="build-passive-stats">{bonus.stats.map((stat, i) => <li key={i}>{stat}</li>)}</ul>}
          {bonus.points > 0 && <p className="muted">Concede pontos de passiva; não gasta pontos da árvore.</p>}
          {bonus.options.length > 0 && <>
            <p className="muted">Escolha uma opção:</p>
            <ul className="build-passive-stats">{bonus.options.map((option, i) => <li key={i} className={choice === i ? "is-chosen" : undefined}>
              <strong>{option.label}</strong>{option.stats.some(stat => stat !== option.label) ? ` — ${option.stats.join(" · ")}` : ""}
            </li>)}</ul>
          </>}
        </div>;
      }
      const node = hover.node!;
      const isAllocated = geometry.allocated.has(node.id);
      const route = isAllocated || geometry.starterIds.has(node.id) ? null : geometry.routeFor(node.id);
      const state = pending?.added.has(node.id) ? "Alocação pendente" : pending?.removed.has(node.id) ? "Remoção pendente"
        : geometry.starterIds.has(node.id) ? "Ponto de partida" : isAllocated ? "Alocada na build" : "Não alocada";
      return <div className="build-tree-hover-card" role="tooltip" style={style}>
        <strong>{node.name || `Nó ${node.id}`}</strong>
        <span className="build-tree-hover-state">{state}</span>
        {route && <p className="muted">{route.points} {route.points === 1 ? "ponto" : "pontos"}{node.ascendancyId ? " de ascendência" : " de passiva"} para alocar</p>}
        {node.stats?.length ? <ul className="build-passive-stats">{node.stats.map((stat, i) => <li key={i}>{tidyStat(stat)}</li>)}</ul> : null}
        {node.variantEffects?.length ? <>
          <p className="muted">Escolha uma opção no jogo:</p>
          <ul className="build-passive-stats">{variantEffectLabels(node).map((label, i) => <li key={i}>{label}</li>)}</ul>
        </> : null}
      </div>;
    })()}
    </div>
    <div className="build-tree-toolbar">
      <span className="muted build-tree-count" title="Arraste o mapa e use a roda para dar zoom">{geometry.visible.length} alocadas</span>
      <div className="row">
        <button type="button" className="btn" aria-label="Diminuir zoom" onClick={() => zoom(1.3)}>−</button>
        <button type="button" className="btn" ref={zoomInButton} aria-label="Aumentar zoom" onClick={() => zoom(ZOOM_IN_STEP)}>+</button>
        {geometry.ascBox && <button type="button" className="btn" onClick={() => setView(geometry.ascBox)}>Ascendência</button>}
        <button type="button" className="btn" onClick={() => setView(geometry.full)}>Mapa todo</button>
        <button type="button" className="btn" onClick={() => setView(null)}>Centralizar build</button>
      </div>
      <label className="build-node-picker"><span className="build-tree-sr-only">Inspecionar passiva alocada</span>
        <TuffSelect value={selected && geometry.allocated.has(selected.id) ? selected.id : ""} onChange={e => {
          const node = geometry.visible.find(n => n.id === e.target.value) ?? null;
          setSelected(node);
          if (node) setView(bounds([node], 1250));
        }}>
          <option value="">Passivas alocadas</option>
          {geometry.visible.map(node => <option key={node.id} value={node.id}>{node.name || `Nó ${node.id}`}</option>)}
        </TuffSelect>
      </label>
    </div>
  </>;
}

/** Chooser entries for a campaign bonus: always "Não adquirido", then each option (or one "Adquirido"). */
function campaignChoices(bonus: CampaignBonusPlacement): Array<{ state: CampaignBonusState; label: string; detail?: string }> {
  const acquired = bonus.options.length
    ? bonus.options.map((option, i) => ({
      state: i as CampaignBonusState,
      label: option.label,
      detail: option.stats.some(stat => stat !== option.label) ? option.stats.join(" · ") : undefined
    }))
    : [{ state: "acquired" as CampaignBonusState, label: "Adquirido", detail: bonus.stats.join(" · ") || undefined }];
  return [{ state: "none", label: "Não adquirido" }, ...acquired];
}

const PASSIVE_TEST_MODE_KEY = "luminarch.passiveTestMode";
/** "Modo teste" is remembered for the session; it starts on so nothing is saved by accident. */
function readPassiveTestMode(): boolean {
  try { return window.sessionStorage.getItem(PASSIVE_TEST_MODE_KEY) !== "off"; } catch { return true; }
}
function writePassiveTestMode(on: boolean) {
  try { window.sessionStorage.setItem(PASSIVE_TEST_MODE_KEY, on ? "on" : "off"); } catch { /* storage unavailable */ }
}

export function BuildPassives({
  build,
  onChange,
  onTreeAttributes
}: {
  build: ImportedDotBuild;
  onChange?: (updater: (current: ImportedDotBuild) => ImportedDotBuild) => void;
  onTreeAttributes?: (attrs: { str: number; dex: number; int: number }) => void;
}) {
  const editable = Boolean(onChange);
  const specs = build.passiveSpecs?.length
    ? build.passiveSpecs
    : editable
      ? [{ title: "Principal", version: build.treeVersion ?? DEFAULT_TREE_VERSION, ascendancyId: build.ascendancy ?? undefined, nodes: [] }]
      : [];
  const [index, setIndex] = useState(build.activePassiveSpec ?? 0);
  const [weaponSetMode, setWeaponSetMode] = useState<WeaponSetMode>("all");
  // "Modo teste" on: clicks build a preview that "Aplicar" commits in one go. Off: every click edits the build directly.
  const [testMode, setTestModeState] = useState(readPassiveTestMode);
  const setTestMode = (next: boolean) => { setTestModeState(next); writePassiveTestMode(next); };
  const safeIndex = Math.max(0, Math.min(index, specs.length - 1));
  const spec = specs[safeIndex] ?? specs[0];
  // Tree clicks queue here first. Nothing reaches the build (or disk) until "Aplicar".
  const [pendingState, setPendingState] = useState<{ key: string; changes: PassiveNodeChange[]; campaign?: CampaignSelection }>({ key: "", changes: [] });
  const savedNodes = spec?.nodes ?? [];
  const savedCampaign = useMemo(() => build.campaignBonuses ?? {}, [build.campaignBonuses]);
  const pendingKey = `${safeIndex}|${savedNodes.join(",")}|${campaignSelectionKey(savedCampaign)}`;
  // Pending edits belong to one saved allocation of one tree; any other change drops them unapplied.
  useEffect(() => {
    setPendingState((prev) => prev.key && prev.key !== pendingKey ? { key: "", changes: [] } : prev);
  }, [pendingKey]);
  const pendingChanges = pendingState.key === pendingKey ? pendingState.changes : [];
  const pendingNodes = pendingChanges.length ? pendingChanges[pendingChanges.length - 1].nextNodes : savedNodes;
  const diff = useMemo(() => pendingPassiveDiff(savedNodes, pendingNodes), [savedNodes, pendingNodes]);
  const pendingCampaign = pendingState.key === pendingKey ? pendingState.campaign : undefined;
  const campaignDiff = useMemo(() => campaignSelectionDiff(savedCampaign, pendingCampaign ?? savedCampaign), [savedCampaign, pendingCampaign]);
  const addedCount = diff.added.length + campaignDiff.added.length;
  const removedCount = diff.removed.length + campaignDiff.removed.length;
  const pendingCount = addedCount + removedCount;
  const pendingPaint = useMemo(() => ({
    added: new Set([...diff.added.map(String), ...campaignDiff.added]),
    removed: new Set([...diff.removed.map(String), ...campaignDiff.removed])
  }), [diff, campaignDiff]);
  const viewCampaign = pendingCampaign ?? savedCampaign;
  const campaignProp = useMemo(() => ({
    selection: viewCampaign,
    onChange: onChange ? (next: CampaignSelection) => {
      if (!shouldQueuePassiveChange(testMode, pendingCount)) {
        onChange((current) => ({ ...current, campaignBonuses: next }));
        return;
      }
      setPendingState((prev) => ({
        key: pendingKey, changes: prev.key === pendingKey ? prev.changes : [], campaign: next
      }));
    } : undefined
  }), [viewCampaign, onChange, pendingKey, testMode, pendingCount]);
  const viewSpec = useMemo(() => spec && pendingCount ? { ...spec, nodes: pendingNodes } : spec, [spec, pendingCount, pendingNodes]);
  if (!spec || !viewSpec) return <EmptyState compact title="Árvore não importada" description="Reimporte a build para incluir as passivas quando estiverem no arquivo." />;

  function handleNodesChange(nextNodes: number[], added: number[], removed: number[], mode: WeaponSetMode) {
    if (!onChange) return;
    const change: PassiveNodeChange = { nextNodes, added, removed, mode };
    if (!shouldQueuePassiveChange(testMode, pendingCount)) {
      onChange((current) => applyPassiveNodeChange(current, safeIndex, change));
      return;
    }
    setPendingState((prev) => ({
      key: pendingKey,
      changes: [...(prev.key === pendingKey ? prev.changes : []), change],
      campaign: prev.key === pendingKey ? prev.campaign : undefined
    }));
  }

  function applyPending() {
    if (!onChange || !pendingCount) return;
    const changes = pendingChanges;
    const campaignNext = pendingCampaign;
    setPendingState({ key: "", changes: [] });
    onChange((current) => {
      const next = applyPendingPassiveChanges(current, safeIndex, changes);
      return campaignNext ? { ...next, campaignBonuses: campaignNext } : next;
    });
  }

  function discardPending() {
    setPendingState({ key: "", changes: [] });
  }

  // Esc: chooser/hover card first, then pending changes; only then may the fullscreen tree close.
  const frameRef = useRef<HTMLDivElement>(null);
  const popoverCloser = useRef<(() => boolean) | null>(null);
  const escapeState = useRef({ pendingCount, handledAt: 0 });
  escapeState.current.pendingCount = pendingCount;
  useEffect(() => {
    const root = frameRef.current;
    if (!root) return;
    const consume = (): boolean => {
      const step = treeEscapeStep({ popoverOpen: Boolean(popoverCloser.current?.()), pendingCount: escapeState.current.pendingCount });
      if (step === "pending") setPendingState({ key: "", changes: [] });
      if (step) escapeState.current.handledAt = Date.now();
      return step !== null;
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented || !root.getClientRects().length) return;
      // Leave Esc to dialogs opened above the tree (e.g. the gear slot editor).
      const owner = event.target instanceof Element ? event.target.closest("dialog") : null;
      if (owner && !owner.contains(root)) return;
      if (!consume()) return;
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
    };
    // Sent when the browser already left fullscreen on that Esc: claim it if it was ours.
    const onClaim = (event: Event) => {
      if (Date.now() - escapeState.current.handledAt < 700 || consume()) event.preventDefault();
    };
    window.addEventListener("keydown", onKeyDown, true);
    root.addEventListener(TREE_ESCAPE_EVENT, onClaim);
    return () => {
      window.removeEventListener("keydown", onKeyDown, true);
      root.removeEventListener(TREE_ESCAPE_EVENT, onClaim);
    };
  }, []);

  function addSpec(duplicate: boolean) {
    if (!onChange) return;
    onChange((current) => {
      const currentSpecs = current.passiveSpecs?.length ? [...current.passiveSpecs] : [spec];
      const base = duplicate ? currentSpecs[safeIndex] : { title: "", version: current.treeVersion ?? DEFAULT_TREE_VERSION, ascendancyId: current.ascendancy ?? undefined, nodes: [] };
      const nextSpec: PobPassiveSpec = {
        ...base,
        title: duplicate ? `${base.title} (cópia)` : `Árvore ${currentSpecs.length + 1}`,
        nodes: [...base.nodes]
      };
      const nextSpecs = [...currentSpecs, nextSpec];
      setIndex(nextSpecs.length - 1);
      return { ...current, passiveSpecs: nextSpecs, activePassiveSpec: nextSpecs.length - 1 };
    });
  }

  function removeCurrentSpec() {
    if (!onChange || specs.length <= 1) return;
    onChange((current) => {
      const currentSpecs = [...(current.passiveSpecs ?? specs)];
      currentSpecs.splice(safeIndex, 1);
      const nextIndex = Math.max(0, safeIndex - 1);
      setIndex(nextIndex);
      return { ...current, passiveSpecs: currentSpecs, activePassiveSpec: nextIndex };
    });
  }

  return <div className="build-passives-frame" ref={frameRef} {...{ [TREE_ESCAPE_ATTR]: "" }}>
    {(specs.length > 1 || editable) && (
      <div className="build-tree-spec-controls">
        <TuffSelect className="build-tree-spec" aria-label="Árvore da build" value={safeIndex} onChange={e => {
          const next = Number(e.target.value);
          setIndex(next);
          onChange?.((current) => ({ ...current, activePassiveSpec: next }));
        }}>
          {specs.map((s, i) => <option key={i} value={i}>{s.title} ({s.nodes.length} pts)</option>)}
        </TuffSelect>
        {editable && (
          <TuffCheckbox className="build-tree-test-mode" label="Modo teste"
            title="Ligado: os cliques montam uma prévia que só entra na build ao aplicar. Desligado: cada clique altera a build na hora."
            checked={testMode} onChange={(e) => setTestMode(e.target.checked)} />
        )}
        {editable && <>
          <button type="button" className="btn build-btn-icon" title="Nova árvore vazia" onClick={() => addSpec(false)}><PlusIcon size={13} />Árvore</button>
          <button type="button" className="btn build-btn-icon" title="Duplicar árvore atual" onClick={() => addSpec(true)}><CopyIcon size={13} />Duplicar</button>
          {specs.length > 1 && <button type="button" className="btn build-btn-icon" title="Remover árvore atual" onClick={removeCurrentSpec}><TrashIcon size={13} />Remover</button>}
        </>}
      </div>
    )}
    <PassiveMap
      key={JSON.stringify([safeIndex, spec.version, build.treeVersion, build.className, spec.ascendancyId, build.ascendancy])}
      spec={viewSpec}
      pending={editable ? pendingPaint : undefined}
      campaign={campaignProp}
      popoverCloser={popoverCloser}
      specIndex={safeIndex}
      buildVersion={build.treeVersion}
      ascendancy={build.ascendancy}
      className={build.className}
      editable={editable}
      weaponSetMode={weaponSetMode}
      onWeaponSetModeChange={setWeaponSetMode}
      onNodesChange={handleNodesChange}
      onTreeAttributes={onTreeAttributes}
    />
    {editable && pendingCount > 0 && (
      <div className="build-tree-apply-bar" role="group" aria-label="Alterações não aplicadas">
        <span className="build-tree-apply-label">
          Alterações não aplicadas
          <span className="build-tree-pending-counts">
            {addedCount > 0 && <span className="is-added">+{addedCount}</span>}
            {removedCount > 0 && <span className="is-removed">−{removedCount}</span>}
          </span>
        </span>
        <div className="build-tree-apply-actions">
          <button type="button" className="btn build-tree-apply-btn is-cancel" onClick={discardPending} title="Desfazer todas as alterações não aplicadas">Cancelar</button>
          <button type="button" className="btn primary build-tree-apply-btn" onClick={applyPending} title="Aplicar todas as alterações na build">
            Aplicar <span className="build-tree-apply-count">({pendingCount})</span>
          </button>
        </div>
      </div>
    )}
  </div>;
}
