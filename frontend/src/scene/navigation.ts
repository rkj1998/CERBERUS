export type Point2D = [number, number];

export interface LoungeSeatDef {
  pos: Point2D;
  yaw: number;
  bypass: Point2D;
}

export interface NavEndpoint {
  seat: Point2D;
  seatYaw: number;
  exitWaypoints: Point2D[];
  doorway: Point2D;
  corridorPoint: Point2D;
}

/** Orthogonal 4-corridor walkway ring framing the Central Hub (never enters hub interior). */
export const CORRIDOR_X = 4.6;
export const CORRIDOR_Z = 4.6;

export const LOUNGE_ZONE = {
  center: [-7.4, 9.0] as Point2D,
  size: [7.8, 5.2] as Point2D,
  doorwayOuter: [-7.4, 5.8] as Point2D,
  doorwayInner: [-7.4, 7.2] as Point2D,
  corridorPoint: [-7.4, CORRIDOR_Z] as Point2D,
};

export const OUTBOX_ZONE = {
  center: [7.8, 9.0] as Point2D,
  size: [6.6, 5.2] as Point2D,
  doorwayOuter: [7.8, 5.8] as Point2D,
  deliveryPos: [7.8, 0, 8.2] as [number, number, number],
  corridorPoint: [7.8, CORRIDOR_Z] as Point2D,
};

export const OUTBOX_DELIVERY_POS: [number, number, number] = [7.8, 0, 8.2];

/** 9 non-overlapping seats inside the Idle Lounge Room facing the central coffee table at [-7.4, 8.9]. */
export const LOUNGE_SEATS: LoungeSeatDef[] = [
  // Seat 0 (OVERSEER) — South 3-seat sofa center
  { pos: [-7.4, 10.55], yaw: Math.PI, bypass: [-5.7, 9.6] },
  // Seat 1 — South 3-seat sofa left
  { pos: [-8.55, 10.55], yaw: Math.PI, bypass: [-9.1, 9.6] },
  // Seat 2 — South 3-seat sofa right
  { pos: [-6.25, 10.55], yaw: Math.PI, bypass: [-5.7, 9.6] },
  // Seat 3 — West 2-seat sofa north
  { pos: [-10.25, 8.3], yaw: Math.PI / 2, bypass: [-9.1, 8.0] },
  // Seat 4 — West 2-seat sofa south
  { pos: [-10.25, 9.5], yaw: Math.PI / 2, bypass: [-9.1, 9.2] },
  // Seat 5 — East armchair north
  { pos: [-4.55, 8.3], yaw: -Math.PI / 2, bypass: [-5.7, 8.0] },
  // Seat 6 — East armchair south
  { pos: [-4.55, 9.5], yaw: -Math.PI / 2, bypass: [-5.7, 9.2] },
  // Seat 7 — North-West armchair
  { pos: [-9.4, 7.35], yaw: 0, bypass: [-8.4, 7.2] },
  // Seat 8 — North-East armchair
  { pos: [-5.2, 7.35], yaw: 0, bypass: [-6.2, 7.2] },
];

export function getBayYaw(isExecutive: boolean, pos: [number, number, number]): number {
  if (isExecutive) return 0;
  if (pos[2] <= -6.0) return 0; // North bays open South (+Z)
  if (pos[0] <= -6.0) return Math.PI / 2; // West bays open East (+X)
  if (pos[0] >= 6.0) return -Math.PI / 2; // East bays open West (-X)
  return Math.atan2(-pos[0], -pos[2]);
}

function localToWorld(
  origin: [number, number, number],
  yaw: number,
  lx: number,
  lz: number
): Point2D {
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  return [origin[0] + lx * cos + lz * sin, origin[2] - lx * sin + lz * cos];
}

export function getWorkstationNavPoints(
  isExecutive: boolean,
  pos: [number, number, number]
): NavEndpoint {
  const yaw = getBayYaw(isExecutive, pos);

  if (isExecutive) {
    return {
      seat: localToWorld(pos, yaw, -0.18, -0.78),
      seatYaw: yaw,
      exitWaypoints: [
        localToWorld(pos, yaw, -1.62, -0.78),
        localToWorld(pos, yaw, -1.62, 1.45),
      ],
      doorway: localToWorld(pos, yaw, 0, 2.75),
      corridorPoint: [0, CORRIDOR_Z],
    };
  }

  let corridorPoint: Point2D;
  if (pos[2] <= -6.0) {
    corridorPoint = [pos[0], -CORRIDOR_Z];
  } else if (pos[0] <= -6.0) {
    corridorPoint = [-CORRIDOR_X, pos[2]];
  } else if (pos[0] >= 6.0) {
    corridorPoint = [CORRIDOR_X, pos[2]];
  } else {
    // Overflow fallback: snap to nearest rail of corridor rectangle
    const dLeft = Math.abs(pos[0] + CORRIDOR_X);
    const dRight = Math.abs(pos[0] - CORRIDOR_X);
    const dTop = Math.abs(pos[2] + CORRIDOR_Z);
    const dBottom = Math.abs(pos[2] - CORRIDOR_Z);
    const min = Math.min(dLeft, dRight, dTop, dBottom);
    if (min === dLeft) corridorPoint = [-CORRIDOR_X, THREE_CLAMP(pos[2], -CORRIDOR_Z, CORRIDOR_Z)];
    else if (min === dRight) corridorPoint = [CORRIDOR_X, THREE_CLAMP(pos[2], -CORRIDOR_Z, CORRIDOR_Z)];
    else if (min === dTop) corridorPoint = [THREE_CLAMP(pos[0], -CORRIDOR_X, CORRIDOR_X), -CORRIDOR_Z];
    else corridorPoint = [THREE_CLAMP(pos[0], -CORRIDOR_X, CORRIDOR_X), CORRIDOR_Z];
  }

  return {
    seat: localToWorld(pos, yaw, 0, -0.58),
    seatYaw: yaw,
    exitWaypoints: [
      localToWorld(pos, yaw, 1.18, -0.58),
      localToWorld(pos, yaw, 1.18, 0.95),
    ],
    doorway: localToWorld(pos, yaw, 0, 2.15),
    corridorPoint,
  };
}

