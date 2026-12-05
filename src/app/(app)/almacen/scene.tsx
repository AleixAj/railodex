"use client";

/**
 * The 3D view of the storeroom, made with react-three-fiber (React components that
 * draw with Three.js / WebGL). It's only downloaded when the 3D view opens.
 * Adapted from the warehouse of the Obsidian project.
 *
 * How the positions work (x, y, z):
 *   - x: each shelving unit (A, B, C...) stands next to the other, with a corridor between
 *   - z: the modules (1, 2, 3...) go along each unit
 *   - y: the shelves (1 = lowest) go up
 *
 * Every shelf with pieces shows a pile of boxes (one per piece, up to MAX_PILE).
 */

import { Edges, OrbitControls, Text } from "@react-three/drei";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import { BoxGeometry, BufferGeometry, Float32BufferAttribute, Vector3 } from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { rackLetter, slotKey, type Slot, type Warehouse } from "@/lib/warehouse";

export type Cell = { count: number; matches: number };

export type SceneProps = {
  warehouse: Warehouse;
  /** Pieces per shelf, by slotKey ("A-3-2"). Shelves without pieces are missing. */
  cells: Record<string, Cell>;
  selected: string | null;
  /** While searching: the shelves with a match stand out, the rest fade. */
  searching: boolean;
  /** Choosing a shelf for a piece: every shelf shows its outline. */
  placing: boolean;
  theme: "oscuro" | "claro";
  onSelect: (key: string | null) => void;
};

const FONT = "/fonts/jetbrains-mono-latin-700-normal.woff";

// Sizes in "3D units". Changing them changes the whole layout.
const CELL = 1; // depth of a shelf
const BAY_LENGTH = 1.3; // length of one module
const LEVEL_HEIGHT = 0.62; // height between shelves
const AISLE_GAP = 2.2; // corridor between two units
const BAY_PITCH = BAY_LENGTH + 0.06;
const AISLE_PITCH = CELL + AISLE_GAP;
const FLOOR_Y = -LEVEL_HEIGHT / 2;
const BOX_HEIGHT = 0.11; // one model box
const MAX_PILE = 4;

const PALETTES = {
  oscuro: {
    background: "#12110f",
    floor: "#191714",
    rackBase: "#201d19",
    gridLine: "#2e2a25",
    accent: "#e8701a",
    text: "#afa799",
    steel: "#8a8378",
    board: "#3a332b",
    box: "#a88a62",
    boxAlt: "#8f7553",
    outline: "#6d655a",
  },
  claro: {
    background: "#f3eee4",
    floor: "#ebe5d9",
    rackBase: "#e2dacb",
    gridLine: "#d3c9b8",
    accent: "#e8701a",
    text: "#5e574d",
    steel: "#6f685e",
    board: "#c9b89c",
    box: "#c49d6e",
    boxAlt: "#ad885c",
    outline: "#9b9184",
  },
};
type Palette = (typeof PALETTES)["oscuro"];

// Shapes shared by every shelf, made once instead of one copy each.
const cellGeometry = new BoxGeometry(CELL * 0.94, LEVEL_HEIGHT * 0.9, BAY_LENGTH * 0.96);
const boxGeometry = new BoxGeometry(CELL * 0.62, BOX_HEIGHT * 0.92, BAY_LENGTH * 0.8);

/** Centre of a shelf's space in 3D. */
function positionOf(s: Slot): [number, number, number] {
  return [(s.rack - 1) * AISLE_PITCH, (s.level - 1) * LEVEL_HEIGHT, (s.bay - 1) * BAY_PITCH];
}

