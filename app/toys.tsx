"use client";

// Playful bits bolted onto the 3D console. Each reacts physically to the console's motion
// (written by Machine into `motion` every frame) and to clicks / taps.

import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { sfx } from "./sound";

/** Console motion this frame: angular acceleration (rad/s²) around x / y, vertical acceleration, party flag. */
export type Motion = { pitch: number; yaw: number; lift: number; party: boolean; night: number };
export type ToyMats = { metal: THREE.Material; chrome: THREE.Material; orange: THREE.Material; slot: THREE.Material; gold: THREE.Material };

/** Award arcade points: the hero HUD (client.tsx) listens for this. */
export const score = (points: number) => dispatchEvent(new CustomEvent("arcade:score", { detail: points }));

/** Pointer-over / out props for anything clickable in 3D: hand cursor + hover tick. */
export const hoverable = {
  onPointerOver: (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    document.body.style.cursor = "pointer";
    sfx.hover();
  },
  onPointerOut: () => (document.body.style.cursor = "auto"),
};

type Spring = { x: number; z: number; vx: number; vz: number };
/** Damped 2-axis spring step (semi-implicit Euler, clamped so a hard poke can't explode it). */
function step(s: Spring, fx: number, fz: number, k: number, c: number, dt: number, max: number) {
  s.vx += (fx - k * s.x - c * s.vx) * dt;
  s.vz += (fz - k * s.z - c * s.vz) * dt;
  s.x = THREE.MathUtils.clamp(s.x + s.vx * dt, -max, max);
  s.z = THREE.MathUtils.clamp(s.z + s.vz * dt, -max, max);
}

/** Bobble antenna: a springy rod with an orange ball. Lags the console's motion; poke it to boing. */
export function Antenna({ motion, m, ...rest }: { motion: React.RefObject<Motion>; m: ToyMats } & React.ComponentProps<"group">) {
  const pivot = useRef<THREE.Group>(null);
  const s = useRef<Spring>({ x: 0, z: 0, vx: 0, vz: 0 });
  useFrame((_, dt) => {
    const M = motion.current;
    const wild = M.party ? (Math.random() - 0.5) * 900 : 0;
    step(s.current, -M.pitch * 0.5 + M.lift * 0.08 + wild, M.yaw * 0.5 + wild, 70, 2.4, Math.min(dt, 1 / 30), 0.7);
    pivot.current!.rotation.set(s.current.x, 0, s.current.z);
  });
  const poke = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    s.current.vx += (Math.random() > 0.5 ? 1 : -1) * 6;
    s.current.vz += 9;
    sfx.boing();
    score(50);
  };
  return (
    <group {...rest}>
      <mesh material={m.metal} position={[0, 0.02, 0]}>
        <cylinderGeometry args={[0.06, 0.075, 0.05, 20]} />
      </mesh>
      <group ref={pivot}>
        <mesh material={m.metal} position={[0, 0.33, 0]}>
          <cylinderGeometry args={[0.011, 0.018, 0.62, 10]} />
        </mesh>
        <mesh material={m.orange} position={[0, 0.68, 0]} onClick={poke} {...hoverable}>
          <sphereGeometry args={[0.09, 28, 18]} />
        </mesh>
      </group>
    </group>
  );
}

const Q = new THREE.Quaternion();
const DOWN = new THREE.Vector3();
const GAP = 0.045; // screw-eye stand-off from the side wall (model units)
const TWIST = 0.28; // max tag twist: beyond this its edge would reach the wall

/**
 * Ball-chain keychain with a "G" tag, hanging off the side wall from a screw-eye.
 * Real-ish physics: a damped pendulum that rests along *world* gravity (so it re-hangs when the
 * console tilts), gets shoved by the console's motion, can swing out but never through the wall
 * (inelastic bounce + tick on hard hits), and the tag lies flat against the side with limited twist.
 */
