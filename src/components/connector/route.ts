import type { Point } from "./elbow.ts";

// How a route is drawn: solid or dashed, and with an arrowhead at its end or none.
export interface Stroke {
  readonly color: string;
  readonly dashed: boolean;
  readonly arrow: boolean;
}

// An arrowhead reaches 8 pixels back from its tip and 4 to each side.
const length = 8;
const half = 4;

// Route draws a line through its points at right angles, each step running along one axis, and points its arrow
// along the last step.
export function route(points: readonly Point[], stroke: Stroke): string {
  const [first, ...rest] = points;
  const tip = points.at(-1);
  const before = points.at(-2);
  // A route needs a start and an end to draw.
  if (first === undefined || tip === undefined || before === undefined) {
    return "";
  }
  const steps = rest.map((point) => `L${String(point.x)} ${String(point.y)}`).join(" ");
  const dash = stroke.dashed ? ` stroke-dasharray="6 4"` : "";
  const line = `<path d="M${String(first.x)} ${String(first.y)} ${steps}" fill="none" stroke="${stroke.color}" stroke-width="1.5"${dash}/>`;
  // A plain route ends at its last point.
  if (!stroke.arrow) {
    return line;
  }
  const dx = Math.sign(tip.x - before.x);
  const dy = Math.sign(tip.y - before.y);
  const base = { x: tip.x - dx * length, y: tip.y - dy * length };
  const corners = [tip, { x: base.x - dy * half, y: base.y + dx * half }, { x: base.x + dy * half, y: base.y - dx * half }];
  const head = `<polygon points="${corners.map((corner) => `${String(corner.x)},${String(corner.y)}`).join(" ")}" fill="${stroke.color}"/>`;
  return [line, head].join("\n");
}