export default function WarehouseScene(props: SceneProps) {
  const { warehouse, cells, selected, searching, placing, theme, onSelect } = props;
  const { racks, bays, levels } = warehouse;
  const colors = PALETTES[theme];

  // Put the normal cursor back if the view closes while hovering a shelf.
  useEffect(() => () => void (document.body.style.cursor = ""), []);

  const width = (racks - 1) * AISLE_PITCH;
  const depth = (bays - 1) * BAY_PITCH;
  const height = levels * LEVEL_HEIGHT;
  const center = useMemo(() => new Vector3(width / 2, height / 3, depth / 2), [width, height, depth]);
  const span = Math.max(width, depth, height * 1.6, 4);

  const slots = useMemo(() => {
    const out: Slot[] = [];
    for (let rack = 1; rack <= racks; rack++)
      for (let bay = 1; bay <= bays; bay++)
        for (let level = 1; level <= levels; level++) out.push({ rack, bay, level });
    return out;
  }, [racks, bays, levels]);

  return (
    <Canvas
      // Only draw when something changes, not 60 times a second: saves battery.
      frameloop="demand"
      dpr={[1, 1.5]}
      camera={{ position: [width / 2 + span * 0.95, height + span * 0.75, depth + span * 1.2], fov: 40 }}
      onPointerMissed={() => onSelect(null)}
    >
      <color attach="background" args={[colors.background]} />
      <fog attach="fog" args={[colors.background, span * 2.2, span * 4.5]} />

      <hemisphereLight args={["#fff3dc", theme === "oscuro" ? "#1a1712" : "#bfb39f", theme === "oscuro" ? 1.2 : 1.5]} />
      <directionalLight position={[width + 8, 14, depth + 10]} intensity={1.9} color="#fff1d6" />
      <directionalLight position={[-6, 8, -10]} intensity={0.6} color={colors.accent} />

      <Floor racks={racks} bays={bays} width={width} depth={depth} colors={colors} />

      {Array.from({ length: racks }, (_, i) => (
        <Rack key={i} x={i * AISLE_PITCH} bays={bays} levels={levels} colors={colors} seeThrough={searching} />
      ))}

      {slots.map((s) => {
        const key = slotKey(s);
        const cell = cells[key];
        return (
          <Shelf
            key={key}
            slotKeyValue={key}
            position={positionOf(s)}
            count={cell?.count ?? 0}
            selected={key === selected}
            matched={searching && (cell?.matches ?? 0) > 0}
            faded={searching && !(cell?.matches ?? 0)}
            placing={placing}
            colors={colors}
            onSelect={onSelect}
          />
        );
      })}

      <SelectedMarker selected={selected} levels={levels} colors={colors} />
      <CameraRig selected={selected} center={center} />
    </Canvas>
  );
}

/** Orbit controls, plus a smooth trip to the selected shelf when it changes. */
function CameraRig({ selected, center }: { selected: string | null; center: Vector3 }) {
  const controls = useRef<OrbitControlsImpl>(null);
  const invalidate = useThree((s) => s.invalidate);
  const camera = useThree((s) => s.camera);
  const goal = useRef<{ target: Vector3; position: Vector3 } | null>(null);

  useEffect(() => {
    const ctrl = controls.current;
    if (!ctrl) return;
    const match = selected && /^([A-L])-(\d+)-(\d+)$/.exec(selected);
    const target = match
      ? new Vector3(...positionOf({ rack: match[1].charCodeAt(0) - 64, bay: +match[2], level: +match[3] }))
      : center.clone();
    // Keep the direction the user was looking from, but come closer to a shelf.
    const dir = camera.position.clone().sub(ctrl.target).normalize();
    const distance = match ? 6 : camera.position.distanceTo(ctrl.target);
    goal.current = { target, position: target.clone().add(dir.multiplyScalar(distance)) };
    invalidate();
  }, [selected, center, camera, invalidate]);

  useFrame((_, delta) => {
    const ctrl = controls.current;
    const g = goal.current;
    if (!ctrl || !g) return;
    const k = 1 - Math.exp(-delta * 6);
    ctrl.target.lerp(g.target, k);
    camera.position.lerp(g.position, k);
    ctrl.update();
    if (ctrl.target.distanceTo(g.target) < 0.01 && camera.position.distanceTo(g.position) < 0.01) goal.current = null;
    else invalidate();
  });

  return (
    <OrbitControls
      ref={controls}
      makeDefault
      target={center}
      maxPolarAngle={Math.PI / 2.1}
      minDistance={2.5}
      maxDistance={45}
      // The user takes over: stop flying.
      onStart={() => (goal.current = null)}
    />
  );
}