export function KeyChain({ motion, m, tag, ...rest }: { motion: React.RefObject<Motion>; m: ToyMats; tag: THREE.Texture } & React.ComponentProps<"group">) {
  const root = useRef<THREE.Group>(null);
  const pivot = useRef<THREE.Group>(null);
  const tagRef = useRef<THREE.Group>(null);
  const s = useRef({ x: 0, z: 0, vx: 0, vz: 0, a: 0, va: 0 });
  useFrame((_, dt) => {
    const M = motion.current;
    const S = s.current;
    const d = Math.min(dt, 1 / 30);
    // world "down" in the console's frame → the angles the chain wants to hang at
    root.current!.getWorldQuaternion(Q);
    DOWN.set(0, -1, 0).applyQuaternion(Q.invert());
    const restX = Math.atan2(-DOWN.z, -DOWN.y); // lean front/back
    const restZ = Math.atan2(DOWN.x, -DOWN.y); // lean toward (+) / away from (−) the wall
    const g = 40 * (1 + THREE.MathUtils.clamp(M.lift * 0.004, -0.6, 0.6)); // hops feel heavier/lighter
    const party = M.party ? Math.sin(performance.now() / 90) * 30 : 0;
    // pendulum: gravity torque ∝ sin(θ − rest), damping, inertia from the console's angular acceleration
    S.vx += (-g * Math.sin(S.x - restX) - 1.4 * S.vx - M.pitch * 0.35 + party) * d;
    S.vz += (-g * Math.sin(S.z - restZ) - 1.4 * S.vz - M.yaw * 0.2) * d;
    S.x = THREE.MathUtils.clamp(S.x + S.vx * d, -1.2, 1.2);
    S.z += S.vz * d;
    // the wall: swinging into the shell (θz > 0) stops dead with an inelastic bounce
    if (S.z > 0) {
      S.z = 0;
      if (S.vz > 0) {
        if (S.vz > 1.2) sfx.tick();
        S.vz *= -0.35;
      }
    }
    // tag twist on the chain: springy but limited so its edge never touches the wall
    S.va += (-10 * S.a - 0.9 * S.va) * d;
    S.a += S.va * d;
    if (Math.abs(S.a) > TWIST) {
      S.a = Math.sign(S.a) * TWIST;
      S.va *= -0.4;
    }
    pivot.current!.rotation.set(S.x, 0, S.z);
    tagRef.current!.rotation.y = -Math.PI / 2 + S.a; // face out from the wall
  });
  const swing = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    const S = s.current;
    S.vx += 6 * (Math.random() > 0.5 ? 1 : -1);
    S.vz -= 4; // flick it away from the wall; it swings back and clacks against it
    S.va += 5;
    sfx.jingle();
    score(50);
  };
  return (
    <group ref={root} {...rest}>
      {/* screw-eye: shank out of the wall + ring */}
      <mesh material={m.chrome} position={[-GAP / 2, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.011, 0.011, GAP, 10]} />
      </mesh>
      <mesh material={m.chrome} position={[-GAP, 0, 0]}>
        <torusGeometry args={[0.03, 0.009, 10, 24]} />
      </mesh>
      <group ref={pivot} position={[-GAP, -0.03, 0]}>
        {Array.from({ length: 9 }, (_, i) => (
          <mesh key={i} material={m.chrome} position={[0, -0.03 - i * 0.05, 0]}>
            <sphereGeometry args={[0.022, 14, 10]} />
          </mesh>
        ))}
        <mesh material={m.chrome} position={[0, -0.5, 0]}>
          <torusGeometry args={[0.026, 0.007, 8, 20]} />
        </mesh>
        <group ref={tagRef} position={[0, -0.525, 0]} rotation={[0, -Math.PI / 2, 0]} onClick={swing} {...hoverable}>
          <mesh material={m.orange} position={[0, -0.13, 0]}>
            <boxGeometry args={[0.2, 0.26, 0.03]} />
          </mesh>
          {[1, -1].map((side) => (
            <mesh key={side} position={[0, -0.14, 0.0155 * side]} rotation={[0, side > 0 ? 0 : Math.PI, 0]}>
              <planeGeometry args={[0.16, 0.16]} />
              <meshBasicMaterial map={tag} transparent toneMapped={false} />
            </mesh>
          ))}
        </group>
      </group>
    </group>
  );
}

