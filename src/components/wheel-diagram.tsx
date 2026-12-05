/**
 * Side view of a locomotive drawn from its UIC wheel arrangement. Letters are driven axles
 * (A=1, B=2...), digits are carrying axles and ' marks a bogie or truck. Co'Co' is two 3-axle
 * powered bogies; 2'D1' is a 2-axle leading truck, 4 driven axles and 1 trailing axle.
 * Steam engines get a boiler, cab and rods (front to the left, as in Whyte diagrams);
 * the rest get a twin-cab body on bogies, with pantographs when electric.
 */

import { WHEEL_ARRANGEMENTS } from "@/lib/catalog";

type Axle = { driven: boolean };

/** More axles than any real locomotive: past this the code is not a wheel arrangement. */
const MAX_AXLES = 16;

/**
 * The UIC code to draw for a stored value. Values can come from the AI or older data in
 * Whyte (4-6-2) or AAR (B-B) form, so those are mapped back to UIC first.
 */
function toUic(value: string, traction?: string | null): { code: string; steam: boolean } {
  const v = value.trim();
  const whyte = v.match(/^(\d{1,2})-(\d{1,2})-(\d{1,2})$/);
  // Without a traction, only a Whyte code says it is steam
  const steam = traction ? traction === "vapor" : Boolean(whyte);
  const lists = Object.entries(WHEEL_ARRANGEMENTS).filter(([tr]) => !traction || tr === traction);
  for (const [, list] of lists) {
    const hit = list.find((w) => w.uic === v) ?? list.find((w) => w.alt === v);
    if (hit) return { code: hit.uic, steam };
  }
  // Any Whyte notation (leading-driving-trailing wheels), even one not in the catalog
  if (whyte) {
    const [lead, drive, trail] = whyte.slice(1).map((n) => Math.floor(Number(n) / 2));
    if (drive >= 1 && drive <= 5) {
      const code = `${lead ? `${lead}'` : ""}${String.fromCharCode(64 + drive)}${trail ? `${trail}'` : ""}`;
      return { code, steam };
    }
  }
  return { code: v, steam };
}

type Group = { axles: Axle[]; bogie: boolean };