function THREE_CLAMP(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function getLoungeNavPoints(seatIndex: number): NavEndpoint {
  const safeIdx = ((seatIndex % LOUNGE_SEATS.length) + LOUNGE_SEATS.length) % LOUNGE_SEATS.length;
  const s = LOUNGE_SEATS[safeIdx];
  return {
    seat: [s.pos[0], s.pos[1]],
    seatYaw: s.yaw,
    exitWaypoints: [[s.bypass[0], s.bypass[1]], [LOUNGE_ZONE.doorwayInner[0], LOUNGE_ZONE.doorwayInner[1]]],
    doorway: [LOUNGE_ZONE.doorwayOuter[0], LOUNGE_ZONE.doorwayOuter[1]],
    corridorPoint: [LOUNGE_ZONE.corridorPoint[0], LOUNGE_ZONE.corridorPoint[1]],
  };
}

export function getOutboxNavPoints(): NavEndpoint {
  return {
    seat: [OUTBOX_ZONE.deliveryPos[0], OUTBOX_ZONE.deliveryPos[2]],
    seatYaw: 0,
    exitWaypoints: [[OUTBOX_ZONE.center[0], 7.0]],
    doorway: [OUTBOX_ZONE.doorwayOuter[0], OUTBOX_ZONE.doorwayOuter[1]],
    corridorPoint: [OUTBOX_ZONE.corridorPoint[0], OUTBOX_ZONE.corridorPoint[1]],
  };
}

/** Perimeter arc-length coordinate on the square ring [-R, R] x [-R, R], clockwise from (-R, -R). */
function projectToRingParam(p: Point2D): { ringPoint: Point2D; param: number; spur: boolean } {
  const rx = THREE_CLAMP(p[0], -CORRIDOR_X, CORRIDOR_X);
  const rz = THREE_CLAMP(p[1], -CORRIDOR_Z, CORRIDOR_Z);

  const dTop = Math.abs(rz + CORRIDOR_Z);
  const dRight = Math.abs(rx - CORRIDOR_X);
  const dBottom = Math.abs(rz - CORRIDOR_Z);
  const dLeft = Math.abs(rx + CORRIDOR_X);
  const min = Math.min(dTop, dRight, dBottom, dLeft);

  const edgeLen = CORRIDOR_X * 2;
  let ringPoint: Point2D;
  let param: number;

  if (min === dTop) {
    ringPoint = [rx, -CORRIDOR_Z];
    param = rx + CORRIDOR_X;
  } else if (min === dRight) {
    ringPoint = [CORRIDOR_X, rz];
    param = edgeLen + (rz + CORRIDOR_Z);
  } else if (min === dBottom) {
    ringPoint = [rx, CORRIDOR_Z];
    param = edgeLen * 2 + (CORRIDOR_X - rx);
  } else {
    ringPoint = [-CORRIDOR_X, rz];
    param = edgeLen * 3 + (CORRIDOR_Z - rz);
  }

  const spur = Math.hypot(p[0] - ringPoint[0], p[1] - ringPoint[1]) > 0.05;
  return { ringPoint, param, spur };
}

/** Connects two points on or off-axis from the corridor perimeter rectangle without entering the hub. */
export function buildCorridorPath(a: Point2D, b: Point2D): Point2D[] {
  const pa = projectToRingParam(a);
  const pb = projectToRingParam(b);

  const perim = CORRIDOR_X * 8;
  const edgeLen = CORRIDOR_X * 2;
  const corners: Array<{ pt: Point2D; param: number }> = [
    { pt: [-CORRIDOR_X, -CORRIDOR_Z], param: 0 },
    { pt: [CORRIDOR_X, -CORRIDOR_Z], param: edgeLen },
    { pt: [CORRIDOR_X, CORRIDOR_Z], param: edgeLen * 2 },
    { pt: [-CORRIDOR_X, CORRIDOR_Z], param: edgeLen * 3 },
  ];

  // Fast path: same rail on the corridor ring
  const sameHorizontal = Math.abs(a[1] - b[1]) < 0.05 && Math.abs(Math.abs(a[1]) - CORRIDOR_Z) < 0.05;
  const sameVertical = Math.abs(a[0] - b[0]) < 0.05 && Math.abs(Math.abs(a[0]) - CORRIDOR_X) < 0.05;
  if (sameHorizontal || sameVertical) {
    return dedupePoints([a, b]);
  }

  const cwDist = (pb.param - pa.param + perim) % perim;
  const ccwDist = (pa.param - pb.param + perim) % perim;

  const pts: Point2D[] = [];
  if (pa.spur) pts.push(a);
  pts.push(pa.ringPoint);

  if (cwDist <= ccwDist) {
    // Walk clockwise: increasing param mod perim
    const steps: Array<{ pt: Point2D; delta: number }> = [];
    for (const c of corners) {
      const delta = (c.param - pa.param + perim) % perim;
      if (delta > 0.01 && delta < cwDist - 0.01) {
        steps.push({ pt: c.pt, delta });
      }
    }
    steps.sort((u, v) => u.delta - v.delta);
    for (const s of steps) pts.push(s.pt);
  } else {
    // Walk counter-clockwise: decreasing param mod perim
    const steps: Array<{ pt: Point2D; delta: number }> = [];
    for (const c of corners) {
      const delta = (pa.param - c.param + perim) % perim;
      if (delta > 0.01 && delta < ccwDist - 0.01) {
        steps.push({ pt: c.pt, delta });
      }
    }
    steps.sort((u, v) => u.delta - v.delta);
    for (const s of steps) pts.push(s.pt);
  }

  pts.push(pb.ringPoint);
  if (pb.spur) pts.push(b);

  return dedupePoints(pts);
}

function dedupePoints(points: Point2D[], minDist = 0.06): Point2D[] {
  const out: Point2D[] = [];
  for (const p of points) {
    const prev = out[out.length - 1];
    if (!prev || Math.hypot(p[0] - prev[0], p[1] - prev[1]) >= minDist) {
      out.push([p[0], p[1]]);
    }
  }
  return out;
}

export function buildWalkwayPath(
  from: NavEndpoint,
  to: NavEndpoint,
  mode: 'seat-to-seat' | 'seat-to-doorway' = 'seat-to-seat',
  currentPos?: Point2D
): Point2D[] {
  const corridorPts = buildCorridorPath(from.corridorPoint, to.corridorPoint);
  const startIsOutside =
    currentPos &&
    Math.hypot(currentPos[0] - from.corridorPoint[0], currentPos[1] - from.corridorPoint[1]) <
      Math.hypot(currentPos[0] - from.seat[0], currentPos[1] - from.seat[1]) &&
    Math.hypot(currentPos[0] - from.doorway[0], currentPos[1] - from.doorway[1]) < 3.2;

  const prefix: Point2D[] = startIsOutside
    ? [currentPos!, from.corridorPoint]
    : [from.seat, ...from.exitWaypoints, from.doorway, from.corridorPoint];

  const suffix: Point2D[] =
    mode === 'seat-to-doorway'
      ? [to.corridorPoint, to.doorway]
      : [to.corridorPoint, to.doorway, ...[...to.exitWaypoints].reverse(), to.seat];

  return dedupePoints([...prefix, ...corridorPts, ...suffix]);
}

export function samplePolyline(
  points: Point2D[],
  t: number
): { x: number; z: number; yaw: number } {
  if (points.length === 0) return { x: 0, z: 0, yaw: 0 };
  if (points.length === 1) return { x: points[0][0], z: points[0][1], yaw: 0 };

  const clamped = Math.max(0, Math.min(1, t));
  const segLens: number[] = [];
  let total = 0;
  for (let i = 0; i < points.length - 1; i++) {
    const len = Math.hypot(points[i + 1][0] - points[i][0], points[i + 1][1] - points[i][1]);
    segLens.push(len);
    total += len;
  }

  if (total < 1e-5) {
    return { x: points[0][0], z: points[0][1], yaw: 0 };
  }

  let targetDist = clamped * total;
  for (let i = 0; i < segLens.length; i++) {
    const len = segLens[i];
    if (targetDist <= len || i === segLens.length - 1) {
      const p0 = points[i];
      const p1 = points[i + 1];
      const f = len > 1e-5 ? Math.max(0, Math.min(1, targetDist / len)) : 0;
      return {
        x: p0[0] + (p1[0] - p0[0]) * f,
        z: p0[1] + (p1[1] - p0[1]) * f,
        yaw: Math.atan2(p1[0] - p0[0], p1[1] - p0[1]),
      };
    }
    targetDist -= len;
  }

  const last = points[points.length - 1];
  const prev = points[points.length - 2];
  return { x: last[0], z: last[1], yaw: Math.atan2(last[0] - prev[0], last[1] - prev[1]) };
}