/** Coin slot with a blinking "insert coin" LED. Click: a gold coin spins in along an arc and drops. */
export function CoinSlot({ m, label, onCoin, ...rest }: { m: ToyMats; label: THREE.Texture; onCoin: () => void } & React.ComponentProps<"group">) {
  const coin = useRef<THREE.Mesh>(null);
  const led = useRef<THREE.Mesh>(null);
  const t0 = useRef(-1);
  useFrame(() => {
    const now = performance.now();
    (led.current!.material as THREE.MeshBasicMaterial).color.setRGB(Math.floor(now / 450) % 2 ? 4 : 0.4, 0.8, 0.1);
    const c = coin.current!;
    if (t0.current < 0) return void (c.visible = false);
    const u = Math.min(1, (now - t0.current) / 650);
    const e = u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2;
    c.visible = true;
    c.position.set(0.32 * (1 - e), 0.05 + 0.55 * (1 - e) + Math.sin(Math.PI * e) * 0.25, 0.95 * (1 - e) + 0.01);
    c.rotation.set(u * 18, 0, Math.PI / 2);
    if (u >= 1) {
      t0.current = -1;
      onCoin();
    }
  });
  const insert = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (t0.current < 0) t0.current = performance.now();
  };
  return (
    <group {...rest}>
      <group onClick={insert} {...hoverable}>
        <mesh material={m.metal}>
          <boxGeometry args={[0.42, 0.56, 0.03]} />
        </mesh>
        <mesh material={m.slot} position={[0, 0.05, 0.012]}>
          <boxGeometry args={[0.05, 0.25, 0.012]} />
        </mesh>
        <mesh position={[0, -0.19, 0.016]}>
          <planeGeometry args={[0.36, 0.09]} />
          <meshBasicMaterial map={label} transparent toneMapped={false} />
        </mesh>
        <mesh ref={led} position={[0.14, 0.2, 0.02]}>
          <sphereGeometry args={[0.022, 12, 10]} />
          <meshBasicMaterial toneMapped={false} />
        </mesh>
      </group>
      <mesh ref={coin} material={m.gold} visible={false}>
        <cylinderGeometry args={[0.1, 0.1, 0.022, 32]} />
      </mesh>
    </group>
  );
}

/* ───────────── background props ───────────── */

const PATTERNS = {
  heart: [".XX.XX.", "XXXXXXX", "XXXXXXX", ".XXXXX.", "..XXX..", "...X..."],
  star: ["...X...", "..XXX..", "XXXXXXX", ".XXXXX.", "..XXX..", ".XX.XX.", ".X...X."],
  dpad: ["..X..", "..X..", "XXXXX", "..X..", "..X.."],
  tblock: ["XXX", ".X."],
  lblock: ["X..", "XXX"],
};
type Kind = "coin" | keyof typeof PATTERNS;

/** Pixel art in 3D: one instanced cube per "X" in the pattern. */
function Voxels({ rows, size, material }: { rows: string[]; size: number; material: THREE.Material }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const cells = useMemo(() => rows.flatMap((r, y) => [...r].flatMap((ch, x) => (ch === "X" ? [[x, y] as const] : []))), [rows]);
  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    const w = rows[0].length;
    const h = rows.length;
    cells.forEach(([x, y], i) => ref.current!.setMatrixAt(i, m.makeTranslation((x - (w - 1) / 2) * size, ((h - 1) / 2 - y) * size, 0)));
    ref.current!.instanceMatrix.needsUpdate = true;
  }, [cells, rows, size]);
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, cells.length]} material={material}>
      <boxGeometry args={[size * 0.94, size * 0.94, size * 0.94]} />
    </instancedMesh>
  );
}