function Floor({
  racks,
  bays,
  width,
  depth,
  colors,
}: {
  racks: number;
  bays: number;
  width: number;
  depth: number;
  colors: Palette;
}) {
  const margin = 2.5;
  const unitLength = bays * BAY_PITCH;

  // All the thin floor lines in one object: two points per line.
  const gridLines = useMemo(() => {
    const points: number[] = [];
    const left = -CELL / 2 - margin;
    const right = width + CELL / 2 + margin;
    const back = -BAY_PITCH / 2;
    for (let i = 0; i <= bays; i++) {
      const z = back + i * BAY_PITCH;
      points.push(left, 0, z, right, 0, z);
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new Float32BufferAttribute(points, 3));
    return geometry;
  }, [bays, width]);

  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[width / 2, FLOOR_Y - 0.01, depth / 2]}>
        <planeGeometry args={[150, 150]} />
        <meshStandardMaterial color={colors.floor} roughness={0.95} />
      </mesh>

      <lineSegments geometry={gridLines} position={[0, FLOOR_Y, 0]}>
        <lineBasicMaterial color={colors.gridLine} />
      </lineSegments>

      {Array.from({ length: racks }, (_, i) => {
        const x = i * AISLE_PITCH;
        return (
          <group key={i}>
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[x, FLOOR_Y + 0.002, depth / 2]}>
              <planeGeometry args={[CELL + 0.4, unitLength + 0.4]} />
              <meshBasicMaterial color={colors.accent} transparent opacity={0.22} />
            </mesh>
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[x, FLOOR_Y + 0.003, depth / 2]}>
              <planeGeometry args={[CELL + 0.32, unitLength + 0.32]} />
              <meshStandardMaterial color={colors.rackBase} roughness={0.9} />
            </mesh>
            {/* The unit's letter, painted on the floor in front of it */}
            <Text
              font={FONT}
              fontSize={0.8}
              color={colors.accent}
              position={[x, FLOOR_Y + 0.01, depth + BAY_PITCH / 2 + 1]}
              rotation={[-Math.PI / 2, 0, 0]}
            >
              {rackLetter(i + 1)}
            </Text>
          </group>
        );
      })}

      {/* Module numbers, next to the last unit, on the camera's side */}
      {Array.from({ length: bays }, (_, bay) => (
        <Text
          key={bay}
          font={FONT}
          fontSize={0.3}
          color={colors.text}
          position={[width + CELL / 2 + 0.75, FLOOR_Y + 0.01, bay * BAY_PITCH]}
          rotation={[-Math.PI / 2, 0, 0]}
        >
          {String(bay + 1)}
        </Text>
      ))}
    </group>
  );
}

/** One shelving unit: posts at every module, and a board for every shelf. Only decoration. */
function Rack({
  x,
  bays,
  levels,
  colors,
  seeThrough,
}: {
  x: number;
  bays: number;
  levels: number;
  colors: Palette;
  seeThrough: boolean;
}) {
  const length = bays * BAY_PITCH;
  const height = levels * LEVEL_HEIGHT + 0.06;
  const half = CELL / 2;
  const middleZ = ((bays - 1) * BAY_PITCH) / 2;

  return (
    <group position={[x, 0, 0]}>
      {Array.from({ length: bays + 1 }, (_, i) =>
        [-half, half].map((side) => (
          <mesh key={`${i}${side}`} position={[side, FLOOR_Y + height / 2, -BAY_PITCH / 2 + i * BAY_PITCH]}>
            <boxGeometry args={[0.04, height, 0.04]} />
            <meshStandardMaterial color={colors.steel} metalness={0.5} roughness={0.45} />
          </mesh>
        )),
      )}
      {/* One board under every shelf, plus the top */}
      {Array.from({ length: levels + 1 }, (_, level) => (
        <mesh key={level} position={[0, FLOOR_Y + level * LEVEL_HEIGHT + 0.02, middleZ]}>
          <boxGeometry args={[CELL, 0.03, length]} />
          <meshStandardMaterial
            color={colors.board}
            roughness={0.8}
            transparent={seeThrough}
            opacity={seeThrough ? 0.18 : 1}
            depthWrite={!seeThrough}
          />
        </mesh>
      ))}
    </group>
  );
}

