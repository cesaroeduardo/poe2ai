/** How long the pointer must rest on a node before its tooltip opens. */
export const PASSIVE_HOVER_DELAY_MS = 1000;

export type TooltipPlacement = {
  left: string; right: string; top: string; bottom: string; width: number; maxHeight: number;
};

/**
 * Places a floating card next to a node, in canvas pixels. The card opens to the right of and
 * below the node; when it would leave the canvas it flips to the other side instead, so it
 * never covers the node it describes. `size.width` is the card's width; its height is free
 * (it hangs from `top`, or grows upwards from `bottom` when flipped).
 */
export function placeNearNode(
  node: { x: number; y: number; radius: number },
  canvas: { width: number; height: number },
  size: { width: number },
  margin = 10,
  gap = 12
): TooltipPlacement {
  const width = Math.min(size.width, Math.max(0, canvas.width - 2 * margin));
  const roomRight = canvas.width - margin - (node.x + node.radius + gap);
  const roomLeft = node.x - node.radius - gap - margin;
  const flipX = roomRight < width && roomLeft > roomRight;
  const preferredLeft = flipX ? node.x - node.radius - gap - width : node.x + node.radius + gap;
  const left = Math.min(Math.max(margin, preferredLeft), Math.max(margin, canvas.width - margin - width));
  const flipY = node.y > canvas.height / 2;
  const preferredInset = flipY ? canvas.height - (node.y + node.radius) : node.y - node.radius;
  const availableHeight = Math.max(0, canvas.height - 2 * margin);
  const minHeight = Math.min(120, availableHeight);
  const inset = Math.min(Math.max(margin, preferredInset), margin + availableHeight - minHeight);
  const maxHeight = Math.max(minHeight, canvas.height - margin - inset);
  const px = (value: number) => `${Math.round(value)}px`;
  return {
    left: px(left), right: "auto",
    top: flipY ? "auto" : px(inset),
    bottom: flipY ? px(inset) : "auto",
    width: Math.floor(width),
    maxHeight: Math.floor(maxHeight)
  };
}