// placed around (never in front of) the console; z < 0 = further back = more parallax lag
const DEFS: { kind: Kind; at: [number, number, number]; color?: string; pts: number }[] = [
  { kind: "coin", at: [-4.3, 1.5, -2.5], pts: 100 },
  { kind: "heart", at: [4.6, 1.8, -3], color: "#e5483b", pts: 100 },
  { kind: "tblock", at: [-5.4, -0.4, -3.8], color: "#4d8fe0", pts: 100 },
  { kind: "star", at: [5.2, -0.2, -2.2], color: "#f2c230", pts: 500 },
  { kind: "coin", at: [3.4, 2.5, -5.5], pts: 100 },
  { kind: "dpad", at: [-3.6, 2.5, -5.5], color: "#26304a", pts: 100 },
  { kind: "lblock", at: [6.6, 2.2, -6.5], color: "#7c5cff", pts: 100 },
  { kind: "heart", at: [-6.8, 1.5, -7], color: "#e5483b", pts: 100 },
  { kind: "coin", at: [-3.1, -0.5, -1.2], pts: 100 },
  { kind: "star", at: [3.7, -0.7, -1.5], color: "#f2c230", pts: 500 },
];

/** Floating arcade junk with parallax + bob; click to pop it for points. Glows faintly at night. */
export function FloatingProps({ m, motion }: { m: ToyMats; motion: React.RefObject<Motion> }) {
  const groups = useRef<(THREE.Group | null)[]>([]);
  const popped = useRef<number[]>(DEFS.map(() => -1));
  const mats = useMemo(
    () =>
      new Map(
        DEFS.filter((d) => d.color).map((d) => [d.color!, new THREE.MeshPhysicalMaterial({ color: d.color, roughness: 0.3, clearcoat: 0.6, clearcoatRoughness: 0.2 })]),
      ),
    [],
  );
  useEffect(() => () => mats.forEach((x) => x.dispose()), [mats]);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const now = performance.now();
    const night = motion.current.night;
    DEFS.forEach((p, i) => {
      const g = groups.current[i];
      if (!g) return;
      const mat = (g.children[0] as THREE.Mesh).material as THREE.MeshPhysicalMaterial;
      if (p.color) mat.emissive.copy(mat.color).multiplyScalar(0.35 * night); // faint glow so they read in the dark
      const lag = 0.25 + Math.abs(p.at[2]) * 0.06; // further = drifts more with the pointer
      g.position.set(p.at[0] - state.pointer.x * lag, p.at[1] + Math.sin(t * 0.9 + i * 1.7) * 0.18 - state.pointer.y * lag * 0.5, p.at[2]);
      const age = (now - popped.current[i]) / 1000;
      const fresh = popped.current[i] > 0 && age < 1.2;
      g.scale.setScalar(1 + (fresh ? Math.exp(-age * 5) * Math.sin(age * 28) * 0.45 : 0));
      const spin = fresh ? (1 - Math.exp(-age * 4)) * Math.PI * 2 : 0;
      g.rotation.set(0, (p.kind === "coin" ? t * 1.6 : Math.sin(t * 0.6 + i) * 0.5) + spin, Math.sin(t * 0.5 + i * 2) * 0.15);
    });
  });

  const pop = (i: number, e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    popped.current[i] = e.nativeEvent.timeStamp; // same clock as performance.now()
    score(DEFS[i].pts);
    const k = DEFS[i].kind;
    if (k === "coin") sfx.coin();
    else if (k === "star") sfx.success();
    else sfx.boing();
  };

  return (
    <group>
      {DEFS.map((p, i) => (
        <group
          key={i}
          ref={(el) => {
            groups.current[i] = el;
          }}
          onClick={(e) => pop(i, e)}
          {...hoverable}
        >
          {p.kind === "coin" ? (
            <mesh material={m.gold} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.32, 0.32, 0.07, 40]} />
            </mesh>
          ) : (
            <Voxels rows={PATTERNS[p.kind]} size={p.kind.endsWith("block") ? 0.32 : 0.13} material={mats.get(p.color!)!} />
          )}
        </group>
      ))}
    </group>
  );
}
