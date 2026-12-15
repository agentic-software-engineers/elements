import type { Point } from "./elbow.ts";

// How a route is drawn: its color and width, the dash pattern it runs in, and the legs of its arrowhead where it
// ends in one.
export interface Stroke {
  readonly color: string;
  readonly width: number;
  readonly dash: readonly number[];
  readonly leg?: number;
}

// Route draws a line through its points at right angles, each step running along one axis, and ends it in an open
// arrowhead of two legs at 45 degrees along the last step.
export function route(points: readonly Point[], stroke: Stroke): string {
  const [first, ...rest] = points;
  const tip = points.at(-1);
  const before = points.at(-2);
  // A route needs a start and an end to draw.
  if (first === undefined || tip === undefined || before === undefined) {
    return "";
  }
  const steps = rest.map((point) => `L${String(point.x)} ${String(point.y)}`).join(" ");
  const dash = stroke.dash.length === 0 ? "" : ` stroke-dasharray="${stroke.dash.join(" ")}"`;
  const look = `fill="none" stroke="${stroke.color}" stroke-width="${String(stroke.width)}" stroke-linecap="round" stroke-linejoin="round"`;
  const line = `<path d="M${String(first.x)} ${String(first.y)} ${steps}" ${look}${dash}/>`;
  // Legs give a route its arrowhead, and any other route stops at its last point.
  if (stroke.leg === undefined) {
    return line;
  }
  const reach = Math.round((stroke.leg / Math.SQRT2) * 100) / 100;
  const dx = Math.sign(tip.x - before.x);
  const dy = Math.sign(tip.y - before.y);
  const round = (value: number): number => Math.round(value * 100) / 100;
  const back = { x: tip.x - dx * reach, y: tip.y - dy * reach };
  const left = { x: round(back.x - dy * reach), y: round(back.y + dx * reach) };
  const right = { x: round(back.x + dy * reach), y: round(back.y - dx * reach) };
  const head = `<path d="M${String(left.x)} ${String(left.y)} L${String(tip.x)} ${String(tip.y)} L${String(right.x)} ${String(right.y)}" ${look}/>`;
  return [line, head].join("\n");
}
