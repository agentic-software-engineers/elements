// A point of a drawing.
export interface Point {
  readonly x: number;
  readonly y: number;
}

// Elbow connects a start to a target at right angles: out to the right as far as the trunk, along the trunk to the
// target's height, then in to the target, which a dot marks.
export function elbow(from: Point, to: Point, trunk: number, color: string): string {
  const turn = from.x + trunk;
  return [
    `<path d="M${String(from.x)} ${String(from.y)} H${String(turn)} V${String(to.y)} H${String(to.x)}" fill="none" stroke="${color}" stroke-width="2"/>`,
    `<circle cx="${String(to.x)}" cy="${String(to.y)}" r="3" fill="${color}"/>`,
  ].join("\n");
}