function parse(uic: string): Group[] {
  const code = uic.replace(/\s*\+.*$/, "");
  const tokens = [...code.matchAll(/(\d|[A-E])(o)?(')?/g)].map((m) => {
    const driven = /[A-E]/.test(m[1]);
    const count = driven ? m[1].charCodeAt(0) - 64 : Number(m[1]);
    return { count, driven, primed: Boolean(m[3]) };
  });
  // A primed letter (Bo', A1A', C'C1') means every group closed by ' is a whole bogie.
  // Otherwise (2'C1', 1'Do1') only the primed digit is a truck and the letters sit in the frame.
  const wholeRuns = /[A-E]o?'/.test(code);
  const groups: Group[] = [];
  let run: typeof tokens = [];
  const flush = (bogie: boolean) => {
    if (run.length) groups.push({ axles: run.flatMap((t) => Array(t.count).fill({ driven: t.driven })), bogie });
    run = [];
  };
  for (const t of tokens) {
    if (t.count === 0) continue;
    if (!t.primed) {
      run.push(t);
      continue;
    }
    if (wholeRuns) {
      run.push(t);
      flush(true);
    } else {
      flush(false);
      run.push(t);
      flush(true);
    }
  }
  flush(false);
  return groups;
}

const RAIL = 96;

export function WheelDiagram({
  uic,
  label = uic,
  traction,
  className = "mt-2 h-auto w-full max-w-[380px]",
}: {
  uic: string;
  label?: string;
  traction?: string | null;
  className?: string;
}) {
  const resolved = toUic(uic, traction);
  const groups = parse(resolved.code);
  const steam = resolved.steam;

  // ---- Lay out the axles along the track
  // A diesel or electric without bogies is a shunter: a low hood, one cab at the end and
  // bigger wheels joined by rods, spread over about half the engine's length.
  const shunter = !steam && groups.every((g) => !g.bogie);
  const radius = (a: Axle) => (steam ? (a.driven ? 15 : 9) : shunter ? 12 : 10);
  const wheels: { x: number; r: number; driven: boolean; group: number }[] = [];
  const bogies: { x1: number; x2: number; r: number }[] = [];
  const rigid: { x1: number; x2: number; r: number }[] = [];
  const axleCount = groups.reduce((n, g) => n + g.axles.length, 0);
  if (axleCount === 0 || axleCount > MAX_AXLES) return null;
  const SHUNTER_LENGTH = 150;
  const shunterGap = axleCount > 1 ? Math.max(6, (SHUNTER_LENGTH * 0.46) / (axleCount - 1) - 24) : 6;
  let x = 0;
  groups.forEach((g, gi) => {
    if (gi > 0) {
      const prev = groups[gi - 1];
      // Steam: room for the cylinders behind a leading truck, a little less before a trailing one
      if (steam) x += !prev.axles[0].driven ? 14 : 10;
      else x += g.bogie && prev.bogie ? 34 : 14;
    }
    const first = wheels.length;
    g.axles.forEach((a, k) => {
      const r = radius(a);
      if (k > 0) x += steam ? 5 : shunter ? shunterGap : 6;
      wheels.push({ x: x + r, r, driven: a.driven, group: gi });
      x += r * 2;
    });
    const ws = wheels.slice(first);
    (g.bogie ? bogies : rigid).push({ x1: ws[0].x, x2: ws[ws.length - 1].x, r: ws[0].r });
  });

  // ---- Body ends, from the wheels: a real engine is not stretched to fill the box,
  // it is drawn to scale and centred on a longer stretch of track.
  let bodyL = -26;
  let bodyR = x + 26;
  if (steam) {
    const lead = wheels.find((w) => w.driven) ?? wheels[0];
    // Cylinders sit just ahead of the first driver, with the buffer beam in front of them
    bodyL = Math.min(-12, lead.x - lead.r - 30 - 8);
    // The cab (or bunker) overhangs the last axle a little
    bodyR = Math.max(x + 10, bodyL + 120);
  } else if (shunter) {
    bodyL = Math.min(-16, x / 2 - SHUNTER_LENGTH / 2);
    bodyR = Math.max(x + 16, x / 2 + SHUNTER_LENGTH / 2);
  }
  const length = bodyR - bodyL;
  const width = Math.max(length, steam ? 190 : 170) + 12;
  const shift = (width - length) / 2 - bodyL;
  for (const w of wheels) w.x += shift;
  for (const b of [...bogies, ...rigid]) {
    b.x1 += shift;
    b.x2 += shift;
  }
  const x0 = bodyL + shift;
  const x1 = bodyR + shift;

  return (
    <svg
      viewBox={`0 0 ${width} 108`}
      className={className}
      role="img"
      aria-label={label}
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      {steam ? (
        <SteamBody wheels={wheels} x0={x0} x1={x1} />
      ) : shunter ? (
        <ShunterBody x0={x0} x1={x1} electric={traction === "electrica"} />
      ) : (
        <BoxBody x0={x0} x1={x1} bogies={bogies} electric={traction === "electrica"} />
      )}

      {/* Driven axles fixed in a body that sits on bogies elsewhere (1'Do1'): a frame down to them */}
      {!steam &&
        !shunter &&
        rigid.map((b, i) => (
          <rect
            key={i}
            x={b.x1 - b.r - 4}
            y={76}
            width={b.x2 - b.x1 + b.r * 2 + 8}
            height={RAIL - b.r - 76 + 4}
            fill="var(--ln)"
            stroke="var(--ln2)"
          />
        ))}
      {/* Bogie and truck frames, behind the wheels */}
      {bogies.map((b, i) => (
        <rect
          key={i}
          x={b.x1 - b.r - 5}
          y={RAIL - b.r - (steam ? 6 : 10)}
          width={b.x2 - b.x1 + b.r * 2 + 10}
          height={steam ? 9 : 13}
          rx={2.5}
          fill="var(--ln)"
          stroke="var(--ln2)"
        />
      ))}

      {wheels.map((w, i) => (
        <Wheel key={i} {...w} spokes={steam && w.driven} />
      ))}

      {/* Axle boxes on the bogie frames */}
      {wheels
        .filter((w) => [...bogies, ...(steam ? [] : rigid)].some((b) => w.x >= b.x1 && w.x <= b.x2))
        .map((w, i) => (
          <rect
            key={i}
            x={w.x - 3}
            y={RAIL - w.r - 3}
            width={6}
            height={6}
            rx={1.5}
            fill="var(--s2)"
            stroke="var(--fg3)"
          />
        ))}

      {(steam || shunter) && <Rods wheels={wheels} cylinder={steam} />}

      {/* Track: rail, sleepers and ballast line */}
      <rect x={0} y={RAIL} width={width} height={3.5} fill="var(--fg3)" />
      {Array.from({ length: Math.ceil(width / 14) }, (_, i) => (
        <rect key={i} x={i * 14 + 3} y={RAIL + 3.5} width={8} height={3} fill="var(--ln2)" />
      ))}
      <line x1={0} x2={width} y1={RAIL + 7.5} y2={RAIL + 7.5} stroke="var(--ln)" />
    </svg>
  );
}

function Wheel({ x, r, driven, spokes }: { x: number; r: number; driven: boolean; spokes: boolean }) {
  const cy = RAIL - r;
  const tyre = driven ? "var(--amb)" : "var(--fg3)";
  return (
    <g>
      <circle cx={x} cy={cy} r={r} fill={driven ? "var(--amb2)" : "var(--s1)"} stroke={tyre} strokeWidth={2} />
      <circle cx={x} cy={cy} r={r - 3} fill="none" stroke={tyre} strokeOpacity={0.45} />
      {spokes &&
        Array.from({ length: 10 }, (_, k) => {
          const a = (k * Math.PI) / 5;
          return (
            <line
              key={k}
              x1={x + Math.cos(a) * 3.5}
              y1={cy + Math.sin(a) * 3.5}
              x2={x + Math.cos(a) * (r - 3)}
              y2={cy + Math.sin(a) * (r - 3)}
              stroke={tyre}
              strokeOpacity={0.6}
            />
          );
        })}
      <circle cx={x} cy={cy} r={driven ? 3.5 : 2.5} fill={tyre} />
    </g>
  );
}

/** Coupling rods between the steam drivers and the main rod back to the cylinder. */
function Rods({ wheels, cylinder }: { wheels: { x: number; r: number; driven: boolean }[]; cylinder: boolean }) {
  const drivers = wheels.filter((w) => w.driven);
  if (drivers.length === 0) return null;
  const pinY = (w: { r: number }) => RAIL - w.r + w.r * 0.45;
  const first = drivers[0];
  const main = drivers[Math.min(1, drivers.length - 1)];
  const cylX = first.x - first.r - 10;
  return (
    <g>
      {drivers.length > 1 && (
        <line
          x1={first.x}
          y1={pinY(first)}
          x2={drivers[drivers.length - 1].x}
          y2={pinY(first)}
          stroke="var(--fg2)"
          strokeWidth={3}
        />
      )}
      {cylinder && <line x1={cylX} y1={RAIL - 27} x2={main.x} y2={pinY(main)} stroke="var(--fg2)" strokeWidth={2.5} />}
      {drivers.map((d, i) => (
        <circle key={i} cx={d.x} cy={pinY(d)} r={2.2} fill="var(--s1)" stroke="var(--fg2)" />
      ))}
    </g>
  );
}

function SteamBody({
  wheels,
  x0,
  x1,
}: {
  wheels: { x: number; r: number; driven: boolean }[];
  x0: number;
  x1: number;
}) {
  const drivers = wheels.filter((w) => w.driven);
  const first = drivers[0] ?? wheels[0];
  const cabX = x1 - 38;
  const cylX = first.x - first.r - 30;
  // Smokebox and chimney stand right over the cylinders
  const boilerX = Math.max(x0 + 18, cylX + 3);
  const dome = boilerX + (cabX - boilerX) * 0.5;
  const line = { stroke: "var(--fg3)", strokeWidth: 1.4 };
  return (
    <g>
      {/* Frame plate behind the wheels */}
      <rect x={x0 + 8} y={58} width={x1 - x0 - 16} height={14} fill="var(--s3)" stroke="var(--ln2)" />
      {/* Chimney, dome and safety valve */}
      <path
        d={`M${boilerX + 6} 30 V15 H${boilerX + 4} V11 H${boilerX + 18} V15 H${boilerX + 16} V30 Z`}
        fill="var(--s2)"
        {...line}
      />
      <path
        d={`M${dome - 10} 30 Q${dome - 9} 20 ${dome} 20 Q${dome + 9} 20 ${dome + 10} 30 Z`}
        fill="var(--s2)"
        {...line}
      />
      <path d={`M${cabX - 16} 30 V23 H${cabX - 8} V30`} fill="var(--s2)" {...line} />
      {/* Boiler with bands, smokebox door at the front */}
      <rect x={boilerX} y={28} width={cabX - boilerX + 2} height={28} rx={4} fill="var(--s2)" {...line} />
      <rect x={boilerX - 6} y={27} width={20} height={30} rx={5} fill="var(--ln)" {...line} />
      <ellipse cx={boilerX - 5} cy={42} rx={2.5} ry={12} fill="var(--s1)" stroke="var(--fg3)" />
      {[0.38, 0.62, 0.86].map((f) => {
        const bx = boilerX + 14 + (cabX - boilerX - 14) * f;
        return <line key={f} x1={bx} x2={bx} y1={29} y2={55} stroke="var(--ln2)" />;
      })}
      {/* Cab with window and roof */}
      <path d={`M${cabX} 60 V20 H${x1 - 2} V60 Z`} fill="var(--s2)" {...line} />
      <path d={`M${cabX - 4} 20 Q${(cabX + x1) / 2} 12 ${x1 + 2} 20`} fill="var(--s2)" {...line} />
      <rect x={cabX + 7} y={26} width={x1 - cabX - 16} height={13} rx={2} fill="var(--s1)" stroke="var(--fg3)" />
      {/* Running board, buffer beam and cylinder */}
      <rect x={x0 + 4} y={56} width={x1 - x0 - 6} height={4} fill="var(--fg3)" />
      <rect x={x0} y={56} width={8} height={14} rx={1} fill="var(--ln)" {...line} />
      <rect x={x0 - 4} y={60} width={5} height={5} rx={1} fill="var(--fg3)" />
      <rect x={Math.max(cylX, x0 + 10)} y={62} width={24} height={14} rx={3} fill="var(--s2)" {...line} />
    </g>
  );
}

function BoxBody({
  x0,
  x1,
  bogies,
  electric,
}: {
  x0: number;
  x1: number;
  bogies: { x1: number; x2: number }[];
  electric: boolean;
}) {
  const top = 22;
  const bottom = 66;
  const line = { stroke: "var(--fg3)", strokeWidth: 1.4 };
  // Middle section between the two cab doors, for windows or grilles
  const m1 = x0 + 36;
  const m2 = x1 - 36;
  const slots = Math.max(1, Math.floor((m2 - m1) / 16));
  const slotW = (m2 - m1 - (slots - 1) * 4) / slots;
  return (
    // Drawn 6 lower so the underframe rests on the bogies, as on a real engine
    <g transform="translate(0 6)">
      {/* Bogie pivots */}
      {bogies.map((b, i) => (
        <rect key={i} x={(b.x1 + b.x2) / 2 - 5} y={bottom + 4} width={10} height={10} fill="var(--ln2)" />
      ))}
      {electric && (
        <>
          <Pantograph x={x0 + 34} up />
          <Pantograph x={x1 - 34} />
        </>
      )}
      {!electric && (
        <>
          <rect x={(x0 + x1) / 2 - 4} y={top - 6} width={8} height={6} rx={1} fill="var(--s2)" {...line} />
          <rect x={m1 + 6} y={top - 3} width={(m2 - m1) / 2 - 14} height={3} rx={1} fill="var(--ln2)" />
          <rect x={(x0 + x1) / 2 + 8} y={top - 3} width={(m2 - m1) / 2 - 14} height={3} rx={1} fill="var(--ln2)" />
        </>
      )}
      {/* Body with sloped cab ends */}
      <path
        d={`M${x0} ${bottom} V38 L${x0 + 9} ${top + 2} Q${x0 + 11} ${top} ${x0 + 15} ${top} H${x1 - 15} Q${x1 - 11} ${top} ${x1 - 9} ${top + 2} L${x1} 38 V${bottom} Z`}
        fill="var(--s2)"
        {...line}
      />
      {/* Windscreens and cab doors */}
      <path d={`M${x0 + 3} 37 L${x0 + 10} ${top + 4} H${x0 + 17} V37 Z`} fill="var(--s1)" stroke="var(--fg3)" />
      <path d={`M${x1 - 3} 37 L${x1 - 10} ${top + 4} H${x1 - 17} V37 Z`} fill="var(--s1)" stroke="var(--fg3)" />
      <rect x={x0 + 22} y={top + 5} width={9} height={bottom - top - 9} rx={1.5} fill="none" stroke="var(--ln2)" />
      <rect x={x1 - 31} y={top + 5} width={9} height={bottom - top - 9} rx={1.5} fill="none" stroke="var(--ln2)" />
      <rect x={x0 + 24} y={top + 8} width={5} height={7} rx={1} fill="var(--s1)" stroke="var(--fg3)" />
      <rect x={x1 - 29} y={top + 8} width={5} height={7} rx={1} fill="var(--s1)" stroke="var(--fg3)" />
      {/* Side windows (electric) or louvred grilles (diesel) */}
      {Array.from({ length: slots }, (_, i) => {
        const sx = m1 + i * (slotW + 4);
        return electric ? (
          <rect key={i} x={sx} y={top + 7} width={slotW} height={9} rx={1.5} fill="var(--s1)" stroke="var(--fg3)" />
        ) : (
          <g key={i}>
            <rect x={sx} y={top + 6} width={slotW} height={18} rx={1.5} fill="var(--s3)" stroke="var(--ln2)" />
            {[0.25, 0.5, 0.75].map((f) => (
              <line
                key={f}
                x1={sx + 2}
                x2={sx + slotW - 2}
                y1={top + 6 + 18 * f}
                y2={top + 6 + 18 * f}
                stroke="var(--ln2)"
              />
            ))}
          </g>
        );
      })}
      {/* Livery stripe, headlights, underframe and buffers */}
      <line
        x1={x0 + 1}
        x2={x1 - 1}
        y1={bottom - 12}
        y2={bottom - 12}
        stroke="var(--fg3)"
        strokeOpacity={0.5}
        strokeWidth={2.5}
      />
      <circle cx={x0 + 4} cy={bottom - 6} r={1.8} fill="var(--fg2)" />
      <circle cx={x1 - 4} cy={bottom - 6} r={1.8} fill="var(--fg2)" />
      <rect x={x0 + 2} y={bottom} width={x1 - x0 - 4} height={5} fill="var(--ln)" stroke="var(--ln2)" />
      <rect x={x0 - 5} y={bottom - 1} width={6} height={5} rx={1} fill="var(--fg3)" />
      <rect x={x1 - 1} y={bottom - 1} width={6} height={5} rx={1} fill="var(--fg3)" />
    </g>
  );
}

/**
 * Shunter seen from the side: a low engine hood in front, one tall cab at the back and an
 * outside frame over the wheels, the way most rod-coupled shunting engines are built.
 */
function ShunterBody({ x0, x1, electric }: { x0: number; x1: number; electric: boolean }) {
  const line = { stroke: "var(--fg3)", strokeWidth: 1.4 };
  const deck = 62; // top of the running board
  const cab = x1 - 46; // where the cab starts
  const hoodTop = 36;
  const louvres = Math.max(2, Math.floor((cab - x0 - 34) / 9));
  return (
    <g>
      {/* Outside frame behind the wheels, with buffer beams at both ends */}
      <rect x={x0 + 4} y={deck} width={x1 - x0 - 8} height={18} fill="var(--ln)" stroke="var(--ln2)" />
      <rect x={x0} y={deck - 2} width={7} height={14} rx={1} fill="var(--ln)" {...line} />
      <rect x={x1 - 7} y={deck - 2} width={7} height={14} rx={1} fill="var(--ln)" {...line} />
      <rect x={x0 - 4} y={deck + 3} width={5} height={5} rx={1} fill="var(--fg3)" />
      <rect x={x1 - 1} y={deck + 3} width={5} height={5} rx={1} fill="var(--fg3)" />
      {/* Exhaust stack, or a small pantograph for an electric shunter */}
      {electric ? (
        <Pantograph x={(cab + x1) / 2 - 2} roof={20} />
      ) : (
        <rect x={x0 + 26} y={hoodTop - 6} width={6} height={6} rx={1} fill="var(--s2)" {...line} />
      )}
      {/* Engine hood with radiator grille and louvres */}
      <path
        d={`M${x0 + 6} ${deck} V${hoodTop + 4} Q${x0 + 6} ${hoodTop} ${x0 + 10} ${hoodTop} H${cab} V${deck} Z`}
        fill="var(--s2)"
        {...line}
      />
      <rect
        x={x0 + 10}
        y={hoodTop + 5}
        width={10}
        height={deck - hoodTop - 10}
        rx={1.5}
        fill="var(--s3)"
        stroke="var(--ln2)"
      />
      {[0.25, 0.5, 0.75].map((f) => (
        <line
          key={f}
          x1={x0 + 12}
          x2={x0 + 18}
          y1={hoodTop + 5 + (deck - hoodTop - 10) * f}
          y2={hoodTop + 5 + (deck - hoodTop - 10) * f}
          stroke="var(--ln2)"
        />
      ))}
      {Array.from({ length: louvres }, (_, i) => {
        const lx = x0 + 28 + i * 9;
        return (
          <rect key={i} x={lx} y={hoodTop + 6} width={5} height={11} rx={1} fill="var(--s3)" stroke="var(--ln2)" />
        );
      })}
      <line x1={x0 + 24} x2={cab - 3} y1={deck - 7} y2={deck - 7} stroke="var(--ln2)" />
      <circle cx={x0 + 8} cy={hoodTop + 3} r={1.8} fill="var(--fg2)" />
      {/* Cab with windows, door and roof */}
      <path d={`M${cab} ${deck} V22 H${x1 - 4} V${deck} Z`} fill="var(--s2)" {...line} />
      <path d={`M${cab - 3} 22 Q${(cab + x1) / 2} 15 ${x1 - 1} 22`} fill="var(--s2)" {...line} />
      <rect x={cab + 5} y={27} width={13} height={12} rx={1.5} fill="var(--s1)" stroke="var(--fg3)" />
      <rect x={cab + 22} y={27} width={x1 - cab - 31} height={12} rx={1.5} fill="var(--s1)" stroke="var(--fg3)" />
      <rect x={cab + 22} y={42} width={x1 - cab - 31} height={deck - 45} rx={1} fill="none" stroke="var(--ln2)" />
      <circle cx={x1 - 7} cy={deck - 5} r={1.6} fill="var(--fg2)" />
      {/* Running board */}
      <rect x={x0 + 2} y={deck} width={x1 - x0 - 4} height={3} fill="var(--fg3)" />
    </g>
  );
}

/** Single-arm pantograph standing on the roof at x. */
function Pantograph({ x, up = false, roof = 22 }: { x: number; up?: boolean; roof?: number }) {
  const head = up ? roof - 19 : roof - 8;
  return (
    <g stroke="var(--fg3)" strokeWidth={1.3} fill="none">
      <rect x={x - 8} y={roof - 3} width={16} height={3} rx={1} fill="var(--ln2)" stroke="none" />
      <polyline points={`${x - 5},${roof - 3} ${x + 9},${(roof + head) / 2 - 1} ${x - 1},${head}`} />
      <line x1={x - 8} x2={x + 6} y1={head} y2={head} strokeWidth={2} />
    </g>
  );
}