/** One shelf: invisible but clickable, with a pile of boxes when there are pieces on it. */
function Shelf({
  slotKeyValue,
  position,
  count,
  selected,
  matched,
  faded,
  placing,
  colors,
  onSelect,
}: {
  slotKeyValue: string;
  position: [number, number, number];
  count: number;
  selected: boolean;
  matched: boolean;
  faded: boolean;
  placing: boolean;
  colors: Palette;
  onSelect: (key: string) => void;
}) {
  const [hovered, setHovered] = useState(false);
  const pile = Math.min(count, MAX_PILE);
  // The board's top is at the bottom of this shelf's space.
  const bottom = -LEVEL_HEIGHT / 2 + 0.035;

  function click(event: ThreeEvent<MouseEvent>) {
    // Without this the click also reaches the shelves behind.
    event.stopPropagation();
    onSelect(slotKeyValue);
  }

  const showOutline = selected || hovered || matched || (placing && count === 0);
  const outline = selected || hovered ? colors.accent : matched ? colors.accent : colors.outline;

  return (
    <group position={position}>
      <mesh
        geometry={cellGeometry}
        onClick={click}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHovered(true);
          document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => {
          setHovered(false);
          document.body.style.cursor = "";
        }}
      >
        {/* Not drawn, but still clickable: clicks test the shape, not the material. */}
        <meshBasicMaterial visible={false} />
        {showOutline && <Edges color={outline} />}
      </mesh>

      {Array.from({ length: pile }, (_, i) => {
        const color = matched ? colors.accent : i % 2 ? colors.boxAlt : colors.box;
        return (
          <mesh
            key={i}
            geometry={boxGeometry}
            // Slightly turned and shifted, like real boxes piled by hand.
            position={[((i * 37) % 5) * 0.015 - 0.03, bottom + BOX_HEIGHT * (i + 0.5), ((i * 53) % 7) * 0.012 - 0.036]}
            rotation={[0, (((i * 29) % 5) - 2) * 0.02, 0]}
          >
            <meshStandardMaterial
              color={color}
              roughness={0.75}
              transparent
              opacity={faded ? 0.15 : 1}
              depthWrite={!faded}
              emissive={matched || selected ? colors.accent : "#000000"}
              emissiveIntensity={matched ? 0.35 : selected ? 0.15 : 0}
            />
          </mesh>
        );
      })}
    </group>
  );
}

/** An orange marker floating over the selected shelf's unit, and a ring on the floor. */
function SelectedMarker({ selected, levels, colors }: { selected: string | null; levels: number; colors: Palette }) {
  const match = selected && /^([A-L])-(\d+)-(\d+)$/.exec(selected);
  if (!match) return null;
  const [x, , z] = positionOf({ rack: match[1].charCodeAt(0) - 64, bay: +match[2], level: 1 });
  const top = FLOOR_Y + levels * LEVEL_HEIGHT + 0.6;
  return (
    <group>
      <mesh position={[x, top, z]} rotation={[Math.PI, 0, 0]}>
        <coneGeometry args={[0.2, 0.42, 4]} />
        <meshStandardMaterial color={colors.accent} emissive={colors.accent} emissiveIntensity={0.6} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[x, FLOOR_Y + 0.006, z]}>
        <ringGeometry args={[0.6, 0.78, 40]} />
        <meshBasicMaterial color={colors.accent} transparent opacity={0.55} />
      </mesh>
    </group>
  );
}
